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

INSERT INTO public.perfiles (id, relacion_id, nombre_visible, zona_horaria, fecha_nacimiento)
VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', '11111111-1111-4111-8111-111111111111', 'Él (Prueba)', 'America/La_Paz', '1999-05-18'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', '11111111-1111-4111-8111-111111111111', 'Ayde (Prueba)', 'America/La_Paz', '2000-09-24')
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

-- Cuento ilustrado de ejemplo para desarrollo local.
INSERT INTO public.cuentos (
  id,
  relacion_id,
  autor_id,
  titulo,
  slug,
  resumen,
  tema_id,
  estado,
  publicado_en
)
VALUES (
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
  '11111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'Nuestra Historia',
  'nuestra-historia',
  'Tres capítulos breves sobre cómo empezó nuestro rincón favorito.',
  'romantico',
  'publicado',
  now() - interval '2 days'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.capitulos_cuento (id, cuento_id, posicion, titulo, bloques)
VALUES
  (
    'cccccccc-cccc-4ccc-8ccc-cccccccccc11',
    'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
    1,
    'Capítulo 1: El comienzo',
    '[
      {"tipo":"texto","markdown":"Había una vez un día común que decidió quedarse para siempre en la memoria. Bastó una conversación sin prisa para entender que el tiempo corría distinto cuando estábamos juntos."},
      {"tipo":"cita","texto":"Hay personas que no llegan a llenar un espacio, sino a convertirlo en hogar."},
      {"tipo":"separador"}
    ]'::jsonb
  ),
  (
    'cccccccc-cccc-4ccc-8ccc-cccccccccc12',
    'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
    2,
    'Capítulo 2: Primer café',
    '[
      {"tipo":"texto","markdown":"Afuera caía la tarde y adentro el café se enfriaba porque ninguno quería interrumpir las risas. Ahí empezó nuestra costumbre de guardar cada pequeño detalle."},
      {"tipo":"efecto","nombre":"petalos"}
    ]'::jsonb
  ),
  (
    'cccccccc-cccc-4ccc-8ccc-cccccccccc13',
    'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
    3,
    'Capítulo 3: El campo de tulipanes',
    '[
      {"tipo":"texto","markdown":"Bajo el cielo dorado de la tarde, un campo de flores donde el tiempo se detuvo por un instante. Cada paso juntos se sintió como una promesa tranquila y luminosa."},
      {"tipo":"cita","texto":"Si pudiera elegir otra vez, volvería a caminar este mismo sendero contigo."},
      {"tipo":"escena3d","escenaId":"tulipanes"}
    ]'::jsonb
  )
ON CONFLICT (id) DO NOTHING;

-- Eventos compartidos de ejemplo para desarrollo local.
INSERT INTO public.eventos_calendario (
  id,
  relacion_id,
  creado_por,
  titulo,
  descripcion,
  todo_el_dia,
  fecha,
  inicia_en,
  termina_en,
  zona_horaria,
  rrule,
  minutos_recordatorio,
  proximo_recordatorio_en,
  estado_recordatorio,
  categoria
)
VALUES
  (
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'Cena Romántica',
    'Velas, música tranquila y nuestro postre favorito.',
    false,
    NULL,
    '2026-12-20T00:00:00Z',
    '2026-12-20T02:00:00Z',
    'America/La_Paz',
    NULL,
    60,
    '2026-12-19T23:00:00Z',
    'pendiente',
    'cita'
  ),
  (
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd2',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
    'Escapada de fin de semana',
    'Cámara lista, abrigos suaves y café para el camino.',
    false,
    NULL,
    '2026-12-26T14:00:00Z',
    '2026-12-27T22:00:00Z',
    'America/La_Paz',
    NULL,
    120,
    '2026-12-26T12:00:00Z',
    'pendiente',
    'viaje'
  ),
  (
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd3',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'Noche de cine en casa',
    'Manta, palomitas y película elegida entre los dos.',
    false,
    NULL,
    '2026-12-28T01:00:00Z',
    '2026-12-28T03:00:00Z',
    'America/La_Paz',
    'FREQ=WEEKLY;INTERVAL=2',
    30,
    '2026-12-28T00:30:00Z',
    'pendiente',
    'especial'
  ),
  (
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd4',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'Nuestro aniversario',
    'Celebrando cada año caminando juntos.',
    true,
    '2025-02-14',
    NULL,
    NULL,
    'America/La_Paz',
    'FREQ=YEARLY;INTERVAL=1',
    1440,
    '2027-02-13T13:00:00Z',
    'pendiente',
    'aniversario'
  )
ON CONFLICT (id) DO NOTHING;
