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

<!-- BEGIN rust-advisories -->
## Advisories OSV do workspace Rust (`rust/Cargo.lock`)

Varredura com `osv-scanner` (1055 pacotes) em 2026-12-21: **16 ocorrências, 0 alta/crítica**. Triagem do grafo de dependências (`cargo tree --locked -i <pkg>`) para os alvos que entram no Orion Auth: web (`bindings/wasm/auth`, `wasm32-unknown-unknown`) e Android (`bindings/frb/auth`, `bindings/uniffi/auth-autofill`, `bindings/uniffi/auth-watch`, `aarch64-linux-android`).

| Pacote (versão) | Advisory | Natureza | Afeta web/Android? |
|---|---|---|---|
| block-buffer 0.12.0 | GHSA-qwgh-2vcv-g2f7 | pânico corrompe posição do buffer interno | **Sim** (web wasm auth, auth-autofill, auth-watch). Efeito: pânico/DoS local em hashing; sem execução de código. Acompanhar atualização do crate `digest`. |
| basic-toml 0.1.10 (RUSTSEC-2026-0374), chrono 0.4.46 (-0543), derivative 2.2.0 (RUSTSEC-2024-0388), encoding 0.2.33 (RUSTSEC-2021-0153), paste 1.0.15 (RUSTSEC-2024-0436), pin-utils 0.1.0 (-0441), unsafe-libyaml 0.2.11 (RUSTSEC-2024-0449) | sem manutenção | informativo | Não aparecem no grafo dos alvos web/Android auth (somente apps desktop/CLI/outros bindings). |
| ttf-parser 0.25.1 (RUSTSEC-2026-0192) | sem manutenção | informativo | Não (fontes/GUI desktop). |
| zbus_names 3.0.0/4.3.2 (-0371), zvariant 4.2.0/5.11.0 (-0370), zvariant_derive 4.2.0/5.11.0 (-0372) | sem manutenção | informativo | Não (D-Bus, somente Linux desktop). |
| event-listener 5.4.1 (RUSTSEC-2026-0221) | `!Send` pode cruzar threads via `StackSlot` | baixa | Não nos alvos acima. |

Limitações: `bindings/frb/auth` não listou nenhum dos pacotes; o app Flutter/Android do Orion pode usar outros crates Rust além dos verificados. A varredura consultou a API pública do osv.dev (consulta de análise, não faz parte da stack). Nenhuma atualização de dependência foi feita neste PR.
<!-- END rust-advisories -->
