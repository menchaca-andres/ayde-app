-- Fase 3 (Bloque 1): Cuentos ilustrados, capitulos con bloques JSONB, recursos multimedia,
-- bucket privado de Storage con RLS por relacion, RPC publicar_cuento y Realtime.
-- Convencion: espanol neutro, snake_case, sin tildes ni n con virgulilla en identificadores.

CREATE TYPE public.estado_cuento AS ENUM ('borrador', 'publicado');
CREATE TYPE public.tipo_recurso_multimedia AS ENUM ('imagen', 'modelo3d');

CREATE TABLE public.recursos_multimedia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  relacion_id uuid NOT NULL REFERENCES public.relaciones (id) ON DELETE CASCADE,
  propietario_id uuid NOT NULL REFERENCES public.perfiles (id) ON DELETE RESTRICT,
  tipo public.tipo_recurso_multimedia NOT NULL DEFAULT 'imagen',
  ruta_almacenamiento text NOT NULL CHECK (char_length(trim(ruta_almacenamiento)) BETWEEN 3 AND 512),
  mime text NOT NULL CHECK (char_length(trim(mime)) BETWEEN 3 AND 120),
  ancho integer NULL CHECK (ancho IS NULL OR ancho > 0),
  alto integer NULL CHECK (alto IS NULL OR alto > 0),
  blurhash text NULL CHECK (blurhash IS NULL OR char_length(blurhash) <= 128),
  variantes jsonb NOT NULL DEFAULT '[]'::jsonb,
  creado_en timestamptz NOT NULL DEFAULT now(),
  eliminado_en timestamptz NULL
);

CREATE INDEX idx_recursos_multimedia_relacion
  ON public.recursos_multimedia (relacion_id, creado_en DESC)
  WHERE eliminado_en IS NULL;

CREATE TABLE public.cuentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  relacion_id uuid NOT NULL REFERENCES public.relaciones (id) ON DELETE CASCADE,
  autor_id uuid NOT NULL REFERENCES public.perfiles (id) ON DELETE RESTRICT,
  titulo text NOT NULL CHECK (char_length(trim(titulo)) BETWEEN 1 AND 140),
  slug text NOT NULL CHECK (char_length(trim(slug)) BETWEEN 1 AND 160),
  resumen text NULL CHECK (resumen IS NULL OR char_length(trim(resumen)) <= 400),
  portada_recurso_id uuid NULL REFERENCES public.recursos_multimedia (id) ON DELETE SET NULL,
  tema_id text NOT NULL DEFAULT 'romantico' CHECK (tema_id IN ('romantico', 'divertido', 'arcade')),
  estado public.estado_cuento NOT NULL DEFAULT 'borrador',
  publicado_en timestamptz NULL,
  creado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  eliminado_en timestamptz NULL
);

CREATE UNIQUE INDEX uq_cuentos_relacion_slug
  ON public.cuentos (relacion_id, slug)
  WHERE eliminado_en IS NULL;

CREATE INDEX idx_cuentos_relacion_activos
  ON public.cuentos (relacion_id, actualizado_en DESC)
  WHERE eliminado_en IS NULL;

CREATE TABLE public.capitulos_cuento (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cuento_id uuid NOT NULL REFERENCES public.cuentos (id) ON DELETE CASCADE,
  posicion integer NOT NULL CHECK (posicion >= 1),
  titulo text NOT NULL CHECK (char_length(trim(titulo)) BETWEEN 1 AND 140),
  bloques jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(bloques) = 'array'),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_capitulos_cuento_posicion UNIQUE (cuento_id, posicion)
);

CREATE INDEX idx_capitulos_cuento_orden
  ON public.capitulos_cuento (cuento_id, posicion ASC);

-- Verifica si el usuario autenticado puede leer un cuento (publicado en su relacion o borrador propio).
CREATE OR REPLACE FUNCTION public.puede_leer_cuento(p_cuento_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.cuentos AS c
    WHERE c.id = p_cuento_id
      AND c.eliminado_en IS NULL
      AND public.es_miembro(c.relacion_id)
      AND (c.estado = 'publicado' OR c.autor_id = auth.uid())
  );
$$;

