#!/usr/bin/env bash
# Rollback para as imagens anteriores ao ultimo update. Com --with-data, restaura tambem o backup feito antes do update
# (necessario se migracoes de schema do Museum nao forem retrocompativeis; perde dados posteriores ao backup).
SCRIPT_NAME=rollback
source "$(dirname "$0")/lib.sh"
[ -f "$ORION_ROOT/.rollback/images.env" ] || die "sem snapshot de rollback (.rollback/images.env)"
while IFS='=' read -r k v; do [ -n "$k" ] && set_env "$k" "$v"; done < "$ORION_ROOT/.rollback/images.env"
load_env
dc up -d
wait_all_healthy 240
if [ "${1:-}" = "--with-data" ]; then
  "$ORION_ROOT/scripts/restore.sh" apply "$(cat "$ORION_ROOT/.rollback/backup.path")" --yes
fi
log "rollback concluido"
