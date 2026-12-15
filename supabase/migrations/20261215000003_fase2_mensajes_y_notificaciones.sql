-- Fase 2 (Bloque 1): Mensajitos, suscripciones Web Push, auditoria de notificaciones,
-- RPCs atomicas (programar_mensaje, marcar_mensaje_leido, reclamar_mensajes_pendientes),
-- RLS estricta, Realtime, disparo inmediato y pg_cron.
-- Convencion: espanol neutro, snake_case, sin tildes ni n con virgulilla en identificadores.

CREATE TYPE public.tipo_mensaje AS ENUM ('instantaneo', 'programado', 'recurrente', 'buzon');

CREATE TYPE public.estado_mensaje AS ENUM (
  'borrador',
  'programado',
  'enviando',
  'enviado',
  'leido',
  'fallido'
);

CREATE TYPE public.estado_notificacion AS ENUM ('enviado', 'fallido', 'sin_suscripciones');

CREATE TABLE public.mensajes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  relacion_id uuid NOT NULL REFERENCES public.relaciones (id) ON DELETE CASCADE,
  remitente_id uuid NOT NULL REFERENCES public.perfiles (id) ON DELETE RESTRICT,
  destinatario_id uuid NOT NULL REFERENCES public.perfiles (id) ON DELETE RESTRICT,
  tipo public.tipo_mensaje NOT NULL DEFAULT 'instantaneo',
  titulo text NULL CHECK (titulo IS NULL OR char_length(trim(titulo)) BETWEEN 1 AND 100),
  cuerpo text NOT NULL CHECK (char_length(trim(cuerpo)) BETWEEN 1 AND 2000),
  ocultar_vista_previa boolean NOT NULL DEFAULT false,
  programado_en timestamptz NOT NULL DEFAULT now(),
  recurrencia text NULL CHECK (recurrencia IS NULL OR char_length(trim(recurrencia)) BETWEEN 1 AND 240),
  estado public.estado_mensaje NOT NULL DEFAULT 'programado',
  intentos integer NOT NULL DEFAULT 0 CHECK (intentos >= 0),
  enviado_en timestamptz NULL,
  leido_en timestamptz NULL,
  creado_en timestamptz NOT NULL DEFAULT now(),
  eliminado_en timestamptz NULL,
  CONSTRAINT chk_mensajes_distintos_participantes CHECK (remitente_id <> destinatario_id)
);

CREATE INDEX idx_mensajes_pendientes_despacho
  ON public.mensajes (programado_en)
  WHERE estado = 'programado' AND eliminado_en IS NULL;

CREATE INDEX idx_mensajes_relacion_bandeja
  ON public.mensajes (relacion_id, creado_en DESC)
  WHERE eliminado_en IS NULL;

CREATE INDEX idx_mensajes_destinatario_no_leidos
  ON public.mensajes (destinatario_id, estado)
  WHERE eliminado_en IS NULL AND leido_en IS NULL;

CREATE TABLE public.suscripciones_push (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL REFERENCES public.perfiles (id) ON DELETE CASCADE,
  endpoint text NOT NULL CHECK (char_length(trim(endpoint)) BETWEEN 10 AND 2048),
  p256dh text NOT NULL CHECK (char_length(trim(p256dh)) BETWEEN 10 AND 512),
  auth text NOT NULL CHECK (char_length(trim(auth)) BETWEEN 10 AND 256),
  agente_usuario text NULL CHECK (agente_usuario IS NULL OR char_length(trim(agente_usuario)) <= 300),
  creado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_suscripciones_push_usuario_endpoint UNIQUE (usuario_id, endpoint)
);

CREATE INDEX idx_suscripciones_push_usuario
  ON public.suscripciones_push (usuario_id);

CREATE TABLE public.registro_notificaciones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo text NOT NULL CHECK (tipo IN ('mensaje', 'hito', 'calendario')),
  objetivo_id uuid NOT NULL,
  usuario_destino_id uuid NOT NULL REFERENCES public.perfiles (id) ON DELETE CASCADE,
  suscripcion_id uuid NULL REFERENCES public.suscripciones_push (id) ON DELETE SET NULL,
  estado public.estado_notificacion NOT NULL,
  codigo_http integer NULL,
  error text NULL CHECK (error IS NULL OR char_length(error) <= 1000),
  creado_en timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_registro_notificaciones_objetivo
  ON public.registro_notificaciones (tipo, objetivo_id, creado_en DESC);

-- Verifica que un perfil pertenezca a una relacion especifica sin provocar recursion en RLS.
CREATE OR REPLACE FUNCTION public.perfil_pertenece_a_relacion(p_usuario_id uuid, p_relacion_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.perfiles
    WHERE id = p_usuario_id
      AND relacion_id = p_relacion_id
  );
