BEGIN;

SELECT plan(8);

-- Datos aislados con UUIDs exclusivos de esta prueba (sin colision con seed.sql)
INSERT INTO auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
VALUES
  ('99999999-9999-4999-8999-999999999901', 'pgtap1@prueba.ayde', 'authenticated', 'authenticated', '', now(), '{}', '{}', now(), now()),
  ('99999999-9999-4999-8999-999999999902', 'pgtap2@prueba.ayde', 'authenticated', 'authenticated', '', now(), '{}', '{}', now(), now()),
  ('99999999-9999-4999-8999-999999999903', 'pgtap3@prueba.ayde', 'authenticated', 'authenticated', '', now(), '{}', '{}', now(), now());

INSERT INTO public.relaciones (id, fecha_inicio, modo_conteo)
VALUES
  ('88888888-8888-4888-8888-888888888801', '2025-02-14', 'dia_1'),
  ('88888888-8888-4888-8888-888888888802', '2024-01-01', 'dia_0');

INSERT INTO public.perfiles (id, relacion_id, nombre_visible, zona_horaria)
VALUES
  ('99999999-9999-4999-8999-999999999901', '88888888-8888-4888-8888-888888888801', 'Miembro Uno', 'America/La_Paz'),
  ('99999999-9999-4999-8999-999999999902', '88888888-8888-4888-8888-888888888801', 'Miembro Dos', 'America/La_Paz'),
  ('99999999-9999-4999-8999-999999999903', '88888888-8888-4888-8888-888888888802', 'Usuario Ajeno', 'UTC');

-- 1 y 2. RLS activa en relaciones y perfiles
SELECT is(
  (SELECT relrowsecurity FROM pg_class WHERE relname = 'relaciones' AND relnamespace = 'public'::regnamespace),
  true,
  'RLS debe estar habilitada en public.relaciones'
);

SELECT is(
  (SELECT relrowsecurity FROM pg_class WHERE relname = 'perfiles' AND relnamespace = 'public'::regnamespace),
  true,
  'RLS debe estar habilitada en public.perfiles'
);

-- 3 y 4. Miembro 1 solo lee su relacion y los 2 perfiles de su relacion
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '99999999-9999-4999-8999-999999999901', true);

SELECT is(
  (SELECT count(*)::int FROM public.relaciones),
  1,
  'Miembro 1 debe ver exactamente su relacion'
);

SELECT is(
  (SELECT count(*)::int FROM public.perfiles),
  2,
  'Miembro 1 debe ver solo los 2 perfiles de su relacion'
);

-- 5. Miembro 1 puede actualizar su propio perfil
UPDATE public.perfiles
SET nombre_visible = 'Miembro Uno Actualizado'
WHERE id = '99999999-9999-4999-8999-999999999901';

SELECT is(
  (SELECT nombre_visible FROM public.perfiles WHERE id = '99999999-9999-4999-8999-999999999901'),
  'Miembro Uno Actualizado',
  'Miembro 1 debe poder actualizar su propio perfil'
);

-- 6. Miembro 1 NO puede modificar el perfil de Miembro 2
UPDATE public.perfiles
SET nombre_visible = 'Intento No Permitido'
WHERE id = '99999999-9999-4999-8999-999999999902';

SELECT is(
  (SELECT nombre_visible FROM public.perfiles WHERE id = '99999999-9999-4999-8999-999999999902'),
  'Miembro Dos',
  'Miembro 1 no debe poder modificar el perfil de su pareja'
);

-- 7. Usuario ajeno NO puede leer la relacion de Miembro 1 y 2
SELECT set_config('request.jwt.claim.sub', '99999999-9999-4999-8999-999999999903', true);

SELECT is(
  (SELECT count(*)::int FROM public.relaciones WHERE id = '88888888-8888-4888-8888-888888888801'),
  0,
  'Un usuario ajeno no debe poder leer la relacion de otra pareja'
);

-- 8. Rol anonimo NO puede leer relaciones ni perfiles
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub', '', true);

SELECT is(
  (SELECT count(*)::int FROM public.relaciones) + (SELECT count(*)::int FROM public.perfiles),
  0,
  'El rol anonimo no debe leer ninguna fila en relaciones ni perfiles'
);

SELECT * FROM finish();

ROLLBACK;
