# Plan de arquitectura y desarrollo: AYDE (`ayde-app`)

> Documento vivo · Versión 1.1 · 14 de diciembre de 2026

## Historial de cambios (v1.0 → v1.1)

- **Nombre:** el proyecto se llama **AYDE** (el nombre de ella, con un significado por cada letra) y tiene una pantalla de bienvenida propia.
- **Repositorio:** `ayde-app`, privado, con scope de paquetes `@ayde`.
- **Backend de costo cero:** se reemplazan NestJS, Prisma, `pg-boss` y el hosting de pago por **Supabase** (base de datos, login, tiempo real, almacenamiento, `pg_cron` y Edge Functions).
- **Arquitectura limpia en el cliente:** puertos y adaptadores en Angular para no quedar atados a Supabase.
- **CI/CD, infraestructura, riesgos y roadmap** ajustados a la nueva arquitectura.
- Se agregan límites del plan gratuito, copias de seguridad, ping de actividad y pruebas de seguridad por fila (RLS).

## Índice

1. Contexto y objetivos
2. Alcance
3. Decisiones de arquitectura
4. Vista general del sistema
5. Estructura del monorepo
6. Backend (Supabase)
7. Frontend
8. Sistema de diseño (paleta, tipografía, efectos, gamificación, nombre)
9. Especificación por funcionalidad
10. Cómo crece el sistema
11. Calidad, CI/CD y operación
12. Infraestructura y costos
13. Roadmap por fases
14. Riesgos y mitigaciones
15. Decisiones tomadas y pendientes
16. Anexos (checklist de lanzamiento, recursos, glosario, fuentes consultadas)

---

## 0. Resumen ejecutivo

PWA privada para dos personas, instalable en iOS y Android sin pagar tiendas de apps y **sin costo de infraestructura**. Incluye cuatro módulos (contador de días de la relación, mensajitos con recordatorios de amor, cuentos y calendario compartido), una pantalla de bienvenida con el nombre AYDE y una capa visual fuerte (diseños 3D, manejo de varias imágenes, efectos) con tono **romántico y divertido**.

**Principios rectores**

1. **Modular por funcionalidad:** agregar una función nueva no obliga a tocar las existentes.
2. **Capas limpias:** el dominio no depende de frameworks ni de proveedores (puertos y adaptadores).
3. **Lo visual está aislado:** 3D y efectos viven en una capa propia, con carga diferida y degradación elegante.
4. **Privacidad primero:** son fotos y mensajes íntimos; los datos son privados por diseño (RLS en cada tabla, buckets privados).
5. **Costo cero:** planes gratuitos con sus límites conocidos y mitigados, y una ruta de salida si se quiere pagar después.
6. **Entrega incremental:** cada fase deja algo usable y mostrable.

---

## 1. Contexto y objetivos

### 1.1 Origen de la idea

Proyecto web dedicado a su novia. Se pensó primero en una app nativa, pero implica pagar y hay un problema de plataformas: él usa **iOS** y ella **Android**.

Ideas iniciales:

- Crear **cuentos**.
- Enviar **mensajitos** como recordatorios de que la ama.
- Un apartado tipo **calendario** para los dos.
- Un **contador de días** de la relación.
- Espacio para seguir agregando cosas con el tiempo.

### 1.2 Por qué una PWA y no una app nativa

| Criterio | App nativa | PWA |
|---|---|---|
| Costo | Apple cobra una cuota anual de desarrollador; Google, un pago único | Sin cuotas de tiendas |
| Plataformas | Dos desarrollos (iOS y Android) o un framework multiplataforma | Un solo código para ambas |
| Distribución | Pasa por revisión de las tiendas | Un enlace; se instala desde el navegador |
| Notificaciones | Completas | Android: directas. iOS: solo con la PWA instalada en la pantalla de inicio (iOS 16.4+) |
| Acceso a hardware y APIs | Total | Limitado, pero suficiente para este proyecto |
| Actualizaciones | Pasan por la tienda | Inmediatas |

**Conclusión:** la PWA cubre todo lo necesario. Como la destinataria principal de los mensajes tiene Android, las notificaciones push funcionan sin trabas.

### 1.3 Requisitos de arquitectura expresados

- Arquitectura **limpia y escalable**, incluso si se quieren agregar más cosas.
- Frontend **no simple**: diseños 3D, manejo de varias imágenes y efectos.
- Toque **romántico y divertido**, por ser para su novia.
- Tipografía: fan de **SF Pro**, pero con la posibilidad de agregar fuentes tipo videojuego (referencia: el logo de *Metal Slug Ultimate Collection*).
- **Gastar cero** en infraestructura.
- Debe funcionar y **actualizarse en tiempo real**.

### 1.4 Punto de partida técnico

- Frontend: **Angular**.
- Experiencia previa con Node.js/TypeScript y PostgreSQL (útil para escribir SQL, funciones de base de datos y Edge Functions).

### 1.5 Nombre y repositorio

- **Proceso de elección:** se evaluaron palabras universales (Querencia, Ítaca, Faro, Norte, Ancla, Contigo, Siempre, Ágape, Alma) y apodos cariñosos (Mi Vida, Mi Persona, Mi Cielo). "Mi Vida" se descartó por común.
- **Decisión:** usar el nombre de ella, **AYDE**, dándole un significado a cada letra. Es único, corto (cabe bajo el ícono de la pantalla de inicio) y solo existe para ella. Detalle en 8.9.
- **Repositorio:** `ayde-app` (minúsculas y kebab-case; nombra el producto completo y no una tecnología, y como es un monorepo no se llama `ayde-web`). Paquetes internos con scope `@ayde`.
- **Privado desde el primer commit.** Nunca se suben archivos `.env` (van en `.gitignore` desde el inicio) ni fotos reales de prueba.

---

## 2. Alcance

### 2.1 Funcional (v1)

- **Pantalla de bienvenida AYDE:** las cuatro letras en 3D, cada una con su significado.
- **Contador de días** con hitos y logros.
- **Mensajitos:** instantáneos, programados y recurrentes, con notificación push.
- **Cuentos:** editor para quien escribe y lector inmersivo, con imágenes y escenas 3D.
- **Calendario compartido** con recordatorios.
- **Tiempo real:** los cambios del otro aparecen al instante con la app abierta.

### 2.2 No funcional

- Costo de infraestructura cero.
- Rendimiento fluido en Android de gama media.
- Funciona offline en lectura (calendario, mensajes, cuentos ya abiertos).
- Accesible (reducción de movimiento, contraste, áreas táctiles).
- Seguro y privado.
- Instalable como app en ambas plataformas.

### 2.3 Fuera de alcance (v1)

Registro público, chat tipo WhatsApp con historial masivo, apps nativas, monetización, múltiples parejas.

---

## 3. Decisiones de arquitectura