$$;

REVOKE ALL ON FUNCTION public.perfil_pertenece_a_relacion(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.perfil_pertenece_a_relacion(uuid, uuid) TO authenticated;

-- Seguridad por fila (RLS) obligatoria en todas las tablas nuevas.
ALTER TABLE public.mensajes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suscripciones_push ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registro_notificaciones ENABLE ROW LEVEL SECURITY;

-- Politicas RLS para public.mensajes:
-- El remitente ve todos sus mensajes activos; el destinatario solo ve instantaneos o los ya vencidos/enviados.
CREATE POLICY "participantes_leen_sus_mensajes"
  ON public.mensajes
  FOR SELECT
  TO authenticated
  USING (
    public.es_miembro(relacion_id)
    AND eliminado_en IS NULL
    AND (
      remitente_id = auth.uid()
      OR (
        destinatario_id = auth.uid()
        AND estado <> 'borrador'
        AND (
          tipo = 'instantaneo'
          OR estado IN ('enviado', 'leido')
          OR programado_en <= now()
        )
      )
    )
  );

CREATE POLICY "remitente_crea_mensajes_para_su_pareja"
  ON public.mensajes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.es_miembro(relacion_id)
    AND remitente_id = auth.uid()
    AND destinatario_id <> auth.uid()
    AND public.perfil_pertenece_a_relacion(destinatario_id, relacion_id)
    AND estado IN ('borrador', 'programado')
    AND intentos = 0
    AND enviado_en IS NULL
    AND leido_en IS NULL
  );

CREATE POLICY "remitente_actualiza_o_elimina_sus_mensajes"
  ON public.mensajes
  FOR UPDATE
  TO authenticated
  USING (
    public.es_miembro(relacion_id)
    AND remitente_id = auth.uid()
    AND eliminado_en IS NULL
  )
  WITH CHECK (
    public.es_miembro(relacion_id)
    AND remitente_id = auth.uid()
    AND public.perfil_pertenece_a_relacion(destinatario_id, relacion_id)
  );

-- Politicas RLS para public.suscripciones_push (solo el propio usuario administra sus dispositivos).
CREATE POLICY "usuario_lee_sus_suscripciones_push"
  ON public.suscripciones_push
  FOR SELECT
  TO authenticated
  USING (usuario_id = auth.uid());

CREATE POLICY "usuario_registra_su_suscripcion_push"
  ON public.suscripciones_push
  FOR INSERT
  TO authenticated
  WITH CHECK (usuario_id = auth.uid());

CREATE POLICY "usuario_actualiza_su_suscripcion_push"
  ON public.suscripciones_push
  FOR UPDATE
  TO authenticated
  USING (usuario_id = auth.uid())
  WITH CHECK (usuario_id = auth.uid());

CREATE POLICY "usuario_elimina_su_suscripcion_push"
  ON public.suscripciones_push
  FOR DELETE
  TO authenticated
  USING (usuario_id = auth.uid());

-- public.registro_notificaciones mantiene RLS activa sin politicas para clientes: solo service_role opera sobre ella.

-- RPC atomica para enviar o programar un mensajito resolviendo automaticamente relacion y pareja destinataria.
CREATE OR REPLACE FUNCTION public.programar_mensaje(
  p_cuerpo text,
  p_tipo public.tipo_mensaje DEFAULT 'instantaneo',
  p_programado_en timestamptz DEFAULT NULL,
  p_ocultar_vista_previa boolean DEFAULT false,
  p_recurrencia text DEFAULT NULL,
  p_titulo text DEFAULT NULL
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
    estado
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
    v_estado
  )
  RETURNING *
  INTO v_resultado;

  RETURN v_resultado;
END;
$$;

