#!/usr/bin/env bash
# Backup consistente e criptografado: PostgreSQL (pg_dump -Fc, snapshot transacional) + volume de objetos + config/segredos.
# Saida: backups/orion-backup-<UTC>.tar.enc (+ .hmac). Criptografia AES-256-CBC/PBKDF2 + HMAC-SHA256 (encrypt-then-MAC).
# Uso: scripts/backup.sh
SCRIPT_NAME=backup
source "$(dirname "$0")/lib.sh"
load_env
BACKUP_DIR="${BACKUP_DIR:-./backups}"; case "$BACKUP_DIR" in /*) ;; *) BACKUP_DIR="$ORION_ROOT/${BACKUP_DIR#./}";; esac
PASS="$ORION_ROOT/.backup-passphrase"
[ -s "$PASS" ] || die ".backup-passphrase ausente"
mkdir -p "$BACKUP_DIR" "$ORION_ROOT/logs"; chmod 700 "$BACKUP_DIR"
TS="$(date -u +%Y%m%dT%H%M%SZ)"
WORK="$(mktemp -d "$BACKUP_DIR/.tmp-$TS.XXXX")"
OUT="$BACKUP_DIR/orion-backup-$TS.tar.enc"
STATUS="$BACKUP_DIR/last-status.json"
report() { printf '{"time":"%s","status":"%s","file":"%s","detail":"%s"}\n' "$(date -u +%FT%TZ)" "$1" "$(basename "$OUT")" "$2" | tee "$STATUS" >> "$ORION_ROOT/logs/backup-report.log"; }
trap 'rc=$?; rm -rf "$WORK"; [ $rc -ne 0 ] && { rm -f "$OUT" "$OUT.hmac"; report FAILED "exit $rc"; }' EXIT

PG="${ORION_PREFIX}-postgres"
log "pg_dump"
docker exec "$PG" pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > "$WORK/db.dump"
docker exec "$PG" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At -c \
 "SELECT table_name, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', table_schema, table_name), false, true, '')))[1]::text FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY 1" > "$WORK/counts.txt"
[ -s "$WORK/db.dump" ] || die "dump vazio"

log "volume de objetos"
docker run --rm -v "${ORION_PREFIX}-minio:/d:ro" --entrypoint tar "$(docker inspect -f '{{.Image}}' "${ORION_PREFIX}-postgres")" -C /d -cf - . > "$WORK/objects.tar"

log "config e segredos"
tar -C "$ORION_ROOT" -cf "$WORK/config.tar" .env compose.yaml config
( cd "$WORK" && sha256sum db.dump objects.tar config.tar counts.txt > MANIFEST.sha256 )
printf 'created=%s\nmuseum_image=%s\npostgres_image=%s\n' "$TS" "$MUSEUM_IMAGE" "$POSTGRES_IMAGE" > "$WORK/INFO"

log "criptografando"
tar -C "$WORK" -cf - db.dump objects.tar config.tar counts.txt MANIFEST.sha256 INFO \
 |  openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass "file:$(winpath "$PASS")" -out "$(winpath "$OUT")"
 openssl dgst -sha256 -hmac "$(cat "$PASS")" -r "$(winpath "$OUT")" | cut -d' ' -f1 > "$OUT.hmac"

log "verificando integridade (hmac + descriptografia + manifest + pg_restore --list)"
"$ORION_ROOT/scripts/verify-backup.sh" "$OUT" >/dev/null

if [ -n "${BACKUP_REMOTE:-}" ]; then
  log "copiando para $BACKUP_REMOTE"
  scp -q -o BatchMode=yes "$OUT" "$OUT.hmac" "$BACKUP_REMOTE/" || die "falha ao copiar para destino remoto"
  REMOTE_NOTE="copiado para destino remoto"
else
  REMOTE_NOTE="ATENCAO: sem BACKUP_REMOTE; copia somente local"
  log "$REMOTE_NOTE"
fi

# Retencao: remove > RETENTION_DAYS, preservando sempre os KEEP_MIN mais recentes
KEEP="${BACKUP_KEEP_MIN:-7}"; DAYS="${BACKUP_RETENTION_DAYS:-30}"
ls -1t "$BACKUP_DIR"/orion-backup-*.tar.enc 2>/dev/null | tail -n +$((KEEP+1)) | while read -r f; do
  if [ -n "$(find "$f" -mtime +"$DAYS" 2>/dev/null)" ]; then log "retencao: removendo $(basename "$f")"; rm -f "$f" "$f.hmac"; fi
done
trap 'rm -rf "$WORK"' EXIT
report OK "$REMOTE_NOTE; sha256=$(sha256sum "$OUT" | cut -d' ' -f1)"
log "backup concluido: $OUT"
