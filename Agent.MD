# Agent.MD — Guia para agentes: Orion Auth

> Leia isto primeiro. Cada afirmação aqui foi conferida nos docs, scripts e commits das branches listadas. Em caso de dúvida, o código/doc citado prevalece sobre este resumo.

## 1. Resumo e objetivo

**Orion Auth** é um autenticador TOTP **privado** para Android, baseado no **Ente Auth** (monorepo upstream `ente-io/ente`, Ente Auth `4.4.28+1007`, commit base `d4ebed04f4`), com backend **Museum** auto-hospedado (Docker Compose), interface web e uma stack de homologação local.

| Componente | O que é | Onde |
|---|---|---|
| Backend | Museum + PostgreSQL + MinIO/silo + Caddy (`orion-auth-*`) | `deploy/` |
| Web | `web/apps/auth` (visualizador **somente leitura** do upstream) + overlay Orion (tema escuro, pt-BR, bloqueio por inatividade) | `web/apps/auth`, `deploy/compose.web.yaml` |
| Homologação local | Stack `*.orion.test`, CA própria, CoreDNS, scripts PowerShell | `deploy/local/` |
| Android | Flavors `orion` (produção) e `orionlab` (LAB) | branch `rodrigohcunha82-orion-android` (PR #3) |

## 2. Mapa do repositório

O repositório é um fork do monorepo Ente. **Núcleo upstream** (não mexer sem necessidade): `mobile/`, `server/`, `rust/`, `web/` (exceto o overlay), `cli/`, `desktop/`, `apple/`, `infra/`, `architecture/`, a maior parte de `docs/` (site VitePress do Ente) e a maioria de `.github/workflows/`.

**Overlay Orion** (arquivos novos ou trechos marcados `ORION PATCH`):

| Caminho | Conteúdo |
|---|---|
| `deploy/` | `compose.yaml`, `compose.web.yaml`, `.env.example`, `config/` (Caddyfile `internal`/`acme`, `web.*`), `scripts/` (`install, update, rollback, backup, verify-backup, restore, signup, inventory, lib` `.sh`), `tests/run-tests.sh`, `tests/web-e2e.mjs` |
| `deploy/local/` | `compose.yaml`, `config/{Caddyfile,Corefile}`, `scripts/*.ps1`, `tests/web-e2e-lab.mjs`, `.env.example` |
| `web/apps/auth/src/orion/` | `theme.ts`, `pt-BR.json`, `AutoLock.tsx`, `autolock-logic.ts` (+ teste) |
| `docs/` (arquivos Orion em maiúsculas) | `ARCHITECTURE, BACKUP-RESTORE, DEPLOY-MEXFS02, HOMOLOGACAO-LOCAL, SECURITY, TEST-REPORT, UPSTREAM-VERSIONS, VAULTWARDEN-VIABILIDADE, WEB` `.md` |
| Só na branch Android (PR #3) | `mobile/apps/auth/lib/orion/`, `mobile/apps/auth/test/orion/`, `mobile/apps/auth/android/app/src/{orion,orionlab}/`, `scripts/orion/`, `.github/workflows/orion-ci.yml`, `docs/ANDROID-BUILD.md`, `docs/CHANGELOG.md`, `docs/INSTALL-WINDOWS.md` |

**Pontos `ORION PATCH` conhecidos** (use `git grep -n "ORION PATCH"`):
- Web: `utils/mobile-app.ts`, `AuthLayout.tsx`, `GetAppPrompt.tsx`, `EmptyState.tsx`, `pages/share.tsx`, `pages/_app.tsx`, `AuthShell.tsx`, `web/packages/base/{components/EnteLogo.tsx,components/Head.tsx,i18n.ts}`, `public/robots.txt`; removidos `public/_headers`, `_redirects`, `.well-known/*`, `images/app-icons/` (ver `docs/WEB.md`).
- Android: `lib/main.dart`, `lib/locale.dart`, `lib/services/auth_theme_preferences.dart`, `lib/ui/code_widget.dart`, `mobile/packages/network/lib/network.dart`, flavor em `android/app/build.gradle` (ver `docs/UPSTREAM-VERSIONS.md` na branch Android).

## 3. Histórico de criação

Fases, na ordem em que foram feitas, com PRs (todos **draft**) e commits:

| Fase | PR / branch | Base do PR | Commits principais |
|---|---|---|---|
| Inventário e base upstream | — | — | base upstream `d4ebed04f4`; MEXFS02 **não** inventariado (sem acesso) |
| 1. Backend | #1 `rodrigohcunha82-orion-backend-infra` | `main` | `b88298d643` stack Museum + scripts + testes; `c9b3e21f1b` docs (implantação, backup/restore, segurança) |
| 2. Android | #3 `rodrigohcunha82-orion-android` | `main` | `8b1cdfb471` flavor `orion`; `1951b6da24` build em container, testes, clipboard, FLAG_SECURE, CI; `17e0b2d8ac` docs; `c3045c844a` flavor `orionlab`; `1e72f0944a` network security config do lab + triagem OSV Rust; `860fd04802` `SSL_CERT_FILE` p/ rustls; `7c66599b2f` homologação LAB em emulador + `verify_release_clean` no CI |
| 3. Web | #2 `rodrigohcunha82-orion-web` | #1 | `1b94c0de5a` marca/tema/pt-BR; `fddfce05ef` auto-lock; `ab440ac6a2` remoção de estáticos ente.com; `d55740ebcc` container web + overlay compose + E2E |
| 4. Viabilidade Vaultwarden | #2 | #1 | `67b1bccb27` docs web + análise |
| 5. Homologação local (inclui LAB APK script) | #4 `rodrigohcunha82-orion-local-lab` | #2 | `94f024e595` stack local, CA, scripts PowerShell, docs |
| 6. Este guia | `rodrigohcunha82-agent-md-docs` | #4 | `Agent.MD` |

**Ordem de merge/dependências:** #1 → #2 (empilhado em #1) → #4 (empilhado em #2). #3 (Android) é **independente** (base `main`). Docs compartilhados (`ARCHITECTURE`, `SECURITY`, `TEST-REPORT`, `UPSTREAM-VERSIONS`, etc.) são editados por mais de uma frente: por isso usam seções `<!-- BEGIN x --> … <!-- END x -->` (`backend`, `web`, `rust-advisories`, …) para evitar conflitos.

## 4. Arquitetura e decisões

- **Criptografia ponta a ponta do Ente preservada**; nenhuma criptografia própria foi adicionada (cliente cifra, servidor guarda blobs). Isso vale para web (libsodium/wasm) e para o Vaultwarden (análise).
- **TLS nunca é desabilitado.** No lab, uma CA própria (restrita por *name constraints* a `orion.test`) é confiada somente na variante LAB.
- **Endpoint por ambiente**, definido em build: `--dart-define=endpoint=https://...`; o build falha se vazio, não `https://` ou `api.ente.com`; em runtime, build Orion recusa o endpoint público do Ente.
- **Mudanças mínimas no upstream:** overlay em arquivos novos + poucos `ORION PATCH`; facilita rebase.
- **Sem telemetria:** Sentry desativado, sem Firebase/Play Services, `usesCleartextTraffic=false`, `FLAG_SECURE`, limpeza de clipboard (padrão 30 s).
- **Backend:** só o proxy Caddy publica porta (padrão `127.0.0.1:8443`); API, Postgres e storage ficam na rede interna; imagens fixadas por **digest** (nunca `latest`); `no-new-privileges`, `cap_drop: ALL`; cadastro pode ser fechado (`signup.sh close`); backups cifrados (AES-256-CBC + HMAC) com restore real testado.
- **Vaultwarden:** GO condicional apenas como instância **totalmente separada**; NO-GO para integrar com Museum/Ente; não guardar sementes TOTP no cofre de senhas (`docs/VAULTWARDEN-VIABILIDADE.md`). Nada foi integrado.

## 5. Como rodar e testar

### Backend (Docker/bash)
`bash deploy/tests/run-tests.sh` — suíte isolada `orion-test-*`, dados fictícios (resultado registrado: PASS=40 FAIL=0 SKIP=2). Scripts operacionais em `deploy/scripts/` (ver `docs/BACKUP-RESTORE.md`, `docs/DEPLOY-MEXFS02.md`).

### Lab local (Windows + Docker Desktop) — `docs/HOMOLOGACAO-LOCAL.md`
- Hosts (você edita como Administrador; os scripts não alteram): `127.0.0.1 auth.orion.test`, `api-auth.orion.test`, `s3-auth.orion.test`.
- Instalar a CA pública do lab (`orion-lab-ca.crt`, em `D:\LAB\Orion-Auth\lab\pki\`, variável `ORION_LAB_DIR`) no repositório de Raízes do Windows. **Nunca** commitar `*.key`.
- Scripts em `deploy\local\scripts`:

```powershell
.\Start-OrionAuth.ps1            # 1ª vez gera PKI/segredos e constrói a web; -WithDns sobe CoreDNS
.\Get-OrionAuthStatus.ps1
.\Test-OrionAuth.ps1             # saúde, TLS, conexões externas, E2E em navegador
.\Backup-OrionAuth.ps1
.\Restore-OrionAuth.ps1 -BackupDir <pasta do backup>   # restore isolado + integridade
.\Stop-OrionAuth.ps1 ; .\Restart-OrionAuth.ps1
.\Build-OrionAuthLab.ps1 -AndroidRepoDir <checkout da branch android>
```
- URL: `https://auth.orion.test`. Containers `orion-lab-*`, rede `orion-lab-network`. Criar conta: o código de verificação aparece em `docker logs orion-lab-api` (sem SMTP real; na homologação Android foi usado Mailpit).
- **Emulador Android:** AVD `orion_lab` (Pixel 6, Android 14/API 34), alcança o host em `10.0.2.2`; DNS privado: `Start-OrionAuth.ps1 -WithDns` e `emulator -avd orion_lab -dns-server 127.0.0.1` (ver `docs/ANDROID-BUILD.md` na branch Android; `HOMOLOGACAO-LOCAL.md` descreve também a opção com IP da LAN e a opção B via `/system/etc/hosts`).

### Web
Vitest (`autolock-logic.test.ts`, 19/19 registrado), E2E `deploy/tests/web-e2e.mjs` (14/14) e `deploy/local/tests/web-e2e-lab.mjs` (via `Test-OrionAuth.ps1`).

### Android (branch PR #3)
`.\scripts\orion\build-android.ps1 -Mode test` (container reprodutível: `flutter analyze` + `flutter test`; 283 testes aprovados registrados).

## 6. Como compilar o APK (branch Android)

| | Produção | LAB |
|---|---|---|
| Flavor | `orion` | `orionlab` |
| applicationId | `br.com.orion.auth` | `br.com.orion.auth.lab` |
| Nome | Orion Auth | Orion Auth LAB (ícone com selo "LAB") |
| Endpoint | `-Endpoint https://<servidor real>` | `https://api-auth.orion.test` |
| CA do lab | **não** inclusa | confiada via `network_security_config` (+ `SSL_CERT_FILE` p/ rustls) |
| Script | `build-android.ps1 -Mode build -Endpoint ... -Version 1.0.0 -KeystorePath <jks>` | `Build-OrionAuthLab.ps1` |
| Saída | `D:\LAB\Orion-Auth\dist\Orion-Auth-v<versão>-release.apk` + `.sha256`, `apksigner.txt` | `...-lab.apk` + `.sha256` |

- O modo `build` exige **árvore git limpa** (o commit é embutido).
- **Keystores ficam FORA do git** (`%USERPROFILE%\.orion-signing`, LAB em `%USERPROFILE%\.orion-lab-signing`), criados por `scripts/orion/new-keystore.ps1`; senhas só cifradas com DPAPI. Nunca commitar `.jks`, senhas ou chaves; nunca assinar o LAB com a chave de produção.
- `python scripts\orion\verify_release_clean.py <apk>` garante que o APK de produção não contém a CA do lab nem endpoint `.test` (roda também no CI).
- O APK de release já gerado (1.0.0+1) usa endpoint **placeholder** `https://orion-auth.invalid`: refazer o build com o endpoint real.

## 7. Estado atual

**Feito e testado (conforme os relatórios):**
- Backend local: 40 testes OK, incluindo **restore real isolado** (87 tabelas com contagens idênticas), backup adulterado detectado, registro fechado.
- Web: build da imagem, Vitest, E2E local; lab: E2E de login/descriptografia/TOTP/auto-lock/CSP/persistência.
- Android LAB em emulador (14 PASS, 1 FAIL): instalação/atualização, TLS com CA do lab, conta, TOTP == cálculo independente, sync por novo login, offline, export/import criptografados, `FLAG_SECURE`, bloqueio com PIN, limpeza do clipboard em primeiro plano, tráfego só para o lab.

**NÃO testado / lacunas (não declarar como feito):**
- Escaneamento de QR, biometria real (só credencial do dispositivo), editar/excluir no aparelho, SHA256/SHA512/8 dígitos/períodos no aparelho (só testes unitários), comparação visual web × Android.
- **Limpeza de clipboard em segundo plano: FAIL** (lacuna conhecida no Android 10+).
- Tudo no **MEXFS02**: sem acesso, inventário/deploy/reboot real/renovação ACME **não executados**.
- **16 avisos OSV do Rust** (0 alta/crítica) triados em `docs/SECURITY.md`; `block-buffer 0.12.0` afeta wasm/auth-autofill/auth-watch; nenhuma dependência foi atualizada.
- A web é **somente leitura**: adicionar/editar/excluir/importar/exportar só no Android; sync Android↔Web com cliente real não foi executada pelo relatório web.
- Restrição conhecida do lab: containers podem sair pela NAT do Docker (falta regra de firewall).
- Não há homologação Android completa.

## 8. Regras para agentes

1. **Nunca tocar no MEXFS02** sem autorização explícita; nada foi simulado e nada lá existe documentado como feito.
2. **Sem segredos em commits** (senhas, `.env`, keystores, `*.key`, passphrase de backup). Use só `.env.example` com placeholders.
3. **Somente dados TOTP fictícios** (e-mails `@example.invalid`).
4. **Sem `docker system prune`/prune global e sem remover volumes**; atue só em recursos `orion-lab-*` / `orion-auth-*`. `Restore -InPlace -Confirmar` apenas por pedido explícito.
5. **Preserve VMs, labs e containers existentes**; `install.sh` aborta se a porta estiver em uso.
6. **Mantenha os marcadores `<!-- BEGIN … -->` / `<!-- END … -->`** nos docs compartilhados; edite só a sua seção.
7. **Ao atualizar o upstream**, atualize `docs/UPSTREAM-VERSIONS.md` (tabela, procedimento na branch Android), `CHANGELOG` e `TEST-REPORT`, e reconfira `git grep "ORION PATCH"`.
8. **Não afirme testes que não rodou**; registre "NÃO EXECUTADO" quando for o caso.
9. Nunca desabilite TLS, nunca crie criptografia própria, nunca use `latest` (imagens por digest).
10. Não crie PR sem pedido; PRs existentes são drafts.

## 9. Pendências e próximos passos

1. **Produção no MEXFS02:** obter acesso autorizado → `deploy/scripts/inventory.sh` (somente leitura) → `install.sh`; definir o **endpoint real** (VPN preferido; sem inventar domínio/IP).
2. **Rebuild do APK** com o endpoint real, versão/`BuildNumber` definidos e mesmo keystore de produção.
3. **Backup offline cifrado do keystore** e das senhas, em duas mídias (DPAPI prende as senhas ao PC atual).
4. **GitHub:** environment `orion-release` com revisores; secrets `ORION_KEYSTORE_BASE64`, `ORION_KEY_ALIAS`, `ORION_KEY_PASSWORD`, `ORION_STORE_PASSWORD`; variables `ORION_ENDPOINT_DEV|STAGING|PROD`.
5. Backup remoto (`BACKUP_REMOTE`), passphrase guardada fora do servidor, SMTP real, repetir a suíte no MEXFS02 (reboot, ACME).
6. Testes pendentes no aparelho (QR, biometria, editar/excluir, clipboard em segundo plano) e comparação Android × web.
7. Triagem contínua dos advisories OSV; regra de firewall para saída dos containers do lab.
8. Alinhar identidade visual web × Android (a web usa logo/cores próprios).

## 10. Índice dos docs e glossário

| Doc | Assunto |
|---|---|
| `docs/ARCHITECTURE.md` | Diagrama e controles do backend |
| `docs/DEPLOY-MEXFS02.md` | Passos de implantação (bloqueada) |
| `docs/BACKUP-RESTORE.md` | Backup cifrado e restore |
| `docs/SECURITY.md` | Controles, riscos, advisories Rust |
| `docs/TEST-REPORT.md` | Resultados (backend, web; Android na branch #3) |
| `docs/UPSTREAM-VERSIONS.md` | Versões/digests e como atualizar |
| `docs/WEB.md` | Web: cobertura, auto-lock, patches |
| `docs/VAULTWARDEN-VIABILIDADE.md` | Análise do gerenciador de senhas |
| `docs/HOMOLOGACAO-LOCAL.md` | Lab local `*.orion.test` |
| `docs/ANDROID-BUILD.md`, `CHANGELOG.md`, `INSTALL-WINDOWS.md` | Branch Android (PR #3) |

**Glossário:** **Ente** — plataforma/monorepo upstream de apps E2E. **Museum** — servidor/API do Ente. **TOTP** — senha de uso único baseada em tempo (RFC 6238). **CA** — autoridade certificadora; a do lab é privada e só vale para `orion.test`. **LAB** — variante Android/stack de homologação local, nunca para produção. **MEXFS02** — servidor-alvo de produção (sem acesso até agora).
