-- Fase 0: Fundamentos de AYDE (relaciones, perfiles, funcion es_miembro, RLS y salud)
-- Convencion: espanol neutro, snake_case, sin tildes ni n con virgulilla en identificadores.

CREATE TYPE public.modo_conteo_relacion AS ENUM ('dia_0', 'dia_1');

CREATE TABLE public.relaciones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fecha_inicio date NOT NULL,
  modo_conteo public.modo_conteo_relacion NOT NULL DEFAULT 'dia_1',
  creado_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.perfiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  relacion_id uuid NOT NULL REFERENCES public.relaciones (id) ON DELETE RESTRICT,
  nombre_visible text NOT NULL CHECK (char_length(trim(nombre_visible)) BETWEEN 1 AND 60),
  zona_horaria text NOT NULL DEFAULT 'UTC' CHECK (char_length(trim(zona_horaria)) BETWEEN 1 AND 80),
  avatar_recurso_id uuid NULL,
  creado_en timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_perfiles_relacion_id ON public.perfiles (relacion_id);

-- Verifica si el usuario autenticado pertenece a la relacion indicada.
CREATE OR REPLACE FUNCTION public.es_miembro(p_relacion_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.perfiles
    WHERE id = auth.uid()
      AND relacion_id = p_relacion_id
  );
$$;

REVOKE ALL ON FUNCTION public.es_miembro(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.es_miembro(uuid) TO authenticated;

-- Seguridad por fila (RLS) obligatoria en todas las tablas.
ALTER TABLE public.relaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perfiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "miembros_leen_su_relacion"
  ON public.relaciones
  FOR SELECT
  TO authenticated
  USING (public.es_miembro(id));

CREATE POLICY "miembros_actualizan_su_relacion"
  ON public.relaciones
  FOR UPDATE
  TO authenticated
  USING (public.es_miembro(id))
  WITH CHECK (public.es_miembro(id));

CREATE POLICY "miembros_leen_perfiles_de_su_relacion"
  ON public.perfiles
  FOR SELECT
  TO authenticated
  USING (public.es_miembro(relacion_id));

CREATE POLICY "miembro_actualiza_solo_su_perfil"
  ON public.perfiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND public.es_miembro(relacion_id)
  );

-- RPC ligera para el Worker mantener-activo sin exponer datos privados.
CREATE OR REPLACE FUNCTION public.verificar_salud()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'ok', true,
    'marca_tiempo', now()
  );
$$;

REVOKE ALL ON FUNCTION public.verificar_salud() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verificar_salud() TO anon, authenticated;
