#!/usr/bin/env bash
# Instalacao idempotente. Nunca remove/sobrescreve recursos existentes (nao usa down/prune/-v).
# Uso: scripts/install.sh [--check]   (--check apenas valida compose e portas)
SCRIPT_NAME=install
source "$(dirname "$0")/lib.sh"
cd "$ORION_ROOT"
command -v docker >/dev/null || die "docker nao encontrado"
docker compose version >/dev/null || die "docker compose v2 nao encontrado"
command -v openssl >/dev/null || die "openssl nao encontrado"

mkdir -p config data backups logs
chmod 700 backups logs data

if [ ! -f .env ]; then
  [ -f .env.example ] || die ".env.example ausente"
  cp .env.example .env; chmod 600 .env
  log ".env criado a partir de .env.example; gerando segredos unicos"
  for v in ORION_PREFIX ORION_HTTPS_PORT ORION_SITE_ADDRESS ORION_BIND_ADDR; do
    [ -n "${!v:-}" ] && set_env "$v" "${!v}"
  done
  set -a; . ./.env; set +a
  set_env POSTGRES_PASSWORD "$(rand_hex 24)"
  set_env STORAGE_USER "orion-s3-$(rand_hex 4)"
  set_env STORAGE_PASSWORD "$(rand_hex 24)"
  set_env MUSEUM_KEY_ENCRYPTION "$(rand_b64 32)"
  set_env MUSEUM_KEY_HASH "$(rand_b64 64)"
  set_env MUSEUM_JWT_SECRET "$(rand_b64url 32)"
else
  log ".env existente preservado (segredos nao regenerados)"
fi
chmod 600 .env
if [ ! -f .backup-passphrase ]; then
  rand_b64 33 > .backup-passphrase; chmod 600 .backup-passphrase
  log "gerada .backup-passphrase: COPIE-A para um local seguro FORA do servidor (sem ela os backups nao abrem)"
fi

load_env
grep -q CHANGE_ME .env && die ".env ainda contem placeholders CHANGE_ME"
render_museum_config

# Conflito de porta (somente leitura)
port_busy() { (exec 3<>"/dev/tcp/${ORION_BIND_ADDR}/${ORION_HTTPS_PORT}") 2>/dev/null; }
if ! docker ps --format '{{.Names}}' | grep -qx "${ORION_PREFIX}-proxy" && port_busy; then
  die "porta ${ORION_BIND_ADDR}:${ORION_HTTPS_PORT} ja em uso por outro servico; ajuste ORION_HTTPS_PORT no .env"
fi

dc config -q && log "compose valido"
[ "${1:-}" = "--check" ] && { log "check ok"; exit 0; }

dc pull --quiet
dc up -d
wait_all_healthy 240
dc ps
log "instalacao concluida; endpoint https://${ORION_SITE_ADDRESS}:${ORION_HTTPS_PORT} (bind ${ORION_BIND_ADDR})"
