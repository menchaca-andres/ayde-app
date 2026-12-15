BEGIN;

SELECT plan(7);

INSERT INTO auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
VALUES
  ('55555555-5555-4555-8555-555555555501', 'authenticated', 'authenticated', 'perf-el@prueba.ayde', crypt('clave', gen_salt('bf')), now(), '{}'::jsonb, '{}'::jsonb),
  ('55555555-5555-4555-8555-555555555502', 'authenticated', 'authenticated', 'perf-ella@prueba.ayde', crypt('clave', gen_salt('bf')), now(), '{}'::jsonb, '{}'::jsonb),
  ('55555555-5555-4555-8555-555555555503', 'authenticated', 'authenticated', 'perf-ext@prueba.ayde', crypt('clave', gen_salt('bf')), now(), '{}'::jsonb, '{}'::jsonb)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.relaciones (id, fecha_inicio, modo_conteo)
VALUES
  ('55555555-5555-4555-8555-000000000001', '2025-02-14', 'dia_1'),
  ('55555555-5555-4555-8555-000000000002', '2024-01-01', 'dia_1')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.perfiles (id, relacion_id, nombre_visible, zona_horaria, fecha_nacimiento)
VALUES
  ('55555555-5555-4555-8555-555555555501', '55555555-5555-4555-8555-000000000001', 'Andres', 'America/La_Paz', '1999-05-18'),
  ('55555555-5555-4555-8555-555555555502', '55555555-5555-4555-8555-000000000001', 'Ayde', 'America/La_Paz', '2000-09-24'),
  ('55555555-5555-4555-8555-555555555503', '55555555-5555-4555-8555-000000000002', 'Externo', 'UTC', '1995-01-10')
ON CONFLICT (id) DO NOTHING;

SET LOCAL ROLE authenticated;

-- 1. Miembro 1 actualiza su propio nombre y fecha de nacimiento
SELECT set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555501', true);

UPDATE public.perfiles
SET nombre_visible = 'Andres M.', fecha_nacimiento = '1999-05-20'
WHERE id = '55555555-5555-4555-8555-555555555501';

SELECT is(
  (SELECT nombre_visible || ':' || fecha_nacimiento::text FROM public.perfiles WHERE id = '55555555-5555-4555-8555-555555555501'),
  'Andres M.:1999-05-20',
  'Un miembro puede actualizar su propio nombre y fecha de nacimiento'
);

-- 2. Miembro 1 NO puede modificar el perfil de su pareja
UPDATE public.perfiles
SET nombre_visible = 'Alterado'
WHERE id = '55555555-5555-4555-8555-555555555502';

SELECT is(
  (SELECT nombre_visible FROM public.perfiles WHERE id = '55555555-5555-4555-8555-555555555502'),
  'Ayde',
  'RLS impide modificar el perfil de la pareja'
);

-- 3. Miembro 1 cambia la fecha de inicio de la relacion via RPC
SELECT is(
  (SELECT (public.actualizar_relacion('2024-11-10', 'dia_0')).fecha_inicio::text),
  '2024-11-10',
  'El primer miembro puede editar la fecha de inicio de la relacion'
);

-- 4. Miembro 2 tambien puede editar la fecha de inicio de la relacion
SELECT set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555502', true);

SELECT is(
  (SELECT (public.actualizar_relacion('2025-02-14', 'dia_1')).fecha_inicio::text),
  '2025-02-14',
  'El segundo miembro tambien puede editar la fecha de inicio de la relacion'
);

-- 5. Miembro 2 ve ambos perfiles con sus fechas de nacimiento
SELECT is(
  (SELECT count(*)::int FROM public.perfiles WHERE relacion_id = '55555555-5555-4555-8555-000000000001'),
  2,
  'Ambos miembros ven los dos perfiles de su relacion'
);

-- 6. Rechaza fecha de nacimiento futura
SELECT throws_ok(
  $$
    UPDATE public.perfiles
    SET fecha_nacimiento = (CURRENT_DATE + 30)
    WHERE id = '55555555-5555-4555-8555-555555555502'
  $$,
  '23514',
  NULL,
  'Rechaza fechas de nacimiento futuras'
);

-- 7. Un tercero no puede ver los perfiles de otra relacion
SELECT set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555503', true);

SELECT is(
  (SELECT count(*)::int FROM public.perfiles WHERE relacion_id = '55555555-5555-4555-8555-000000000001'),
  0,
  'Un usuario externo no puede ver perfiles de otra relacion'
);

SELECT * FROM finish();
ROLLBACK;
