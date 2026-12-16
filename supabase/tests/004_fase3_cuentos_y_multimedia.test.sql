BEGIN;

SELECT plan(11);

-- Datos aislados con UUIDs propios (sin colision con seed.sql, 001, 002 ni 003)
INSERT INTO auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
VALUES
  ('33333333-3333-4333-8333-333333333301', 'cuento1@prueba.ayde', 'authenticated', 'authenticated', '', now(), '{}', '{}', now(), now()),
  ('33333333-3333-4333-8333-333333333302', 'cuento2@prueba.ayde', 'authenticated', 'authenticated', '', now(), '{}', '{}', now(), now()),
  ('33333333-3333-4333-8333-333333333303', 'cuento3@prueba.ayde', 'authenticated', 'authenticated', '', now(), '{}', '{}', now(), now());

INSERT INTO public.relaciones (id, fecha_inicio, modo_conteo)
VALUES
  ('22222222-2222-4222-8222-222222222201', '2025-02-14', 'dia_1'),
  ('22222222-2222-4222-8222-222222222202', '2024-03-01', 'dia_1');

INSERT INTO public.perfiles (id, relacion_id, nombre_visible, zona_horaria)
VALUES
  ('33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222201', 'Autor', 'America/La_Paz'),
  ('33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222201', 'Lectora', 'America/La_Paz'),
  ('33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222202', 'Ajeno', 'UTC');

-- 1, 2 y 3. RLS activa en las tres tablas nuevas
SELECT is(
  (SELECT relrowsecurity FROM pg_class WHERE relname = 'recursos_multimedia' AND relnamespace = 'public'::regnamespace),
  true,
  'RLS debe estar habilitada en public.recursos_multimedia'
);

SELECT is(
  (SELECT relrowsecurity FROM pg_class WHERE relname = 'cuentos' AND relnamespace = 'public'::regnamespace),
  true,
  'RLS debe estar habilitada en public.cuentos'
);

SELECT is(
  (SELECT relrowsecurity FROM pg_class WHERE relname = 'capitulos_cuento' AND relnamespace = 'public'::regnamespace),
  true,
  'RLS debe estar habilitada en public.capitulos_cuento'
);

-- 4. Bucket privado medios existe con public = false
SELECT is(
  (SELECT public FROM storage.buckets WHERE id = 'medios'),
  false,
  'El bucket medios debe ser estrictamente privado'
);

-- 5. Autor crea un recurso multimedia y un cuento en borrador
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333301', true);

INSERT INTO public.recursos_multimedia (id, relacion_id, propietario_id, tipo, ruta_almacenamiento, mime, ancho, alto, variantes)
VALUES (
  '22222222-2222-4222-8222-222222222211',
  '22222222-2222-4222-8222-222222222201',
  '33333333-3333-4333-8333-333333333301',
  'imagen',
  '22222222-2222-4222-8222-222222222201/22222222-2222-4222-8222-222222222211/1280.webp',
  'image/webp',
  1280,
  720,
  '[{"ancho":640,"ruta":"22222222-2222-4222-8222-222222222201/22222222-2222-4222-8222-222222222211/640.webp"}]'::jsonb
);

INSERT INTO public.cuentos (id, relacion_id, autor_id, titulo, slug, resumen, portada_recurso_id, estado)
VALUES (
  '22222222-2222-4222-8222-222222222221',
  '22222222-2222-4222-8222-222222222201',
  '33333333-3333-4333-8333-333333333301',
  'El campo de tulipanes',
  'el-campo-de-tulipanes-prueba',
  'Una tarde inolvidable.',
  '22222222-2222-4222-8222-222222222211',
  'borrador'
);

-- 5. No se puede publicar un cuento sin capitulos
SELECT throws_ok(
  $sql$ SELECT public.publicar_cuento('22222222-2222-4222-8222-222222222221'::uuid) $sql$,
  '22023',
  NULL,
  'publicar_cuento debe exigir al menos un capitulo'
);

INSERT INTO public.capitulos_cuento (cuento_id, posicion, titulo, bloques)
VALUES (
  '22222222-2222-4222-8222-222222222221',
  1,
  'Capitulo 1: El comienzo',
  '[{"tipo":"texto","markdown":"Habia una vez bajo el cielo dorado..."}]'::jsonb
);

-- 6 y 7. Lectora NO ve el borrador de su pareja ni sus capitulos antes de publicarse
SELECT set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333302', true);

SELECT is(
  (SELECT count(*)::int FROM public.cuentos WHERE id = '22222222-2222-4222-8222-222222222221'),
  0,
  'La pareja no debe ver un cuento mientras siga en borrador'
);

SELECT is(
  (SELECT count(*)::int FROM public.capitulos_cuento WHERE cuento_id = '22222222-2222-4222-8222-222222222221'),
  0,
  'La pareja no debe leer capitulos de un cuento en borrador'
);

-- 8. Autor publica el cuento con publicar_cuento()
SELECT set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333301', true);

SELECT is(
  (public.publicar_cuento('22222222-2222-4222-8222-222222222221'::uuid)).estado,
  'publicado'::public.estado_cuento,
  'publicar_cuento debe cambiar el estado del cuento a publicado'
);

-- 9 y 10. Ahora Lectora SI puede leer el cuento publicado y su capitulo
SELECT set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333302', true);

SELECT is(
  (SELECT count(*)::int FROM public.cuentos WHERE id = '22222222-2222-4222-8222-222222222221'),
  1,
  'La pareja debe ver el cuento una vez publicado'
);

SELECT is(
  (SELECT count(*)::int FROM public.capitulos_cuento WHERE cuento_id = '22222222-2222-4222-8222-222222222221'),
  1,
  'La pareja debe poder leer los capitulos de un cuento publicado'
);

-- 11. Usuario ajeno no ve nada de la relacion 1
SELECT set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333303', true);

SELECT is(
  (SELECT count(*)::int FROM public.cuentos WHERE id = '22222222-2222-4222-8222-222222222221'),
  0,
  'Un usuario ajeno nunca debe leer cuentos de otra relacion'
);

SELECT * FROM finish();

ROLLBACK;
