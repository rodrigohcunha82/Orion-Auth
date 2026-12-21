#!/bin/sh
# Copia os estaticos para /tmp (tmpfs) e injeta o endpoint do Museum.
set -eu

: "${ORION_API_ENDPOINT:?defina ORION_API_ENDPOINT (ex.: https://host:8443)}"
case "$ORION_API_ENDPOINT" in
  https://*) ;;
  *) echo "ORION_API_ENDPOINT deve comecar com https://" >&2; exit 1 ;;
esac
case "$ORION_API_ENDPOINT" in
  *[\|\&\\\ \"\']*) echo "ORION_API_ENDPOINT contem caracteres invalidos" >&2; exit 1 ;;
esac

rm -rf /tmp/srv
cp -r /srv-src /tmp/srv
find /tmp/srv -type f \( -name '*.js' -o -name '*.html' -o -name '*.json' -o -name '*.txt' \) \
  -exec sed -i "s|${ORION_API_PLACEHOLDER}|${ORION_API_ENDPOINT}|g" {} +

exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
