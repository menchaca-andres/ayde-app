# AYDE (`ayde-app`)

PWA privada para dos personas en **español neutro**, construida con **Bun workspaces + Turborepo**, **Angular 21 Zoneless** y **Supabase**.

## Estructura principal

| Carpeta | Propósito |
|---|---|
| `apps/web` | Aplicación PWA Angular Zoneless (`@ayde/web`) con arquitectura hexagonal |
| `packages/contratos` | Esquemas Zod y tipos de base de datos (`@ayde/contratos`) |
| `packages/tokens-diseno` | Paleta de colores, temas y tokens CSS (`@ayde/tokens-diseno`) |
| `packages/configuracion` | Configuración base de TypeScript (`@ayde/configuracion`) |
| `supabase/` | Migraciones SQL en español, RLS, pruebas pgTAP, `seed.sql` y Edge Functions (Deno) |
| `cloudflare/mantener-activo` | Cloudflare Worker con Cron Trigger diario para evitar pausa de Supabase |
| `docs/adr/` | Registros de decisiones de arquitectura (ADR) |

## Comandos rápidos

```bash
# Instalar dependencias
bun install

# Verificar tipos en todo el monorepo
bun run verificar-tipos

# Ejecutar pruebas unitarias
bun run probar

# Compilar para producción
bun run compilar

# Iniciar desarrollo local
bun run desarrollo
```

## Base de datos local (Supabase)

Requiere Docker y Supabase CLI (`brew install supabase/tap/supabase`):

```bash
bun run supabase:iniciar
bun run supabase:probar-bd
```
