# Implantação do backend Orion Auth no MEXFS02

> Escopo: backend (Museum + PostgreSQL + armazenamento S3 + proxy HTTPS). A parte Android está documentada pela outra frente.

## Status

| Item | Situação |
|---|---|
| Stack Docker Compose (`deploy/`) | Pronta; validada localmente (Docker Desktop) com 40 testes aprovados — ver `TEST-REPORT.md` |
| Inventário do MEXFS02 | **NÃO executado — bloqueado** |
| Implantação no MEXFS02 | **NÃO realizada — bloqueada** |

**Bloqueio exato:** nenhum acesso administrativo autorizado ao MEXFS02 foi encontrado neste ambiente (sem entrada `MEXFS02` em `~/.ssh/config`, sem MCP/SSH configurado para o host). Nada foi simulado. Quando o acesso for autorizado, execute `deploy/scripts/inventory.sh` (somente leitura) e siga os passos abaixo.

## Arquitetura (resumo)

Contêineres (prefixo configurável `ORION_PREFIX`, padrão `orion-auth`): `orion-auth-api` (Museum), `orion-auth-postgres`, `orion-auth-storage` (MinIO/silo), `orion-auth-proxy` (Caddy), rede isolada `orion-auth-network`.
Somente o proxy publica porta: `${ORION_BIND_ADDR}:${ORION_HTTPS_PORT}` → 443. PostgreSQL, storage e API **não** publicam portas. Padrão: `127.0.0.1:8443`.

Imagens fixadas por digest (sem `latest`) em `deploy/.env.example`; ver `UPSTREAM-VERSIONS.md`.

## Layout em /opt/Orion-Auth

```
compose.yaml  .env  .backup-passphrase  config/museum.yaml (gerado)  scripts/  backups/  logs/  data/
```

Os volumes são nomeados do Docker (`<prefixo>-pgdata`, `-minio`, `-caddy-data`, `-caddy-config`).

## Passo 1 — inventário (somente leitura)

```bash
cd /opt/Orion-Auth && bash scripts/inventory.sh   # saída em logs/inventory-*.txt
```
Registra distro, CPU/RAM/disco, Docker/Compose, contêineres, serviços systemd, portas em uso, firewall, proxies reversos, certificados e backups existentes.

**Regra obrigatória:** nenhum contêiner, serviço, porta, volume ou configuração existente pode ser removido, sobrescrito ou interrompido. Os scripts nunca usam `down` global, `prune` ou `-v` na produção; `install.sh` aborta se a porta escolhida já estiver em uso.

## Passo 2 — escolha do endpoint

Não invente domínio/IP. Defina com base no inventário:
- **Preferido:** acesso por VPN privada — defina `ORION_BIND_ADDR` com o IP do MEXFS02 na interface da VPN (descoberto no inventário) e `ORION_SITE_ADDRESS` com o nome/IP real usado pelo app. Certificado: CA interna do Caddy (`config/Caddyfile.internal`); o app precisará confiar nessa CA.
- **Exposição pública:** somente com autorização explícita; usar `config/Caddyfile.acme` com domínio real e portas 80/443 livres.
- Se já existir proxy reverso/TLS no host, apontar para `127.0.0.1:<ORION_HTTPS_PORT>` em vez de abrir outra porta.

Endpoint escolhido: **pendente de decisão do usuário** (documentar aqui após o inventário).

## Passo 3 — instalação

```bash
sudo mkdir -p /opt/Orion-Auth && sudo chown $USER /opt/Orion-Auth
# copiar o conteúdo de deploy/ para /opt/Orion-Auth
cd /opt/Orion-Auth
ORION_SITE_ADDRESS=<nome-real> ORION_BIND_ADDR=<ip-da-vpn> bash scripts/install.sh --check   # valida sem alterar
bash scripts/install.sh
```
`install.sh` é idempotente: gera segredos aleatórios únicos na primeira execução (`.env`, `.backup-passphrase`, `config/museum.yaml`, todos modo 600), baixa as imagens fixas, sobe a stack e aguarda os healthchecks.

## Cadastro (signup) no Museum

Fluxo oficial: `POST /users/ott` (envia código por e-mail) → `POST /users/verify-email` (retorna token) → `PUT /users/attributes` (o app envia as chaves criptográficas geradas no cliente). Os endpoints do Ente Auth exigem o cabeçalho `X-Client-Package: io.ente.auth`.

- **E-mail:** sem SMTP configurado, o Museum escreve o código de verificação **no log da API** (`docker logs orion-auth-api`). É funcional para uso pessoal, mas o log também registra o e-mail do usuário. Recomenda-se configurar SMTP (variáveis `SMTP_*` do `.env`) e manter a rotação de logs.
- **Restringir novos cadastros** após criar a conta pessoal: `bash scripts/signup.sh close` (define `internal.disable-registration: true`, reaplica a config e recria só a API). Contas existentes continuam fazendo login; novos cadastros recebem HTTP 410 (testado). `signup.sh open` reabre; `signup.sh status` mostra o estado. A validação por e-mail e a criptografia não são alteradas.

Sequência recomendada: abrir cadastro → criar a conta pessoal no app → `signup.sh close` → fazer backup → copiar passphrase para fora do servidor.

## Atualização e rollback

- `bash scripts/update.sh VAR=ref ...` — recusa `latest`, faz backup antes, guarda as imagens anteriores em `.rollback/`, aplica e **reverte automaticamente** se a stack não ficar saudável.
- `bash scripts/rollback.sh [--with-data]` — volta às imagens anteriores; com `--with-data` restaura também o backup pré-update.

## Operações

Backup/restore: ver `BACKUP-RESTORE.md`. Logs: `docker logs` (rotação 10 MB × 5) e `logs/`. Reinício do host: `restart: unless-stopped` em todos os serviços (teste de reboot real ainda pendente no MEXFS02).

## Pendências para concluir a implantação

1. Autorização de acesso (SSH/MCP) ao MEXFS02.
2. Inventário e escolha do endpoint (VPN/IP/domínio reais).
3. Configurar `BACKUP_REMOTE` (destino fora do servidor) e guardar a passphrase fora dele.
4. Teste de reboot real e de renovação de certificado no host.

<!-- BEGIN web -->
## Interface web (opcional)

Subir com `docker compose -f compose.yaml -f compose.web.yaml --env-file .env up -d --build` (porta 8444, restrita à VPN). Veja [WEB.md](WEB.md).
<!-- END web -->
