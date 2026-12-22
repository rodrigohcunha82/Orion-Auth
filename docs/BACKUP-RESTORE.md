# Backup e Disaster Recovery do backend Orion Auth

## O que é salvo (`deploy/scripts/backup.sh`)

- Dump consistente do PostgreSQL (`pg_dump -Fc`) + manifesto de contagem de linhas por tabela (`counts.txt`).
- Dados do storage S3 (volume `-minio`).
- Configuração e segredos (`.env`, `compose.yaml`, `config/`).

Tudo é empacotado com `MANIFEST.sha256` e criptografado com **AES-256-CBC + PBKDF2 (600 000 iterações)** usando `.backup-passphrase`; um HMAC-SHA256 (`.hmac`, encrypt-then-MAC) detecta adulteração. Após gerar, o script verifica o arquivo (`verify-backup.sh`: HMAC, descriptografia, manifesto e `pg_restore --list`) e grava `backups/last-status.json` e `logs/backup-report.log` (sucesso/falha).

## Regras críticas

1. **A passphrase é a única forma de abrir os backups.** Copie `.backup-passphrase` para um local seguro **fora do servidor** (gerenciador de senhas/cofre). Sem ela os backups são inúteis; junto do backup no mesmo lugar, anulam a criptografia.
2. **Backups não podem ficar só no servidor.** Defina `BACKUP_REMOTE` (`usuario@host:/caminho`, copiado por `scp`) no `.env`. Sem isso o relatório emite `ATENCAO: sem BACKUP_REMOTE; copia somente local`.
3. **Só é validado após restore real** (abaixo). Um arquivo "íntegro" não basta.

## Retenção

`BACKUP_RETENTION_DAYS` (dias) e `BACKUP_KEEP_MIN` (mínimo de arquivos mantidos sempre) no `.env`.

## Agendamento (exemplo cron, a instalar após autorização)

```
17 3 * * *  cd /opt/Orion-Auth && bash scripts/backup.sh >> logs/cron-backup.log 2>&1
47 3 * * 0  cd /opt/Orion-Auth && bash scripts/restore.sh test "$(ls -1t backups/orion-backup-*.tar.enc | head -1)" >> logs/cron-restore.log 2>&1
```

## Verificar um arquivo

```bash
bash scripts/verify-backup.sh backups/orion-backup-<data>.tar.enc
```

## Teste de restore REAL isolado

```bash
bash scripts/restore.sh test backups/orion-backup-<data>.tar.enc
```
**Atenção:** o teste exige um `compose.yaml` com nomes derivados de `ORION_PREFIX`. Se houver nomes fixos (caso do MEXFS02 em 2026-12-22), o script recusa sem iniciar nem remover nada; não use versões anteriores de `restore.sh` nesse ambiente, pois poderiam apagar os volumes reais. `restore.sh apply` também supõe um serviço `proxy`, que o MEXFS02 não tem. Para testar um backup do MEXFS02, restaure-o em outra máquina usando o `compose.yaml` do repositório.

Cria uma stack temporária `orion-restore-*` (sem portas publicadas, registro fechado, modo `silent`), restaura o dump e o storage, **compara as contagens de linhas com o backup**, sobe a API e exige healthcheck verde; ao final remove somente os recursos dessa stack. Emite uma linha JSON em `logs/restore-report.log`.

**Evidência (ambiente local de teste, dados fictícios):**
`{"mode":"test","status":"OK","detail":"restore isolado validado: 87 tabelas com contagens identicas, users=6, api healthy sobre dados restaurados"}`; backup adulterado (1 byte alterado) foi rejeitado pelo HMAC. Isto valida o procedimento; **o restore a partir de um backup do MEXFS02 ainda deve ser executado após a implantação.**

**Teste de 2026-12-22 (stack descartável local, imagem `orion-auth-api:1.1`, dados fictícios):** `tests/run-tests.sh` com 40 PASS, 0 FAIL, 2 SKIP (reboot real e ACME); restore isolado com 88 tabelas de contagens idênticas, 1 usuário, API saudável. O servidor deste fork não escreve o código de e-mail no log, então os testes de cadastro só passam com `internal.hardcoded-ott` (`@example.invalid`) acrescentado ao `museum.yaml` de uma **cópia descartável**. Nunca configure isso em produção.

## Cópia fora do servidor (`scripts/orion/Pull-Backup.ps1`)

O computador de destino busca o backup cifrado mais recente por SSH e confere o SHA-256 de cada arquivo. O servidor não recebe credencial alguma desse computador.

```powershell
.\scripts\orion\Pull-Backup.ps1 -Server usuario@servidor -Destination E:\Backups\orion
```

Requer acesso SSH por chave. Testado somente com `ssh`/`scp` simulados; **ainda não executado contra o MEXFS02**. A passphrase fica em um gerenciador de senhas, nunca na mesma pasta das cópias.

## Recuperação de desastre (produção)

```bash
bash scripts/restore.sh apply backups/orion-backup-<data>.tar.enc --yes
```
Destrutivo: exige `--yes`, faz antes um backup de segurança do estado atual, restaura config/dump/storage e confere as contagens. Em um servidor novo: copiar `deploy/`, colocar a passphrase em `.backup-passphrase`, rodar `restore.sh apply`.

## Limitações conhecidas

- Chaves de criptografia dos dados TOTP são do cliente (ponto de vista do servidor os dados são blobs cifrados); perder a conta/chave de recuperação no app não é recuperável pelo backup do servidor.
- Backup do disco inteiro/snapshots da VM (se existirem no MEXFS02) não foram avaliados — depende do inventário.
