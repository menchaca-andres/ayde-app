# Plan de arquitectura y desarrollo: AYDE (`ayde-app`)

> Documento vivo · Versión 1.2 · 14 de diciembre de 2026 · Idioma del proyecto y código de dominio: **español neutro**

## Historial de cambios

### v1.1 → v1.2
- **Idioma oficial y lenguaje ubicuo en español neutro:** toda la aplicación (interfaz, notificaciones, documentación) **y también** los nombres de tablas, campos de base de datos, funciones SQL, variables, interfaces y funciones del código se escriben en **español neutro** (sin tildes ni `ñ` en identificadores y sin *Spanglish*).
- **Web Push en Deno cerrado:** se selecciona **`npm:@block65/webcrypto-web-push`** (Web Crypto API + `fetch`, cero dependencias de Node, compatible con claves VAPID base64url y con cabeceras `ttl` / `urgency` para Apple/iOS), encapsulada tras la interfaz `PasarelaPush`.
- **Arquitectura de fluidez por diseño:** Angular **Zoneless** (sin `zone.js`) + `OnPush` + Signals, Optimistic UI, arranque *local-first* con IndexedDB, canvas WebGL persistente en el shell, `@defer`, View Transitions API, `content-visibility: auto`, procesamiento de imágenes/BlurHash en **Web Worker + `OffscreenCanvas`**, control de `backdrop-filter` sobre WebGL y Lenis limitado a escritorio (`pointer: fine`).
- **Corrección de brechas técnicas de la v1.1:**
  - **URLs firmadas vs. caché offline:** almacenamiento local de medios indexado por `recursoId + variante` en IndexedDB/Cache Storage (evita fallos de caché y consumo extra de salida de datos).
  - **Calendario recurrente + push en servidor:** nueva columna `proximo_recordatorio_en` (UTC) en `eventos_calendario` para que el despachador pueda enviar recordatorios de eventos `rrule` y avanzar la siguiente ocurrencia.
  - **Mensajitos instantáneos sin espera de 1 minuto:** disparo inmediato de `despachar-notificaciones` al insertar mensajes instantáneos; `pg_cron` queda para programados, recurrentes y recordatorios.
  - **Seguridad en `pg_net`:** `verify_jwt = false` en `despachar-notificaciones` + cabecera dedicada `x-cron-secret` (en Vault y Edge Secrets) en lugar de exponer `service_role` en la cola de `pg_net`.
  - **Contrato de Push en Service Worker:** definición explícita del contrato `SwPush` / wrapper `sw.js` para *deep links* (`notificationclick`) y ocultamiento de vista previa.
  - **Mantenimiento de actividad fuera de GitHub Actions:** movido a un **Cloudflare Worker con Cron Trigger** (`mantener-activo`), ya que GitHub Actions desactiva crons tras 60 días sin actividad en el repositorio.
  - **Frontera Bun ↔ Deno:** estrategia explícita para evitar acoplamiento frágil entre `packages/contratos` y las Edge Functions.

### v1.0 → v1.1 (resumen)
- Definición del nombre **AYDE**, repositorio `ayde-app` con scope `@ayde`, migración a backend de costo cero con **Supabase**, arquitectura hexagonal en Angular, límites del plan gratuito, copias de seguridad y pruebas RLS con pgTAP.

## Índice

1. Contexto y objetivos
2. Alcance
3. Decisiones de arquitectura y convención de nombres
4. Vista general del sistema
5. Estructura del monorepo
6. Backend (Supabase)
7. Frontend y arquitectura de fluidez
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

PWA privada para dos personas, diseñada y programada en **español neutro**, instalable en iOS y Android sin pagar tiendas de apps y **sin costo de infraestructura**. Incluye cuatro módulos (contador de días de la relación, mensajitos con recordatorios de amor, cuentos y calendario compartido), una pantalla de bienvenida con el nombre AYDE y una capa visual cuidada (diseños 3D, manejo de varias imágenes, efectos) con tono **romántico y divertido**, diseñada desde la base para ofrecer **fluidez de app nativa en Android de gama media**.

**Principios rectores**

1. **Modular por funcionalidad:** agregar una función nueva no obliga a tocar las existentes.
2. **Capas limpias:** el dominio no depende de frameworks ni de proveedores (puertos y adaptadores).
3. **Lenguaje ubicuo en español neutro:** tablas, columnas, funciones, variables e interfaz hablan el mismo idioma sin *Spanglish*.
4. **Fluidez por diseño:** Angular Zoneless, Optimistic UI, caché *local-first* y trabajo pesado fuera del hilo principal desde la Fase 0.
5. **Lo visual está aislado:** 3D y efectos viven en una capa propia, con carga diferida, un solo canvas persistente y degradación elegante.
6. **Privacidad primero:** son fotos y mensajes íntimos; los datos son privados por diseño (RLS en cada tabla, buckets privados, sin analítica de terceros).
7. **Costo cero con ruta de salida:** planes gratuitos con sus límites conocidos y mitigados, y migración limpia si se decide pagar después.
8. **Entrega incremental:** cada fase deja algo usable y verificable en dispositivo real.

---

## 1. Contexto y objetivos

### 1.1 Origen de la idea

Proyecto web dedicado a su novia. Se consideró primero una app nativa, pero implica costos de tienda y fragmentación de plataformas: él usa **iOS** y ella **Android**.

Ideas iniciales:

- Crear **cuentos**.
- Enviar **mensajitos** como recordatorios de que la ama.
- Un apartado tipo **calendario** para los dos.
- Un **contador de días** de la relación.
- Espacio para seguir agregando módulos con el tiempo.

### 1.2 Por qué una PWA y no una app nativa

| Criterio | App nativa | PWA |
|---|---|---|
| Costo | Apple cobra cuota anual de desarrollador; Google, pago único | Sin cuotas de tiendas |
| Plataformas | Dos desarrollos (iOS y Android) o framework multiplataforma | Un solo código para ambas |
| Distribución | Pasa por revisión de las tiendas | Un enlace; se instala desde el navegador |
| Notificaciones | Completas | Android: directas. iOS: solo con la PWA instalada en la pantalla de inicio (iOS 16.4+) |
| Acceso a hardware y APIs | Total | Limitado, pero suficiente para este proyecto |
| Actualizaciones | Pasan por la tienda | Inmediatas |

**Conclusión:** la PWA cubre todo lo necesario. Como la destinataria principal de los mensajes usa Android, las notificaciones push funcionan sin trabas.

### 1.3 Requisitos de arquitectura expresados

- **Idioma y código:** todo el proyecto (interfaz, textos, notificaciones, documentación, **tablas, campos de BD, variables y funciones del código**) en **español neutro**.
- Arquitectura **limpia y escalable**, preparada para crecer por módulos.
- Frontend **muy fluido** y visualmente rico: diseños 3D, manejo de varias imágenes y efectos sin sacrificar rendimiento en Android de gama media.
- Toque **romántico y divertido**.
- Tipografía: estética cercana a **SF Pro**, combinada con fuentes temáticas y estilo videojuego (referencia: logo de *Metal Slug Ultimate Collection*).
- **Gastar cero** en infraestructura.
- Actualización en **tiempo real** con la app abierta y notificaciones push con la app cerrada.

### 1.4 Punto de partida técnico

- Frontend: **Angular**.
- Experiencia previa con Node.js/TypeScript y PostgreSQL (útil para SQL, funciones de base de datos y Edge Functions).

### 1.5 Nombre y repositorio

- **Decisión de nombre:** **AYDE** (el nombre de ella, con un significado personal por cada letra). Es único, corto (cabe bajo el ícono de la pantalla de inicio) y exclusivo para ella. Detalle en §8.9.
- **Repositorio:** `ayde-app` (minúsculas y kebab-case; nombra el producto completo). Paquetes internos con scope `@ayde`.
- **Privado desde el primer commit.** Nunca se suben archivos `.env` (en `.gitignore` desde el inicio) ni fotos o mensajes reales de prueba.

---

## 2. Alcance

### 2.1 Funcional (v1)

- **Pantalla de bienvenida AYDE:** las cuatro letras en 3D, cada una con su significado.
- **Contador de días** con hitos y logros.
- **Mensajitos:** instantáneos, programados y recurrentes, con notificación push.
- **Cuentos:** editor por bloques y lector inmersivo, con imágenes y escenas 3D.
- **Calendario compartido** con recurrencia y recordatorios.
- **Tiempo real:** los cambios del otro aparecen al instante con la app abierta.

### 2.2 No funcional

- Costo de infraestructura cero.
- **Fluidez de alto nivel** en Android de gama media (LCP `< 2.5 s`, INP `< 200 ms`, CLS `< 0.1`, 60 fps en calidad alta / 30 fps estables en baja).
- Lectura offline real (calendario, mensajes y cuentos ya abiertos, incluyendo sus imágenes privadas).
- Accesible (reducción de movimiento, contraste, áreas táctiles de 44 px).
- Seguro y privado.
- Instalable como app en iOS y Android.
- Interfaz y código de dominio en **español neutro**.

### 2.3 Fuera de alcance (v1)

Registro público, chat masivo tipo WhatsApp, apps nativas, monetización, múltiples parejas.

---

## 3. Decisiones de arquitectura y convención de nombres

