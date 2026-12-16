-- Mejora post-Fase 6: fecha de nacimiento en perfiles, relacion editable por ambos miembros y Realtime.
-- Convencion: espanol neutro, snake_case, sin tildes ni ñ en identificadores.

ALTER TABLE public.perfiles
  ADD COLUMN IF NOT EXISTS fecha_nacimiento date;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'perfiles_fecha_nacimiento_valida'
      AND conrelid = 'public.perfiles'::regclass
  ) THEN
    ALTER TABLE public.perfiles
      ADD CONSTRAINT perfiles_fecha_nacimiento_valida CHECK (
        fecha_nacimiento IS NULL
        OR (fecha_nacimiento >= DATE '1900-01-01' AND fecha_nacimiento <= CURRENT_DATE)
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'perfiles_avatar_recurso_id_fkey'
      AND conrelid = 'public.perfiles'::regclass
  ) THEN
    ALTER TABLE public.perfiles
      ADD CONSTRAINT perfiles_avatar_recurso_id_fkey
      FOREIGN KEY (avatar_recurso_id)
      REFERENCES public.recursos_multimedia (id)
      ON DELETE SET NULL;
  END IF;
END
$$;

-- RPC atomica para que cualquiera de los dos miembros edite la fecha de inicio y el modo de conteo
-- recalculando los hitos automaticos de la relacion.
CREATE OR REPLACE FUNCTION public.actualizar_relacion(
  p_fecha_inicio date,
  p_modo_conteo public.modo_conteo_relacion DEFAULT NULL
)
RETURNS public.relaciones
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_usuario_id uuid := auth.uid();
  v_relacion_id uuid;
  v_actualizada public.relaciones;
BEGIN
  IF v_usuario_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesion para actualizar la relacion.'
      USING ERRCODE = '42501';
  END IF;

  IF p_fecha_inicio IS NULL OR p_fecha_inicio < DATE '1950-01-01' OR p_fecha_inicio > (CURRENT_DATE + 1) THEN
    RAISE EXCEPTION 'Ingresa una fecha de inicio valida.'
      USING ERRCODE = '22023';
  END IF;

  SELECT p.relacion_id
  INTO v_relacion_id
  FROM public.perfiles AS p
  WHERE p.id = v_usuario_id;

  IF v_relacion_id IS NULL THEN
    RAISE EXCEPTION 'No encontramos una relacion asociada a tu perfil.'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.relaciones AS r
  SET
    fecha_inicio = p_fecha_inicio,
    modo_conteo = COALESCE(p_modo_conteo, r.modo_conteo)
  WHERE r.id = v_relacion_id
  RETURNING r.*
  INTO v_actualizada;

  -- Regenera los hitos automaticos para mantener coherencia con la nueva fecha de inicio.
  DELETE FROM public.hitos
  WHERE relacion_id = v_relacion_id
    AND tipo = 'automatico';

  PERFORM public.verificar_hitos();

  RETURN v_actualizada;
END;
$$;

REVOKE ALL ON FUNCTION public.actualizar_relacion(date, public.modo_conteo_relacion) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.actualizar_relacion(date, public.modo_conteo_relacion) TO authenticated;

-- Publica relaciones y perfiles en Supabase Realtime para sincronizacion inmediata entre ambos dispositivos.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'relaciones'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.relaciones;
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'perfiles'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.perfiles;
    END IF;
  END IF;
END
$$;
