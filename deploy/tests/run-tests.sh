#!/usr/bin/env bash
# Testes de backend (dados ficticios). Executar contra uma stack ja instalada (use prefixo/porta de teste, nunca a producao com dados reais):
#   ORION_PREFIX=orion-test ... bash tests/run-tests.sh
# Saida: logs/test-results.txt. Codigo de saida != 0 se houver FAIL.
SCRIPT_NAME=tests
source "$(dirname "$0")/../scripts/lib.sh"
load_env
set +e
U="https://${ORION_SITE_ADDRESS}:${ORION_HTTPS_PORT}"
RES="$ORION_ROOT/logs/test-results.txt"; mkdir -p "$ORION_ROOT/logs"; : > "$RES"
PASS=0; FAIL=0; SKIP=0
ok()   { PASS=$((PASS+1)); echo "PASS  $1" | tee -a "$RES"; }
bad()  { FAIL=$((FAIL+1)); echo "FAIL  $1 -- $2" | tee -a "$RES"; }
skip() { SKIP=$((SKIP+1)); echo "SKIP  $1 -- $2" | tee -a "$RES"; }
t() { local n="$1"; shift; local out; if out="$("$@" 2>&1)"; then ok "$n"; else bad "$n" "$(echo "$out" | tail -2 | tr '\n' ' ')"; fi; }
api() { curl -sk --max-time 15 -H "X-Client-Package: io.ente.auth" -H "Content-Type: application/json" "$@"; }
code() { api -o /dev/null -w '%{http_code}' "$@"; }
getotp() { sleep 2; docker logs --since 30s "${ORION_PREFIX}-api" 2>&1 | grep "Verification code" | tail -1 | sed 's/.*Verification code: \([0-9]*\).*/\1/'; }
signup() { # email purpose -> resposta de verify-email
  api -X POST "$U/users/ott" -d "{\"email\":\"$1\",\"purpose\":\"$2\"}" >/dev/null
  local otp; otp="$(getotp)"
  api -X POST "$U/users/verify-email" -d "{\"email\":\"$1\",\"ott\":\"$otp\"}"
}
tok() { sed -n 's/.*"token":"\([^"]*\)".*/\1/p'; }
b64() { openssl rand -base64 "$1" | tr -d '\r\n'; }
pubkey() { openssl genpkey -algorithm X25519 -outform DER | tail -c 32 | openssl base64 -A; }
# Atributos de chave ficticios (aleatorios, tamanhos validos); o servidor so valida formato, a cripto real e do cliente.
attrs() { printf '{"keyAttributes":{"kekSalt":"%s","encryptedKey":"%s","keyDecryptionNonce":"%s","publicKey":"%s","encryptedSecretKey":"%s","secretKeyDecryptionNonce":"%s","memLimit":536870912,"opsLimit":8,"masterKeyEncryptedWithRecoveryKey":"%s","masterKeyDecryptionNonce":"%s","recoveryKeyEncryptedWithMasterKey":"%s","recoveryKeyDecryptionNonce":"%s"}}' \
  "$(b64 16)" "$(b64 48)" "$(b64 24)" "$(pubkey)" "$(b64 48)" "$(b64 24)" "$(b64 48)" "$(b64 24)" "$(b64 48)" "$(b64 24)"; }
wait_http() { local i=0; while [ $i -lt "${2:-60}" ]; do [ "$(code "$1")" = 200 ] && return 0; sleep 2; i=$((i+2)); done; return 1; }
EMAIL="teste-$RANDOM@example.invalid"

# 1. Containers e healthchecks
for s in postgres storage api proxy; do t "healthcheck $s" wait_healthy "${ORION_PREFIX}-$s" 60; done
t "API /ping via HTTPS (proxy)" bash -c "[ \"\$(curl -sk -o /dev/null -w '%{http_code}' $U/ping)\" = 200 ]"

