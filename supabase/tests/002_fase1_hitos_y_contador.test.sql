BEGIN;

SELECT plan(9);

-- Datos aislados con UUIDs propios (sin colision con seed.sql ni con 001)
INSERT INTO auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
VALUES
  ('77777777-7777-4777-8777-777777777701', 'hitos1@prueba.ayde', 'authenticated', 'authenticated', '', now(), '{}', '{}', now(), now()),
  ('77777777-7777-4777-8777-777777777702', 'hitos2@prueba.ayde', 'authenticated', 'authenticated', '', now(), '{}', '{}', now(), now()),
  ('77777777-7777-4777-8777-777777777703', 'hitos3@prueba.ayde', 'authenticated', 'authenticated', '', now(), '{}', '{}', now(), now());

INSERT INTO public.relaciones (id, fecha_inicio, modo_conteo)
VALUES
  ('66666666-6666-4666-8666-666666666601', '2025-02-14', 'dia_1'),
  ('66666666-6666-4666-8666-666666666602', '2024-01-01', 'dia_0');

INSERT INTO public.perfiles (id, relacion_id, nombre_visible, zona_horaria)
VALUES
  ('77777777-7777-4777-8777-777777777701', '66666666-6666-4666-8666-666666666601', 'Miembro Uno', 'America/La_Paz'),
  ('77777777-7777-4777-8777-777777777702', '66666666-6666-4666-8666-666666666601', 'Miembro Dos', 'America/La_Paz'),
  ('77777777-7777-4777-8777-777777777703', '66666666-6666-4666-8666-666666666602', 'Usuario Ajeno', 'UTC');

-- 1. RLS activa en public.hitos
SELECT is(
  (SELECT relrowsecurity FROM pg_class WHERE relname = 'hitos' AND relnamespace = 'public'::regnamespace),
  true,
  'RLS debe estar habilitada en public.hitos'
);

-- 2. verificar_hitos desbloquea 5 hitos automaticos al 2025-07-01 (dias_100 + mes_1..mes_4)
SELECT public.verificar_hitos('2025-07-01'::date);

SELECT is(
  (SELECT count(*)::int FROM public.hitos WHERE relacion_id = '66666666-6666-4666-8666-666666666601'),
  5,
  'Debe crear exactamente 5 hitos automaticos (100 dias + 4 mesiversarios)'
);

-- 3. Idempotencia: ejecutarlo otra vez para la misma fecha no duplica nada
SELECT is(
  public.verificar_hitos('2025-07-01'::date),
  0,
  'verificar_hitos debe ser idempotente y devolver 0 en una segunda ejecucion'
);

-- 4. Miembro 1 consulta obtener_contador() con su zona horaria
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '77777777-7777-4777-8777-777777777701', true);

SELECT is(
  (public.obtener_contador('America/La_Paz') ->> 'relacion_id'),
  '66666666-6666-4666-8666-666666666601',
  'obtener_contador debe devolver el resumen de la relacion del usuario autenticado'
);

-- 5 y 6. Miembro 1 crea un hito personalizado y ve los 6 hitos de su relacion
INSERT INTO public.hitos (relacion_id, tipo, titulo, descripcion, fecha_objetivo, icono)
VALUES (
  '66666666-6666-4666-8666-666666666601',
  'personalizado',
  'Nuestro primer viaje',
  'Un fin de semana inolvidable juntos.',
  '2025-05-20',
  'brujula'
);

SELECT is(
  (SELECT count(*)::int FROM public.hitos WHERE relacion_id = '66666666-6666-4666-8666-666666666601'),
  6,
  'Miembro 1 debe ver los 5 hitos automaticos mas su hito personalizado'
);

SELECT is(
  (SELECT count(*)::int FROM public.hitos WHERE relacion_id = '66666666-6666-4666-8666-666666666602'),
  0,
  'Miembro 1 no debe ver hitos de otra relacion'
);

-- 7. Un usuario no puede insertar un hito automatico directamente desde el cliente
SELECT throws_ok(
  $sql$
    INSERT INTO public.hitos (relacion_id, tipo, titulo)
    VALUES ('66666666-6666-4666-8666-666666666601', 'automatico', 'Intento no permitido')
  $sql$,
  '42501',
  NULL,
  'RLS debe bloquear inserciones directas de hitos automaticos desde el cliente'
);

-- 8. Usuario ajeno no ve ningun hito de la pareja 1
SELECT set_config('request.jwt.claim.sub', '77777777-7777-4777-8777-777777777703', true);

SELECT is(
  (SELECT count(*)::int FROM public.hitos WHERE relacion_id = '66666666-6666-4666-8666-666666666601'),
  0,
  'Un usuario ajeno no debe leer hitos de otra pareja'
);

-- 9. Rol anonimo no puede leer ningun hito
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub', '', true);

SELECT is(
  (SELECT count(*)::int FROM public.hitos),
  0,
  'El rol anonimo no debe leer ninguna fila en public.hitos'
);

SELECT * FROM finish();

ROLLBACK;
