-- Migracion 000008: Permite adjuntar un dibujo o imagen optimizada (recursos_multimedia)
-- en mensajitos y enviarla en grande en notificaciones Web Push (Android/Redmi).

ALTER TABLE public.mensajes
  ADD COLUMN IF NOT EXISTS imagen_recurso_id uuid NULL
  REFERENCES public.recursos_multimedia (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_mensajes_imagen_recurso
  ON public.mensajes (imagen_recurso_id)
  WHERE imagen_recurso_id IS NOT NULL;

DROP FUNCTION IF EXISTS public.programar_mensaje(text, public.tipo_mensaje, timestamptz, boolean, text, text);

CREATE OR REPLACE FUNCTION public.programar_mensaje(
  p_cuerpo text,
  p_tipo public.tipo_mensaje DEFAULT 'instantaneo',
  p_programado_en timestamptz DEFAULT NULL,
  p_ocultar_vista_previa boolean DEFAULT false,
  p_recurrencia text DEFAULT NULL,
  p_titulo text DEFAULT NULL,
  p_imagen_recurso_id uuid DEFAULT NULL
)
RETURNS public.mensajes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_remitente_id uuid := auth.uid();
  v_relacion_id uuid;
  v_destinatario_id uuid;
  v_cuerpo_limpio text := trim(COALESCE(p_cuerpo, ''));
  v_titulo_limpio text := NULLIF(trim(COALESCE(p_titulo, '')), '');
  v_recurrencia_limpia text := NULLIF(trim(COALESCE(p_recurrencia, '')), '');
  v_programado_en timestamptz;
  v_estado public.estado_mensaje;
  v_resultado public.mensajes;
BEGIN
  IF v_remitente_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesion para enviar un mensajito.'
      USING ERRCODE = '42501';
  END IF;

  IF char_length(v_cuerpo_limpio) < 1 OR char_length(v_cuerpo_limpio) > 2000 THEN
    RAISE EXCEPTION 'El cuerpo del mensajito debe tener entre 1 y 2000 caracteres.'
      USING ERRCODE = '22023';
  END IF;

  IF v_titulo_limpio IS NOT NULL AND char_length(v_titulo_limpio) > 100 THEN
    RAISE EXCEPTION 'El titulo del mensajito no puede superar 100 caracteres.'
      USING ERRCODE = '22023';
  END IF;

  SELECT p.relacion_id
  INTO v_relacion_id
  FROM public.perfiles AS p
  WHERE p.id = v_remitente_id;

  IF v_relacion_id IS NULL THEN
    RAISE EXCEPTION 'No encontramos una relacion asociada a tu perfil.'
      USING ERRCODE = '42501';
  END IF;

  IF p_imagen_recurso_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.recursos_multimedia AS r
    WHERE r.id = p_imagen_recurso_id
      AND r.relacion_id = v_relacion_id
      AND r.eliminado_en IS NULL
  ) THEN
    RAISE EXCEPTION 'La imagen adjunta no pertenece a tu relacion.'
      USING ERRCODE = '42501';
  END IF;

  SELECT p.id
  INTO v_destinatario_id
  FROM public.perfiles AS p
  WHERE p.relacion_id = v_relacion_id
    AND p.id <> v_remitente_id
  ORDER BY p.creado_en ASC
  LIMIT 1;

  IF v_destinatario_id IS NULL THEN
    RAISE EXCEPTION 'No encontramos a la otra persona dentro de tu relacion.'
      USING ERRCODE = 'P0002';
  END IF;

  IF p_tipo IN ('programado', 'recurrente') AND p_programado_en IS NULL THEN
    RAISE EXCEPTION 'Debes indicar fecha y hora para un mensajito programado o recurrente.'
      USING ERRCODE = '22023';
  END IF;

  IF p_tipo = 'recurrente' AND v_recurrencia_limpia IS NULL THEN
    RAISE EXCEPTION 'Debes indicar una regla de recurrencia valida.'
      USING ERRCODE = '22023';
  END IF;

  IF p_tipo = 'buzon' AND p_programado_en IS NULL THEN
    v_estado := 'borrador';
    v_programado_en := now();
  ELSE
    v_estado := 'programado';
    v_programado_en := COALESCE(p_programado_en, now());
  END IF;

  INSERT INTO public.mensajes (
    relacion_id,
    remitente_id,
    destinatario_id,
    tipo,
    titulo,
    cuerpo,
    ocultar_vista_previa,
    programado_en,
    recurrencia,
    estado,
    imagen_recurso_id
  )
  VALUES (
    v_relacion_id,
    v_remitente_id,
    v_destinatario_id,
    p_tipo,
    v_titulo_limpio,
    v_cuerpo_limpio,
    COALESCE(p_ocultar_vista_previa, false),
    v_programado_en,
    v_recurrencia_limpia,
    v_estado,
    p_imagen_recurso_id
  )
  RETURNING *
  INTO v_resultado;

  RETURN v_resultado;
END;
$$;

REVOKE ALL ON FUNCTION public.programar_mensaje(text, public.tipo_mensaje, timestamptz, boolean, text, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.programar_mensaje(text, public.tipo_mensaje, timestamptz, boolean, text, text, uuid) TO authenticated;