REVOKE ALL ON FUNCTION public.programar_mensaje(text, public.tipo_mensaje, timestamptz, boolean, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.programar_mensaje(text, public.tipo_mensaje, timestamptz, boolean, text, text) TO authenticated;

-- RPC atomica e idempotente para que el destinatario marque un mensajito como leido.
CREATE OR REPLACE FUNCTION public.marcar_mensaje_leido(p_mensaje_id uuid)
RETURNS public.mensajes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_usuario_id uuid := auth.uid();
  v_resultado public.mensajes;
BEGIN
  IF v_usuario_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesion para marcar un mensajito como leido.'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.mensajes AS m
  SET
    estado = 'leido',
    leido_en = COALESCE(m.leido_en, now()),
    enviado_en = COALESCE(m.enviado_en, now())
  WHERE m.id = p_mensaje_id
    AND m.destinatario_id = v_usuario_id
    AND m.eliminado_en IS NULL
    AND m.estado <> 'borrador'
    AND (
      m.tipo = 'instantaneo'
      OR m.estado IN ('enviado', 'leido')
      OR m.programado_en <= now()
    )
  RETURNING m.*
  INTO v_resultado;

  IF v_resultado.id IS NULL THEN
    RAISE EXCEPTION 'No tienes permiso para marcar este mensajito como leido o no existe.'
      USING ERRCODE = '42501';
  END IF;

  RETURN v_resultado;
END;
$$;

REVOKE ALL ON FUNCTION public.marcar_mensaje_leido(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.marcar_mensaje_leido(uuid) TO authenticated;

-- Reclamacion atomica de mensajes pendientes (solo servidor / Edge Function con service_role).
-- Evita duplicados aunque el disparo inmediato y pg_cron coincidan en el mismo instante.
CREATE OR REPLACE FUNCTION public.reclamar_mensajes_pendientes(
  p_limite integer DEFAULT 20,
  p_max_intentos integer DEFAULT 5
)
RETURNS SETOF public.mensajes
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH seleccionados AS (
    SELECT m.id
    FROM public.mensajes AS m
    WHERE m.estado = 'programado'
      AND m.eliminado_en IS NULL
      AND m.programado_en <= now()
      AND m.intentos < GREATEST(1, p_max_intentos)
    ORDER BY m.programado_en ASC
    LIMIT GREATEST(1, LEAST(p_limite, 100))
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.mensajes AS m
  SET
    estado = 'enviando',
    intentos = m.intentos + 1
  FROM seleccionados AS s
  WHERE m.id = s.id
  RETURNING m.*;
$$;

REVOKE ALL ON FUNCTION public.reclamar_mensajes_pendientes(integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reclamar_mensajes_pendientes(integer, integer) FROM anon, authenticated;

-- Invoca la Edge Function despachar-notificaciones via pg_net solo si hay trabajo pendiente
-- y si los secretos de Vault (url_despachador_notificaciones y secreto_cron_notificaciones) estan configurados.
CREATE OR REPLACE FUNCTION public.solicitar_despacho_notificaciones(p_motivo text DEFAULT 'cron')
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_hay_pendientes boolean;
  v_url_funcion text;
  v_secreto_cron text;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM public.mensajes AS m
    WHERE m.estado = 'programado'
      AND m.eliminado_en IS NULL
      AND m.programado_en <= now()
      AND m.intentos < 5
  )
  INTO v_hay_pendientes;

  IF NOT v_hay_pendientes THEN
    RETURN false;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') THEN
    RETURN false;
  END IF;

  IF to_regclass('vault.decrypted_secrets') IS NULL THEN
    RETURN false;
  END IF;

  EXECUTE $q$
    SELECT decrypted_secret
    FROM vault.decrypted_secrets
    WHERE name = 'url_despachador_notificaciones'
    LIMIT 1
  $q$ INTO v_url_funcion;

  EXECUTE $q$
    SELECT decrypted_secret
    FROM vault.decrypted_secrets
    WHERE name = 'secreto_cron_notificaciones'
    LIMIT 1
  $q$ INTO v_secreto_cron;

  IF v_url_funcion IS NULL OR v_secreto_cron IS NULL THEN
    RETURN false;
  END IF;

  PERFORM net.http_post(
    url := v_url_funcion,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', v_secreto_cron
    ),
    body := jsonb_build_object(
      'motivo', COALESCE(p_motivo, 'cron'),
      'marca_tiempo', now()
    )
  );

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.solicitar_despacho_notificaciones(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.solicitar_despacho_notificaciones(text) FROM anon, authenticated;

-- Disparador de envio inmediato: al insertar un mensajito instantaneo o vencido solicita despacho sin esperar al cron.
CREATE OR REPLACE FUNCTION public.al_insertar_mensaje_inmediato()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.estado = 'programado'
    AND NEW.eliminado_en IS NULL
    AND NEW.programado_en <= now() + interval '5 seconds' THEN
    PERFORM public.solicitar_despacho_notificaciones('instantaneo');
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.al_insertar_mensaje_inmediato() FROM PUBLIC;

CREATE TRIGGER trg_mensajes_despacho_inmediato
  AFTER INSERT ON public.mensajes
  FOR EACH ROW
  EXECUTE FUNCTION public.al_insertar_mensaje_inmediato();

-- Habilita Realtime (Postgres Changes) para public.mensajes si existe la publicacion.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'mensajes'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.mensajes;
    END IF;
  END IF;
END $$;

-- Programa el cron cada minuto si la extension pg_cron esta habilitada.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule(
      'despachar-pendientes-minuto',
      '* * * * *',
      'SELECT public.solicitar_despacho_notificaciones(''cron'');'
    );
  END IF;
END $$;