| # | Decisión | Elección | Motivo | Alternativa / ruta de salida |
|---|---|---|---|---|
| 1 | Plataforma | **PWA** | Un código para iOS y Android, sin cuotas de tienda | App nativa |
| 2 | Repositorio | **Monorepo** `ayde-app` (pnpm + Turborepo) | Tipos compartidos, un solo CI | Dos repos |
| 3 | Frontend | **Angular** (standalone, signals, lazy routes) | Ya lo dominas | React + React Three Fiber |
| 4 | Backend | **Supabase** (Postgres, Auth, Realtime, Storage, Edge Functions) | Costo cero y tiempo real incluido | NestJS + Postgres en Railway (plan Hobby, ~5 USD/mes, siempre encendido) |
| 5 | Lógica de servidor | **Funciones SQL** + **Edge Functions** (Deno) | Sin servidor propio que mantener | Servicio NestJS |
| 6 | Seguridad de datos | **RLS** en todas las tablas y políticas de Storage | Solo ustedes dos acceden a sus datos | — |
| 7 | Tareas programadas | **pg_cron + pg_net → Edge Function** | Incluido en Supabase, precisión de hasta un minuto | `pg-boss` en un backend propio |
| 8 | Tiempo real | **Realtime (Postgres Changes)** + push con la app cerrada | Incluido en el plan gratuito | SSE/WebSocket propios |
| 9 | Imágenes | **Variantes generadas en el navegador** + Supabase Storage (1 GB) → **Cloudflare R2** si crece | El plan gratuito no transforma imágenes | `sharp` en servidor |
| 10 | Notificaciones | **Web Push (VAPID)** desde Edge Function | Estándar y gratis | Firebase Cloud Messaging |
| 11 | Contratos y tipos | Tipos generados del esquema (`supabase gen types`) + **zod** en `packages/contracts` | Validación y tipos únicos | OpenAPI |
| 12 | Arquitectura en cliente | **Puertos y adaptadores** (hexagonal) | Poder cambiar de backend sin reescribir el frontend | — |
| 13 | 3D | **Three.js** + GSAP + Lenis | Control total y ecosistema enorme | `angular-three` (enfoque declarativo) |
| 14 | Tipografía | **Inter** + stack Apple + fuentes vía **Fontsource** | SF Pro no es licenciable como fuente web | Geist |
| 15 | Hosting frontend | **Cloudflare Pages** | Gratis para sitios estáticos | Vercel, Netlify, Firebase Hosting |
| 16 | CI/CD | **GitHub Actions** | Gratis y estándar | GitLab CI |

> Cada decisión relevante se documenta como ADR (Architecture Decision Record) en `docs/adr/`.

---

## 4. Vista general del sistema

```
 [PWA Android]   [PWA iPhone]
        \             /
   Cloudflare Pages (Angular, CDN)
                |
        supabase-js (HTTPS + WebSocket)
                |
 ┌───────────── Supabase (plan gratuito) ─────────────┐
 │  Auth (2 usuarios, sin registro público)            │
 │  Postgres + RLS  ←── pg_cron ──→ pg_net             │
 │  Realtime (Postgres Changes)          │             │
 │  Storage (bucket privado)             ▼             │
 │                              Edge Function          │
 │                              dispatch-notifications │
 └─────────────────────────────────────┬───────────────┘
                                       ▼
              Servicios Web Push (Google / Apple / Mozilla)

 GitHub Actions: CI, despliegue, ping de actividad, copias de seguridad
 (Opcional al crecer) Cloudflare R2: imágenes con salida de datos gratuita
```

---

## 5. Estructura del monorepo

```
ayde-app/
├── apps/
│   └── web/                  # Angular PWA   → @ayde/web
├── supabase/
│   ├── migrations/           # esquema, RLS, funciones SQL, cron (versionados)
│   ├── functions/            # Edge Functions (Deno)
│   │   ├── dispatch-notifications/
│   │   └── media-presign/    # solo si se adopta R2
│   ├── tests/                # pruebas de base de datos (pgTAP)
│   ├── seed.sql
│   └── config.toml
├── packages/
│   ├── contracts/            # esquemas zod + tipos generados → @ayde/contracts
│   ├── design-tokens/        # paleta, temas tipográficos, spacing → @ayde/design-tokens
│   └── config/               # eslint, tsconfig, prettier base → @ayde/config
├── docs/
│   ├── adr/                  # Architecture Decision Records
│   └── plan.md               # este documento
├── .github/workflows/        # CI/CD, keep-alive, backups
├── pnpm-workspace.yaml
└── turbo.json
```

---

## 6. Backend (Supabase)

### 6.1 Estilo: BaaS con módulos por funcionalidad

No hay servidor propio. Cada funcionalidad se implementa como **tablas + políticas RLS + funciones SQL + (si hace falta) una Edge Function**, agrupadas por módulo en las migraciones y con prefijos claros.

Dónde vive cada tipo de lógica:

- **Reglas de acceso:** políticas RLS (siempre en la base de datos, nunca solo en el cliente).
- **Operaciones atómicas y reglas de negocio sensibles:** funciones SQL (`rpc`), por ejemplo programar un mensaje o desbloquear un hito.
- **Efectos externos** (enviar push): Edge Functions.
- **Reglas de presentación y casos de uso del cliente:** capa `domain` del frontend (ver 7.1).

Reglas:

- Los módulos se comunican por **datos y disparadores** (por ejemplo, un hito insertado genera una notificación pendiente), no por llamadas directas entre sí.
- La hora actual y las zonas horarias se manejan siempre en la base de datos (`now()`, `AT TIME ZONE`) o se inyectan en el cliente para poder probarlas.
- Cada decisión relevante queda en `docs/adr/`.

### 6.2 Módulos

| Módulo | Responsabilidad | Piezas |
|---|---|---|
| `auth` | Login y sesión | Supabase Auth, registro público desactivado, tabla `profiles` |
| `relationship` | Fecha de inicio, hitos y logros | Tablas `relationships`, `milestones`; función `get_counter()`; cron diario de hitos |
| `stories` | Cuentos, capítulos, bloques | Tablas `stories`, `story_chapters` (JSONB); función `publish_story()` |
| `messages` | Mensajitos: envío, programación, recurrencia, lectura | Tabla `messages`; funciones `schedule_message()`, `mark_message_read()` |
| `calendar` | Eventos y recordatorios | Tabla `calendar_events` |
| `media` | Imágenes y modelos 3D | Bucket privado, tabla `media_assets`, políticas de Storage |
| `notifications` | Suscripciones y envío de push | Tabla `push_subscriptions`, `notification_log`; Edge Function `dispatch-notifications` |
| `shared` | Utilidades | Función `is_member(relationship_id)`, tipos, constantes |

### 6.3 Modelo de datos (entidades principales)

| Tabla | Campos clave |
|---|---|
| **relationships** | `id`, `start_date` (tipo `date`, sin hora), `count_mode` (día 0 o día 1) |
| **profiles** | `id` (= `auth.users.id`), `relationship_id`, `display_name`, `timezone` (IANA), `avatar_media_id` |
| **milestones** | `id`, `relationship_id`, `kind` (auto/custom), `title`, `threshold_days` o `target_date`, `unlocked_at`, `icon`, `theme_id` |
| **stories** | `id`, `relationship_id`, `author_id`, `title`, `slug`, `cover_media_id`, `theme_id`, `status` (draft/published), `published_at` |
| **story_chapters** | `id`, `story_id`, `position`, `title`, `blocks` (JSONB) |
| **messages** | `id`, `relationship_id`, `sender_id`, `recipient_id`, `kind`, `body`, `scheduled_at` (UTC), `recurrence` (RRULE o regla simple), `status`, `attempts`, `sent_at`, `read_at` |
| **calendar_events** | `id`, `relationship_id`, `created_by`, `title`, `description`, `starts_at`/`ends_at` (UTC) o `date` (día completo), `timezone`, `rrule`, `reminder_minutes`, `category` |
| **media_assets** | `id`, `owner_id`, `kind`, `storage_path`, `mime`, `width`, `height`, `blurhash`, `variants` (JSONB) |
| **push_subscriptions** | `id`, `user_id`, `endpoint`, `p256dh`, `auth`, `user_agent` |
| **notification_log** | `id`, `kind`, `target_id`, `status`, `error`, `created_at` (auditoría e idempotencia) |

**Reglas de datos**

- **Fechas:** el inicio de la relación y los eventos de día completo son `date` puro. Los eventos con hora van en UTC más su zona. Cada usuario guarda su zona horaria y los recordatorios se programan en la **hora local del destinatario** (importante si viven en husos distintos).
- **Estados de mensaje:** `draft → scheduled → sending → sent → read` (y `failed`).
- **Borrado lógico** (`deleted_at`) en contenido de usuario.
- **Bloques de cuento (JSONB):** así un cuento puede mezclar texto, imágenes y efectos sin cambiar el esquema.

```json
[
  { "type": "text", "markdown": "Había una vez..." },
  { "type": "image", "mediaId": "..." },
  { "type": "gallery", "mediaIds": ["...", "..."] },
  { "type": "quote", "text": "..." },
  { "type": "scene3d", "sceneId": "lanterns", "params": { "density": 0.6 } },
  { "type": "effect", "name": "petals" },
  { "type": "divider" }
]
```

