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
- Rust (`rust/Cargo.lock`, 1055 pacotes, workspace inteiro): 16 avisos (0 crítico, 0 alto, 1 médio): basic-toml, block-buffer, chrono, derivative, encoding, event-listener (corrigível 5.4.2), paste, pin-utils, ttf-parser, unsafe-libyaml, zbus_names, zvariant(+derive). A maioria é *unmaintained*/dependência de apps desktop do workspace. **Pendente:** confirmar com `cargo tree -p ente-auth-frb --target aarch64-linux-android` quais entram no APK. Não foram aplicadas alterações no lockfile (mantém paridade com upstream).
- CI repete o OSV em todo PR.

## Riscos de recuperação (leia)
- Criptografia ponta a ponta: **perda da senha mestra + chave de recuperação = dados do servidor irrecuperáveis**.
- Exportes em texto claro (otpauth) contêm segredos: apague após o uso.
- Perda do keystore de assinatura impede atualizar o APK instalado.
- O APK gerado **não** está liberado para credenciais reais até os testes em aparelho (ver `TEST-REPORT.md`).

## Nota sobre Sentry
As classes da biblioteca Sentry ainda existem no APK (dependência upstream), mas sem DSN (nulo) ela fica inativa e nada é enviado. Remover a biblioteca exigiria alterar o núcleo; fica como melhoria opcional.