| # | Decisión | Elección | Motivo | Alternativa / ruta de salida |
|---|---|---|---|---|
| 1 | Plataforma | **PWA** | Un código para iOS y Android, sin cuotas de tienda | App nativa |
| 2 | Repositorio | **Monorepo** `ayde-app` (**Bun** workspaces + Turborepo) | Paquetes compartidos, instalación rápida y CI unificado | Dos repositorios |
| 3 | Frontend | **Angular** (**Zoneless**, standalone, signals, `OnPush`, rutas lazy, `@defer`, View Transitions) | Dominio del framework + máximo rendimiento sin `zone.js` | React + React Three Fiber |
| 4 | Backend | **Supabase** (Postgres, Auth, Realtime, Storage, Edge Functions) | Costo cero y tiempo real incluido | NestJS + Postgres en Railway (~5 USD/mes) |
| 5 | Lógica de servidor | **Funciones SQL (`rpc`)** + **Edge Functions (Deno)** | Sin servidor propio que mantener | Servicio NestJS |
| 6 | Seguridad de datos | **RLS** en todas las tablas + políticas de Storage + `x-cron-secret` en Vault | Solo dos personas acceden a los datos; mínimo privilegio | — |
| 7 | Tareas y envíos | **Disparo inmediato** (mensajitos instantáneos) + **`pg_cron` + `pg_net` → Edge Function** (programados, recurrentes, recordatorios) | Respuesta instantánea en mensajes en vivo y precisión de 1 minuto en programados | `pg-boss` en backend propio |
| 8 | Tiempo real | **Realtime (Postgres Changes)** + push con la app cerrada | Incluido en el plan gratuito | SSE/WebSocket propios |
| 9 | Imágenes | **Web Worker + `OffscreenCanvas`** (variantes WebP/AVIF, BlurHash, limpieza EXIF) + caché local por `recursoId` + Supabase Storage (1 GB) | Sin bloqueos del hilo principal, compatible con offline y URLs firmadas | **Cloudflare R2** (10 GB gratis, sin costo de salida) / `sharp` en servidor |
| 10 | Notificaciones | **Web Push (VAPID)** con **`npm:@block65/webcrypto-web-push`** en Deno | 100% Web Crypto + `fetch`, sin fallos de `node:crypto`, claves base64url y soporte `ttl`/`urgency` para iOS | `jsr:@negrel/webpush` (WebCrypto en JSR, requiere JWK) / FCM |
| 11 | Contratos y tipos | Tipos generados (`supabase gen types`) + **zod** en `packages/contratos`; esquemas ligeros en Deno | Validación fuerte sin acoplar el despliegue de Deno a los workspaces de Bun | OpenAPI |
| 12 | Arquitectura cliente | **Puertos y adaptadores** (hexagonal) + **Optimistic UI** + hidratación *local-first* (IndexedDB) | Independencia del proveedor y respuesta percibida instantánea | — |
| 13 | 3D y movimiento | **Three.js** (canvas persistente en shell) + **CSS Scroll-Driven Animations** + **GSAP** (coreografías) + **Lenis solo en escritorio** | Control visual total sin destruir FPS ni el scroll táctil móvil | `angular-three` |
| 14 | Tipografía | **Inter** + stack Apple + **Fontsource** (carga inicial mínima + lazy por tema) | SF Pro no es licenciable como fuente web; evita CLS | Geist |
| 15 | Hosting frontend | **Cloudflare Pages** | Gratis, rápido y en el mismo ecosistema que Workers/R2 | Vercel, Netlify, Firebase Hosting |
| 16 | CI/CD y keep-alive | **GitHub Actions** (CI/CD y backups) + **Cloudflare Worker Cron Trigger** (`mantener-activo`) | Evita que GitHub pause el ping tras 60 días sin commits | UptimeRobot / Cron-job.org |
| 17 | Idioma y nomenclatura | **Español neutro** en interfaz, documentación, BD, variables y funciones | Lenguaje ubicuo consistente en todo el proyecto | — |

### 3.1 Convención de nomenclatura en español neutro (obligatoria)

- **Todo el dominio en español neutro:** tablas, columnas, funciones SQL, entidades, variables, funciones, servicios, interfaces, rutas y variables CSS.
- **Sin tildes ni `ñ` en identificadores** (para evitar problemas de codificación y herramientas): usar `leido_en`, `anio`, `tamano`, `posicion`, `capitulo`, `descripcion`. Las tildes y la `ñ` sí van siempre en textos visibles al usuario y documentación.
- **Sin *Spanglish*:** evitar mezclas como `getMensajes` o `markMensajeRead`. Usar verbos y sustantivos coherentes en español (`obtenerMensajes`, `marcarMensajeLeido`, `RepositorioMensajes`, `esMiembro`).
- **Estilos por capa:**
  - SQL (tablas, columnas, funciones): `snake_case` en plural para tablas (`mensajes`, `eventos_calendario`) y singular para columnas (`fecha_inicio`, `creado_en`).
  - TypeScript / Angular: `camelCase` para variables y funciones, `PascalCase` para clases/interfaces/tipos, `UPPER_SNAKE_CASE` para constantes globales (`TEMAS`), `kebab-case` para archivos, carpetas, rutas y Edge Functions (`despachar-notificaciones`).
- **Excepciones técnicas universales:** se conservan sin traducir siglas o nombres estándar de protocolos/APIs externas (`id`, `slug`, `url`, `mime`, `rrule`, `blurhash`, `endpoint`, `p256dh`, `auth`, `ttl`, `jsonb`, `utc`, métodos propios de Angular/Supabase/DOM).

> Cada decisión relevante se documenta como ADR (Architecture Decision Record) en `docs/adr/`.

---

## 4. Vista general del sistema

```
 [PWA Android]           [PWA iPhone]
 (Zoneless + IndexedDB + Web Worker)
        \                     /
   Cloudflare Pages (Angular, CDN)
                  |
          supabase-js (HTTPS + WebSocket)
                  |
 ┌────────────── Supabase (plan gratuito) ──────────────┐
 │  Auth (2 usuarios, sin registro público)             │
 │  Postgres + RLS                                      │
 │    ├── Instantáneo: Webhook / pg_net ────┐           │
 │    └── Programado:  pg_cron ──→ pg_net ──┤           │
 │  Realtime (Postgres Changes)             ▼           │
 │  Storage (bucket privado)        Edge Function       │
 │                                  despachar-notificaciones
 │                                  (@block65/webcrypto-web-push)
 └──────────────────────────────────────────┬───────────┘
                                            ▼
               Servicios Web Push (Google FCM / Apple APNs / Mozilla)

 Cloudflare Worker (Cron Trigger): mantener-activo diario (inmune a inactividad de Git)
 GitHub Actions: CI, despliegue, respaldos semanales cifrados
 (Opcional al crecer) Cloudflare R2: medios sin costo de salida de datos
```

---

## 5. Estructura del monorepo

```
ayde-app/
├── apps/
│   └── web/                          # Angular PWA (Zoneless) → @ayde/web
│       └── src/
│           ├── sw.js                 # Wrapper mínimo sobre ngsw-worker.js (push + deep links)
│           └── app/
├── cloudflare/
│   └── mantener-activo/              # Cloudflare Worker con Cron Trigger diario
├── supabase/
│   ├── migrations/                   # Esquema, RLS, funciones SQL, triggers y cron
│   ├── functions/                    # Edge Functions (Deno + deno.json independiente)
│   │   ├── _compartido/              # Interfaz PasarelaPush, validarSecretoCron, tipos BD
│   │   ├── despachar-notificaciones/
│   │   └── firmar-subida-multimedia/ # Solo si se adopta R2
│   ├── tests/                        # Pruebas de base de datos (pgTAP)
│   ├── seed.sql
│   └── config.toml                   # verify_jwt = false para despachar-notificaciones
├── packages/
│   ├── contratos/                    # Esquemas zod + tipos generados → @ayde/contratos
│   ├── tokens-diseno/                # Paleta, temas tipográficos, espaciado → @ayde/tokens-diseno
│   └── configuracion/                # eslint, tsconfig, prettier base → @ayde/configuracion
├── docs/
│   ├── adr/                          # Architecture Decision Records
│   └── plan.md                       # Documento de arquitectura vigente
├── .github/workflows/                # CI, despliegue y respaldos semanales cifrados
├── bun.lock
└── turbo.json
```

**Nota sobre Bun ↔ Deno:** `supabase/functions/` gestiona sus dependencias con su propio `deno.json` (usando prefijos `npm:` / `jsr:`). No importa paquetes del workspace de `Bun` directamente para evitar fricciones al desplegar con `supabase functions deploy`; comparte el contrato de base de datos mediante los tipos generados (`base-datos.tipos.ts`) sincronizados por script en CI.

---

## 6. Backend (Supabase)

### 6.1 Estilo: BaaS con módulos por funcionalidad

No hay servidor propio. Cada funcionalidad se implementa como **tablas + políticas RLS + funciones SQL + (si hace falta) una Edge Function**, agrupadas por módulo en las migraciones.

Dónde vive cada tipo de lógica:

- **Reglas de acceso:** políticas RLS (siempre en la base de datos, nunca solo en el cliente).
- **Operaciones atómicas y reglas sensibles:** funciones SQL (`rpc`), por ejemplo `programar_mensaje` o desbloquear un hito.
- **Efectos externos** (Web Push, cálculo de siguiente ocurrencia `rrule` al despachar): Edge Functions en Deno.
- **Reglas de presentación y casos de uso del cliente:** capa `dominio/` del frontend (§7.1).

