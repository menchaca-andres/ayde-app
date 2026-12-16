# Guía de despliegue y checklist de lanzamiento · AYDE

Infraestructura diseñada con **costo cero** (Supabase gratuito + Cloudflare Pages + Cloudflare Worker Cron + GitHub Actions).

## 1. Preparar Supabase en producción

1. Crear un proyecto en Supabase y desactivar el registro público en **Authentication → Providers → Email** (*Allow new users to sign up*: desactivado).
2. Crear únicamente las dos cuentas de la pareja desde **Authentication → Users** y registrar su relación y perfiles (`relaciones` y `perfiles`) con sus zonas horarias IANA reales.
3. Aplicar todas las migraciones (`000001` a `000005`):
   ```sh
   supabase link --project-ref <PROJECT_REF>
   supabase db push
   ```
4. Generar claves VAPID (Web Push) y cargar secretos en Supabase Edge Functions:
   ```sh
   supabase secrets set \
     CRON_SECRET="<secreto-aleatorio-largo>" \
     VAPID_ASUNTO="mailto:tu-correo@ejemplo.com" \
     VAPID_CLAVE_PUBLICA="<clave-publica-base64url>" \
     VAPID_CLAVE_PRIVADA="<clave-privada-base64url>"
   ```
5. Guardar los secretos de Vault en SQL Editor para que `pg_cron` y el disparador instantáneo llamen a `despachar-notificaciones`:
   ```sql
   SELECT vault.create_secret('https://<PROJECT_REF>.supabase.co/functions/v1/despachar-notificaciones', 'url_despachador_notificaciones');
   SELECT vault.create_secret('<el-mismo-CRON_SECRET>', 'secreto_cron_notificaciones');
   ```
6. Desplegar la Edge Function:
   ```sh
   supabase functions deploy despachar-notificaciones
   ```

## 2. Desplegar frontend en Cloudflare Pages

1. Conectar el repositorio privado `ayde-app` en Cloudflare Pages:
   - **Comando de compilación:** `bun install && bun run compilar`
   - **Directorio de salida:** `apps/web/dist/web/browser`
2. Generar `apps/web/public/entorno.js` en el pipeline de despliegue (o inyectarlo desde las variables de entorno de Cloudflare Pages) con `urlSupabase`, `clavePublicableSupabase` y `clavePublicaVapid` tomando como plantilla `apps/web/public/entorno.ejemplo.js`.
3. Las cabeceras de seguridad y caché (`_headers`) se aplican automáticamente desde `apps/web/public/_headers`.

## 3. Activar Cloudflare Worker `mantener-activo`

Evita que Supabase pause el proyecto por inactividad (independiente de GitHub Actions):

```sh
cd cloudflare/mantener-activo
wrangler secret put SUPABASE_URL
wrangler secret put SUPABASE_CLAVE_PUBLICABLE
wrangler deploy
```

## 4. Activar respaldos cifrados semanales en GitHub Actions

Agregar en **Settings → Secrets and variables → Actions** del repositorio:
- `SUPABASE_DB_URL` (cadena de conexión directa de solo lectura/respaldo)
- `RESPALDO_CLAVE_CIFRADO` (frase secreta robusta para AES-256-CBC + PBKDF2)

También puedes probar un respaldo cifrado local en cualquier momento con:
```sh
./scripts/respaldar-local.sh
```

## 5. Checklist final antes de entregar la app

- [x] Todo el proyecto (UI, BD, funciones SQL, código y commits) en **español neutro**, sin emojis ni Spanglish.
- [x] RLS activa y probada en todas las tablas y bucket privado `medios` (**52/52 pruebas pgTAP aprobadas**).
- [x] Despachador Web Push en Deno (`@block65/webcrypto-web-push`) con `x-cron-secret`, privacidad en pantalla de bloqueo, limpieza `404`/`410` y avance de recurrencia RRULE en mensajes y calendario (**6/6 pruebas aprobadas**).
- [x] Presupuestos de fluidez cumplidos: Angular 21 Zoneless, `OnPush`, reuso instantáneo de pestañas (`RouteReuseStrategy`), Web Worker WebP, caché offline por `recursoId:variante`, escenas 3D perezosas con `InstancedMesh`, bundle inicial `< 150 kB` gzip.
- [x] Íconos PWA PNG (`180`, `192`, `512` px), `manifest.webmanifest`, `ngsw-config.json`, `sw.js` y `_headers` configurados.
- [ ] Confirmar significados definitivos de **A · Y · D · E** en pantalla de bienvenida y acceso antes de compartir la URL final.
- [ ] Probar instalación en pantalla de inicio y llegada de una notificación push real en ambos teléfonos (iPhone y Android).
