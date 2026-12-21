#!/usr/bin/env bash
# Funcoes comuns. Uso: source "$(dirname "$0")/lib.sh"
set -euo pipefail
umask 077
tar() { command tar --force-local "$@"; }

ORION_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
command -v cygpath >/dev/null 2>&1 && ORION_ROOT="$(cygpath -m "$ORION_ROOT")"
export MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'

log()  { printf '%s [%s] %s\n' "$(date -u +%FT%TZ)" "${SCRIPT_NAME:-orion}" "$*"; }
die()  { log "ERRO: $*" >&2; exit 1; }

load_env() {
  [ -f "$ORION_ROOT/.env" ] || die ".env ausente; rode scripts/install.sh"
  set -a; . "$ORION_ROOT/.env"; set +a
  ORION_PREFIX="${ORION_PREFIX:-orion-auth}"
  cd "$ORION_ROOT"
}

dc() { docker compose --project-directory "$(winpath "$ORION_ROOT")" -f "$(winpath "$ORION_ROOT")/compose.yaml" --env-file "$(winpath "$ORION_ROOT")/.env" "$@"; }
winpath() { cygpath -m "$1" 2>/dev/null || echo "$1"; }

rand_hex()    { openssl rand -hex "$1" | tr -d '\r'; }
rand_b64()    { openssl rand -base64 "$1" | tr -d '\r\n'; }
rand_b64url() { openssl rand -base64 "$1" | tr -d '\r\n' | tr '+/' '-_'; }

# Define KEY=VALUE em .env (substitui a linha existente).
set_env() {
  local k="$1" v="$2" f="$ORION_ROOT/.env" tmp
  tmp="$(mktemp "$f.XXXXXX")"
  if grep -q "^${k}=" "$f"; then
    awk -v k="$k" -v v="$v" 'BEGIN{FS=OFS="="} $1==k{print k"="v; next} {print}' "$f" > "$tmp"
  else
    cat "$f" > "$tmp"; printf '%s=%s\n' "$k" "$v" >> "$tmp"
  fi
  chmod 600 "$tmp"; mv "$tmp" "$f"
}

# Gera config/museum.yaml (contem segredos; 600) a partir do .env.
render_museum_config() {
  local out="$ORION_ROOT/config/museum.yaml" tmp
  tmp="$(mktemp "$out.XXXXXX")"
  cat > "$tmp" <<EOF
# GERADO por scripts/lib.sh a partir do .env. Contem segredos. NAO commitar.
log-level: info
db:
    host: postgres
    port: 5432
    name: ${POSTGRES_DB}
    user: ${POSTGRES_USER}
    password: ${POSTGRES_PASSWORD}
    sslmode: disable
s3:
    are_local_buckets: true
    b2-eu-cen:
        key: ${STORAGE_USER}
        secret: ${STORAGE_PASSWORD}
        endpoint: storage:3200
        region: eu-central-2
        bucket: b2-eu-cen
key:
    encryption: ${MUSEUM_KEY_ENCRYPTION}
    hash: ${MUSEUM_KEY_HASH}
jwt:
    secret: ${MUSEUM_JWT_SECRET}
internal:
    disable-registration: ${DISABLE_REGISTRATION:-false}
EOF
  if [ -n "${SMTP_HOST:-}" ]; then
    cat >> "$tmp" <<EOF
smtp:
    host: ${SMTP_HOST}
    port: ${SMTP_PORT:-587}
    username: ${SMTP_USERNAME:-}
    password: ${SMTP_PASSWORD:-}
    email: ${SMTP_FROM:-}
EOF
  fi
  chmod 600 "$tmp"; mv "$tmp" "$out"
}

wait_healthy() { # wait_healthy <container> [timeout_s]
  local c="$1" t="${2:-180}" s i=0
  while [ $i -lt "$t" ]; do
    s="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$c" 2>/dev/null || echo missing)"
    [ "$s" = healthy ] && return 0
    sleep 2; i=$((i+2))
  done
  log "container $c nao ficou healthy (status=$s)"; return 1
}

wait_all_healthy() {
  for s in postgres storage api proxy; do wait_healthy "${ORION_PREFIX}-$s" "${1:-180}" || return 1; done
}