Reglas:

- Los módulos se comunican mediante **datos y disparadores** (un hito insertado deja una notificación pendiente), no por llamadas acopladas entre sí.
- La hora actual y las zonas horarias se manejan siempre en UTC en base de datos (`now()`, `AT TIME ZONE`) o con un reloj inyectado en el cliente para pruebas deterministas.

### 6.2 Módulos

| Módulo | Responsabilidad | Piezas |
|---|---|---|
| `autenticacion` | Inicio de sesión y sesión | Supabase Auth, registro público desactivado, tabla `perfiles` |
| `relacion` | Fecha de inicio, hitos y logros | Tablas `relaciones`, `hitos`; función `obtener_contador()`; cron diario `verificar-hitos` |
| `cuentos` | Cuentos, capítulos y bloques | Tablas `cuentos`, `capitulos_cuento` (JSONB); función `publicar_cuento()` |
| `mensajes` | Mensajitos: instantáneos, programados, recurrentes y lectura | Tabla `mensajes`; funciones `programar_mensaje()`, `marcar_mensaje_leido()`; disparador de envío inmediato |
| `calendario` | Eventos, recurrencia y recordatorios | Tabla `eventos_calendario` (con `rrule` y `proximo_recordatorio_en`) |
| `multimedia` | Imágenes y modelos 3D | Bucket privado, tabla `recursos_multimedia`, políticas de Storage |
| `notificaciones` | Suscripciones, envío y auditoría | Tablas `suscripciones_push`, `registro_notificaciones`; Edge Function `despachar-notificaciones` |
| `compartido` | Utilidades | Función `es_miembro(relacion_id)`, tipos y constantes |

### 6.3 Modelo de datos (entidades principales)

| Tabla | Campos clave |
|---|---|
| **`relaciones`** | `id`, `fecha_inicio` (`date` puro), `modo_conteo` (`dia_0` o `dia_1`), `creado_en` |
| **`perfiles`** | `id` (= `auth.users.id`), `relacion_id`, `nombre_visible`, `zona_horaria` (IANA), `avatar_recurso_id`, `creado_en` |
| **`hitos`** | `id`, `relacion_id`, `tipo` (`automatico` / `personalizado`), `titulo`, `umbral_dias` o `fecha_objetivo`, `desbloqueado_en`, `icono`, `tema_id`, `creado_en` |
| **`cuentos`** | `id`, `relacion_id`, `autor_id`, `titulo`, `slug`, `portada_recurso_id`, `tema_id`, `estado` (`borrador` / `publicado`), `publicado_en`, `creado_en`, `eliminado_en` |
| **`capitulos_cuento`** | `id`, `cuento_id`, `posicion`, `titulo`, `bloques` (JSONB), `actualizado_en` |
| **`mensajes`** | `id`, `relacion_id`, `remitente_id`, `destinatario_id`, `tipo` (`instantaneo` / `programado` / `recurrente` / `buzon`), `cuerpo`, `ocultar_vista_previa` (bool), `programado_en` (UTC), `recurrencia` (RRULE o regla simple), `estado`, `intentos`, `enviado_en`, `leido_en`, `creado_en`, `eliminado_en` |
| **`eventos_calendario`** | `id`, `relacion_id`, `creado_por`, `titulo`, `descripcion`, `inicia_en` / `termina_en` (UTC) o `fecha` (`date` puro), `zona_horaria`, `rrule`, `minutos_recordatorio`, **`proximo_recordatorio_en` (UTC)**, `estado_recordatorio`, `categoria`, `creado_en`, `eliminado_en` |
| **`recursos_multimedia`** | `id`, `relacion_id`, `propietario_id`, `tipo`, `ruta_almacenamiento`, `mime`, `ancho`, `alto`, `blurhash`, `variantes` (JSONB), `creado_en` |
| **`suscripciones_push`** | `id`, `usuario_id`, `endpoint`, `p256dh`, `auth`, `agente_usuario`, `creado_en` |
| **`registro_notificaciones`** | `id`, `tipo`, `objetivo_id`, `estado`, `codigo_http`, `error`, `creado_en` (auditoría e idempotencia) |

**Reglas de datos**

- **Fechas y zonas horarias:** `fecha_inicio` de la relación y `fecha` en eventos de día completo son `date` puro. Los eventos con hora van en UTC más su `zona_horaria` IANA. Cada usuario guarda su `zona_horaria` y los recordatorios se calculan en la **hora local del destinatario** (importante si hay husos distintos o cambio de horario de verano).
- **Recordatorios recurrentes en calendario:** `proximo_recordatorio_en` almacena siempre el próximo instante UTC en que debe salir el push. Se calcula al crear/editar el evento y la Edge Function lo recalcula tras cada envío usando `rrule` y la zona horaria del destinatario.
- **Estados de mensaje:** `borrador → programado → enviando → enviado → leido` (y `fallido`).
- **Borrado lógico (`eliminado_en`)** en contenido del usuario.
- **Bloques de cuento (JSONB):** permite mezclar texto, imágenes y escenas sin alterar el esquema.

```json
[
  { "tipo": "texto", "markdown": "Había una vez..." },
  { "tipo": "imagen", "recursoId": "..." },
  { "tipo": "galeria", "recursosIds": ["...", "..."] },
  { "tipo": "cita", "texto": "..." },
  { "tipo": "escena3d", "escenaId": "faroles", "parametros": { "densidad": 0.6 } },
  { "tipo": "efecto", "nombre": "petalos" },
  { "tipo": "separador" }
]
```

### 6.4 Acceso a datos (sin API propia)

El cliente usa `supabase-js` (REST autogenerada sobre tablas + funciones `rpc`).

| Módulo | Operaciones del cliente |
|---|---|
| `autenticacion` | `signInWithPassword`, renovación automática de sesión, `signOut`, `getUser` |
| `relacion` | Leer/actualizar `relaciones`; `rpc('obtener_contador')`; CRUD de `hitos` |
| `cuentos` | CRUD de `cuentos` y `capitulos_cuento`; `rpc('publicar_cuento')` |
| `mensajes` | Insertar; `rpc('programar_mensaje')`; `rpc('marcar_mensaje_leido')`; borrado lógico |
| `calendario` | Consulta por rango (`gte`/`lte`); insertar, actualizar y borrar en `eventos_calendario` |
| `multimedia` | Subida al bucket, alta en `recursos_multimedia`, `createSignedUrl` solo ante fallo de caché local |
| `notificaciones` | Alta y baja en `suscripciones_push` |

### 6.5 Autenticación y seguridad

- **Sin registro público.** Las dos cuentas se crean desde el panel de Supabase. `perfiles` enlaza cada usuario con su `relacion_id`.
- **RLS activada en todas las tablas.** `es_miembro(relacion_id)` define quién puede leer y escribir. Los mensajes solo los ve `remitente_id` o `destinatario_id`; los cuentos en `borrador`, solo su `autor_id`.
- **Claves:** en el cliente solo va la clave publicable. La clave `service_role` **nunca** sale de las Edge Functions ni de los secretos del CI.
- **Autenticación segura para `pg_net` → Edge Function:** en `supabase/config.toml` se configura `verify_jwt = false` únicamente para `despachar-notificaciones`, y se exige una cabecera dedicada `x-cron-secret` (almacenada en **Supabase Vault** y en Edge Function Secrets) validada con comparación en tiempo constante (`validarSecretoCron`). Así **nunca** se expone `service_role` en la cola de `pg_net`.
- **Medios privados:** bucket no público, políticas de Storage por ruta (`<relacion_id>/…`) y URLs firmadas de corta duración.
- **EXIF:** se eliminan los metadatos de las fotos (incluyendo GPS) al recodificarlas en el Web Worker antes de subirlas.
- **CSP:** permite solo los workers/WASM necesarios (Draco/KTX2, OffscreenCanvas) y los orígenes de Supabase.
- **Pruebas de RLS:** pruebas pgTAP automáticas verificando que un usuario ajeno a la relación no puede leer ni escribir nada (§11.1).

### 6.6 Tareas programadas y envíos inmediatos

Se separan dos caminos para combinar **respuesta instantánea** con **bajo consumo de invocaciones**:

| Flujo | Disparador | Qué hace |
|---|---|---|
| **Mensajito instantáneo** | Database Webhook / `pg_net` al insertar (`programado_en <= now()`) | Invoca `despachar-notificaciones` de inmediato; la notificación llega en segundos sin esperar al cron |
| `despachar-pendientes` | `pg_cron` cada minuto | Consulta SQL si hay filas vencidas en `mensajes` o `eventos_calendario.proximo_recordatorio_en <= now()`. **Solo si existen pendientes**, invoca `despachar-notificaciones` con `net.http_post` + `x-cron-secret` |
| Avance de recurrencia | Dentro de `despachar-notificaciones` | Tras enviar un mensaje o recordatorio recurrente, calcula la siguiente ocurrencia (`rrule` en `zona_horaria` del destinatario) y actualiza `programado_en` o `proximo_recordatorio_en` |
| `verificar-hitos` | `pg_cron` diario (SQL) | Detecta hitos alcanzados (100 días, mesiversarios, aniversarios), los registra y genera la notificación pendiente |
| `mantener-activo` | **Cloudflare Worker Cron Trigger** (diario) | Petición ligera a un endpoint/RPC público mínimo para evitar la pausa de Supabase (inmune al límite de 60 días sin commits de GitHub Actions) |
| `respaldo` | GitHub Actions semanal | Volcado cifrado de la base de datos (§11.5) |

