-- Fase 4: Calendario compartido, recurrencia RRULE y recordatorios push puntuales.
-- Todo el modelo, funciones y politicas siguen la convencion en espanol neutro (sin tildes ni ñ).

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'categoria_evento_calendario') THEN
    CREATE TYPE public.categoria_evento_calendario AS ENUM (
      'cita',
      'viaje',
      'aniversario',
      'especial',
      'recordatorio'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'estado_recordatorio_evento') THEN
    CREATE TYPE public.estado_recordatorio_evento AS ENUM (
      'ninguno',
      'pendiente',
      'enviando',
      'enviado',
      'fallido'
    );
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.eventos_calendario (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  relacion_id uuid NOT NULL REFERENCES public.relaciones (id) ON DELETE CASCADE,
  creado_por uuid NOT NULL DEFAULT auth.uid() REFERENCES public.perfiles (id) ON DELETE CASCADE,
  titulo text NOT NULL CHECK (char_length(btrim(titulo)) BETWEEN 1 AND 140),
  descripcion text NOT NULL DEFAULT '' CHECK (char_length(descripcion) <= 2000),
  todo_el_dia boolean NOT NULL DEFAULT false,
  fecha date,
  inicia_en timestamptz,
  termina_en timestamptz,
  zona_horaria text NOT NULL DEFAULT 'UTC' CHECK (char_length(btrim(zona_horaria)) BETWEEN 1 AND 80),
  rrule text CHECK (rrule IS NULL OR char_length(btrim(rrule)) BETWEEN 1 AND 240),
  minutos_recordatorio integer CHECK (
    minutos_recordatorio IS NULL OR (minutos_recordatorio >= 0 AND minutos_recordatorio <= 43200)
  ),
  proximo_recordatorio_en timestamptz,
  estado_recordatorio public.estado_recordatorio_evento NOT NULL DEFAULT 'ninguno',
  intentos_recordatorio integer NOT NULL DEFAULT 0 CHECK (intentos_recordatorio >= 0),
  categoria public.categoria_evento_calendario NOT NULL DEFAULT 'cita',
  creado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  eliminado_en timestamptz,
  CONSTRAINT eventos_calendario_fecha_o_hora_valida CHECK (
    (todo_el_dia = true AND fecha IS NOT NULL)
    OR (todo_el_dia = false AND inicia_en IS NOT NULL)
  ),
  CONSTRAINT eventos_calendario_rango_valido CHECK (
    termina_en IS NULL OR inicia_en IS NULL OR termina_en >= inicia_en
  )
);

CREATE INDEX IF NOT EXISTS idx_eventos_calendario_relacion_activos
  ON public.eventos_calendario (relacion_id, fecha, inicia_en)
  WHERE eliminado_en IS NULL;

CREATE INDEX IF NOT EXISTS idx_eventos_calendario_recordatorios_pendientes
  ON public.eventos_calendario (proximo_recordatorio_en ASC)
  WHERE estado_recordatorio = 'pendiente'
    AND eliminado_en IS NULL
    AND proximo_recordatorio_en IS NOT NULL;

CREATE OR REPLACE FUNCTION public.actualizar_marca_evento_calendario()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.actualizado_en := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_eventos_calendario_actualizado_en ON public.eventos_calendario;
CREATE TRIGGER trg_eventos_calendario_actualizado_en
  BEFORE UPDATE ON public.eventos_calendario
  FOR EACH ROW
  EXECUTE FUNCTION public.actualizar_marca_evento_calendario();

ALTER TABLE public.eventos_calendario ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "miembros_ven_eventos_calendario" ON public.eventos_calendario;
CREATE POLICY "miembros_ven_eventos_calendario"
  ON public.eventos_calendario
  FOR SELECT
  TO authenticated
  USING (
    public.es_miembro(relacion_id)
    AND eliminado_en IS NULL
  );

DROP POLICY IF EXISTS "miembros_crean_eventos_calendario" ON public.eventos_calendario;
CREATE POLICY "miembros_crean_eventos_calendario"
  ON public.eventos_calendario
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.es_miembro(relacion_id)
    AND creado_por = auth.uid()
  );

DROP POLICY IF EXISTS "miembros_actualizan_eventos_calendario" ON public.eventos_calendario;
CREATE POLICY "miembros_actualizan_eventos_calendario"
  ON public.eventos_calendario
  FOR UPDATE
  TO authenticated
  USING (
    public.es_miembro(relacion_id)
    AND eliminado_en IS NULL
  )
  WITH CHECK (
    public.es_miembro(relacion_id)
  );

-- Reclamacion atomica de recordatorios de calendario vencidos (uso exclusivo del despachador con service_role).
CREATE OR REPLACE FUNCTION public.reclamar_recordatorios_calendario(
  p_limite integer DEFAULT 20,
  p_max_intentos integer DEFAULT 5
)
RETURNS SETOF public.eventos_calendario
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH seleccionados AS (
    SELECT e.id
    FROM public.eventos_calendario AS e
    WHERE e.estado_recordatorio = 'pendiente'
      AND e.eliminado_en IS NULL
      AND e.proximo_recordatorio_en IS NOT NULL
      AND e.proximo_recordatorio_en <= now()
      AND e.intentos_recordatorio < GREATEST(1, p_max_intentos)
    ORDER BY e.proximo_recordatorio_en ASC
    LIMIT GREATEST(1, LEAST(p_limite, 100))
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.eventos_calendario AS e
  SET
    estado_recordatorio = 'enviando',
    intentos_recordatorio = e.intentos_recordatorio + 1
  FROM seleccionados AS s
  WHERE e.id = s.id
  RETURNING e.*;
$$;

REVOKE ALL ON FUNCTION public.reclamar_recordatorios_calendario(integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reclamar_recordatorios_calendario(integer, integer) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reclamar_recordatorios_calendario(integer, integer) TO service_role;

-- Amplia solicitar_despacho_notificaciones para activar el despachador cuando existan
-- mensajitos pendientes O recordatorios de calendario vencidos.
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
  SELECT (
    EXISTS (
      SELECT 1
      FROM public.mensajes AS m
      WHERE m.estado = 'programado'
        AND m.eliminado_en IS NULL
        AND m.programado_en <= now()
        AND m.intentos < 5
    )
    OR EXISTS (
      SELECT 1
      FROM public.eventos_calendario AS e
      WHERE e.estado_recordatorio = 'pendiente'
        AND e.eliminado_en IS NULL
        AND e.proximo_recordatorio_en IS NOT NULL
        AND e.proximo_recordatorio_en <= now()
        AND e.intentos_recordatorio < 5
    )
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
      'solicitado_en', now()
    )
  );

  RETURN true;
END;
$$;

-- Publica eventos_calendario en Supabase Realtime para sincronizacion instantanea entre dispositivos.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1
       FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'eventos_calendario'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.eventos_calendario;
  END IF;
END
$$;
