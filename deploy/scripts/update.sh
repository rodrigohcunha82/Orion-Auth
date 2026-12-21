#!/usr/bin/env bash
# Atualiza imagens com backup previo e snapshot para rollback.
# Uso: scripts/update.sh [MUSEUM_IMAGE=ref] [POSTGRES_IMAGE=ref] [STORAGE_IMAGE=ref] [PROXY_IMAGE=ref]
# Sem argumentos: reaplica as imagens do .env (pull + recreate).
SCRIPT_NAME=update
source "$(dirname "$0")/lib.sh"
load_env
for a in "$@"; do
  case "$a" in *latest|*:latest) die "tag latest proibida em producao: $a";; esac
done
BK_BEFORE="$(ls -1t "$ORION_ROOT"/backups/orion-backup-*.tar.enc 2>/dev/null | head -1 || true)"
"$ORION_ROOT/scripts/backup.sh"
BK="$(ls -1t "$ORION_ROOT"/backups/orion-backup-*.tar.enc | head -1)"
mkdir -p "$ORION_ROOT/.rollback"; chmod 700 "$ORION_ROOT/.rollback"
grep -E '^(MUSEUM|POSTGRES|STORAGE|PROXY)_IMAGE=' "$ORION_ROOT/.env" > "$ORION_ROOT/.rollback/images.env"
echo "$BK" > "$ORION_ROOT/.rollback/backup.path"
for a in "$@"; do set_env "${a%%=*}" "${a#*=}"; done
load_env
dc config -q
dc pull --quiet
dc up -d
if ! wait_all_healthy 240; then
  log "falha pos-update; revertendo imagens"; "$ORION_ROOT/scripts/rollback.sh"; exit 1
fi
log "update concluido. Rollback disponivel: scripts/rollback.sh [--with-data]"
