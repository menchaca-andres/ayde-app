-- Fase 1: Tabla de hitos (momentos especiales), contador por fecha de calendario,
-- verificacion automatica idempotente, RLS y publicacion en tiempo real.

CREATE TYPE public.tipo_hito AS ENUM ('automatico', 'personalizado');

CREATE TABLE public.hitos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  relacion_id uuid NOT NULL REFERENCES public.relaciones (id) ON DELETE CASCADE,
  tipo public.tipo_hito NOT NULL DEFAULT 'personalizado',
  clave_unica text NULL,
  titulo text NOT NULL CHECK (char_length(trim(titulo)) BETWEEN 1 AND 120),
  descripcion text NULL CHECK (descripcion IS NULL OR char_length(trim(descripcion)) <= 400),
  umbral_dias integer NULL CHECK (umbral_dias IS NULL OR umbral_dias >= 0),
  fecha_objetivo date NULL,
  desbloqueado_en timestamptz NULL,
  icono text NOT NULL DEFAULT 'estrella' CHECK (char_length(trim(icono)) BETWEEN 1 AND 40),
  tema_id text NOT NULL DEFAULT 'romantico' CHECK (tema_id IN ('romantico', 'divertido', 'arcade')),
  creado_en timestamptz NOT NULL DEFAULT now(),
  eliminado_en timestamptz NULL
);

-- Evita duplicados en hitos automaticos (idempotencia por relacion + clave_unica).
CREATE UNIQUE INDEX uq_hitos_relacion_clave
  ON public.hitos (relacion_id, clave_unica)
  WHERE clave_unica IS NOT NULL;

CREATE INDEX idx_hitos_relacion_activos
  ON public.hitos (relacion_id, umbral_dias)
  WHERE eliminado_en IS NULL;

-- Seguridad por fila (RLS)
ALTER TABLE public.hitos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "miembros_leen_hitos_de_su_relacion"
  ON public.hitos
  FOR SELECT
  TO authenticated
  USING (
    public.es_miembro(relacion_id)
    AND eliminado_en IS NULL
  );

CREATE POLICY "miembros_crean_hitos_personalizados"
  ON public.hitos
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.es_miembro(relacion_id)
    AND tipo = 'personalizado'
    AND clave_unica IS NULL
  );

CREATE POLICY "miembros_actualizan_hitos_de_su_relacion"
  ON public.hitos
  FOR UPDATE
  TO authenticated
  USING (public.es_miembro(relacion_id))
  WITH CHECK (public.es_miembro(relacion_id));