**Idempotencia y reintentos**

- Reclamación atómica con `UPDATE mensajes SET estado = 'enviando' WHERE estado = 'programado' AND programado_en <= now() … FOR UPDATE SKIP LOCKED RETURNING *` (y mecanismo equivalente para `eventos_calendario`), evitando duplicados aunque dos ejecuciones coincidan.
- Contador `intentos` y transición a `fallido` tras alcanzar el máximo de reintentos.
- Cada intento queda auditado en `registro_notificaciones`.

### 6.7 Notificaciones push (decisión cerrada para Deno)

- **Librería elegida:** **`npm:@block65/webcrypto-web-push`** en Supabase Edge Functions (Deno).
  - **Por qué:** usa 100% **Web Crypto API (`crypto.subtle`) y `fetch`**, evitando los fallos de `node:crypto` y parseo PEM del paquete clásico `npm:web-push`. Acepta claves VAPID en formato **base64url estándar** (el mismo que usa el navegador en `PushManager.subscribe`), aplica padding constante compatible con Apple/iOS y devuelve las opciones de `fetch` listas para inspeccionar directamente el código HTTP de respuesta.
  - **Alternativa documentada:** `jsr:@negrel/webpush` (WebCrypto nativo en JSR; requiere claves en formato JWK/`CryptoKey`).
  - **Aislamiento:** se encapsula detrás de una interfaz interna `PasarelaPush` (`supabase/functions/_compartido/pasarela-push.ts`) con la función `enviarNotificacionPush` para poder sustituir la librería sin tocar la lógica de negocio.
- **Claves VAPID:** generadas una sola vez y guardadas como secretos de la Edge Function (`VAPID_ASUNTO`, `VAPID_CLAVE_PUBLICA`, `VAPID_CLAVE_PRIVADA`). El permiso al usuario se solicita únicamente tras un gesto explícito.
- **Cabeceras obligatorias para iOS y Android:** enviar siempre `ttl` > 0 (por ejemplo `86400` segundos) y `urgency: 'high'` para evitar que Apple APNs retrase o descarte mensajes cuando el iPhone está en reposo.
- **Contrato de payload y privacidad:** payload breve compatible con el Service Worker (`titulo`, `cuerpo`, `url` para *deep link* en `notificationclick`, y `ocultarVistaPrevia` para mostrar texto genérico en pantalla de bloqueo como *"Tienes un mensajito nuevo"*).
- **Limpieza de suscripciones muertas:** al recibir HTTP `404` o `410` del proveedor push, eliminar la fila de `suscripciones_push` automáticamente.
- **Limitación iOS:** requiere que la PWA esté instalada en la pantalla de inicio (iOS 16.4+). En Android funciona de manera directa.

### 6.8 Tiempo real

- Angular se suscribe a **Realtime (Postgres Changes)** en `mensajes`, `eventos_calendario`, `hitos` y `cuentos`, filtrando por `relacion_id`. RLS protege también los eventos en tiempo real.
- El plan gratuito admite 200 conexiones simultáneas y la app usa 2.
- **App abierta:** los cambios se reflejan al instante. **App cerrada:** llega notificación push. **Al volver a primer plano (`visibilitychange` / reconexión):** se refresca el estado pendiente para compensar cortes en segundo plano de navegadores móviles.

### 6.9 Imágenes y modelos 3D

El plan gratuito de Supabase no incluye transformación de imágenes en servidor, por lo que el procesamiento ocurre en el cliente **sin bloquear la interfaz**:

1. Al elegir una foto, un **Web Worker** usando `createImageBitmap` + `OffscreenCanvas` genera variantes **WebP/AVIF** (≈320, 640, 1280 y 1920 px). Al recodificar se elimina automáticamente el EXIF.
2. En el mismo Worker se calcula el **BlurHash** (placeholder ligero mientras carga).
3. El cliente sube las variantes al bucket privado en `<relacion_id>/<recurso_id>/…`.
4. Inserta la metadata en `recursos_multimedia` (rutas, dimensiones, BlurHash, variantes).
5. **Lectura y caché offline sin romper URLs firmadas:** antes de pedir `createSignedUrl`, el cliente busca la clave `recursoId + variante` en el caché local (**IndexedDB / Cache Storage**). Solo si no existe en local solicita una URL firmada de corta duración, descarga el blob y lo guarda bajo `recursoId + variante`. Así las fotos funcionan offline y no se desperdicia el límite mensual de 5 GB de salida de datos.

**Capacidad:** Supabase Storage ofrece 1 GB gratis (y 5 GB de salida/mes). Si crece, se migra a **Cloudflare R2** (10 GB gratis, 1 millón de escrituras y 10 millones de lecturas/mes, **sin cargos por salida de datos**) firmando subidas desde `firmar-subida-multimedia`.

**Modelos 3D:** glTF comprimidos con **Draco** y texturas **KTX2**, decodificados en Web Workers y servidos desde el mismo almacenamiento.

### 6.10 Migraciones y entornos

- **Desarrollo local** con `supabase start` (Docker): Postgres, Auth, Storage y Edge Functions locales.
- **Migraciones SQL versionadas** en `supabase/migrations/`, aplicadas con `supabase db push` desde el CI, siempre compatibles hacia atrás.
- **Tipos:** `supabase gen types typescript` tras cada migración, sincronizados con `@ayde/contratos` y `supabase/functions/_compartido/`.
- **Entorno `staging` opcional:** el plan gratuito permite 2 proyectos activos (producción + un entorno de preproducción para probar cambios antes de tocar los datos reales).
- `seed.sql` con dos cuentas y datos ficticios (nunca contenido real).

### 6.11 Límites del plan gratuito y mitigaciones

| Límite | Valor aproximado | Mitigación |
|---|---|---|
| Pausa por inactividad | Tras 1 semana sin actividad | **Cloudflare Worker Cron Trigger** (`mantener-activo`) diario + uso habitual de la app |
| Base de datos | 500 MB | Solo texto y metadata; los binarios van a Storage/R2 |
| Almacenamiento | 1 GB | Variantes WebP/AVIF comprimidas; migración a R2 si crece |
| Salida de datos | 5 GB/mes | Variantes responsivas + caché local por `recursoId` en IndexedDB/Cache Storage; R2 sin cargos de salida |
| Edge Functions | 500.000 invocaciones/mes | `pg_cron` solo invoca si hay trabajo pendiente; mensajes instantáneos en volumen de 2 personas son mínimos |
| Realtime | 200 conexiones simultáneas | Se usan 2 |
| Proyectos activos | 2 | Producción + `staging` opcional |
| Recuperación a un punto en el tiempo | No incluida | Respaldos semanales cifrados (§11.5) |
| Transformación de imágenes | No incluida | Web Worker + `OffscreenCanvas` en el cliente |
| Retención de logs | Corta (1 día) | Tabla `registro_notificaciones` propia |

> Verifica los límites vigentes antes de implementar (ver Anexo D).

---

## 7. Frontend y arquitectura de fluidez

### 7.1 Estructura

```
apps/web/src/
├── sw.js                     # Wrapper mínimo sobre ngsw-worker.js (push, deep links)
└── app/
    ├── nucleo/               # Cliente Supabase, autenticacion, push, tema, SW, cache-medios-idb, config
    ├── dominio/              # Entidades, casos de uso y puertos (RepositorioMensajes...); sin dependencias externas
    ├── datos/                # Adaptadores con supabase-js, Realtime y caché local-first
    ├── compartido/           # UI reutilizable (tarjeta-vidrio, botones, sticker, modal, esqueletos)
    ├── graficos/             # TODO lo 3D y los efectos, aislado aquí
    │   ├── motor/            # Servicio WebGL persistente: renderizador, bucle, calidad, compilarAsincrono, liberar
    │   ├── escenas/          # Una clase por escena (bienvenida-ayde, tulipanes, faroles, cielo-nocturno...)
    │   ├── efectos/          # Partículas, shaders, transiciones
    │   └── registro.ts       # escenaId → import() dinámico
    ├── workers/              # Web Workers (procesador-imagenes.worker.ts + BlurHash)
    ├── temas/                # Temas tipográficos y de color, aplicación de variables CSS
    └── modulos/              # Cada módulo con rutas lazy-loaded y @defer
        ├── inicio/
        ├── contador/
        ├── cuentos/
        ├── mensajes/
        └── calendario/
```

### 7.2 Estado, datos y respuesta percibida instantánea

- **Angular Zoneless + `OnPush` + Signals:** se elimina `zone.js` desde el arranque (`provideZonelessChangeDetection()`). Solo se actualizan las vistas ligadas a signals que realmente cambiaron, evitando costos de detección de cambios provocados por Three.js, Realtime o temporizadores.
- **Puertos y adaptadores:** los módulos consumen interfaces en español (`RepositorioMensajes`, `RepositorioCalendario`, `RepositorioCuentos`, `RepositorioRelacion`, `RepositorioMultimedia`) inyectadas por tokens de DI; `datos/` las implementa con `supabase-js`.
- **Optimistic UI por defecto:** al enviar un mensajito, marcar lectura o guardar una cita, el estado en Signals se actualiza al instante y sincroniza en segundo plano (con reversión limpia si la operación falla).
- **Hidratación *local-first*:** al abrir la app, los módulos leen inmediatamente el último estado guardado en **IndexedDB** (objetivo `< 100 ms` sin pantalla en blanco) y luego reconcilian con Supabase y Realtime (*stale-while-revalidate*).

