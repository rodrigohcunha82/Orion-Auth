# Orion Auth — Interface Web

Interface web baseada em `web/apps/auth` (Ente Auth), com identidade Orion Auth, tema escuro, pt-BR e bloqueio por inatividade. A criptografia ponta a ponta do upstream (libsodium/wasm, `decryptBox`, `decryptMetadataJSON`) **não foi alterada**; nenhuma criptografia própria foi adicionada.

## Cobertura de recursos (honesta)

O web do Ente Auth upstream é um **visualizador somente leitura**. A camada wasm (`rust/`) expõe apenas descriptografia; não há API de criptografia para gravar.

| Recurso | Status | Observação |
|---|---|---|
| Cadastro/login/2FA/recuperação de conta | Suportado | upstream |
| Visualizar códigos TOTP | Suportado | descriptografados no navegador |
| Pesquisar | Suportado | filtro por emissor/conta |
| Copiar código | Suportado | |
| Ordenação (fixados primeiro), lixeira oculta | Suportado | |
| Tema escuro | Suportado (overlay) | forçado |
| pt-BR | Suportado (overlay) | locale padrão via `NEXT_PUBLIC_ORION_DEFAULT_LOCALE` |
| Bloqueio automático por inatividade | Suportado (novo) | ver abaixo |
| Cadastrar / editar / excluir contas | **Não suportado** | usar o app Android |
| Organizar (tags/pastas/fixar) | **Não suportado** (apenas exibição) | idem |
| Importar / exportar | **Não suportado** | inexistente upstream; exigiria cripto de escrita no wasm (`rust/`). Se implementado no futuro: exportação cifrada e aviso de texto puro |
| Sincronização Android↔Web | Formato compatível; **NÃO EXECUTADO** com cliente Android real | ver testes |

## Bloqueio automático

`web/apps/auth/src/orion/AutoLock.tsx` + `autolock-logic.ts`. Padrão 5 min (`NEXT_PUBLIC_ORION_AUTOLOCK_MINUTES`, `0` desativa), aviso de 30 s, relógio retrocedido bloqueia. O bloqueio é um **logout local completo** (usa o `logout` upstream: limpa sessão/chaves do armazenamento); é necessário novo login. Mensagem de bloqueio é passada via `window.name` (marcador sem segredo).

## Alterações no núcleo upstream ("ORION PATCH")

| Arquivo | Alteração |
|---|---|
| `web/apps/auth/src/utils/mobile-app.ts` | `openMobileAppDownload` vira no-op |
| `src/components/AuthLayout.tsx`, `GetAppPrompt.tsx`, `EmptyState.tsx` | logo/textos/imagem |
| `src/pages/share.tsx` | removido link "Try Ente Auth" |
| `src/pages/_app.tsx` | `orionTheme`, ForceDark, `<AutoLock/>` |
| `src/components/AuthShell.tsx` | paleta Orion |
| `web/packages/base/components/EnteLogo.tsx`, `Head.tsx` | wordmark, descrição, favicon |
| `web/packages/base/i18n.ts` | locale padrão configurável |
| `public/robots.txt` | `Disallow: /` |
| Removidos | `public/_headers` (reporter ente.com), `_redirects`, `.well-known/*`, `images/app-icons/` |

Overlay (arquivos novos): `src/orion/{theme.ts,pt-BR.json,AutoLock.tsx,autolock-logic.ts,autolock-logic.test.ts}`, `public/images/{orion-auth.svg,auth-ducky.svg}`.
Identidade visual: os ativos do Android não estavam disponíveis; logo e cores (#0B1020, #5B8CFF, #7CE0D3) são específicos da web — alinhar com o Android depois.

## Implantação (MEXFS02 — NÃO realizada)

Arquivos novos, sem editar os existentes do backend:
`deploy/web/{Dockerfile,Caddyfile,entrypoint.sh}`, `deploy/compose.web.yaml`, `deploy/config/Caddyfile.web.{internal,acme}`, `deploy/.env.web.example`.

1. Acrescentar ao `.env` as variáveis de `deploy/.env.web.example` (`ORION_API_ENDPOINT` https obrigatório, `ORION_CADDYFILE=Caddyfile.web.internal|acme`).
2. Subir: `docker compose -f compose.yaml -f compose.web.yaml --env-file .env up -d --build`.
3. A web fica em `:8444` (porta do proxy, `ORION_BIND_ADDR`, padrão 127.0.0.1; restringir à VPN). API segue em `:8443`.

**Atenção (backend):** `deploy/scripts/lib.sh` `dc()` usa apenas `-f compose.yaml`; um `dc up` poderia recriar o proxy sem a porta 8444/Caddyfile web. Operações com a web devem usar os dois `-f`. O serviço web é stateless (sem backup).

Container: imagens fixadas por digest, usuário 10001, `read_only`, `cap_drop ALL`, `no-new-privileges`, limites de memória/CPU, healthcheck. Endpoint do Museum injetado em runtime (`entrypoint.sh` valida https e substitui o placeholder).

## Segurança

- CSP estrita (`default-src 'none'`, `connect-src 'self' <API>`), HSTS/headers no proxy, `Referrer-Policy: no-referrer`, COOP/CORP, `no-store`.
- Sem telemetria/CDN/fontes externas. No tráfego observado só a origem web e a API foram contatadas. O bundle ainda contém literais mortos (`api.ente.com`, links de documentação em comentários de bibliotecas); o CSP bloquearia qualquer uso. Não foram rastreados todos os literais `ente.com`/`ente.io` — pendência de revisão.
- Validação TLS mantida. Chaves TOTP nunca em texto puro no armazenamento (sessão cifrada pelo upstream; limpa no bloqueio — verificado).
- `npm audit --omit=dev`: 0 vulnerabilidades em produção. `npm audit` completo: 1 grupo alto em `tar` (≤8.0.1) via `ente-auth-wasm → wasm-pack` — apenas build-time, não incluído na imagem; não corrigido para não alterar o lockfile upstream.
- Configurações de desenvolvedor ainda permitem digitar outro servidor (limitado pelo CSP).

## Testes (dados fictícios, stack local do Museum)

| Teste | Resultado |
|---|---|
| Vitest (3 arquivos) | 19/19 passam |
| Build da imagem Docker | OK |
| E2E `deploy/tests/web-e2e.mjs` (Playwright + Edge; cliente libsodium segue o formato Ente) | 14/14 passam: signup, chave, 3 entidades, login pt-BR, códigos, busca, aviso/bloqueio (relógio simulado), sessão limpa, mensagem de bloqueio, origens de rede, CSP, persistência após reinício |
| Android↔Web com app real | **NÃO EXECUTADO** |
| Bloqueio com 5 min reais | NÃO EXECUTADO (relógio simulado) |
| `tsc --noEmit` | erros preexistentes (pacotes wasm não gerados, `generate.tsx`) |

Executar o E2E: ver cabeçalho do script (usa `NODE_TLS_REJECT_UNAUTHORIZED=0` apenas por causa da CA interna do Caddy em teste; o produto não altera a validação TLS). Há 2 erros 404 de recursos no console, não identificados.

## Merge com upstream

Cada patch tem o marcador `ORION PATCH`; `grep -r "ORION PATCH" web/` lista todos. Preferir overlay a novas alterações no núcleo.

<!-- Seção Vaultwarden: ver VAULTWARDEN-VIABILIDADE.md -->