-- Calcula el contador de la relacion por fecha pura de calendario en la zona horaria del usuario.
CREATE OR REPLACE FUNCTION public.obtener_contador(p_zona_horaria text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_relacion_id uuid;
  v_zona_perfil text;
  v_zona text;
  v_fecha_inicio date;
  v_modo_conteo public.modo_conteo_relacion;
  v_hoy date;
  v_diferencia integer;
  v_dias_totales integer;
  v_intervalo interval;
  v_anios integer;
  v_meses integer;
  v_dias_restantes integer;
  v_proximo_dias integer;
  v_proximo_titulo text;
  v_anterior_dias integer;
  v_porcentaje numeric(5, 1);
BEGIN
  SELECT p.relacion_id, p.zona_horaria
  INTO v_relacion_id, v_zona_perfil
  FROM public.perfiles AS p
  WHERE p.id = auth.uid();

  IF v_relacion_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT r.fecha_inicio, r.modo_conteo
  INTO v_fecha_inicio, v_modo_conteo
  FROM public.relaciones AS r
  WHERE r.id = v_relacion_id;

  v_zona := COALESCE(NULLIF(trim(p_zona_horaria), ''), v_zona_perfil, 'UTC');
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = v_zona) THEN
    v_zona := 'UTC';
  END IF;

  v_hoy := (now() AT TIME ZONE v_zona)::date;

  IF v_hoy < v_fecha_inicio THEN
    v_dias_totales := 0;
    v_anios := 0;
    v_meses := 0;
    v_dias_restantes := 0;
  ELSE
    v_diferencia := v_hoy - v_fecha_inicio;
    v_dias_totales := CASE WHEN v_modo_conteo = 'dia_1' THEN v_diferencia + 1 ELSE v_diferencia END;
    v_intervalo := age(v_hoy::timestamp, v_fecha_inicio::timestamp);
    v_anios := EXTRACT(YEAR FROM v_intervalo)::integer;
    v_meses := EXTRACT(MONTH FROM v_intervalo)::integer;
    v_dias_restantes := EXTRACT(DAY FROM v_intervalo)::integer;
  END IF;

  -- Busca el siguiente hito por umbral de dias; si no existe, usa el proximo multiplo de 100 dias.
  SELECT h.umbral_dias, h.titulo
  INTO v_proximo_dias, v_proximo_titulo
  FROM public.hitos AS h
  WHERE h.relacion_id = v_relacion_id
    AND h.eliminado_en IS NULL
    AND h.umbral_dias IS NOT NULL
    AND h.umbral_dias > v_dias_totales
  ORDER BY h.umbral_dias ASC
  LIMIT 1;

  IF v_proximo_dias IS NULL THEN
    v_proximo_dias := ((v_dias_totales / 100) + 1) * 100;
    v_proximo_titulo := v_proximo_dias || ' días juntos';
  END IF;

  SELECT COALESCE(MAX(h.umbral_dias), 0)
  INTO v_anterior_dias
  FROM public.hitos AS h
  WHERE h.relacion_id = v_relacion_id
    AND h.eliminado_en IS NULL
    AND h.umbral_dias IS NOT NULL
    AND h.umbral_dias <= v_dias_totales;

  IF v_proximo_dias <= v_anterior_dias THEN
    v_porcentaje := 100.0;
  ELSE
    v_porcentaje := ROUND(
      LEAST(
        100,
        GREATEST(0, ((v_dias_totales - v_anterior_dias)::numeric / (v_proximo_dias - v_anterior_dias)::numeric) * 100)
      ),
      1
    );
  END IF;

  RETURN jsonb_build_object(
    'relacion_id', v_relacion_id,
    'fecha_inicio', v_fecha_inicio,
    'fecha_actual_local', v_hoy,
    'zona_horaria', v_zona,
    'modo_conteo', v_modo_conteo,
    'dias_totales', v_dias_totales,
    'anios', v_anios,
    'meses', v_meses,
    'dias_restantes', v_dias_restantes,
    'proximo_hito_dias', v_proximo_dias,
    'proximo_hito_titulo', v_proximo_titulo,
    'porcentaje_progreso', v_porcentaje
  );
END;
$$;

