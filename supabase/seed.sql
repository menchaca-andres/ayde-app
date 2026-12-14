-- Datos ficticios exclusivos para desarrollo local (NUNCA incluir datos reales).

INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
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
    '{"provider":"email","providers":["email"]}',
    '{}',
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
