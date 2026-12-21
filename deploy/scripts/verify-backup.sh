#!/usr/bin/env bash
# Verifica HMAC, descriptografa, confere MANIFEST e lista o dump. Uso: verify-backup.sh <arquivo.tar.enc> [--extract DIR]
SCRIPT_NAME=verify
source "$(dirname "$0")/lib.sh"
F="${1:?arquivo}"; EXTRACT=""; [ "${2:-}" = "--extract" ] && EXTRACT="${3:?dir}"
PASS="${BACKUP_PASSPHRASE_FILE:-$ORION_ROOT/.backup-passphrase}"
[ -s "$PASS" ] || die "passphrase ausente: $PASS"
[ -f "$F.hmac" ] || die "arquivo .hmac ausente"
exp="$(cat "$F.hmac")"; got="$(openssl dgst -sha256 -hmac "$(cat "$PASS")" -r "$(winpath "$F")" | cut -d' ' -f1)"
[ "$exp" = "$got" ] || die "HMAC invalido: arquivo adulterado/corrompido ou passphrase errada"
D="${EXTRACT:-$(mktemp -d)}"; mkdir -p "$D"
[ -n "$EXTRACT" ] || trap 'rm -rf "$D"' EXIT
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass "file:$(winpath "$PASS")" -in "$(winpath "$F")" | tar -C "$D" -xf - || die "falha ao descriptografar"
( cd "$D" && sha256sum -c MANIFEST.sha256 >/dev/null ) || die "MANIFEST sha256 nao confere"
IMG="$(grep '^postgres_image=' "$D/INFO" | cut -d= -f2-)"
docker run --rm -i --entrypoint pg_restore "$IMG" --list < "$D/db.dump" >/dev/null || die "dump ilegivel (pg_restore --list)"
log "OK: $(basename "$F") integro"
