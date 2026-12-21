# Segurança (seção Android / app)

> Seções de servidor/backup pertencem ao outro workstream.

## Auditoria de destinos de rede (revisão do código, base `d4ebed04`)

| Destino | Quando | Observação |
|---|---|---|
| Endpoint Museum privado (`--dart-define=endpoint`) | login, sincronização | HTTPS obrigatório no build; `usesCleartextTraffic=false`; validação TLS do sistema |
| Links de ajuda/termos em `ente.com` | só quando o usuário toca (abre no navegador) | não envia dados do app |
| Ícones remotos | desativado por padrão (opt-in) | só se o usuário habilitar |
| Sentry / crash reporting | **removido** (DSN nulo no `main.dart` e no manifest) | `ORION PATCH` |
| Atualizador in-app | só no flavor `independent`; não existe no `orion` | |
| Play Services / Firebase | ausentes (fontes `noPlay`) | |

Itens verificados: não há `badCertificateCallback`/`HttpOverrides` em `mobile/apps/auth/lib` (TLS nunca é relaxado). Build `orion` com endpoint público do Ente é bloqueado (script de build e `network.dart`).
Limite da auditoria: foi feita por leitura/grep do código; **não** houve captura de tráfego em um aparelho (não executado).

## Controles adicionados
- `FLAG_SECURE` em todas as telas (`OrionApplication.kt`). Efeito em aparelho: **não executado**.
- Limpeza de clipboard (padrão 30 s; só limpa se o conteúdo ainda for o código copiado). Configurável **apenas em build**; sem UI (lacuna).
- Nenhuma integração com agentes de IA/MCP; o app não expõe provedores de conteúdo nem intents de leitura de códigos.

## Dependências
- Dart (`mobile/pubspec.lock`, 361 pacotes): **0 vulnerabilidades conhecidas** (OSV Scanner v2.8.0).
- Rust (ust/Cargo.lock, 1055 pacotes, workspace inteiro): 16 avisos OSV (0 crítico, 0 alto, 1 médio). **Triagem para o APK** (`cargo tree -p ente-auth-frb --features flutter --target aarch64-linux-android --locked`): 12 dos 13 crates afetados (basic-toml, chrono, derivative, encoding, event-listener, paste, pin-utils, ttf-parser, unsafe-libyaml, zbus_names, zvariant, zvariant_derive) **não fazem parte da árvore Android** (são de apps desktop/CLI/Tauri do workspace). Único presente: `block-buffer 0.12.0` (GHSA-qwgh-2vcv-g2f7, médio): um *panic* capturado pode corromper a posição do buffer; exige que o callback de compressão dispare panic e que o código o capture e continue usando o buffer. Entra via `cipher`/`aes-gcm`/`chacha20poly1305`; o código das primitivas não captura panics, então o risco prático é baixo. Correção: `0.12.1` (aguardar atualização upstream do lockfile; não alterado aqui para manter paridade e não mexer em criptografia).
- CI repete o OSV em todo PR.

## Riscos de recuperação (leia)
- Criptografia ponta a ponta: **perda da senha mestra + chave de recuperação = dados do servidor irrecuperáveis**.
- Exportes em texto claro (otpauth) contêm segredos: apague após o uso.
- Perda do keystore de assinatura impede atualizar o APK instalado.
- O APK gerado **não** está liberado para credenciais reais até os testes em aparelho (ver `TEST-REPORT.md`).

## Nota sobre Sentry
As classes da biblioteca Sentry ainda existem no APK (dependência upstream), mas sem DSN (nulo) ela fica inativa e nada é enviado. Remover a biblioteca exigiria alterar o núcleo; fica como melhoria opcional.

### Android: variante LAB e auditoria de rede (fase 2)
- A CA do lab (nameConstraints `orion.test`) só existe na variante `orionlab`; verificado por `verify_release_clean.py`. TLS nunca é desabilitado.
- Auditoria no emulador: todo DNS/tráfego do app foi para `api-auth.orion.test` (10.0.2.2:443); nenhuma conexão externa.
- Lacuna: o auto-limpar do clipboard não funciona com o app em segundo plano (Android 10+). Pendente: limpeza nativa ou ao retomar.