### 6.4 Acceso a datos (sin API propia)

El cliente usa `supabase-js` (API REST autogenerada sobre las tablas, más funciones `rpc`). No hay endpoints escritos a mano.

| Módulo | Operaciones del cliente |
|---|---|
| auth | `signInWithPassword`, renovación automática de sesión, `signOut`, `getUser` |
| relationship | Leer y actualizar `relationships`; `rpc('get_counter')`; CRUD de `milestones` |
| stories | CRUD de `stories` y `story_chapters`; `rpc('publish_story')` |
| messages | Insertar; `rpc('schedule_message')`; `rpc('mark_message_read')`; borrado lógico |
| calendar | Consulta por rango (`gte`/`lte`); insertar, actualizar y borrar eventos |
| media | Subida al bucket, alta en `media_assets`, `createSignedUrl` de corta duración |
| notifications | Alta y baja de `push_subscriptions` |

Convenciones: tipos generados con `supabase gen types typescript`, validación de entradas con zod, paginación por rango, versión del esquema controlada por migraciones.

### 6.5 Autenticación y seguridad

- **Sin registro público.** Las dos cuentas se crean desde el panel de Supabase. La tabla `profiles` enlaza cada usuario con su relación.
- **RLS activada en todas las tablas.** Una función `is_member(relationship_id)` define quién puede leer y escribir. Los mensajes solo los ve quien los envía o recibe; los cuentos en borrador, solo su autor.
- **Claves:** en el cliente solo va la clave publicable. La clave secreta (service role) **nunca** sale de las Edge Functions ni de los secretos del CI.
- **Secretos del cron:** se guardan en **Supabase Vault**, como recomienda la documentación. Ten presente que mientras una petición de `pg_net` está en cola, cualquier rol con acceso al login de la base de datos puede leer sus cabeceras; por eso nadie más debe tener credenciales directas de la base.
- **Medios privados:** bucket no público, políticas de Storage por ruta (`<relationship_id>/…`) y URLs firmadas de corta duración.
- **EXIF:** se eliminan los metadatos de las fotos (incluida la ubicación GPS) al recomprimirlas en el navegador, antes de subirlas.
- **CSP** que permita solo los workers y WASM necesarios (Draco/KTX2) y las URLs de Supabase.
- Secretos en variables de entorno y en GitHub Secrets, nunca en el repositorio.
- **Pruebas de RLS:** pruebas pgTAP que verifican que un usuario ajeno a la relación no puede leer ni escribir nada (ver 11.1).

### 6.6 Tareas programadas (pg_cron + pg_net + Edge Function)

`pg_cron` ejecuta trabajos en la base de datos y `pg_net` hace peticiones HTTP asíncronas, así que juntos invocan una Edge Function con una precisión de hasta un minuto.

| Tarea | Frecuencia | Qué hace |
|---|---|---|
| `dispatch-due` | Cada minuto | Una consulta SQL revisa si hay mensajes o recordatorios vencidos. **Solo si los hay**, llama con `net.http_post` a la Edge Function `dispatch-notifications` (ahorra invocaciones gratuitas) |
| Recurrencia | Dentro del envío | Al enviar un mensaje recurrente, calcula la siguiente ocurrencia en la zona horaria del destinatario |
| `milestone-check` | Diaria (SQL) | Una función detecta hitos alcanzados (100 días, mesiversarios, aniversarios), los registra y deja la notificación pendiente |
| `keep-alive` | Diaria (GitHub Actions) | Petición ligera al proyecto para evitar la pausa por inactividad |
| `backup` | Semanal (GitHub Actions) | Volcado cifrado de la base de datos (ver 11.5) |

**Idempotencia y reintentos:**

- Los envíos "reclaman" las filas de forma atómica (`UPDATE … SET status='sending' WHERE status='scheduled' AND scheduled_at <= now() … RETURNING`, con `FOR UPDATE SKIP LOCKED`), así no hay duplicados aunque dos ejecuciones coincidan.
- Contador `attempts` y paso a `failed` tras un número máximo de reintentos.
- Cada resultado queda en `notification_log`.

### 6.7 Notificaciones push

- Claves VAPID propias, guardadas como secretos de la Edge Function. Se pide permiso solo tras un gesto del usuario.
- La Edge Function corre en **Deno**, así que hay que usar una librería de Web Push compatible con ese entorno. Hay opciones; se elige y se prueba al implementar (decisión pendiente, ver 15.2).
- Payload breve y con *deep link* a la pantalla correspondiente (`notificationclick`). Opción de **ocultar la vista previa** en pantalla de bloqueo ("Tienes un mensajito 💌").
- Se eliminan suscripciones expiradas (respuestas 404/410).
- **Limitación iOS:** solo funciona si la PWA está instalada en la pantalla de inicio (iOS 16.4 o superior). En Android funciona de forma directa.
- Los mensajes programados salen desde el servidor, así que llegan aunque la app esté cerrada.

### 6.8 Tiempo real

- Angular se suscribe a **Realtime (Postgres Changes)** en `messages`, `calendar_events`, `milestones` y `stories`, filtrando por la relación. RLS se aplica también a los eventos en tiempo real.
- El plan gratuito incluye Postgres Changes y 200 conexiones simultáneas, y este proyecto necesita 2.
- **App abierta:** los cambios se ven al instante. **App cerrada:** llega una notificación push. **Al reconectar o volver a abrir:** la app refresca los datos, porque los navegadores móviles cortan las conexiones en segundo plano.

### 6.9 Imágenes y modelos 3D

El plan gratuito de Supabase no incluye transformación de imágenes, así que el procesamiento ocurre **en el navegador**:

1. Al elegir una foto, el cliente la redimensiona y recodifica en variantes **WebP/AVIF** (≈320, 640, 1280 y 1920 px). Al recodificar se limpia el EXIF.
2. Calcula el **blurhash** (placeholder de carga).
3. Sube las variantes al bucket privado de Supabase Storage, en la ruta de la relación.
4. Inserta en `media_assets` la metadata (rutas, dimensiones, blurhash, variantes).
5. Para mostrarlas, pide URLs firmadas de corta duración.

**Capacidad:** Supabase Storage incluye 1 GB gratis (y 5 GB de salida de datos al mes). Con variantes comprimidas alcanza de sobra para empezar. Si crece, se migra a **Cloudflare R2**, que ofrece 10 GB gratis, 1 millón de escrituras y 10 millones de lecturas al mes y **sin cargos por salida de datos**; las URLs de subida se firman desde la Edge Function `media-presign`.

**Modelos 3D:** glTF comprimidos con **Draco** y texturas **KTX2**, servidos desde el mismo almacenamiento.

### 6.10 Migraciones y entornos

- **Desarrollo local** con `supabase start` (requiere Docker): réplica local de la base de datos, Auth, Storage y funciones.
- **Migraciones SQL versionadas** en `supabase/migrations/`, aplicadas con `supabase db push` desde el CI. Hazlas compatibles hacia atrás (primero agregar, luego eliminar).
- **Tipos:** `supabase gen types typescript` tras cada migración.
- **Staging opcional:** el plan gratuito permite 2 proyectos activos, así que el segundo puede servir de staging. No hay *branching* en el plan gratuito.
- `seed.sql` con las dos cuentas de prueba y datos ficticios (nunca fotos ni mensajes reales).

### 6.11 Límites del plan gratuito y mitigaciones