REVOKE ALL ON FUNCTION public.obtener_contador(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.obtener_contador(text) TO authenticated;

-- Detecta y desbloquea hitos automaticos y personalizados vencidos sin duplicarlos.
-- Solo ejecutable por el servidor / pg_cron (no por clientes).
CREATE OR REPLACE FUNCTION public.verificar_hitos(p_fecha_referencia date DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_relacion record;
  v_zona text;
  v_hoy date;
  v_dias_totales integer;
  v_intervalo interval;
  v_anios integer;
  v_meses_totales integer;
  v_hito_dias integer;
  v_mes integer;
  v_anio integer;
  v_afectadas integer;
  v_total_nuevos integer := 0;
BEGIN
  FOR v_relacion IN
    SELECT id, fecha_inicio, modo_conteo
    FROM public.relaciones
  LOOP
    SELECT p.zona_horaria
    INTO v_zona
    FROM public.perfiles AS p
    WHERE p.relacion_id = v_relacion.id
    ORDER BY p.creado_en ASC
    LIMIT 1;

    v_zona := COALESCE(NULLIF(trim(v_zona), ''), 'UTC');
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = v_zona) THEN
      v_zona := 'UTC';
    END IF;

    v_hoy := COALESCE(p_fecha_referencia, (now() AT TIME ZONE v_zona)::date);

    IF v_hoy < v_relacion.fecha_inicio THEN
      CONTINUE;
    END IF;

    v_dias_totales := (v_hoy - v_relacion.fecha_inicio)
      + CASE WHEN v_relacion.modo_conteo = 'dia_1' THEN 1 ELSE 0 END;

    v_intervalo := age(v_hoy::timestamp, v_relacion.fecha_inicio::timestamp);
    v_anios := EXTRACT(YEAR FROM v_intervalo)::integer;
    v_meses_totales := (v_anios * 12) + EXTRACT(MONTH FROM v_intervalo)::integer;

    -- 1. Multiplos de 100 dias
    v_hito_dias := 100;
    WHILE v_hito_dias <= v_dias_totales LOOP
      INSERT INTO public.hitos (
        relacion_id,
        tipo,
        clave_unica,
        titulo,
        umbral_dias,
        fecha_objetivo,
        desbloqueado_en,
        icono,
        tema_id
      )
      VALUES (
        v_relacion.id,
        'automatico',
        'dias_' || v_hito_dias,
        v_hito_dias || ' días juntos',
        v_hito_dias,
        v_relacion.fecha_inicio + (v_hito_dias - CASE WHEN v_relacion.modo_conteo = 'dia_1' THEN 1 ELSE 0 END),
        now(),
        'corazon',
        'romantico'
      )
      ON CONFLICT (relacion_id, clave_unica) WHERE clave_unica IS NOT NULL DO NOTHING;

      GET DIAGNOSTICS v_afectadas = ROW_COUNT;
      v_total_nuevos := v_total_nuevos + v_afectadas;
      v_hito_dias := v_hito_dias + 100;
    END LOOP;

    -- 2. Mesiversarios del primer ano (1 a 11 meses)
    FOR v_mes IN 1..LEAST(v_meses_totales, 11) LOOP
      INSERT INTO public.hitos (
        relacion_id,
        tipo,
        clave_unica,
        titulo,
        fecha_objetivo,
        desbloqueado_en,
        icono,
        tema_id
      )
      VALUES (
        v_relacion.id,
        'automatico',
        'mes_' || v_mes,
        CASE WHEN v_mes = 1 THEN 'Nuestro primer mes' ELSE v_mes || ' meses juntos' END,
        (v_relacion.fecha_inicio + (v_mes || ' months')::interval)::date,
        now(),
        'flor',
        'romantico'
      )
      ON CONFLICT (relacion_id, clave_unica) WHERE clave_unica IS NOT NULL DO NOTHING;

      GET DIAGNOSTICS v_afectadas = ROW_COUNT;
      v_total_nuevos := v_total_nuevos + v_afectadas;
    END LOOP;

    -- 3. Aniversarios (1 ano en adelante)
    FOR v_anio IN 1..v_anios LOOP
      INSERT INTO public.hitos (
        relacion_id,
        tipo,
        clave_unica,
        titulo,
        fecha_objetivo,
        desbloqueado_en,
        icono,
        tema_id
      )
      VALUES (
        v_relacion.id,
        'automatico',
        'anio_' || v_anio,
        CASE WHEN v_anio = 1 THEN 'Nuestro primer año' ELSE v_anio || ' años juntos' END,
        (v_relacion.fecha_inicio + (v_anio || ' years')::interval)::date,
        now(),
        'estrella',
        'romantico'
      )
      ON CONFLICT (relacion_id, clave_unica) WHERE clave_unica IS NOT NULL DO NOTHING;

      GET DIAGNOSTICS v_afectadas = ROW_COUNT;
      v_total_nuevos := v_total_nuevos + v_afectadas;
    END LOOP;

    -- 4. Desbloqueo de hitos personalizados cuya fecha o umbral ya se cumplio
    UPDATE public.hitos
    SET desbloqueado_en = now()
    WHERE relacion_id = v_relacion.id
      AND tipo = 'personalizado'
      AND eliminado_en IS NULL
      AND desbloqueado_en IS NULL
      AND (
        (umbral_dias IS NOT NULL AND umbral_dias <= v_dias_totales)
        OR (fecha_objetivo IS NOT NULL AND fecha_objetivo <= v_hoy)
      );

    GET DIAGNOSTICS v_afectadas = ROW_COUNT;
    v_total_nuevos := v_total_nuevos + v_afectadas;
  END LOOP;

  RETURN v_total_nuevos;
END;
$$;

REVOKE ALL ON FUNCTION public.verificar_hitos(date) FROM PUBLIC;

-- Habilita Realtime (Postgres Changes) para hitos y relaciones si existe la publicacion.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'hitos'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.hitos;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'relaciones'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.relaciones;
    END IF;
  END IF;
END $$;

-- Programa el cron diario si la extension pg_cron esta habilitada en el proyecto.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule(
      'verificar-hitos-diario',
      '5 0 * * *',
      'SELECT public.verificar_hitos();'
    );
  END IF;
END $$;
