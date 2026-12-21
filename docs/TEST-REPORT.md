# Relatório de testes — Orion Auth

<!-- BEGIN backend -->
## Backend

Ambiente: Docker Desktop local (Windows), stack de teste `orion-test-*` na porta 127.0.0.1:18443, **dados 100% fictícios** (e-mails `@example.invalid`, blobs aleatórios). Não é o MEXFS02. Comando: `bash deploy/tests/run-tests.sh` (saída em `logs/test-results.txt`).

**Resultado: PASS=40 FAIL=0 SKIP=2.**

| Área | Resultado |
|---|---|
| Healthchecks postgres/storage/api/proxy, `/ping` via HTTPS | PASS |
| Rede/exposição: sem porta publicada em postgres/storage/api; proxy só em 127.0.0.1; restart policy; limites de memória; rotação de logs | PASS |
| Signup (ott + verify-email + set-attributes), login, token inválido (401) | PASS |
| Sync: criar chave/entidade, diff contém entidade | PASS |
| Persistência após restart da API e da stack inteira | PASS |
| Banco parado → falha controlada; recuperação e dados intactos | PASS |
| Perda/recuperação de rede da API; dados intactos | PASS |
| Registro fechado: nova conta bloqueada (410), login existente OK | PASS |
| Segredos fora dos logs; permissões 600 | PASS |
| Backup criptografado, sem texto claro, adulteração detectada | PASS |
| **Restore real isolado** (87 tabelas com contagens idênticas, API healthy) | PASS |
| Certificado TLS servido | PASS |
| Reboot real do servidor | **NÃO EXECUTADO** (requer MEXFS02) |
| Renovação automática ACME de certificado | **NÃO EXECUTADO** (requer domínio público/autorização) |

Também verificados manualmente: `install.sh` idempotente (reexecução sem alterações), `update.sh` (no-op) e `rollback.sh` concluídos com stack saudável.

**Não testado:** qualquer ação no MEXFS02 (acesso não disponível); criptografia ponta a ponta real do cliente (responsabilidade do app — o servidor foi testado com blobs opacos); SMTP real.

Observação do ambiente: no Windows, `openssl` emite CRLF; os scripts removem `\r` e usam `tar --force-local`/`cygpath -m`. No Linux (MEXFS02) esses ajustes são inócuos, mas a suíte completa precisa ser repetida lá.
<!-- END backend -->

<!-- BEGIN web -->
## Interface web

Vitest 19/19, build da imagem OK, E2E local `deploy/tests/web-e2e.mjs` 14/14 (dados fictícios). Android↔Web real e MEXFS02: NÃO EXECUTADOS. Detalhes em [WEB.md](WEB.md).
<!-- END web -->