| Límite | Valor aproximado | Mitigación |
|---|---|---|
| Pausa por inactividad | Tras 1 semana sin actividad | Ping diario desde GitHub Actions y uso diario de la app. Con el proyecto pausado, los push dejan de salir |
| Base de datos | 500 MB | Contenido de texto y metadata ocupan poco; las imágenes van a Storage/R2 |
| Almacenamiento | 1 GB | Variantes comprimidas; migrar a R2 si crece |
| Salida de datos | 5 GB/mes | Variantes responsivas, caché del service worker; R2 sin cargos de salida |
| Edge Functions | 500.000 invocaciones/mes | El cron solo invoca si hay trabajo pendiente |
| Realtime | 200 conexiones simultáneas | Se usan 2 |
| Proyectos activos | 2 | Uno para producción y uno opcional para staging |
| Recuperación a un punto en el tiempo | No incluida | Copias de seguridad programadas (11.5) |
| Transformación de imágenes | No incluida | Variantes generadas en el cliente |
| Retención de logs | Muy corta (1 día) | Tabla `notification_log` propia |

> Estos valores provienen de las páginas de precios y documentación consultadas en diciembre de 2026 (ver Anexo D). Los planes gratuitos cambian: verifícalos antes de implementar.

---

## 7. Frontend

### 7.1 Estructura

```
web/src/app/
├── core/          # cliente Supabase, auth, push, tema, service worker, config
├── domain/        # entidades, casos de uso y puertos (interfaces de repositorio); sin dependencias externas
├── data-access/   # adaptadores: implementan los puertos con supabase-js (y Realtime)
├── shared/        # UI reutilizable (glass-card, botones, sticker, modal)
├── graphics/      # TODO lo 3D y los efectos, aislado aquí
│   ├── engine/    # servicio base de Three.js: renderer, loop, calidad, dispose
│   ├── scenes/    # una clase por escena (tulips, lanterns, night-sky...)
│   ├── effects/   # partículas, shaders, transiciones, cursor
│   └── registry.ts# sceneId → import() dinámico
├── theming/       # temas tipográficos y de color, aplicación de variables CSS
└── features/      # cada una con rutas lazy-loaded
    ├── home/
    ├── countdown/
    ├── stories/
    ├── messages/
    └── calendar/
```

### 7.2 Estado y datos

- **Signals** y *signal stores* por feature, sin NgRx a menos que el proyecto crezca mucho.
- **Puertos y adaptadores:** las features dependen de interfaces (`MessageRepository`, `CalendarRepository`...) inyectadas por tokens de DI; los adaptadores de `data-access/` las implementan con `supabase-js`. Cambiar de backend (por ejemplo, a NestJS) solo exige nuevos adaptadores.
- Tipos generados desde el esquema de Supabase, combinados con los esquemas zod de `contracts`. La sesión de Supabase se renueva sola.
- **Tiempo real:** los adaptadores se suscriben a Realtime y actualizan los signals; al reconectar o volver a abrir la app se refrescan los datos.
- Cache de lecturas con estrategia *stale-while-revalidate* en los servicios.

### 7.3 PWA y offline

- Se agrega el soporte con `ng add @angular/pwa` (`@angular/service-worker`).
- App shell precacheado. `dataGroups` para GET de calendario y mensajes (estrategia *freshness*) y para cuentos ya abiertos (estrategia *performance*).
- Nunca cachear endpoints de autenticación.
- **Instalación guiada:** en Android con `beforeinstallprompt`; en iOS con instrucciones visuales de "Añadir a pantalla de inicio".
- *Onboarding* inicial: instalar la app y activar notificaciones, paso a paso.
- Aviso "Hay una versión nueva" cuando el service worker detecta una actualización.

### 7.4 Capa gráfica 3D

**Tecnologías:** Three.js (con shaders propios si se quieren efectos únicos). Si se prefiere un enfoque más declarativo, existe `angular-three`.

**Ciclo de vida de escenas:** `SceneBase` con `init()`, `update(dt)`, `resize()` y `dispose()`. Las escenas se cargan por `registry` con `import()` dinámico.

**Reglas obligatorias (que el 3D no rompa la app, sobre todo en Android de gama media)**

1. Ejecutar el render loop con `ngZone.runOutsideAngular`, para que Angular no revise cambios en cada frame.
2. Three.js en un chunk separado, cargado solo en las rutas que lo usan.
3. **Un solo contexto WebGL activo** (límite en móviles).
4. Pausar al ocultar la pestaña (`visibilitychange`) y al salir de pantalla (`IntersectionObserver`).
5. Limitar el pixel ratio (`Math.min(devicePixelRatio, 2)`) y liberar geometrías, texturas y materiales al salir de la pantalla (`dispose`).
6. Usar `InstancedMesh` para multitudes (pétalos, faroles, tulipanes).
7. **Niveles de calidad** (alta, media, baja) según detección de GPU y `prefers-reduced-motion`. En calidad baja: menos partículas, sin postprocesado, o fallback CSS/Lottie.
8. Post-procesado (bloom) solo en calidad alta.
9. Comprimir texturas y modelos (glTF con Draco, texturas KTX2).
10. Audio opcional y apagado por defecto (políticas de autoplay).

**Objetivos orientativos:** 60 fps en calidad alta, 30 fps estables en baja, JavaScript inicial pequeño (el 3D no cuenta porque es lazy) y LCP razonable en 4G con un Android de gama media.

### 7.5 Imágenes y galerías

- `srcset`/`sizes` con las variantes generadas, `loading="lazy"`, `decoding="async"` y blurhash como placeholder.
- Galerías grandes con virtualización (CDK Virtual Scroll).
- Lightbox con gestos (pinch, swipe) y precarga de la imagen siguiente.
- Formatos modernos (AVIF/WebP) con fallback.
- Como el plan gratuito de Supabase no transforma imágenes, las variantes y el blurhash se generan **en el navegador** antes de subirlas (ver 6.9).

### 7.6 Animación y scroll

- **GSAP + ScrollTrigger** para escenas narrativas y transiciones suaves; cada sección se siente como una escena.
- **Lenis** para scroll suave.
- Todas las animaciones respetan `prefers-reduced-motion`.

### 7.7 Accesibilidad y calidad

- Contraste verificado sobre gradientes y vidrio.
- Áreas táctiles de al menos 44 px y foco visible.
- `alt` en imágenes.
- **Modo lectura sin efectos** para cuentos.
- Fechas con `Intl` en español.

---

## 8. Sistema de diseño

### 8.1 Principio

**70% elegante, 30% juguetón.** La base transmite romanticismo y las sorpresas aportan diversión. Estética de vidrio (glassmorphism, al estilo "liquid glass" de Apple) como lenguaje común, con animaciones interactivas pulidas.

### 8.2 Paleta (tokens)

El azul es el color protagonista; el rosa tulipán y el lavanda aportan lo romántico, y el morado travieso aporta lo divertido.

```css
:root {
  --blue-deep:  #1b2a6b;  /* fondos nocturnos */
  --blue-sky:   #6ea8ff;  /* color principal */
  --tulip-pink: #ff8fb8;  /* acento romántico */
  --lavender:   #b9a2ff;  /* acento suave */
  --cream:      #fff6e8;  /* texto claro, papel de cuento */
  --kuromi:     #7a3cff;  /* toques traviesos (botones, easter eggs) */
}
```

Un cielo nocturno azul con luces suaves es la base visual. Se prevén modo claro y oscuro, con contraste validado.

### 8.3 Tipografía

#### 8.3.1 SF Pro en la web

- **Licencia:** Apple solo permite usar SF Pro para desarrollar software en sus plataformas, así que no se puede subir como archivo de fuente web.
- **Android:** si se usa la fuente del sistema (`-apple-system`), en iPhone se ve SF Pro pero en Android se vería Roboto.
- **Solución:** usar **Inter** como base (abierta y muy parecida a SF Pro) con este stack. En iPhone se ve SF real; en el resto, Inter:

```css
--font-ui: -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif;
```

#### 8.3.2 El logo de referencia no es una fuente

El logo de Metal Slug es *lettering* dibujado a medida: cromo, bisel, remaches y contorno negro grueso. No existe como fuente instalable. El look se logra con **una fuente display pesada + efectos** (CSS, SVG o 3D), y eso encaja con el frontend previsto.

#### 8.3.3 Roles tipográficos