### 7.3 PWA, Service Worker y offline

- Base con `@angular/pwa` (`@angular/service-worker`) para precacheo del App Shell y actualizaciones controladas con aviso *"Hay una versión nueva disponible"*.
- **Wrapper `sw.js` (`importScripts('./ngsw-worker.js')`)** o contrato explícito de `SwPush`: garantiza control limpio sobre `push`, privacidad en pantalla de bloqueo (`ocultarVistaPrevia`) y `notificationclick` con *deep link* exacto a la ruta correspondiente.
- **Medios offline independientes de tokens:** los cuentos guardan su JSON en IndexedDB y sus imágenes en IndexedDB/Cache Storage por `recursoId + variante` (§6.9), logrando lectura offline real aunque las URLs firmadas hayan expirado.
- Nunca cachear endpoints de autenticación.
- **Instalación guiada y onboarding:** `beforeinstallprompt` en Android; guía visual paso a paso de *"Añadir a pantalla de inicio"* en iOS antes de pedir permiso de notificaciones.

### 7.4 Capa gráfica 3D

**Tecnologías:** Three.js (con shaders propios cuando aporten valor). Alternativa declarativa opcional: `angular-three`.

**Ciclo de vida de escenas:** clase base `EscenaBase` con `iniciar()`, `actualizar(dt)`, `redimensionar()` y `liberar()`, cargadas por `registro.ts` mediante `import()` dinámico.

**Reglas obligatorias para mantener fluidez en Android de gama media**

1. **Sin `zone.js` (Zoneless):** el `requestAnimationFrame` del motor 3D nunca dispara ciclos de detección de cambios en Angular.
2. **Canvas WebGL único y persistente en el App Shell:** se monta un solo renderizador y se intercambian las escenas activas al navegar, en lugar de destruir y recrear contextos WebGL (evita congelamientos de 300–800 ms entre pantallas y respeta el límite de contextos móviles).
3. **Chunk diferido con `@defer`:** Three.js nunca entra en el bundle inicial; se carga solo en rutas o bloques visibles que lo necesitan.
4. **Compilación asíncrona y decodificadores en Workers:** usar `renderer.compileAsync()` y ejecutar `DRACOLoader` / `KTX2Loader` en Web Workers para evitar micro-tirones (*stutter*) al entrar en una escena.
5. **Pausa inteligente:** pausar el bucle al ocultar la pestaña (`visibilitychange`) y cuando el contenedor sale del viewport (`IntersectionObserver`).
6. **Control de resolución y memoria:** limitar DPR (`Math.min(devicePixelRatio, 2)`, y `1.5` en calidad baja) y ejecutar `liberar()` (llamando a `dispose()` de geometrías, materiales y texturas) al desmontar cada escena.
7. **`InstancedMesh` para multitudes** (pétalos, faroles, tulipanes).
8. **Niveles de calidad automáticos (`alta`, `media`, `baja`)** según GPU y `prefers-reduced-motion`:
   - `alta`: escenas completas, `InstancedMesh` denso, *bloom* sutil y `backdrop-filter` controlado.
   - `media`: sin post-procesado, menos partículas, tarjetas translúcidas sin `backdrop-filter` sobre el canvas WebGL.
   - `baja` / `prefers-reduced-motion`: fallback elegante en CSS/SVG sin WebGL activo.
9. **Restricción estricta de `backdrop-filter` sobre WebGL:** evitar difuminados pesados (`blur > 10px`) sobre el canvas 3D en dispositivos móviles; usar degradados translúcidos + bordes luminosos en calidad media/baja para conservar la estética "liquid glass" con una fracción del costo de GPU.
10. Audio opcional y apagado por defecto.

### 7.5 Imágenes y galerías

- Procesamiento (variantes WebP/AVIF, BlurHash y limpieza EXIF) en **Web Worker + `OffscreenCanvas`** (§6.9).
- `srcset`/`sizes`, `loading="lazy"`, `decoding="async"`, `fetchpriority="high"` en la imagen principal (LCP) y BlurHash como placeholder sin saltos de diseño (dimensiones explícitas `width`/`height`).
- **Pre-decodificación:** llamar a `img.decode()` para la siguiente imagen de un cuento o visor antes de que el usuario pase de página.
- Virtualización (Angular CDK Virtual Scroll) y `content-visibility: auto` + `contain-intrinsic-size` en listas largas y capítulos extensos.
- Visor con gestos (pellizco y deslizamiento).

### 7.6 Animación, scroll y transiciones

- **Scroll nativo en móvil, Lenis solo en escritorio:** activar Lenis únicamente en punteros finos (`@media (pointer: fine)`). En Android e iOS se mantiene el scroll inercial nativo del sistema operativo para evitar latencia táctil y *jank*.
- **CSS Scroll-Driven Animations primero:** usar `animation-timeline: scroll()` / `view()` (con degradación progresiva) para revelados y parallax, porque corren en el hilo del compositor sin ocupar JavaScript. Reservar **GSAP** para coreografías narrativas complejas.
- **View Transitions API (`withViewTransitions()` en Angular Router):** transiciones fluidas entre portada, tarjetas de cuentos y sobres de mensajes con costo mínimo.
- **Solo propiedades de compositor:** animar únicamente `transform`, `opacity` y `clip-path`. Usar `will-change` de forma puntual y temporal.
- Respetar siempre `prefers-reduced-motion`.

### 7.7 Accesibilidad e idioma

- Todo el texto visible, mensajes de error, notificaciones y etiquetas `aria-label` en **español neutro**.
- Contraste verificado (AA) sobre fondos oscuros, gradientes y superficies translúcidas.
- Áreas táctiles mínimas de `44 × 44 px` y foco visible.
- `alt` descriptivo en imágenes y **modo lectura sin efectos** en cuentos.
- Formateo de fechas y números con `Intl` en español (`es-419` / `es`).

### 7.8 Presupuestos de rendimiento y fluidez (medibles en CI y dispositivo real)

| Métrica | Objetivo | Cómo se garantiza |
|---|---|---|
| Bundle inicial JS | `< 150 KB` gzip | Angular Zoneless, rutas lazy, `@defer` para 3D/GSAP/editor/`rrule` |
| Arranque desde caché local | `< 100 ms` a contenido útil | App Shell SW + hidratación desde IndexedDB |
| LCP (Android gama media, 4G) | `< 2.5 s` | `fetchpriority="high"`, fuentes mínimas, sin WebGL bloqueante |
| INP (interacción táctil) | `< 200 ms` | Sin `zone.js`, imágenes en Web Worker, Optimistic UI |
| CLS (estabilidad visual) | `< 0.1` | Dimensiones fijas en imágenes, `font-display: swap`, esqueletos |
| Framerate 3D | 60 fps (`alta`) / 30 fps estables (`baja`) | Canvas persistente, `InstancedMesh`, sin `backdrop-filter` masivo sobre WebGL |

---

## 8. Sistema de diseño

### 8.1 Principio

**70% elegante, 30% juguetón.** La base transmite romanticismo y las sorpresas aportan diversión. Estética de vidrio (*glassmorphism* ligero, adaptado al presupuesto de GPU móvil) como lenguaje común, con micro-interacciones pulidas.

### 8.2 Paleta (tokens)

```css
:root {
  --azul-profundo: #1b2a6b;  /* fondos nocturnos */
  --azul-cielo:    #6ea8ff;  /* color principal */
  --rosa-tulipan:  #ff8fb8;  /* acento romántico */
  --lavanda:       #b9a2ff;  /* acento suave */
  --crema:         #fff6e8;  /* texto claro, papel de cuento */
  --kuromi:        #7a3cff;  /* toques traviesos (botones, easter eggs) */
}
```

Un cielo nocturno azul con luces suaves es la base visual. Se contemplan modo oscuro (principal) y claro, con contraste validado.

### 8.3 Tipografía

#### 8.3.1 SF Pro en la web
- **Licencia:** Apple no permite alojar SF Pro como fuente web.
- **Solución:** stack de sistema + **Inter** (en iPhone se ve SF Pro real; en Android y escritorio, Inter):

```css
--fuente-ui: -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif;
```

#### 8.3.2 Referencia estilo videojuego (*Metal Slug*)
El logo de *Metal Slug* es *lettering* a medida (cromo, bisel y contorno grueso). El estilo se logra combinando una **fuente display pesada + efectos CSS/SVG o 3D**.

#### 8.3.3 Roles tipográficos y disciplina de carga

Para no penalizar el arranque ni provocar saltos visuales (CLS), se arranca con **2–3 fuentes núcleo** y las demás se cargan **bajo demanda por tema (`tema_id`)** mediante **Fontsource** (alojadas en el proyecto, subset latino, `font-display: swap`):

| Rol | Fuente | Carga | Uso |
|---|---|---|---|
| Interfaz *(núcleo)* | Stack Apple + Inter | Inicial | Calendario, formularios, textos funcionales |
| Romántica *(núcleo)* | Cormorant Garamond (+ Great Vibes en portadas) | Lazy (cuentos/portada) | Cuentos, dedicatorias |
| Divertida | Fredoka / Baloo 2 | Lazy (tema `divertido`) | Botones, etiquetas, stickers |
| Manuscrita | Caveat / Patrick Hand | Lazy (mensajitos) | Notas escritas a mano |
| Gamer | Press Start 2P / Silkscreen (con moderación) | Lazy (contador/logros) | Nivel y logros |
| Impacto | Bungee / Black Ops One | Lazy (títulos especiales) | Títulos estilo videojuego |

