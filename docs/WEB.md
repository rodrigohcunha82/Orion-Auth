# Orion Auth — Interface Web

Interface web baseada em `web/apps/auth` (Ente Auth) com a identidade Orion Auth, temas claro e escuro e pt-BR. Desde a versão 1.1 a Web **cadastra, edita, exclui, importa e exporta**. A cifragem usa apenas as primitivas já existentes em `rust/` (expostas em `web/packages/wasm/auth/index.ts`), no mesmo formato do aplicativo Android; nenhuma criptografia própria foi criada e nenhum segredo sai do navegador em texto claro.

## Recursos

| Recurso | Observação |
|---|---|
| Grade, lista e modo compacto | preferência guardada no navegador |
| Ordem alfabética, manual e por categoria | a ordem manual é sincronizada (`position`) |
| Cadastro por câmera, imagem de QR e chave manual | SHA1/SHA256/SHA512, dígitos e período; QR lido no navegador (jsQR) |
| Edição, lixeira e exclusão definitiva | com confirmação |
| Conflito entre dispositivos | antes de gravar uma edição, a Web confere `updatedAt` e pergunta antes de sobrescrever. A API em si continua aceitando a última gravação |
| Indicador de sincronização | leitura real a cada 30 s e ao voltar para a aba |
| Bloqueio manual, ocultar códigos, bloqueio por inatividade | |
| Backup criptografado | formato de exportação v1 (Argon2id + XChaCha20-Poly1305), o mesmo do Android |
| Restauração sem servidor | página `/restore`: abre o backup no navegador, sem login e sem API (a página precisa já estar carregada ou ser servida por um servidor web) |
| Sessões ativas e senha | |
| Ícones por serviço | mesmo catálogo do Android (`public/icons.json`, gerado no build, baixado inteiro); escolha manual ou imagem própria |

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

## Testes (dados fictícios)

- `deploy/homolog/e2e.mjs`: navegador real (Edge) contra a pilha local de `deploy/homolog` — 46 verificações, incluindo as três camadas de entrada, além de e-mail, cadastro pelos três métodos (câmera com vídeo simulado), conflito, backup, restauração com a API bloqueada e ausência de segredos em texto claro nas requisições.
- `npm test`: 16 passam; 8 de `tests/extension-cache.test.ts` (extensão de navegador) falham com o Node 22 da imagem de build, inclusive sem as mudanças da 1.1.

Executar:

```powershell
python deploy\homolog\start.py
node deploy\homolog\e2e.mjs
```

## Merge com upstream

Cada patch tem o marcador `ORION PATCH`; `grep -r "ORION PATCH" web/` lista todos. Preferir overlay a novas alterações no núcleo.

<!-- Seção Vaultwarden: ver VAULTWARDEN-VIABILIDADE.md -->
