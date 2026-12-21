# Segurança — Orion Auth

<!-- BEGIN backend -->
## Backend

**Controles implementados e testados**
- Segredos (senha do Postgres, JWT, chaves do Museum, MinIO, passphrase de backup) gerados aleatoriamente por instalação; `.env`, `config/museum.yaml` e `.backup-passphrase` em modo 600 e ignorados pelo git (`deploy/.gitignore`); `.env.example` só tem placeholders. Teste: segredos não aparecem nos logs dos contêineres.
- Superfície mínima: apenas o proxy HTTPS publica porta, por padrão só em `127.0.0.1`. Postgres/storage/API sem porta publicada (testado). Exposição pública só com autorização explícita.
- TLS no proxy (CA interna do Caddy por padrão; ACME opcional).
- Cadastro pode ser fechado (`signup.sh close`): novos cadastros → HTTP 410; login existente segue (testado). Validação por e-mail/criptografia/autenticação do Museum não foram alteradas.
- Backups criptografados (AES-256-CBC, PBKDF2 600k) com HMAC (detecção de adulteração testada) e restore real validado.
- Sem telemetria adicionada; contêineres com `no-new-privileges` e `cap_drop: ALL` (API somente leitura).

**Riscos pendentes**
1. O código de verificação por e-mail e o e-mail do usuário aparecem no log da API se não houver SMTP configurado (log com rotação; configurar SMTP recomendado).
2. A passphrase de backup reside no servidor; é **obrigatório** guardá-la também fora dele e enviar os backups a destino remoto (`BACKUP_REMOTE`).
3. Postgres usa `sslmode=disable` dentro da rede Docker isolada (sem tráfego externo).
4. O Caddy roda como root no contêiner (com `cap_drop: ALL` + `NET_BIND_SERVICE`); a API Museum também roda como root (sem capabilities, FS somente leitura). Ajuste para usuário não-root não validado.
5. Ainda não executados no MEXFS02: inventário, firewall, reboot real, renovação de certificado, restore a partir de backup do servidor.
6. Tag/imagem upstream do Museum foi fixada por digest a partir de `latest` no momento do pull; acompanhar atualizações de segurança upstream.
<!-- END backend -->

<!-- BEGIN web -->
## Interface web

CSP estrita, sem serviços externos, bloqueio por inatividade, container não-root somente leitura; `npm audit` de produção sem achados (achado `tar` só em build). Ver [WEB.md](WEB.md).
<!-- END web -->
