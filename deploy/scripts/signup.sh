#!/usr/bin/env bash
# Controle de novos cadastros: scripts/signup.sh open|close|status
# Museum: internal.disable-registration=true => clientes recebem "unauthorized" ao registrar NOVA conta.
# Login de contas existentes (e-mail+OTP+SRP) continua funcionando.
SCRIPT_NAME=signup
source "$(dirname "$0")/lib.sh"
load_env
case "${1:-status}" in
  open)  set_env DISABLE_REGISTRATION false ;;
  close) set_env DISABLE_REGISTRATION true ;;
  status) echo "DISABLE_REGISTRATION=${DISABLE_REGISTRATION:-false}"; exit 0 ;;
  *) die "uso: signup.sh open|close|status" ;;
esac
load_env; render_museum_config
dc up -d --no-deps --force-recreate api
wait_healthy "${ORION_PREFIX}-api" 120
log "DISABLE_REGISTRATION=${DISABLE_REGISTRATION}"