# 2. Isolamento de rede / exposicao
not_published() { [ -z "$(docker port "${ORION_PREFIX}-$1" 2>/dev/null)" ]; }
t "postgres sem porta publicada" not_published postgres
t "storage sem porta publicada" not_published storage
t "api sem porta publicada (so via proxy)" not_published api
t "proxy publicado apenas em ${ORION_BIND_ADDR}" bash -c "docker port ${ORION_PREFIX}-proxy | grep -q '${ORION_BIND_ADDR}:${ORION_HTTPS_PORT}' && ! docker port ${ORION_PREFIX}-proxy | grep -q '0.0.0.0'"
t "restart policy unless-stopped" bash -c "for s in postgres storage api proxy; do [ \"\$(docker inspect -f '{{.HostConfig.RestartPolicy.Name}}' ${ORION_PREFIX}-\$s)\" = unless-stopped ] || exit 1; done"
t "limites de memoria aplicados" bash -c "for s in postgres storage api proxy; do [ \"\$(docker inspect -f '{{.HostConfig.Memory}}' ${ORION_PREFIX}-\$s)\" -gt 0 ] || exit 1; done"
t "rotacao de logs configurada" bash -c "[ \"\$(docker inspect -f '{{index .HostConfig.LogConfig.Config \"max-size\"}}' ${ORION_PREFIX}-api)\" = 10m ]"

# 3. Signup / login (API real, e-mail ficticio, OTP lido do log do Museum local)
TOKEN="$(signup "$EMAIL" signup | tok)"
t "signup (ott + verify-email) retorna token" test -n "$TOKEN"
t "set-attributes conclui o cadastro (200)" bash -c "[ \"$(code -X PUT "$U/users/attributes" -H "X-Auth-Token: $TOKEN" -d "$(attrs)")\" = 200 ]"
LOGIN="$(signup "$EMAIL" login)"
t "login do mesmo usuario (novo OTP) retorna keyAttributes" bash -c "echo '$LOGIN' | grep -q keyAttributes"
t "token invalido e rejeitado (401)" bash -c "[ \"$(code "$U/authenticator/key" -H 'X-Auth-Token: invalido')\" = 401 ]"

