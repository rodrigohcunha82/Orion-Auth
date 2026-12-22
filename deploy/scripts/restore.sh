#!/usr/bin/env bash
# Restore de backup.
#   restore.sh test  <arquivo.tar.enc>            restore REAL em ambiente isolado (prefixo orion-restore-*, sem portas publicas, descartavel)
#   restore.sh apply <arquivo.tar.enc> --yes      recuperacao de desastre no ambiente de producao (faz backup de seguranca antes)
SCRIPT_NAME=restore
source "$(dirname "$0")/lib.sh"
MODE="${1:?test|apply}"; F="${2:?arquivo}"; shift 2 || true
[ -f "$F" ] || die "arquivo nao encontrado"
F="$(cd "$(dirname "$F")" && pwd)/$(basename "$F")"
REPORT="$ORION_ROOT/logs/restore-report.log"; mkdir -p "$ORION_ROOT/logs"
WORK="$(mktemp -d)"
note() { printf '{"time":"%s","mode":"%s","status":"%s","detail":"%s"}\n' "$(date -u +%FT%TZ)" "$MODE" "$1" "$2" | tee -a "$REPORT"; }
"$ORION_ROOT/scripts/verify-backup.sh" "$F" --extract "$WORK/x" >/dev/null || { note FAILED "verificacao de integridade"; exit 1; }
X="$WORK/x"
PGIMG="$(grep '^postgres_image=' "$X/INFO" | cut -d= -f2-)"

restore_db() { # container, user, db
  docker exec -i "$1" pg_restore -U "$2" -d "$3" --clean --if-exists --no-owner --exit-on-error < "$X/db.dump"
}
restore_objects() { # volume
  docker run --rm -i -v "$1:/d" --entrypoint sh "$PGIMG" -c 'rm -rf /d/* /d/.[!.]* 2>/dev/null; tar -C /d -xf -' < "$X/objects.tar"
}
counts() { docker exec "$1" psql -U "$2" -d "$3" -At -c \
 "SELECT table_name, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', table_schema, table_name), false, true, '')))[1]::text FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY 1"; }

if [ "$MODE" = test ]; then
  ID="orion-restore-$(date -u +%H%M%S)-$RANDOM"
  T="$WORK/stack"; mkdir -p "$T"; tar -C "$T" -xf "$X/config.tar"
  sed -i "s/^ORION_PREFIX=.*/ORION_PREFIX=$ID/" "$T/.env"
  # api em modo silent (sem e-mails/alertas externos) e sem publicar portas
  sed -i 's/disable-registration:.*/disable-registration: true\n    silent: true/' "$T/config/museum.yaml"
  set -a; . "$T/.env"; set +a
  ORION_PREFIX="$ID"
  C() { docker compose --project-directory "$(winpath "$T")" -f "$(winpath "$T")/compose.yaml" --env-file "$(winpath "$T")/.env" "$@"; }
  # TRAVA: nomes fixos no compose fariam o "teste" atuar na stack real e o down -v apagaria os volumes dela.
  RENDERED="$(C config)" || { note FAILED "compose invalido"; rm -rf "$WORK"; exit 1; }
  FOREIGN="$(printf '%s\n' "$RENDERED" | sed -nE 's/^ *(container_)?name: *//p' | grep -v "^$ID" || true)"
  if [ -n "$FOREIGN" ]; then
    note FAILED "compose nao isolavel: nomes fixos; nada foi iniciado nem removido"; rm -rf "$WORK"; exit 1
  fi
  cleanup() { docker compose --project-directory "$(winpath "$T")" -f "$(winpath "$T")/compose.yaml" --env-file "$(winpath "$T")/.env" down -v --remove-orphans >/dev/null 2>&1 || true; rm -rf "$WORK"; }
  trap cleanup EXIT
  log "subindo ambiente isolado $ID"
  C up -d postgres storage
  wait_healthy "$ID-postgres" 120; wait_healthy "$ID-storage" 120
  restore_db "$ID-postgres" "$POSTGRES_USER" "$POSTGRES_DB" || { note FAILED "pg_restore falhou"; exit 1; }
  docker stop "$ID-storage" >/dev/null; restore_objects "$ID-minio"; docker start "$ID-storage" >/dev/null
  wait_healthy "$ID-storage" 120
  counts "$ID-postgres" "$POSTGRES_USER" "$POSTGRES_DB" > "$WORK/counts.restored"
  if ! diff -u "$X/counts.txt" "$WORK/counts.restored"; then note FAILED "contagem de linhas difere do backup"; exit 1; fi
  C up -d api
  wait_healthy "$ID-api" 180 || { note FAILED "api nao subiu sobre dados restaurados"; exit 1; }
  T_TABLES="$(wc -l < "$WORK/counts.restored" | tr -d ' ')"
  USERS="$(grep '^users|' "$WORK/counts.restored" | cut -d'|' -f2 || true)"
  note OK "restore isolado validado: $T_TABLES tabelas com contagens identicas, users=${USERS:-0}, api healthy sobre dados restaurados"
  exit 0
fi

[ "$MODE" = apply ] || die "modo invalido"
[ "${1:-}" = "--yes" ] || die "apply e destrutivo: confirme com --yes"
load_env
log "backup de seguranca do estado atual antes de restaurar"
"$ORION_ROOT/scripts/backup.sh" || die "backup de seguranca falhou; abortando"
dc stop proxy api
tar -C "$ORION_ROOT" -xf "$X/config.tar"
chmod 600 "$ORION_ROOT/.env" "$ORION_ROOT/config/museum.yaml"
set -a; . "$ORION_ROOT/.env"; set +a
dc up -d postgres storage
wait_healthy "${ORION_PREFIX}-postgres" 120; wait_healthy "${ORION_PREFIX}-storage" 120
restore_db "${ORION_PREFIX}-postgres" "$POSTGRES_USER" "$POSTGRES_DB"
dc stop storage; restore_objects "${ORION_PREFIX}-minio"; dc up -d
wait_all_healthy 240
counts "${ORION_PREFIX}-postgres" "$POSTGRES_USER" "$POSTGRES_DB" | diff -u "$X/counts.txt" - || { note FAILED "contagens divergem apos apply"; exit 1; }
rm -rf "$WORK"
note OK "restore em producao concluido e conferido"
