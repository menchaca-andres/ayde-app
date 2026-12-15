-- Datos ficticios exclusivos para desarrollo local (NUNCA incluir datos reales).
-- Incluye columnas de texto vacio requeridas por GoTrue para signInWithPassword.

INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  confirmation_token,
  recovery_token,
  email_change,
  email_change_token_new,
  email_change_token_current,
  reauthentication_token,
  phone_change,
  phone_change_token,
  is_sso_user,
  is_anonymous,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
VALUES
  (
    '00000000-0000-0000-0000-000000000000',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'authenticated',
    'authenticated',
    'el@ejemplo.ayde',
    crypt('clave-local-ayde-123', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    false,
    false,
    '{"provider":"email","providers":["email"]}',
    '{}',
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
    'authenticated',
    'authenticated',
    'ella@ejemplo.ayde',
    crypt('clave-local-ayde-123', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    false,
    false,
    '{"provider":"email","providers":["email"]}',
    '{}',
    now(),
    now()
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO auth.identities (
  id,
  user_id,
  provider_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
VALUES
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1","email":"el@ejemplo.ayde","email_verified":true}',
    'email',
    now(),
    now(),
    now()
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa22',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
    '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2","email":"ella@ejemplo.ayde","email_verified":true}',
    'email',
    now(),
    now(),
    now()
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.relaciones (id, fecha_inicio, modo_conteo)
VALUES ('11111111-1111-4111-8111-111111111111', '2025-02-14', 'dia_1')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.perfiles (id, relacion_id, nombre_visible, zona_horaria)
VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', '11111111-1111-4111-8111-111111111111', 'Él (Prueba)', 'America/La_Paz'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', '11111111-1111-4111-8111-111111111111', 'Ayde (Prueba)', 'America/La_Paz')
ON CONFLICT (id) DO NOTHING;

-- Genera automaticamente los hitos de prueba para que el contador tenga contenido desde el primer ingreso.
SELECT public.verificar_hitos();

-- Mensajitos ficticios de ejemplo para desarrollo local.
INSERT INTO public.mensajes (
  id,
  relacion_id,
  remitente_id,
  destinatario_id,
  tipo,
  titulo,
  cuerpo,
  ocultar_vista_previa,
  programado_en,
  estado,
  enviado_en,
  leido_en
)
VALUES
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
    'instantaneo',
    'Buenos días',
    'Que tengas un día precioso hoy. Te pienso en cada pausa.',
    false,
    now() - interval '3 hours',
    'enviado',
    now() - interval '3 hours',
    NULL
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'instantaneo',
    'Nota de ayer',
    'Gracias por construir este rincón tan bonito para nosotros.',
    false,
    now() - interval '1 day',
    'leido',
    now() - interval '1 day',
    now() - interval '22 hours'
  )
ON CONFLICT (id) DO NOTHING;