#### 8.3.4 Catálogo de fuentes tipo videojuego (gratis, Google Fonts / Fontsource)

| Estilo | Fuentes |
|---|---|
| Pixel / arcade retro | Press Start 2P, Silkscreen, Pixelify Sans, VT323 |
| Impacto / militar (estilo Metal Slug) | Black Ops One, Bungee, Russo One, Anton, Rammetto One |
| Sci-fi / futurista | Orbitron, Audiowide, Rajdhani |
| Fantasía / RPG | Cinzel, Pirata One, MedievalSharp |
| Redondeadas y tiernas | Fredoka, Baloo 2 |

#### 8.3.5 Variables y temas intercambiables

```css
:root {
  --fuente-ui: -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif;
  --fuente-cuento: "Cormorant Garamond", serif;
  --fuente-titulo: "Bungee", sans-serif;
  --fuente-pixel: "Press Start 2P", monospace;
}
```

```ts
export const TEMAS = {
  romantico: { titulo: '"Great Vibes"', cuerpo: '"Cormorant Garamond"', acento: 'var(--rosa-tulipan)' },
  divertido: { titulo: '"Fredoka"',     cuerpo: '"Inter"',              acento: 'var(--kuromi)' },
  arcade:    { titulo: '"Press Start 2P"', cuerpo: '"Inter"',           acento: 'var(--azul-cielo)' },
};
```

Cada cuento, hito o evento puede guardar un `tema_id`; al abrirlo, el frontend carga su fuente si aún no está en memoria y aplica las variables CSS.

#### 8.3.6 Texto metálico estilo logo de videojuego

**En CSS:**

```css
.titulo-metal {
  font-family: var(--fuente-titulo);
  background: linear-gradient(180deg, #fff 0%, #aab 45%, #555 50%, #ddd 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-stroke: 3px #000;
  paint-order: stroke fill;
  filter: drop-shadow(0 4px 0 #000);
}
```

**En 3D:** `TextGeometry` o `troika-three-text` con `MeshStandardMaterial` (`metalness: 1`, `roughness: 0.2`) y *environment map*.

### 8.4 Componentes base

Tarjeta de vidrio (con variante ligera sin `backdrop-filter` para calidad media/baja), botón con micro-interacción, sticker, burbuja de nota manuscrita, tarjeta de logro, página de cuento con letra capital, selector de tema y esqueletos de carga.

### 8.5 Gamificación romántica

- **Contador:** *"Nivel 400 desbloqueado"* con barra de progreso hacia el siguiente hito.
- **Hitos como logros:** *"100 días juntos"*, *"Primer viaje"*, con animación de trofeo y confeti.
- **Mensajitos:** llegan como notas manuscritas o *"cartas de misión"* con sello.
- **Calendario:** citas como *"misiones"* y fechas especiales con brillo.
- **Cuentos:** estética de libro ilustrado con letra capital y transiciones suaves.

### 8.6 Efectos 3D y visuales

- **Tulipanes:** campo de tulipanes en 3D con `InstancedMesh` o pétalos suaves al abrir un cuento.
- **Faroles flotantes** (guiño a Rapunzel): luces ascendiendo en un cielo azul nocturno.
- **Toque en pantalla:** destellos o corazones ligeros (partículas reutilizadas en pool, sin crear nodos DOM masivos).
- **Texto metálico** para títulos especiales (§8.3.6).

### 8.7 Efectos por módulo

| Módulo | Tema | Efectos |
|---|---|---|
| Inicio / portada | `romantico` | Cielo nocturno azul, faroles flotantes, parallax ligero |
| Contador | `arcade` + `romantico` | Barra de nivel, confeti de logros, contador animado |
| Mensajitos | `divertido` | Sobre que se abre, corazones al tocar, nota manuscrita |
| Cuentos | `romantico` | Pétalos, campo de tulipanes, transiciones suaves, escenas 3D |
| Calendario | UI limpia + acentos | Brillo en fechas especiales, transiciones nativas |

### 8.8 Guiños y easter eggs

- Detalles sutiles inspirados en **Kuromi** y **Snoopy** (por ejemplo, un *"modo Kuromi"* como tema oculto), además de referencias a **Rapunzel** (faroles) y **tulipanes**.
- Uso estrictamente privado dentro del regalo personal (no apto si algún día se publica comercialmente).

### 8.9 Nombre y pantalla de bienvenida (AYDE)

**Opciones de ejemplo por letra** (pueden definirse más adelante con palabras y recuerdos personales):

| Letra | Opciones |
|---|---|
| **A** | Alma · Amor · Abrigo · Abrazo · Ancla |
| **Y** | **"Y" como "tú y yo"** · Yo contigo · Ya en casa · Ya eres mi hogar |
| **D** | Destino · Dulzura · Despertar · Dedicado |
| **E** | Eterno · Esencia · Encuentro · Estrella · Elegida |

**Pantalla de bienvenida (§9.5):** las cuatro letras **A·Y·D·E** en 3D (metálico o cristal) que al tocarlas revelan su significado con pétalos o faroles, con versión CSS limpia para calidad baja y `prefers-reduced-motion`.

---

## 9. Especificación por funcionalidad

### 9.1 Contador de días

- **Reglas:** cálculo por fecha de calendario en la zona del usuario (no por diferencia exacta de 24 h). El día inicial puede contar como `dia_0` o `dia_1` (configurable). La lógica vive en `dominio/` y se valida contra `rpc('obtener_contador')`.
- **Hitos automáticos:** múltiplos de 100 días, mesiversarios y aniversarios (detectados por el cron diario `verificar-hitos`), más hitos personalizados.
- **Aceptación:** el contador coincide en ambos dispositivos; cada hito dispara animación y notificación una sola vez.

### 9.2 Mensajitos

- **Tipos:** `instantaneo`, `programado` (en hora local del destinatario), `recurrente` y `buzon` opcional de mensajes prearmados.
- **Estados:** `borrador → programado → enviando → enviado → leido` (y `fallido`).
- **Entrega:**
  - **Instantáneos:** actualización optimista en UI + disparo inmediato a `despachar-notificaciones` (llega en segundos aunque la app esté cerrada).
  - **Programados y recurrentes:** `pg_cron` cada minuto + `despachar-notificaciones` (precisión de hasta un minuto).
- **UI:** bandeja con no leídos, vista de nota manuscrita, sobre animado, marca de lectura y opción `ocultar_vista_previa` en pantalla de bloqueo.
- **Aceptación:** un mensaje instantáneo llega en segundos; uno programado llega en torno a su hora local sin duplicados ante reintentos.

### 9.3 Cuentos

- **Editor:** por bloques (`texto`, `imagen`, `galeria`, `cita`, `escena3d`, `efecto`, `separador`), subida de fotos procesada en Web Worker, vista previa por tema y autoguardado de borrador.
- **Lector:** modo inmersivo con transiciones por capítulo, escenas 3D con `@defer`, pre-decodificación de imágenes y **modo lectura sin efectos**.
- **Offline:** los cuentos abiertos se guardan en IndexedDB junto con sus variantes de imagen indexadas por `recursoId`.
- **Aceptación:** un cuento con 20 imágenes se desplaza fluido en Android de gama media y sigue cargando todas sus fotos offline incluso tras expirar las URLs firmadas.

### 9.4 Calendario compartido

- **Vistas:** mes, semana y agenda. Categorías (*citas*, *fechas especiales*, *visitas*).
- **Recurrencia y recordatorios:** estándar RRULE (`rrule`). El cliente expande las ocurrencias del rango visible y el servidor usa `proximo_recordatorio_en` (UTC) para despachar el push X minutos antes en la hora local del destinatario y calcular la siguiente ocurrencia.
- **Aceptación:** un evento creado por uno aparece en tiempo real en el otro dispositivo; los recordatorios (incluso de eventos recurrentes) llegan puntualmente.

### 9.5 Pantalla de bienvenida AYDE

- **Comportamiento:** se muestra la primera vez que ella abre la app y queda accesible desde la portada.
- **Accesibilidad y fluidez:** entendible por sí sola sin explicaciones; versión CSS instantánea si hay `prefers-reduced-motion` o calidad baja.

---

## 10. Cómo crece el sistema

Para añadir un módulo nuevo (álbum de fotos, lista de deseos, mapa de lugares, cápsula del tiempo):

1. Migración SQL con tabla en español, políticas RLS, funciones `rpc` y pruebas pgTAP.
2. Regenerar tipos y agregar esquemas en `packages/contratos/` (y sincronizar tipos en `supabase/functions/_compartido/` si aplica).
3. En Angular: entidad y puerto en `dominio/`, adaptador en `datos/` y módulo lazy-loaded en `modulos/`.
4. Si requiere visuales: escena en `graficos/escenas/` registrada en `registro.ts` y tema opcional en `temas/`.
5. Si requiere efectos externos: Edge Function dedicada.
6. ADR breve en `docs/adr/`.

---

## 11. Calidad, CI/CD y operación

### 11.1 Pruebas