| Rol | Fuente | Uso |
|---|---|---|
| Interfaz | Inter / SF | Calendario, formularios, textos funcionales |
| Romántica | Cormorant Garamond (cursivas) + Great Vibes o Pinyon Script para títulos | Cuentos, portada, dedicatorias |
| Divertida | Fredoka / Baloo 2 | Botones, etiquetas, stickers |
| Manuscrita | Caveat / Patrick Hand | Mensajitos, como notas escritas a mano |
| Gamer | Press Start 2P / Silkscreen (con moderación) | Contador y logros |
| Impacto | Bungee / Black Ops One | Títulos épicos, estilo Metal Slug |

#### 8.3.4 Catálogo de fuentes tipo videojuego (gratis, en Google Fonts)

| Estilo | Fuentes |
|---|---|
| Pixel / arcade retro | Press Start 2P, Silkscreen, Pixelify Sans, VT323 |
| Impacto / militar (como Metal Slug) | Black Ops One, Bungee, Russo One, Anton, Rammetto One |
| Sci-fi / futurista | Orbitron, Audiowide, Rajdhani |
| Fantasía / RPG | Cinzel, Pirata One, MedievalSharp |
| Redondeadas y tiernas | Fredoka, Baloo 2 |

**Dónde conseguir más:** Google Fonts, **Fontsource** (se instalan por npm y se alojan en el propio proyecto) y sitios como dafont o 1001fonts (revisando siempre la licencia de cada fuente). Existen muchos más tipos; el sistema está pensado para sumar nuevos sin dolor.

#### 8.3.5 Carga y rendimiento de fuentes

- Instalación con Fontsource (ejemplo: `@fontsource/bungee`), alojadas por el propio proyecto.
- `font-display: swap` y solo el subset latino.
- Las fuentes decorativas se cargan **solo en la ruta que las usa** (lazy), para no ralentizar el inicio.

#### 8.3.6 Variables y temas intercambiables

En lugar de escribir fuentes sueltas por el código, se definen roles con variables CSS:

```css
:root {
  --font-ui: -apple-system, "Inter", system-ui, sans-serif;
  --font-story: "Cormorant Garamond", serif;
  --font-display: "Bungee", sans-serif;
  --font-pixel: "Press Start 2P", monospace;
}
```

Los "ánimos" se vuelven temas intercambiables:

```ts
export const THEMES = {
  romantic: { display: '"Great Vibes"', body: '"Cormorant Garamond"', accent: 'var(--tulip-pink)' },
  playful:  { display: '"Fredoka"',     body: '"Inter"',              accent: 'var(--kuromi)' },
  arcade:   { display: '"Press Start 2P"', body: '"Inter"',           accent: 'var(--blue-sky)' },
};
```

- Cada **cuento, hito o evento** puede referenciar un `themeId` (en cuentos, el campo `fontTheme`/`themeId` se guarda en la base de datos) y el frontend cambia las variables al entrar.
- Ejemplo: un cuento de amor usa `romantic`, el contador usa `arcade`, un mensaje travieso usa `playful`.
- Agregar un tema nuevo (por ejemplo, uno de Navidad) es agregar una entrada.

#### 8.3.7 Texto metálico estilo logo de videojuego

**En CSS** (texto cromado con contorno):

```css
.titulo-metal {
  font-family: var(--font-display);
  background: linear-gradient(180deg, #fff 0%, #aab 45%, #555 50%, #ddd 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-stroke: 3px #000;
  paint-order: stroke fill;
  filter: drop-shadow(0 4px 0 #000);
}
```

**En 3D:** `TextGeometry` o `troika-three-text` con un material `MeshStandardMaterial` con `metalness: 1`, `roughness: 0.2` y un environment map. Da un cromo real que refleja la luz y se puede animar.

### 8.4 Componentes base

Glass card, botón con micro-interacción, sticker, burbuja de mensaje manuscrito, tarjeta de logro, página de cuento con letra capital, selector de tema.

### 8.5 Gamificación romántica

Como hay interés en la estética de videojuegos, se lleva a lo emocional:

- **Contador:** "Nivel 400 desbloqueado" con barra de progreso hacia el siguiente hito.
- **Hitos como logros:** "100 días juntos", "Primer viaje", "Primera pelea tonta superada". Salen con animación de trofeo y confeti.
- **Mensajitos:** llegan como notas manuscritas o "cartas de misión" con sello.
- **Calendario:** las citas son "misiones" y las fechas especiales tienen efecto de brillo.
- **Cuentos:** estética de libro ilustrado, con letra capital grande y páginas que se voltean.

### 8.6 Efectos 3D y visuales

- **Tulipanes:** campo de tulipanes en 3D que se mece, o pétalos que caen al abrir un cuento.
- **Faroles flotantes** (guiño a Rapunzel): cientos de luces subiendo en un cielo azul; ideal para la portada y los aniversarios.
- **Toque con el dedo:** corazones o destellos al tocar la pantalla.
- **Cursor y scroll:** transiciones suaves con GSAP y Lenis.
- **Texto metálico** para títulos épicos (ver 8.3.7).

### 8.7 Efectos por módulo

| Módulo | Tema | Efectos |
|---|---|---|
| Home / portada | romantic | Cielo nocturno azul, faroles flotantes, parallax |
| Contador | arcade + romantic | Barra de nivel, confeti de logros, contador animado |
| Mensajitos | playful | Sobre que se abre, corazones al tocar, nota manuscrita |
| Cuentos | romantic | Pétalos, campo de tulipanes, páginas que se voltean, escenas 3D |
| Calendario | UI limpia + acentos | Brillo en fechas especiales, transiciones suaves |

### 8.8 Guiños y easter eggs

- Siluetas, colores y detalles inspirados en **Kuromi** y **Snoopy** escondidos como easter eggs: un doodle que aparece al tocar algo, un **"modo Kuromi"** como tema alternativo.
- Referencias a **Rapunzel** (faroles) y **tulipanes**.
- Lo sutil funciona mejor que lo literal. El uso de personajes con copyright es aceptable como guiño en un regalo privado, pero no si se publica abiertamente.

### 8.9 Nombre y pantalla de bienvenida (AYDE)

**Por qué AYDE:** es el nombre de ella, único, corto y fácil de recordar. Cada vez que lo vea bajo el ícono de su pantalla de inicio, será un recordatorio de quién la ama. Cada letra lleva un significado.

**Opciones por letra**

| Letra | Opciones |
|---|---|
| **A** | Alma · Amor · Abrigo · Abrazo · Ancla |
| **Y** | **"Y" como "tú y yo"** · Yo contigo · Ya en casa · Ya eres mi hogar |
| **D** | Destino · Dulzura · Despertar · Dedicado |
| **E** | Eterno · Esencia · Encuentro · Estrella · Elegida |

La **Y** es la más difícil, pero en español "y" es la palabra que une, así que puede significar "tú **y** yo", el espíritu de la app.

**Combinaciones de ejemplo**

1. **Profunda:** **A**lma · **Y** (tú y yo) · **D**estino · **E**terno → *"Alma, tú y yo, destino eterno."*
2. **Hogar:** **A**brigo · **Y**a en casa · **D**ulzura · **E**ncuentro → *"El abrigo donde ya estoy en casa, la dulzura de habernos encontrado."*
3. **Divertida:** **A**brazos · **Y** risas · **D**ulce · **E**strella → *"Abrazos y risas, dulce estrella."*

Lo que más toca el corazón es que los significados sean **personales**: palabras o recuerdos que solo ustedes dos entienden valen más que cualquier opción genérica.

**Pantalla de bienvenida (ver 9.5)**

- Las cuatro letras **A·Y·D·E** en 3D, con el efecto metálico o de cristal (8.3.7), y al tocar cada una se revela su significado con pétalos o faroles.
- Debe entenderse sola, porque él no estará presente cuando ella la abra por primera vez.
- El nombre aparece también en el manifiesto de la PWA (`name` y `short_name`: "AYDE") y en el ícono, con la paleta azul.
- Puede reutilizarse como logro o como cierre de un cuento.