# 4. Sync (blobs opacos ficticios; criptografia e responsabilidade do cliente)
H="X-Auth-Token: $TOKEN"
t "criar chave do autenticador" bash -c "[ \"$(code -X POST "$U/authenticator/key" -H "$H" -d '{"encryptedKey":"ZmFrZWtleQ==","header":"ZmFrZWhlYWRlcg=="}')\" = 200 ]"
ENT="$(api -X POST "$U/authenticator/entity" -H "$H" -d '{"encryptedData":"ZmFrZS1lbnRpdHktMQ==","header":"ZmFrZWhkcg=="}')"
EID="$(echo "$ENT" | sed -n 's/.*"id":"\([^"]*\)".*/\1/p')"
t "criar entidade TOTP (fake) retorna id" test -n "$EID"
t "diff de sync contem a entidade" bash -c "api() { curl -sk -H 'X-Client-Package: io.ente.auth' \"\$@\"; }; api '$U/authenticator/entity/diff?sinceTime=0&limit=50' -H '$H' | grep -q 'ZmFrZS1lbnRpdHktMQ=='"
snap() { api "$U/authenticator/entity/diff?sinceTime=0&limit=50" -H "$H" | sed 's/,"timestamp":[0-9]*//'; }
BEFORE="$(snap)"

# 5. Persistencia apos restart de container / stack
docker restart "${ORION_PREFIX}-api" >/dev/null; wait_http "$U/ping" 90 && ok "api reiniciada e saudavel" || bad "api reiniciada" "timeout"
t "dados persistem apos restart da api" test "$(snap)" = "$BEFORE"
dc restart >/dev/null 2>&1; wait_all_healthy 240 && ok "stack reiniciada (todos healthy)" || bad "stack reiniciada" "nao ficou healthy"
t "dados persistem apos restart da stack" test "$(snap)" = "$BEFORE"

# 6. Banco indisponivel e recuperacao
docker stop "${ORION_PREFIX}-postgres" >/dev/null
sleep 3
t "com DB parado, sync falha de forma controlada (nao 200)" bash -c "[ \"$(code "$U/authenticator/entity/diff?sinceTime=0&limit=50" -H "$H")\" != 200 ]"
docker start "${ORION_PREFIX}-postgres" >/dev/null
wait_healthy "${ORION_PREFIX}-postgres" 90 && ok "postgres voltou healthy" || bad "postgres voltou" "timeout"
sleep 5
t "api recupera apos DB voltar e dados intactos" bash -c "for i in \$(seq 1 20); do [ \"\$(curl -sk -H 'X-Client-Package: io.ente.auth' '$U/authenticator/entity/diff?sinceTime=0&limit=50' -H '$H' | sed 's/,\"timestamp\":[0-9]*//')\" = '$BEFORE' ] && exit 0; sleep 3; done; exit 1"

# 7. Perda de rede e recuperacao (api desconectada da rede interna)
NET="${ORION_PREFIX}-network"
docker network disconnect "$NET" "${ORION_PREFIX}-api" >/dev/null
sleep 2
t "sem rede da api, proxy responde erro (nao 200)" bash -c "[ \"$(code "$U/ping")\" != 200 ]"
docker network connect --alias api "$NET" "${ORION_PREFIX}-api" >/dev/null
wait_http "$U/ping" 60 && ok "conectividade recuperada apos reconectar rede" || bad "recuperacao de rede" "timeout"
t "dados intactos apos falha de rede" test "$(snap)" = "$BEFORE"

# 8. Cadastro restrito
"$ORION_ROOT/scripts/signup.sh" close >/dev/null 2>&1
wait_http "$U/ping" 90; sleep 3
NEWMAIL="teste-bloqueado-$RANDOM@example.invalid"
api -X POST "$U/users/ott" -d "{\"email\":\"$NEWMAIL\",\"purpose\":\"signup\"}" >/dev/null
OTP="$(getotp)"
CODE_NEW="$(code -X POST "$U/users/verify-email" -d "{\"email\":\"$NEWMAIL\",\"ott\":\"$OTP\"}")"
t "signup de NOVA conta bloqueado com registro fechado (code=$CODE_NEW)" test "$CODE_NEW" != 200
T3="$(signup "$EMAIL" login)"
t "login de conta existente continua funcionando com registro fechado" bash -c "echo '$T3' | grep -q keyAttributes"
"$ORION_ROOT/scripts/signup.sh" open >/dev/null 2>&1
wait_http "$U/ping" 60

# 9. Segredos
t "segredos nao aparecem nos logs dos containers" bash -c "for s in postgres storage api proxy; do docker logs ${ORION_PREFIX}-\$s 2>&1 | grep -qF '${POSTGRES_PASSWORD}' && exit 1; docker logs ${ORION_PREFIX}-\$s 2>&1 | grep -qF '${MUSEUM_JWT_SECRET}' && exit 1; done; exit 0"
t "permissoes 600 em .env, museum.yaml, .backup-passphrase" bash -c "cd '$ORION_ROOT'; for f in .env config/museum.yaml .backup-passphrase; do [ \"\$(stat -c %a \$f)\" = 600 ] || exit 1; done"

# 10. Backup + restore real
BK_OUT="$("$ORION_ROOT/scripts/backup.sh" 2>&1)" && ok "backup criptografado gerado e verificado" || bad "backup" "$(echo "$BK_OUT" | tail -2)"
BK="$(ls -1t "$ORION_ROOT"/backups/orion-backup-*.tar.enc | head -1)"
t "backup nao e texto claro (nao contem e-mail/segredo)" bash -c "! grep -aqF '$EMAIL' '$BK' && ! grep -aqF '${POSTGRES_PASSWORD}' '$BK'"
cp "$BK" "$BK.tampered"; cp "$BK.hmac" "$BK.tampered.hmac"; printf 'X' | dd of="$BK.tampered" bs=1 seek=200 conv=notrunc 2>/dev/null
t "backup adulterado e detectado" bash -c "! '$ORION_ROOT/scripts/verify-backup.sh' '$BK.tampered'"
rm -f "$BK.tampered" "$BK.tampered.hmac"
t "restore REAL isolado (contagens identicas + api healthy)" "$ORION_ROOT/scripts/restore.sh" test "$BK"
t "restore nao tocou nos recursos de producao" bash -c "docker inspect -f '{{.State.Health.Status}}' ${ORION_PREFIX}-api | grep -q healthy; test \"\$(docker ps -a --filter name=orion-restore -q | wc -l | tr -d ' ')\" = 0"
t "dados da conta teste presentes apos restore (snapshot de sync inalterado)" test "$(snap)" = "$BEFORE"

# 11. Certificado
CERT_BEFORE="$(echo | openssl s_client -connect "${ORION_BIND_ADDR}:${ORION_HTTPS_PORT}" -servername "${ORION_SITE_ADDRESS}" 2>/dev/null | openssl x509 -noout -serial -enddate 2>/dev/null | tr '\n' ' ')"
t "certificado TLS servido (valido: $CERT_BEFORE)" test -n "$CERT_BEFORE"
skip "reboot real do servidor" "nao executavel neste ambiente; coberto parcialmente por restart de stack + restart policy; executar no MEXFS02 quando autorizado"
skip "renovacao ACME automatica" "requer dominio publico/autorizacao; CA interna do Caddy usada nos testes"

echo "RESULTADO: PASS=$PASS FAIL=$FAIL SKIP=$SKIP" | tee -a "$RES"
[ "$FAIL" -eq 0 ]