- **Unitarias de dominio** (Vitest) con reloj inyectado.
- **Base de datos (pgTAP)** con `supabase test db`: verificación estricta de RLS (usuario ajeno bloqueado), funciones `rpc`, reclamación atómica y cálculo de hitos.
- **Web Push en Deno:** prueba de integración local de `despachar-notificaciones` validando firma VAPID, cifrado y manejo de códigos `404`/`410` con `@block65/webcrypto-web-push`.
- **E2E (Playwright)** contra Supabase local: inicio de sesión, mensajitos, cuentos y calendario.
- **Pruebas de zonas horarias** (incluyendo cambios de horario de verano) y cálculo de `proximo_recordatorio_en`.
- **Rendimiento:** Lighthouse CI con presupuestos (§7.8) y perfilado manual en un Android de gama media real.

### 11.2 CI/CD

**CI (GitHub Actions en cada PR y en `main`)**
1. Instalar dependencias (`bun install --frozen-lockfile`, con caché).
2. Lint y verificación de tipos.
3. Tests unitarios y `supabase test db` (pgTAP).
4. Build del frontend + verificación de presupuestos de tamaño.
5. E2E con Playwright en flujos críticos.

**CD (al fusionar en `main`)**

| Pieza | Cómo se despliega |
|---|---|
| **Frontend (PWA)** | Integración Git de Cloudflare Pages (preview por rama) |
| **Base de datos** | `supabase db push` |
| **Edge Functions** | `supabase functions deploy` |
| **Worker `mantener-activo`** | `wrangler deploy` (solo cuando cambia `cloudflare/mantener-activo/`) |

**Flujo de trabajo:** ramas cortas (`feat/contador`, `fix/push-ios`), *branch protection* en `main`, commits convencionales (`feat:`, `fix:`), Husky + lint-staged.

**Nota sobre `mantener-activo` y respaldos en GitHub Actions:**
- `mantener-activo` vive en **Cloudflare Workers (Cron Trigger)** porque GitHub Actions desactiva workflows programados tras 60 días sin commits en el repositorio.
- Para `respaldo.yml` (semanal en GitHub Actions), revisar alertas o activar un disparador manual/externo si el repositorio pasa más de 60 días sin actividad.

### 11.3 Entornos

`local` (Supabase en Docker), `prod` y, opcionalmente, `staging` (segundo proyecto gratuito de preproducción).

### 11.4 Observabilidad

- Tabla `registro_notificaciones` para auditar envíos (`enviado`/`fallido`, `codigo_http`) y `cron.job_run_details` para ejecuciones de `pg_cron`.
- Monitor de disponibilidad gratuito sobre la PWA y reporte ligero de errores del cliente con datos sensibles filtrados.
- Sin analítica de terceros.

### 11.5 Copias de seguridad

- **Base de datos:** volcado semanal cifrado (GPG/age) guardado en almacenamiento privado.
- **Medios:** exportación periódica del bucket a almacenamiento privado (o R2).
- **Prueba de restauración:** restaurar al menos una vez en entorno local antes de cargar contenido real.

---

## 12. Infraestructura y costos

| Pieza | Dónde | Costo |
|---|---|---|
| Frontend (PWA) | Cloudflare Pages | $0 |
| `mantener-activo` diario | Cloudflare Workers (Cron Trigger) | $0 |
| Base de datos, Auth, Realtime, Edge Functions | Supabase (plan gratuito) | $0 |
| Imágenes y modelos 3D | Supabase Storage (1 GB); Cloudflare R2 si crece (10 GB gratis, sin costo de salida) | $0 |
| CI/CD y respaldos | GitHub Actions | $0 (revisar cuota mensual en repo privado) |
| Dominio propio | Opcional | Pago anual si se compra |

**Ruta de salida si algún día se decide pagar:**
- **Supabase Pro** (~25 USD/mes): elimina pausa por inactividad y amplía límites.
- **Backend propio:** NestJS + PostgreSQL en Railway Hobby (~5 USD/mes, siempre encendido). Los puertos/adaptadores y el SQL versionado permiten migrar sin reescribir la UI.

---

## 13. Roadmap por fases

Esfuerzo relativo: S (pequeño), M (medio), L (grande).

### Fase 0 · Fundamentos y base de fluidez (M)
- [ ] Monorepo `ayde-app` (Bun workspaces + Turborepo), `@ayde/*`, `.gitignore` con `.env`.
- [ ] Angular **Zoneless** (`OnPush`, Signals, `withViewTransitions()`), puertos y adaptadores en español, PWA (`@angular/pwa` + `sw.js`), tokens de diseño y CI base.
- [ ] `supabase init` local, primera migración (`relaciones`, `perfiles`, `es_miembro()`, RLS y pruebas pgTAP) y `supabase/config.toml`.
- [ ] Creación de las dos cuentas sin registro público y `seed.sql` ficticio.
- [ ] Despliegue inicial en Cloudflare Pages, `supabase db push` desde CI y **Cloudflare Worker `mantener-activo`**.

**Criterio de salida:** inicio de sesión en ambos dispositivos, app instalable, RLS verificada con pgTAP, arranque instantáneo desde caché y `mantener-activo` funcionando.

### Fase 1 · Bienvenida, contador y portada (M)
- [ ] Motor gráfico base (`EscenaBase`, **canvas WebGL persistente en el shell**, `registro.ts` con `@defer`, `compileAsync`, niveles de calidad y pausa por visibilidad).
- [ ] Pantalla de bienvenida AYDE (versión 3D y fallback CSS sin movimiento; textos configurables para actualizar los significados definitivos después).
- [ ] Módulo `relacion`: `obtener_contador()`, `hitos`, cron diario `verificar-hitos` y animaciones de logro.
- [ ] Primera medición de rendimiento (LCP/INP/FPS) en un Android de gama media real.

**Criterio de salida:** contador sincronizado, bienvenida fluida y degradación probada en hardware real.

### Fase 2 · Mensajitos y Web Push en Deno (L)
- [ ] Tablas `mensajes`, `suscripciones_push`, `registro_notificaciones`, RPCs (`programar_mensaje()`, `marcar_mensaje_leido()`) y políticas RLS.
- [ ] Realtime + Optimistic UI + hidratación desde IndexedDB.
- [ ] Edge Function `despachar-notificaciones` con **`npm:@block65/webcrypto-web-push`** tras interfaz `PasarelaPush`, autenticación por **`x-cron-secret`** (`verify_jwt = false`), `ttl`/`urgency` para iOS y limpieza de `404`/`410`.
- [ ] Disparo inmediato para mensajitos instantáneos + `pg_cron` (`despachar-pendientes`) con reclamación atómica para programados y recurrentes.
- [ ] Onboarding de instalación y permisos, bandeja y nota manuscrita.

**Criterio de salida:** push instantáneo llega en segundos y programados a su hora local en Android (y en iOS instalado), sin duplicados.

### Fase 3 · Cuentos y pipeline de imágenes off-main-thread (L)
- [ ] **Web Worker + `OffscreenCanvas`** (`procesador-imagenes.worker.ts`) para variantes WebP/AVIF, BlurHash y limpieza EXIF.
- [ ] Caché local de medios en **IndexedDB/Cache Storage indexado por `recursoId + variante`** (compatible con URLs firmadas y lectura offline).
- [ ] `cuentos` y `capitulos_cuento` (JSONB), editor por bloques con autoguardado y lector inmersivo con `img.decode()`, `content-visibility: auto` y modo lectura.
- [ ] Primer **respaldo cifrado real** y prueba de restauración local.

**Criterio de salida:** cuento con 20 imágenes y escena 3D navega fluido y se lee completo offline tras expirar URLs firmadas.

### Fase 4 · Calendario compartido (M)
- [ ] `eventos_calendario` con `fecha`, `inicia_en`/`termina_en`, `rrule` y **`proximo_recordatorio_en`**.
- [ ] Expansión de ocurrencias en cliente + avance de `proximo_recordatorio_en` en `despachar-notificaciones` para recordatorios recurrentes.
- [ ] Vistas mes, semana y agenda con Optimistic UI y Realtime.

**Criterio de salida:** eventos sincronizados y recordatorios (únicos y recurrentes) puntuales en la zona horaria del destinatario.

### Fase 5 · Capa visual avanzada (L)
- [ ] Escenas finales: campo de tulipanes, faroles flotantes, cielo nocturno (`InstancedMesh`, Draco/KTX2 en workers).
- [ ] Texto metálico 3D, shaders y post-procesado solo en calidad alta.
- [ ] CSS Scroll-Driven Animations + Lenis solo en escritorio (`pointer: fine`).
- [ ] Temas tipográficos lazy y easter eggs (*"modo Kuromi"*).

**Criterio de salida:** 60 fps en calidad alta / 30 fps estables en Android de gama media sin sobrecalentamiento ni *jank*.

### Fase 6 · Pulido y entrega (M)
- [ ] Auditoría de accesibilidad, contraste, español neutro y `prefers-reduced-motion`.
- [ ] Verificación de presupuestos (§7.8) en Lighthouse CI y dispositivo real.
- [ ] Revisión final de límites gratuitos, respaldos y checklist de lanzamiento (Anexo A).

---

