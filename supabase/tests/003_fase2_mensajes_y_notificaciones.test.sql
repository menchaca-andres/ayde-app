BEGIN;

SELECT plan(14);

-- Datos aislados con UUIDs propios (sin colision con seed.sql, 001 ni 002)
INSERT INTO auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
VALUES
  ('55555555-5555-4555-8555-555555555501', 'msg1@prueba.ayde', 'authenticated', 'authenticated', '', now(), '{}', '{}', now(), now()),
  ('55555555-5555-4555-8555-555555555502', 'msg2@prueba.ayde', 'authenticated', 'authenticated', '', now(), '{}', '{}', now(), now()),
  ('55555555-5555-4555-8555-555555555503', 'msg3@prueba.ayde', 'authenticated', 'authenticated', '', now(), '{}', '{}', now(), now());

INSERT INTO public.relaciones (id, fecha_inicio, modo_conteo)
VALUES
  ('44444444-4444-4444-8444-444444444401', '2025-02-14', 'dia_1'),
  ('44444444-4444-4444-8444-444444444402', '2024-06-01', 'dia_1');

INSERT INTO public.perfiles (id, relacion_id, nombre_visible, zona_horaria)
VALUES
  ('55555555-5555-4555-8555-555555555501', '44444444-4444-4444-8444-444444444401', 'Remitente', 'America/La_Paz'),
  ('55555555-5555-4555-8555-555555555502', '44444444-4444-4444-8444-444444444401', 'Destinataria', 'America/La_Paz'),
  ('55555555-5555-4555-8555-555555555503', '44444444-4444-4444-8444-444444444402', 'Ajeno', 'UTC');

-- 1, 2 y 3. RLS activa en las tres tablas nuevas
SELECT is(
  (SELECT relrowsecurity FROM pg_class WHERE relname = 'mensajes' AND relnamespace = 'public'::regnamespace),
  true,
  'RLS debe estar habilitada en public.mensajes'
);

SELECT is(
  (SELECT relrowsecurity FROM pg_class WHERE relname = 'suscripciones_push' AND relnamespace = 'public'::regnamespace),
  true,
  'RLS debe estar habilitada en public.suscripciones_push'
);

SELECT is(
  (SELECT relrowsecurity FROM pg_class WHERE relname = 'registro_notificaciones' AND relnamespace = 'public'::regnamespace),
  true,
  'RLS debe estar habilitada en public.registro_notificaciones'
);

-- 4 y 5. Remitente programa un mensajito instantaneo y uno futuro (sorpresa) usando RPC
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555501', true);

SELECT is(
  (public.programar_mensaje('Te quiero mucho', 'instantaneo', NULL, true, NULL, 'Para ti')).destinatario_id,
  '55555555-5555-4555-8555-555555555502'::uuid,
  'programar_mensaje debe resolver automaticamente a la pareja destinataria'
);

SELECT is(
  (public.programar_mensaje('Sorpresa de manana', 'programado', now() + interval '1 day', false, NULL, NULL)).estado,
  'programado'::public.estado_mensaje,
  'Un mensajito futuro debe quedar en estado programado'
);

-- 6. Remitente ve ambos mensajes (el instantaneo y el futuro programado)
SELECT is(
  (SELECT count(*)::int FROM public.mensajes WHERE relacion_id = '44444444-4444-4444-8444-444444444401'),
  2,
  'El remitente debe ver tanto su mensajito instantaneo como el programado a futuro'
);

-- 7. Destinataria solo ve el instantaneo; el futuro sigue oculto hasta su hora o envio
SELECT set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555502', true);

SELECT is(
  (SELECT count(*)::int FROM public.mensajes WHERE relacion_id = '44444444-4444-4444-8444-444444444401'),
  1,
  'La destinataria no debe poder adelantar mensajes programados a futuro'
);

-- 8. Destinataria marca como leido el mensajito instantaneo
SELECT is(
  (public.marcar_mensaje_leido(
    (SELECT id FROM public.mensajes WHERE relacion_id = '44444444-4444-4444-8444-444444444401' LIMIT 1)
  )).estado,
  'leido'::public.estado_mensaje,
  'marcar_mensaje_leido debe cambiar el estado del mensajito a leido'
);

-- 9. Destinataria registra su propia suscripcion push
INSERT INTO public.suscripciones_push (usuario_id, endpoint, p256dh, auth, agente_usuario)
VALUES (
  '55555555-5555-4555-8555-555555555502',
  'https://push.ejemplo.ayde/dispositivo-1',
  'clave-publica-p256dh-prueba-123456',
  'clave-auth-prueba-123456',
  'Safari iOS'
);

SELECT is(
  (SELECT count(*)::int FROM public.suscripciones_push WHERE usuario_id = '55555555-5555-4555-8555-555555555502'),
  1,
  'La usuaria debe poder registrar y consultar su propia suscripcion push'
);

-- 10. Remitente NO puede ver la suscripcion push de su pareja (claves privadas por dispositivo)
SELECT set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555501', true);

SELECT is(
  (SELECT count(*)::int FROM public.suscripciones_push WHERE usuario_id = '55555555-5555-4555-8555-555555555502'),
  0,
  'Nadie debe poder leer las suscripciones push de otro usuario'
);

-- 11. Usuario ajeno no ve ningun mensaje de la relacion 1
SELECT set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555503', true);

SELECT is(
  (SELECT count(*)::int FROM public.mensajes WHERE relacion_id = '44444444-4444-4444-8444-444444444401'),
  0,
  'Un usuario ajeno no debe leer mensajes de otra relacion'
);

-- 12. Cliente autenticado NO puede invocar reclamar_mensajes_pendientes (solo servidor)
SELECT throws_ok(
  $sql$ SELECT * FROM public.reclamar_mensajes_pendientes(10, 5) $sql$,
  '42501',
  NULL,
  'Los clientes autenticados no deben poder ejecutar reclamar_mensajes_pendientes'
);

-- 13 y 14. Reclamacion atomica desde el servidor reclama solo los vencidos una vez y no duplica
RESET ROLE;

-- Creamos un mensaje vencido para probar reclamacion atomica limpia
INSERT INTO public.mensajes (relacion_id, remitente_id, destinatario_id, tipo, cuerpo, programado_en, estado)
VALUES (
  '44444444-4444-4444-8444-444444444401',
  '55555555-5555-4555-8555-555555555501',
  '55555555-5555-4555-8555-555555555502',
  'programado',
  'Recordatorio vencido',
  now() - interval '1 minute',
  'programado'
);

SELECT is(
  (SELECT count(*)::int FROM public.reclamar_mensajes_pendientes(10, 5) WHERE relacion_id = '44444444-4444-4444-8444-444444444401'),
  1,
  'reclamar_mensajes_pendientes debe reclamar exactamente el mensaje vencido'
);

SELECT is(
  (SELECT count(*)::int FROM public.reclamar_mensajes_pendientes(10, 5) WHERE relacion_id = '44444444-4444-4444-8444-444444444401'),
  0,
  'Una segunda llamada inmediata no debe reclamar el mismo mensaje dos veces'
);

SELECT * FROM finish();

ROLLBACK;