---

## 9. Especificación por funcionalidad

### 9.1 Contador de días

- **Reglas:** los días se calculan por fecha de calendario (no por diferencia de 24 h), en la zona del usuario. El día de inicio cuenta como día 0 o día 1 (configurable). El cálculo vive en el dominio del cliente y se valida con la función `get_counter()` de la base de datos.
- **Datos mostrados:** días, meses y años, el próximo hito y una barra de progreso.
- **Hitos automáticos:** múltiplos de 100 días, mesiversarios y aniversarios (los registra el cron diario). También hitos personalizados.
- **Presentación:** "Nivel N", animación de trofeo y confeti al desbloquear un logro.
- **Aceptación:** el contador coincide entre ambos dispositivos; un hito desbloqueado dispara animación y push una sola vez.

### 9.2 Mensajitos

- **Tipos:** instantáneo; programado (fecha y hora local del destinatario); recurrente ("todos los días a las 8:00"); y, opcionalmente, un **buzón** de mensajes prearmados que se sortean.
- **Estados:** `draft → scheduled → sending → sent → read` (y `failed`).
- **UI:** bandeja con no leídos, vista de nota manuscrita (tema `playful`), sobre que se abre, corazones al tocar y marca de lectura. Los mensajes nuevos aparecen en tiempo real.
- **Entrega:** `pg_cron` revisa cada minuto y la Edge Function envía el push con *deep link* y opción de ocultar la vista previa.
- **Aceptación:** un mensaje programado llega en torno a su hora local (precisión de hasta un minuto) aunque la app esté cerrada (Android); sin duplicados ante reintentos.

### 9.3 Cuentos

- **Editor:** por bloques (texto, imagen, galería, cita, escena 3D, efecto, separador), con arrastrar y soltar de imágenes, vista previa por tema y guardado automático como borrador.
- **Lector:** modo inmersivo con transiciones por capítulo, escenas 3D, letra capital, páginas que se voltean y **modo lectura sin efectos**.
- **Datos:** `stories` + `story_chapters` con bloques JSONB, `theme_id` y portada.
- **Aceptación:** un cuento con 20 imágenes carga fluido y se puede leer offline tras abrirlo.

### 9.4 Calendario compartido

- **Vistas:** mes, semana y agenda. Eventos compartidos con categorías ("citas", "fechas especiales", "visitas").
- **Recurrencia:** RRULE (librería `rrule`), expandida en el cliente por rango consultado. Excepciones de ocurrencia en una fase posterior.
- **Recordatorios:** push X minutos antes, en la hora local del destinatario, con el mismo despachador del cron.
- **UI:** citas como "misiones"; las fechas especiales con brillo. Los cambios del otro aparecen en tiempo real.
- **Aceptación:** un evento creado por uno aparece en el otro dispositivo; el recordatorio llega a la hora local correcta.

### 9.5 Pantalla de bienvenida AYDE

- **Qué es:** las cuatro letras **A·Y·D·E** en 3D, con efecto metálico o de cristal. Al tocar cada una se revela su significado con una animación (pétalos o faroles).
- **Cuándo aparece:** la primera vez que ella abre la app y, después, desde un acceso en la portada. También puede reutilizarse como logro o como cierre de un cuento.
- **Contenido:** los significados definitivos de cada letra se deciden con recuerdos y palabras personales (ver 8.9 y 15.2).
- **Accesibilidad y rendimiento:** versión sin 3D (CSS) con `prefers-reduced-motion` y en calidad baja; textos con buen contraste.
- **Aceptación:** se entiende sola, sin explicaciones (él no estará presente cuando ella la abra por primera vez) y carga rápido en Android de gama media.

---

## 10. Cómo crece el sistema

Para agregar una función nueva (por ejemplo, un **álbum de fotos** o una **lista de deseos**):

1. Una **migración SQL** con la tabla, sus políticas RLS y, si hace falta, funciones `rpc` (y pruebas pgTAP para RLS).
2. Regenerar los tipos y agregar el esquema en `packages/contracts/`.
3. En el frontend: entidad y puerto en `domain/`, adaptador en `data-access/` y una carpeta en `features/` con su ruta lazy-loaded.
4. Si necesita visuales propios: una escena en `graphics/scenes/` y, si hace falta, un tema nuevo en `theming/`.
5. Si necesita efectos externos (push, correos): una Edge Function.
6. Un ADR breve que documente la decisión.

No se toca nada de lo existente. Las funciones nuevas pueden reaccionar a las existentes por datos y disparadores (por ejemplo, una nueva pantalla que muestre los hitos desbloqueados) sin acoplarse a ellas.

Ideas futuras compatibles con esta arquitectura: álbum de fotos, lista de deseos, mapa de lugares visitados, playlist compartida, cápsula del tiempo (mensajes que se abren en una fecha futura).

---

## 11. Calidad, CI/CD y operación

### 11.1 Pruebas

- **Unitarias del dominio** (Vitest/Jest), con el reloj inyectado.
- **Pruebas de base de datos (pgTAP)** con `supabase test db`: **seguridad por fila** (un usuario ajeno no puede leer ni escribir), funciones `rpc`, reclamación atómica de envíos y cálculo de hitos.
- **E2E** de los flujos críticos con Playwright contra el entorno local de Supabase: login, crear y leer un mensaje, crear un evento.
- **Contrato** con zod y tipos generados entre cliente y base de datos.
- **Pruebas dedicadas** de zonas horarias y del cálculo del contador.
- **Rendimiento:** Lighthouse CI con presupuestos y pruebas manuales en un Android de gama media real.

### 11.2 CI/CD (GitHub Actions)

**CI (en cada pull request y en `main`)**

1. Instalar dependencias (pnpm, con caché).
2. Lint y typecheck.
3. Tests unitarios y pruebas de base de datos.
4. Build del frontend.
5. E2E con Playwright en los flujos críticos (si tardan mucho, solo en `main`).

Con Turborepo solo se vuelve a ejecutar lo que cambió.

**CD (al fusionar en `main`)**

| Pieza | Cómo se despliega |
|---|---|
| **Frontend (PWA)** | Integración Git de Cloudflare Pages (o Vercel/Netlify). Cada rama obtiene una URL de preview |
| **Base de datos** | `supabase db push` aplica las migraciones |
| **Edge Functions** | `supabase functions deploy` |

Ejemplo mínimo (ajusta las versiones de las acciones y de Node a las vigentes):

```yaml
name: ci
on:
  pull_request:
  push:
    branches: [main]

jobs:
  web:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm turbo run lint typecheck test build

  supabase-deploy:
    if: github.ref == 'refs/heads/main'
    needs: web
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: supabase/setup-cli@v1
      - run: supabase link --project-ref ${{ secrets.SUPABASE_PROJECT_ID }}
        env:
          SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
          SUPABASE_DB_PASSWORD: ${{ secrets.SUPABASE_DB_PASSWORD }}
      - run: supabase db push
        env:
          SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
          SUPABASE_DB_PASSWORD: ${{ secrets.SUPABASE_DB_PASSWORD }}
      - run: supabase functions deploy
        env:
          SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
```

**Flujo de trabajo**

- Ramas cortas (`feat/contador`, `fix/push-ios`) con pull request hacia `main`.
- **Branch protection** en `main`: no se puede fusionar si el CI falla.
- Commits convencionales (`feat:`, `fix:`), Husky + lint-staged, y Renovate o Dependabot para dependencias.

**Flujos programados adicionales**

- `keep-alive.yml`: petición ligera diaria al proyecto de Supabase para evitar la pausa por inactividad.
- `backup.yml`: volcado semanal cifrado (ver 11.5).

**Secretos** (en GitHub Secrets y en las variables del hosting, nunca en el repositorio): `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_ID`, `SUPABASE_DB_PASSWORD`, claves VAPID y la clave de cifrado de los backups. Las variables de la Edge Function se cargan con `supabase secrets set`.

