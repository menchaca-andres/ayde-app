# ADR-0001: Arquitectura inicial de AYDE (`ayde-app`)

- **Estado:** Aceptada
- **Fecha:** 2026-12-14

## Contexto

AYDE es una PWA privada para dos personas (iOS y Android) con costo de infraestructura cero, foco visual (3D, imágenes y efectos), notificaciones push fiables y fluidez alta en Android de gama media.

## Decisiones

1. **Monorepo:** `Bun` (workspaces) + `Turborepo` con scope `@ayde/*`.
2. **Lenguaje ubicuo en español neutro:** interfaz, documentación, tablas, columnas, funciones SQL, variables y código en español neutro (sin tildes ni `ñ` en identificadores y sin *Spanglish*).
3. **Frontend:** Angular 21 **Zoneless** (`OnPush`, Signals, `@defer`, `withViewTransitions()`), arquitectura hexagonal (`dominio/` + `datos/`), Optimistic UI e hidratación *local-first*.
4. **Backend:** Supabase (Postgres + RLS probada con pgTAP + Auth sin registro público + Realtime + Storage inicial + Edge Functions en Deno).
5. **Web Push en Deno:** `npm:@block65/webcrypto-web-push` encapsulada tras `PasarelaPush`, con `ttl` y `urgency: 'high'` para iOS APNs y autenticación cron por `x-cron-secret`.
6. **Mantenimiento de actividad (`mantener-activo`):** Cloudflare Worker con Cron Trigger diario para evitar el límite de 60 días sin actividad de GitHub Actions.
7. **Entornos:** `local` (Docker) + `prod` al inicio; `staging` a partir de la Fase 3 cuando haya contenido real.

## Consecuencias

- La dependencia de Supabase queda confinada a `apps/web/src/app/datos/` y a migraciones SQL estándar, manteniendo una ruta limpia hacia NestJS o Cloudflare R2 si algún día se requiere.
- `supabase/functions/` mantiene su propio `deno.json` para evitar acoplamiento frágil entre Deno y los workspaces de `Bun`.