## 14. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Supabase pausa el proyecto por inactividad (y GitHub Actions pausa crons tras 60 días sin commits) | `mantener-activo` en **Cloudflare Worker Cron Trigger** (independiente de Git) + vigilancia de disponibilidad |
| URLs firmadas rompen el caché del Service Worker y la lectura offline | Caché local en IndexedDB/Cache Storage indexado por **`recursoId + variante`** |
| `backdrop-filter` sobre WebGL desploma los FPS en Android | Restringir blur sobre WebGL solo a calidad alta; usar degradados translúcidos en media/baja |
| Lenis empeora la respuesta táctil en móvil | Activar Lenis solo en `@media (pointer: fine)` y mantener scroll nativo en móvil |
| Procesamiento de imágenes congela la interfaz al subir fotos | Ejecutar redimensionado WebP/AVIF y BlurHash en **Web Worker + `OffscreenCanvas`** |
| Recordatorios de eventos recurrentes no se disparan en servidor | Columna `proximo_recordatorio_en` (UTC) actualizada en `despachar-notificaciones` con `rrule` |
| Incompatibilidad de Web Push en Deno | Cerrado con **`npm:@block65/webcrypto-web-push`** (WebCrypto puro) detrás de `PasarelaPush` |
| Exposición de `service_role` en cola de `pg_net` | `verify_jwt = false` + cabecera dedicada `x-cron-secret` en Vault y Edge Secrets |
| Mezcla de idiomas (*Spanglish*) o errores por tildes/`ñ` en código/SQL | Convención estricta §3.1: español neutro sin tildes ni `ñ` en identificadores |
| Error en políticas RLS | RLS en todas las tablas + pruebas pgTAP obligatorias en CI |
| Superación de límites gratuitos (1 GB Storage / 5 GB salida) | Variantes comprimidas, caché local por `recursoId` y migración a Cloudflare R2 |
| Pérdida de datos íntimos | Respaldos semanales cifrados con restauración probada |
| Push restringido en iOS | Onboarding guiado para instalar la PWA en pantalla de inicio + cabeceras `ttl` y `urgency: 'high'` |
| Errores de zona horaria o cambio de horario de verano | UTC + `zona_horaria` IANA del destinatario, fechas `date` puras y pruebas dedicadas |

---

## 15. Decisiones tomadas y pendientes

### 15.1 Decisiones tomadas

1. **Idioma y código:** todo el proyecto —interfaz, documentación, tablas, columnas, variables y funciones— en **español neutro** (convención §3.1).
2. **Plataforma:** PWA instalable en iOS y Android sin cuotas de tienda.
3. **Nombre y repositorio:** **AYDE** / `ayde-app` privado con scope `@ayde`.
4. **Infraestructura de costo cero:** Supabase + Cloudflare Pages + **Cloudflare Worker (`mantener-activo`)**.
5. **Frontend:** Angular **Zoneless** + Signals + puertos y adaptadores + arquitectura de fluidez (§7.8).
6. **Web Push en Deno:** **`npm:@block65/webcrypto-web-push`** encapsulada en `PasarelaPush`.
7. **Medios y offline:** almacenamiento inicial en **Supabase Storage** (ruta de migración a Cloudflare R2 si se acerca a 1 GB); procesamiento en Web Worker (`OffscreenCanvas`) + caché local indexado por `recursoId + variante`.
8. **Entornos:** inicio con `local` (Docker) + `prod`, incorporando `staging` (segundo proyecto gratuito de Supabase) a partir de la Fase 3 cuando haya contenido real.
9. **Tipografía y tono:** Inter + stack Apple + Fontsource (carga controlada); tono romántico y divertido con paleta azul.

### 15.2 Por confirmar

1. **Significados definitivos de A·Y·D·E** *(puede quedar pendiente y configurarse fácilmente antes de entregar la app)*.
2. Convención del contador (`dia_0` o `dia_1`) e hitos automáticos deseados.
3. Alcance de excepciones de recurrencia en el calendario para v1.
4. Estilo de videojuego prioritario: arcade/pixel, impacto tipo *Metal Slug* o fantasía/RPG.
5. Si se adopta la gamificación de contador e hitos como logros estilo videojuego.
6. Si se compra dominio propio o se usa el subdominio gratuito de Cloudflare Pages.

### 15.3 Siguiente entregable sugerido

Scaffolding del monorepo `ayde-app` (Bun workspaces + Turborepo, Angular Zoneless con PWA y `sw.js`, Supabase local con primera migración en español + RLS + pgTAP, Cloudflare Worker `mantener-activo`, tokens de diseño y CI base).

---

## 16. Anexos

### Anexo A · Checklist de lanzamiento

- [ ] Interfaz, notificaciones, BD y código revisados en **español neutro** (sin *Spanglish* ni tildes/`ñ` en identificadores).
- [ ] Inicio de sesión funciona en iOS y Android; sesión se renueva sin cortes; registro público desactivado.
- [ ] RLS probada con pgTAP; `service_role` nunca en cliente ni en cabeceras de `pg_net`.
- [ ] PWA instalable en iOS y Android con aviso de nueva versión y `sw.js` probado.
- [ ] Push probado con `@block65/webcrypto-web-push` en Android y en iPhone instalado (`ttl` + `urgency: 'high'`).
- [ ] Mensajitos instantáneos llegan en segundos; programados y recordatorios recurrentes llegan a su hora local sin duplicados.
- [ ] Realtime y Optimistic UI verificados entre ambos dispositivos.
- [ ] Contador coincide en ambos dispositivos y cada hito se dispara una sola vez.
- [ ] Pantalla de bienvenida AYDE con significados definitivos y fallback CSS.
- [ ] Cuentos con 20 imágenes cargan fluidos y conservan todas sus fotos offline tras expirar URLs firmadas.
- [ ] Pipeline de imágenes verificado en Web Worker sin congelar el hilo principal ni filtrar EXIF.
- [ ] Presupuestos cumplidos en un Android de gama media real (LCP `< 2.5 s`, INP `< 200 ms`, CLS `< 0.1`, 60/30 fps).
- [ ] Cloudflare Worker `mantener-activo` activo y verificado.
- [ ] Respaldos cifrados configurados y restauración probada en local.
- [ ] Repositorio privado, sin `.env` ni datos reales en el historial; licencias revisadas.

### Anexo B · Recursos

- **Frontend y fluidez:** Angular (Zoneless, Signals, `@defer`, `withViewTransitions()`), IndexedDB, Web Workers + `OffscreenCanvas`, CSS Scroll-Driven Animations, View Transitions API.
- **Fuentes:** Google Fonts y Fontsource (`@fontsource/<nombre>`).
- **3D y animación:** Three.js, `troika-three-text`, glTF (Draco + KTX2 en workers), GSAP (coreografías), Lenis (solo escritorio).
- **Calendario:** `rrule`.
- **Backend:** Supabase (Postgres, Auth, Realtime, Storage, Edge Functions), `pg_cron`, `pg_net`, Supabase Vault, `supabase-js`, Supabase CLI.
- **Notificaciones (Deno):** `npm:@block65/webcrypto-web-push` (alternativa: `jsr:@negrel/webpush`).
- **Infraestructura gratuita:** Cloudflare Pages, Cloudflare Workers (Cron Trigger), Cloudflare R2 (crecimiento), GitHub Actions.
- **Pruebas:** Vitest, pgTAP (`supabase test db`), Playwright, Lighthouse CI.

### Anexo C · Glosario

- **PWA:** aplicación web instalable con soporte offline y notificaciones.
- **Lenguaje ubicuo:** usar el mismo vocabulario del dominio (aquí, español neutro) en el negocio, la base de datos y el código.
- **Zoneless (Angular):** modo sin `zone.js` donde la interfaz se actualiza únicamente a partir de Signals y eventos explícitos, mejorando rendimiento e INP.
- **Optimistic UI:** actualizar la interfaz al instante antes de esperar la confirmación del servidor, revirtiendo solo si hay error.
- **INP (Interaction to Next Paint):** métrica de fluidez que mide cuánto tarda la interfaz en responder visualmente tras un toque o clic.
- **`OffscreenCanvas`:** API que permite procesar imágenes y canvas dentro de un Web Worker sin bloquear el hilo principal.
- **View Transitions API:** API nativa del navegador para transiciones fluidas entre vistas.
- **RLS (Row Level Security):** reglas en Postgres que controlan qué filas puede ver o modificar cada usuario.
- **Edge Function:** función de servidor en Deno alojada en Supabase.
- **`pg_cron` / `pg_net`:** extensiones de Postgres para programar tareas y ejecutar peticiones HTTP asíncronas.
- **VAPID:** claves criptográficas que identifican al servidor ante los servicios de Web Push.
- **BlurHash:** cadena mínima que representa una vista previa difuminada mientras carga una imagen.
- **RRULE:** estándar para describir eventos y recordatorios recurrentes.

### Anexo D · Fuentes consultadas (diciembre de 2026)

Verifica estas páginas antes de implementar, ya que precios y límites pueden cambiar:

- Supabase, precios y límites del plan gratuito: https://supabase.com/pricing
- Supabase, programar Edge Functions con `pg_cron`: https://supabase.com/docs/guides/functions/schedule-functions
- Supabase, extensión `pg_net`: https://supabase.com/docs/guides/database/extensions/pg_net
- `@block65/webcrypto-web-push` (Web Push con Web Crypto API): https://github.com/block65/webcrypto-web-push
- Cloudflare Pages, Workers y R2 (capas gratuitas): https://developers.cloudflare.com/r2/pricing/
- Railway, planes: https://docs.railway.com/pricing/plans
- Render, plan gratuito: https://render.com/free
- Neon, límites del plan gratuito: https://neon.com/docs/introduction/plans