**Con repositorio privado** los minutos gratuitos de GitHub Actions son limitados; verifica el límite vigente (con caché suele alcanzar de sobra).

**Rollback:** el hosting conserva los despliegues anteriores del frontend; en la base de datos se corrige con una migración nueva (por eso las migraciones deben ser compatibles hacia atrás).

### 11.3 Entornos

`local` (Supabase en Docker), `prod` y, opcionalmente, `staging` (el segundo proyecto gratuito).

### 11.4 Observabilidad

- Tabla `notification_log` propia para auditar envíos (`sent` / `failed`) y `cron.job_run_details` para revisar las ejecuciones del cron.
- Logs de las Edge Functions (retención corta en el plan gratuito).
- Monitor de uptime gratuito sobre la PWA y reporte de errores del cliente con datos sensibles filtrados.
- Sin analítica de terceros, por privacidad.

### 11.5 Copias de seguridad

El plan gratuito no incluye recuperación a un punto en el tiempo, así que las copias son obligatorias:

- **Base de datos:** volcado semanal con GitHub Actions, **cifrado** (contiene mensajes y cuentos íntimos) y guardado en un lugar privado.
- **Medios:** exportación periódica del bucket a un almacenamiento privado (o R2).
- **Prueba de restauración:** restaurar al menos una vez en un entorno local.

---

## 12. Infraestructura y costos

| Pieza | Dónde | Costo |
|---|---|---|
| Frontend (PWA) | Cloudflare Pages (o Vercel, Netlify, Firebase Hosting) | $0 |
| Base de datos, login, tiempo real | Supabase (plan gratuito) | $0 |
| Tareas programadas | `pg_cron` + `pg_net` + Edge Function | $0 |
| Imágenes y modelos 3D | Supabase Storage (1 GB); Cloudflare R2 si crece (10 GB gratis, sin cargos de salida) | $0 |
| CI/CD, ping y copias | GitHub Actions | $0 (revisa los minutos con repo privado) |
| Dominio propio | Opcional | Pago anual si se compra |

- **Sin dominio propio** funciona igual: la sesión de Supabase usa tokens y no cookies, así que no hace falta que front y API compartan sitio.
- No hace falta pagar cuenta de desarrollador de Apple ni de Google.
- Los planes gratuitos cambian con frecuencia; verifica los límites vigentes antes de implementar.

**Ruta de salida si algún día se quiere pagar**

- **Supabase Pro** (alrededor de 25 USD/mes): elimina la pausa por inactividad y amplía los límites.
- **Backend propio:** NestJS + PostgreSQL en Railway, plan Hobby (alrededor de 5 USD/mes, servicio siempre encendido). Los puertos y adaptadores del frontend y el SQL versionado permiten migrar sin reescribir la interfaz.
- Evitar para este caso: el plan gratuito de Render (se apaga tras 15 minutos de inactividad y su Postgres gratuito expira) y el de Railway (los servicios duermen cuando están inactivos).

---

## 13. Roadmap por fases

Esfuerzo relativo: S (pequeño), M (medio), L (grande).

### Fase 0 · Fundamentos (M)

- [ ] Repositorio privado `ayde-app` con monorepo (pnpm + Turborepo), `@ayde/*`, `.gitignore` con `.env`.
- [ ] Configuración compartida, ADR inicial y CI base.
- [ ] `supabase init`, entorno local (Docker), primera migración: `relationships`, `profiles`, `is_member()` y **RLS** con sus pruebas pgTAP.
- [ ] Proyecto de Supabase, registro público desactivado, creación de las dos cuentas y seed ficticio.
- [ ] Tokens de diseño y tema base (paleta y tipografías).
- [ ] Angular con puertos y adaptadores, login y PWA instalable (`ng add @angular/pwa`).
- [ ] Despliegue inicial del frontend (Cloudflare Pages) y de la base de datos desde el CI.
- [ ] Esqueleto de workflows programados (`keep-alive`, `backup`).

**Criterio de salida:** login funcional en ambos dispositivos, app instalable, RLS probada y despliegue automático.

### Fase 1 · Bienvenida, contador y portada (M)

- [ ] Pantalla de bienvenida AYDE con motor gráfico base (`SceneBase` + registry).
- [ ] Módulo `relationship`: fecha de inicio, hitos y logros, `get_counter()` y cron diario de hitos.
- [ ] Contador con "Nivel N", barra de progreso y animaciones de logro.
- [ ] Portada con escena 3D simple, niveles de calidad y pausa por visibilidad.

**Criterio de salida:** contador correcto, logros animados y bienvenida funcionando sin 3D si el dispositivo es lento.

### Fase 2 · Mensajitos y push (L)

- [ ] Tabla `messages`, funciones `schedule_message()` y `mark_message_read()`, políticas RLS.
- [ ] Realtime en mensajes.
- [ ] Suscripción Web Push, onboarding de instalación y permisos.
- [ ] Edge Function `dispatch-notifications` (librería Web Push compatible con Deno) y cron `dispatch-due`.
- [ ] Reclamación atómica, reintentos y `notification_log`.
- [ ] UI de bandeja y nota manuscrita.
- [ ] Activar el `keep-alive` real.

**Criterio de salida:** push recibido en Android, programación fiable sin duplicados y cambios visibles en tiempo real.

### Fase 3 · Cuentos (L)

- [ ] Pipeline de imágenes en el cliente (variantes, blurhash, limpieza de EXIF) y subida al bucket privado con políticas.
- [ ] `stories` y `story_chapters` con bloques JSONB y borradores.
- [ ] Editor por bloques con guardado automático.
- [ ] Lector inmersivo con escenas 3D, galerías y modo lectura.
- [ ] Soporte offline para cuentos ya abiertos.
- [ ] Primer **backup real** antes de cargar contenido íntimo y prueba de restauración.

**Criterio de salida:** un cuento con imágenes y escena 3D, legible offline, con copia de seguridad probada.

### Fase 4 · Calendario (M)

- [ ] `calendar_events` con eventos de día completo y con hora.
- [ ] Recurrencia con `rrule`.
- [ ] Recordatorios push (mismo despachador) en hora local del destinatario.
- [ ] Vistas mes, semana y agenda, con Realtime.

**Criterio de salida:** eventos sincronizados entre dispositivos y recordatorios puntuales.

### Fase 5 · Capa visual avanzada (L)

- [ ] Escenas finales: campo de tulipanes, faroles flotantes, cielo nocturno.
- [ ] Texto metálico 3D, shaders, post-procesado en calidad alta.
- [ ] Temas tipográficos completos (romantic, playful, arcade e impacto).
- [ ] Easter eggs ("modo Kuromi", doodles).
- [ ] Optimización por niveles de calidad.

**Criterio de salida:** calidad estable en un Android de gama media.

### Fase 6 · Pulido y entrega (M)

- [ ] Accesibilidad y reducción de movimiento.
- [ ] Presupuestos de rendimiento y pruebas en dispositivo real.
- [ ] Onboarding final, monitoreo y revisión de límites del plan gratuito.
- [ ] Prueba real de uso con ella y ajustes.

**Criterio de salida:** checklist de lanzamiento completo (Anexo A).

> Cada fase deja algo usable, así que se pueden mostrar avances desde la fase 1.

---

