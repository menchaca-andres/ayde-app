BEGIN;

SELECT plan(10);

-- Fixture aislado para Fase 4 (calendario compartido y recordatorios push)
INSERT INTO auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
VALUES
  ('44444444-4444-4444-8444-444444444401', 'authenticated', 'authenticated', 'cal-el@prueba.ayde', crypt('clave', gen_salt('bf')), now(), '{}'::jsonb, '{}'::jsonb),
  ('44444444-4444-4444-8444-444444444402', 'authenticated', 'authenticated', 'cal-ella@prueba.ayde', crypt('clave', gen_salt('bf')), now(), '{}'::jsonb, '{}'::jsonb),
  ('44444444-4444-4444-8444-444444444403', 'authenticated', 'authenticated', 'cal-externo@prueba.ayde', crypt('clave', gen_salt('bf')), now(), '{}'::jsonb, '{}'::jsonb)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.relaciones (id, fecha_inicio, modo_conteo)
VALUES
  ('44444444-4444-4444-8444-000000000001', '2025-02-14', 'dia_1'),
  ('44444444-4444-4444-8444-000000000002', '2024-06-01', 'dia_1')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.perfiles (id, relacion_id, nombre_visible, zona_horaria)
VALUES
  ('44444444-4444-4444-8444-444444444401', '44444444-4444-4444-8444-000000000001', 'El Cal', 'America/La_Paz'),
  ('44444444-4444-4444-8444-444444444402', '44444444-4444-4444-8444-000000000001', 'Ella Cal', 'America/La_Paz'),
  ('44444444-4444-4444-8444-444444444403', '44444444-4444-4444-8444-000000000002', 'Externo Cal', 'UTC')
ON CONFLICT (id) DO NOTHING;

-- 1. Miembro 1 crea un evento con hora y recordatorio vencido, y un evento de dia completo
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444401', true);

INSERT INTO public.eventos_calendario (
  id,
  relacion_id,
  creado_por,
  titulo,
  descripcion,
  todo_el_dia,
  inicia_en,
  termina_en,
  zona_horaria,
  rrule,
  minutos_recordatorio,
  proximo_recordatorio_en,
  estado_recordatorio,
  categoria
)
VALUES (
  '44444444-4444-4444-8444-111111111101',
  '44444444-4444-4444-8444-000000000001',
  '44444444-4444-4444-8444-444444444401',
  'Cena romantica',
  'Mesa junto a la ventana',
  false,
  now() + interval '30 minutes',
  now() + interval '2 hours',
  'America/La_Paz',
  'FREQ=MONTHLY;INTERVAL=1',
  30,
  now() - interval '1 minute',
  'pendiente',
  'cita'
);

INSERT INTO public.eventos_calendario (
  id,
  relacion_id,
  creado_por,
  titulo,
  todo_el_dia,
  fecha,
  zona_horaria,
  categoria
)
VALUES (
  '44444444-4444-4444-8444-111111111102',
  '44444444-4444-4444-8444-000000000001',
  '44444444-4444-4444-8444-444444444401',
  'Nuestro aniversario',
  true,
  '2027-02-14',
  'America/La_Paz',
  'aniversario'
);

SELECT is(
  (SELECT count(*)::int FROM public.eventos_calendario WHERE relacion_id = '44444444-4444-4444-8444-000000000001'),
  2,
  'El creador puede consultar los eventos de su relacion'
);

-- 2. Restriccion de integridad: evento todo_el_dia sin fecha debe fallar
SELECT throws_ok(
  $$
    INSERT INTO public.eventos_calendario (relacion_id, creado_por, titulo, todo_el_dia, fecha)
    VALUES ('44444444-4444-4444-8444-000000000001', '44444444-4444-4444-8444-444444444401', 'Invalido', true, NULL)
  $$,
  '23514',
  NULL,
  'Rechaza eventos de dia completo sin fecha pura'
);

-- 3. Su pareja ve y puede actualizar eventos compartidos
SELECT set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444402', true);

SELECT is(
  (SELECT count(*)::int FROM public.eventos_calendario WHERE relacion_id = '44444444-4444-4444-8444-000000000001'),
  2,
  'La pareja puede ver todos los eventos compartidos de la relacion'
);

UPDATE public.eventos_calendario
SET descripcion = 'Confirmado con postre de tulipan'
WHERE id = '44444444-4444-4444-8444-111111111101';

SELECT is(
  (SELECT descripcion FROM public.eventos_calendario WHERE id = '44444444-4444-4444-8444-111111111101'),
  'Confirmado con postre de tulipan',
  'La pareja puede editar un evento compartido de la relacion'
);

-- 4. Un usuario autenticado NO puede invocar reclamar_recordatorios_calendario
SELECT throws_ok(
  $$ SELECT * FROM public.reclamar_recordatorios_calendario(10, 5) $$,
  '42501',
  NULL,
  'authenticated no tiene permisos sobre reclamar_recordatorios_calendario'
);

-- 5. Un tercero de otra relacion no ve ni puede insertar eventos ajenos
SELECT set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444403', true);

SELECT is(
  (SELECT count(*)::int FROM public.eventos_calendario WHERE relacion_id = '44444444-4444-4444-8444-000000000001'),
  0,
  'Un usuario externo no puede ver eventos de otra relacion'
);

SELECT throws_ok(
  $$
    INSERT INTO public.eventos_calendario (relacion_id, creado_por, titulo, todo_el_dia, fecha)
    VALUES ('44444444-4444-4444-8444-000000000001', '44444444-4444-4444-8444-444444444403', 'Intruso', true, '2026-12-20')
  $$,
  '42501',
  NULL,
  'Un usuario externo no puede insertar eventos en otra relacion'
);

-- 6. service_role reclama atomicamente el recordatorio vencido una sola vez
RESET ROLE;
SET LOCAL ROLE service_role;

SELECT is(
  (SELECT count(*)::int FROM public.reclamar_recordatorios_calendario(10, 5) WHERE id = '44444444-4444-4444-8444-111111111101'),
  1,
  'service_role reclama el recordatorio vencido atomicamente'
);

SELECT is(
  (SELECT estado_recordatorio::text || ':' || intentos_recordatorio::text
   FROM public.eventos_calendario
   WHERE id = '44444444-4444-4444-8444-111111111101'),
  'enviando:1',
  'Reclamar marca el recordatorio en enviando e incrementa intentos_recordatorio'
);

SELECT is(
  (SELECT count(*)::int FROM public.reclamar_recordatorios_calendario(10, 5) WHERE id = '44444444-4444-4444-8444-111111111101'),
  0,
  'Una segunda llamada inmediata no vuelve a reclamar el mismo recordatorio'
);

SELECT * FROM finish();
ROLLBACK;
