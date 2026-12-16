#!/usr/bin/env bash
set -euo pipefail

# Genera y verifica un respaldo cifrado (AES-256-CBC + PBKDF2) de la base local de Supabase.
# Uso: RESPALDO_CLAVE_CIFRADO="tu-clave-segura" ./scripts/respaldar-local.sh

CLAVE="${RESPALDO_CLAVE_CIFRADO:-clave-prueba-local-ayde}"
DB_URL="${SUPABASE_DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
DIR_SALIDA="${1:-/tmp/ayde-respaldos}"
FECHA="$(date -u +"%Y%m%d-%H%M%S")"
ARCHIVO="${DIR_SALIDA}/ayde-local-${FECHA}.dump.enc"

mkdir -p "$DIR_SALIDA"

if command -v pg_dump >/dev/null 2>&1; then
  pg_dump "$DB_URL" --format=custom --no-owner --no-acl --schema=public \
    | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass "pass:${CLAVE}" -out "$ARCHIVO"
else
  CONTENEDOR="$(docker ps --filter "name=supabase_db" --format "{{.Names}}" | head -n 1)"
  if [ -z "$CONTENEDOR" ]; then
    echo "No se encontró pg_dump ni un contenedor supabase_db activo." >&2
    exit 1
  fi
  docker exec "$CONTENEDOR" pg_dump -U postgres --format=custom --no-owner --no-acl --schema=public postgres \
    | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass "pass:${CLAVE}" -out "$ARCHIVO"
fi

# Verificación inmediata de descifrado sin escribir texto plano en disco.
TAMANO_DESCIFRADO="$(openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass "pass:${CLAVE}" -in "$ARCHIVO" | wc -c | tr -d ' ')"
if [ "$TAMANO_DESCIFRADO" -lt 100 ]; then
  echo "El respaldo cifrado resultó vacío o inválido." >&2
  exit 1
fi

echo "Respaldo cifrado verificado: $ARCHIVO ($TAMANO_DESCIFRADO bytes descifrados)"