## 14. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| El proyecto de Supabase se pausa por inactividad (los push dejan de salir) | Ping diario con GitHub Actions, uso diario de la app y vigilancia del estado. Ruta de salida: Supabase Pro |
| Se superan los límites gratuitos (500 MB de base de datos, 1 GB de archivos, 5 GB de salida) | Variantes comprimidas, caché del service worker, migrar medios a R2 |
| Error en las políticas RLS que exponga datos íntimos | RLS en todas las tablas, pruebas pgTAP en el CI, la clave secreta nunca en el cliente |
| Pérdida de datos o fotos (sin recuperación a un punto en el tiempo) | Backups semanales cifrados y restauración probada |
| Librería de Web Push incompatible con Deno | Probar candidatas en la Fase 2 y mantener el despachador aislado para poder cambiarla |
| Cambios en las políticas de los planes gratuitos | Verificar límites antes de implementar, puertos y adaptadores, SQL versionado y ruta de salida documentada |
| Dependencia del proveedor (Supabase) | Capa `domain`/`data-access` con interfaces; el esquema y las funciones están en SQL estándar |
| Cola de `pg_net` expone cabeceras a roles con acceso a la base | Secretos en Vault y nadie más con credenciales directas de la base de datos |
| Push limitado en iOS (solo PWA instalada) | Onboarding de instalación; la destinataria principal tiene Android |
| 3D pesado en Android de gama media | Niveles de calidad, un solo contexto WebGL, pruebas en dispositivo real |
| Precisión del cron (hasta un minuto) | Aceptable para este caso; se comunica en la interfaz ("llega alrededor de las 8:00") |
| Errores de zona horaria | UTC + zona por usuario, fechas puras para `date`, pruebas dedicadas |
| Privacidad de fotos y mensajes | Buckets privados, URLs firmadas, EXIF limpio, sin analítica de terceros, repositorio privado |
| Licencias (fuentes, assets, personajes) | Fuentes OFL (Google Fonts/Fontsource), assets propios o libres, personajes solo como guiño privado |
| SF Pro no disponible en web ni en Android | Stack `-apple-system` + Inter |
| Service worker sirviendo versiones viejas | Estrategia de actualización con aviso "Hay una versión nueva" |
| Crecimiento desordenado del alcance | ADRs, fases con criterios de salida y backlog priorizado |

---

## 15. Decisiones tomadas y pendientes

### 15.1 Decisiones tomadas

1. **PWA** como plataforma (iOS y Android sin pagar tiendas).
2. **Nombre: AYDE** (nombre de ella, con significado por letra).
3. **Repositorio `ayde-app`**, privado, con scope `@ayde`.
4. **Infraestructura de costo cero con Supabase** y frontend estático.
5. **Angular** en el frontend, con puertos y adaptadores.
6. **Tipografía:** Inter con stack Apple, más fuentes temáticas por Fontsource.
7. **Tono romántico y divertido** con paleta azul y temas intercambiables.
8. **Arquitectura modular** y crecimiento por funcionalidades.

### 15.2 Por confirmar

1. **Significados de A·Y·D·E:** deben ser personales (palabras o recuerdos propios). Combinaciones de ejemplo: *Alma · Y (tú y yo) · Destino · Eterno*; *Abrigo · Ya en casa · Dulzura · Encuentro*; *Abrazos · Y risas · Dulce · Estrella*.
2. Convención del contador (día 0 o día 1) y qué hitos automáticos se quieren.
3. Alcance de recurrencia del calendario en v1.
4. Estilo de videojuego prioritario: arcade/pixel, impacto tipo Metal Slug o fantasía/RPG.
5. Si se adopta la idea de convertir el contador y los hitos en **logros estilo videojuego**.
6. Hosting del frontend (Cloudflare Pages, Vercel o Netlify) y si se compra dominio.
7. **Librería de Web Push** compatible con Deno.
8. Storage de medios desde el inicio: Supabase Storage (más simple) o R2 (más capacidad).
9. Si se usa el segundo proyecto gratuito como staging.

### 15.3 Siguiente entregable sugerido

Scaffolding del monorepo `ayde-app` (comandos y configuración de pnpm, Angular con PWA y Supabase), primera migración con RLS y pruebas, archivo de tokens y temas, esqueleto del motor gráfico (`SceneBase` + registry) y los workflows de CI/CD.

---

## 16. Anexos

### Anexo A · Checklist de lanzamiento

- [ ] Login funciona en iOS y Android; sesión se renueva sin cortes.
- [ ] Registro público desactivado y solo existen las dos cuentas.
- [ ] RLS probada: un usuario ajeno no puede leer ni escribir; la clave secreta no está en el cliente.
- [ ] La PWA se instala en ambos dispositivos y muestra el aviso de nueva versión.
- [ ] Push probado en Android (y en iPhone con la PWA instalada).
- [ ] Mensajes programados y recordatorios llegan a la hora local correcta, sin duplicados.
- [ ] Cambios del otro dispositivo aparecen en tiempo real con la app abierta.
- [ ] Contador coincide en ambos dispositivos y los hitos se disparan una sola vez.
- [ ] Pantalla de bienvenida AYDE con sus significados definitivos.
- [ ] Cuentos con muchas imágenes cargan fluido; lectura offline verificada.
- [ ] 3D probado en un Android de gama media; modo de calidad baja y reducción de movimiento funcionan.
- [ ] Imágenes sin EXIF; bucket privado con URLs firmadas.
- [ ] Contraste, tamaños táctiles y modo lectura verificados.
- [ ] `keep-alive` activo y proyecto sin riesgo de pausa.
- [ ] Backups cifrados configurados y restauración probada.
- [ ] Monitor de uptime activo y límites del plan gratuito revisados.
- [ ] Repositorio privado, sin `.env` ni datos reales en el historial.
- [ ] Licencias de fuentes y assets revisadas.

### Anexo B · Recursos

- **Fuentes:** Google Fonts y Fontsource (`@fontsource/<nombre>`); dafont y 1001fonts (revisar licencia). Inter como base cercana a SF Pro.
- **3D:** Three.js, `troika-three-text`, `angular-three` (opcional), glTF con Draco y KTX2.
- **Animación:** GSAP + ScrollTrigger, Lenis.
- **Calendario:** `rrule`.
- **Backend:** Supabase (Postgres, Auth, Realtime, Storage, Edge Functions), `pg_cron`, `pg_net`, Supabase Vault, `supabase-js` y Supabase CLI.
- **Notificaciones:** Web Push (VAPID) con una librería compatible con Deno.
- **Imágenes:** recodificación en el navegador (canvas/OffscreenCanvas), blurhash; Cloudflare R2 como ruta de crecimiento.
- **Pruebas:** Vitest/Jest, pgTAP (`supabase test db`), Playwright, Lighthouse CI.
- **CI/CD:** GitHub Actions, Cloudflare Pages.

### Anexo C · Glosario

- **PWA:** web instalable que se comporta como una app.
- **BaaS:** backend como servicio (aquí, Supabase).
- **RLS (Row Level Security):** reglas en la base de datos que deciden qué filas puede ver o modificar cada usuario.
- **Edge Function:** función de servidor (Deno) alojada en Supabase.
- **pg_cron / pg_net:** extensiones de Postgres para programar tareas y hacer peticiones HTTP asíncronas.
- **Realtime (Postgres Changes):** envío de cambios de la base de datos a los clientes suscritos.
- **Vault:** almacén de secretos de Supabase.
- **ADR:** registro breve de una decisión de arquitectura.
- **Arquitectura hexagonal (puertos y adaptadores):** diseño donde el dominio no depende de la infraestructura.
- **VAPID:** claves que identifican al servidor ante los servicios de push.
- **Blurhash:** representación mínima de una imagen para mostrar un placeholder mientras carga.
- **RRULE:** estándar para describir eventos que se repiten.
- **DPR:** relación de píxeles del dispositivo (device pixel ratio).

### Anexo D · Fuentes consultadas (diciembre de 2026)

Verifica estas páginas antes de implementar, porque precios y límites cambian:

- Supabase, precios y límites del plan gratuito: https://supabase.com/pricing
- Supabase, programar Edge Functions con `pg_cron`: https://supabase.com/docs/guides/functions/schedule-functions
- Supabase, extensión `pg_net`: https://supabase.com/docs/guides/database/extensions/pg_net
- Cloudflare R2, precios y capa gratuita: https://developers.cloudflare.com/r2/pricing/
- Railway, planes: https://docs.railway.com/pricing/plans
- Render, comportamiento del plan gratuito: https://render.com/free
- Neon, límites del plan gratuito: https://neon.com/docs/introduction/plans