REVOKE ALL ON FUNCTION public.puede_leer_cuento(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.puede_leer_cuento(uuid) TO authenticated;

-- Verifica si el usuario autenticado es autor del cuento indicado.
CREATE OR REPLACE FUNCTION public.es_autor_cuento(p_cuento_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.cuentos AS c
    WHERE c.id = p_cuento_id
      AND c.eliminado_en IS NULL
      AND c.autor_id = auth.uid()
      AND public.es_miembro(c.relacion_id)
  );
$$;

REVOKE ALL ON FUNCTION public.es_autor_cuento(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.es_autor_cuento(uuid) TO authenticated;

-- RLS obligatoria en las tres tablas.
ALTER TABLE public.recursos_multimedia ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cuentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capitulos_cuento ENABLE ROW LEVEL SECURITY;

-- Politicas RLS para public.recursos_multimedia
CREATE POLICY "miembros_leen_recursos_de_su_relacion"
  ON public.recursos_multimedia
  FOR SELECT
  TO authenticated
  USING (public.es_miembro(relacion_id) AND eliminado_en IS NULL);

CREATE POLICY "miembros_suben_recursos_a_su_relacion"
  ON public.recursos_multimedia
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.es_miembro(relacion_id)
    AND propietario_id = auth.uid()
  );

CREATE POLICY "propietario_actualiza_sus_recursos"
  ON public.recursos_multimedia
  FOR UPDATE
  TO authenticated
  USING (public.es_miembro(relacion_id) AND propietario_id = auth.uid())
  WITH CHECK (public.es_miembro(relacion_id) AND propietario_id = auth.uid());

-- Politicas RLS para public.cuentos (borradores estrictamente privados para su autor)
CREATE POLICY "participantes_leen_cuentos_visibles"
  ON public.cuentos
  FOR SELECT
  TO authenticated
  USING (
    public.es_miembro(relacion_id)
    AND eliminado_en IS NULL
    AND (estado = 'publicado' OR autor_id = auth.uid())
  );

CREATE POLICY "miembro_crea_cuentos_en_su_relacion"
  ON public.cuentos
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.es_miembro(relacion_id)
    AND autor_id = auth.uid()
  );

CREATE POLICY "autor_actualiza_su_cuento"
  ON public.cuentos
  FOR UPDATE
  TO authenticated
  USING (public.es_miembro(relacion_id) AND autor_id = auth.uid())
  WITH CHECK (public.es_miembro(relacion_id) AND autor_id = auth.uid());

-- Politicas RLS para public.capitulos_cuento
CREATE POLICY "participantes_leen_capitulos_de_cuentos_visibles"
  ON public.capitulos_cuento
  FOR SELECT
  TO authenticated
  USING (public.puede_leer_cuento(cuento_id));

CREATE POLICY "autor_crea_capitulos_de_su_cuento"
  ON public.capitulos_cuento
  FOR INSERT
  TO authenticated
  WITH CHECK (public.es_autor_cuento(cuento_id));

CREATE POLICY "autor_actualiza_capitulos_de_su_cuento"
  ON public.capitulos_cuento
  FOR UPDATE
  TO authenticated
  USING (public.es_autor_cuento(cuento_id))
  WITH CHECK (public.es_autor_cuento(cuento_id));

CREATE POLICY "autor_elimina_capitulos_de_su_cuento"
  ON public.capitulos_cuento
  FOR DELETE
  TO authenticated
  USING (public.es_autor_cuento(cuento_id));

-- RPC atomica para publicar un cuento (solo el autor, requiere al menos 1 capitulo).
CREATE OR REPLACE FUNCTION public.publicar_cuento(p_cuento_id uuid)
RETURNS public.cuentos
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_usuario_id uuid := auth.uid();
  v_tiene_capitulos boolean;
  v_resultado public.cuentos;
BEGIN
  IF v_usuario_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesion para publicar un cuento.'
      USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.capitulos_cuento AS cap
    WHERE cap.cuento_id = p_cuento_id
  )
  INTO v_tiene_capitulos;

  IF NOT v_tiene_capitulos THEN
    RAISE EXCEPTION 'Agrega al menos un capitulo antes de publicar el cuento.'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.cuentos AS c
  SET
    estado = 'publicado',
    publicado_en = COALESCE(c.publicado_en, now()),
    actualizado_en = now()
  WHERE c.id = p_cuento_id
    AND c.autor_id = v_usuario_id
    AND c.eliminado_en IS NULL
    AND public.es_miembro(c.relacion_id)
  RETURNING c.*
  INTO v_resultado;

  IF v_resultado.id IS NULL THEN
    RAISE EXCEPTION 'No tienes permiso para publicar este cuento o no existe.'
      USING ERRCODE = '42501';
  END IF;

  RETURN v_resultado;
END;
$$;

REVOKE ALL ON FUNCTION public.publicar_cuento(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.publicar_cuento(uuid) TO authenticated;

-- Bucket privado de Storage para fotos y modelos 3D (ruta: <relacion_id>/<recurso_id>/...)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'medios',
  'medios',
  false,
  15728640,
  ARRAY['image/webp', 'image/avif', 'image/jpeg', 'image/png', 'model/gltf-binary']
)
ON CONFLICT (id) DO NOTHING;

-- Politicas de Storage por prefijo <relacion_id>/...
CREATE POLICY "miembros_leen_medios_de_su_relacion"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'medios'
    AND split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    AND public.es_miembro(split_part(name, '/', 1)::uuid)
  );

CREATE POLICY "miembros_suben_medios_a_su_relacion"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'medios'
    AND split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    AND public.es_miembro(split_part(name, '/', 1)::uuid)
  );

CREATE POLICY "miembros_eliminan_medios_de_su_relacion"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'medios'
    AND split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    AND public.es_miembro(split_part(name, '/', 1)::uuid)
  );

-- Habilita Realtime (Postgres Changes) para cuentos y capitulos_cuento.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'cuentos'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.cuentos;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'capitulos_cuento'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.capitulos_cuento;
    END IF;
  END IF;
END $$;
