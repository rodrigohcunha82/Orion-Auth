# Orion Auth: registro de alterações (Android)

Formato [Keep a Changelog](https://keepachangelog.com/pt-BR/), versionamento semântico.

## [1.0.0] - em preparação

### Adicionado
- Flavor `orion` (`br.com.orion.auth`, nome "Orion Auth", pt-BR por padrão, tema escuro por padrão).
- Ícone original (escudo + constelação) gerado por `scripts/orion/generate_icons.py`.
- Endpoint do servidor privado definido em build (`--dart-define=endpoint=`), com recusa do endpoint público do Ente.
- Limpeza automática da área de transferência (padrão 30 s, build-time).
- `FLAG_SECURE` em todas as Activities (bloqueia captura de tela/gravação e miniatura em recentes).
- Testes RFC 4226/6238 e de limpeza de clipboard; CI `orion-ci.yml`; build em container reprodutível; scripts de keystore.

### Alterado (núcleo upstream, marcado com `ORION PATCH`)
- Sentry desativado; normalização do pacote cliente enviado ao Museum; tema/idioma padrão; chamada do clipboard guard.

### Base upstream
- Ente monorepo `d4ebed04f433f44f32a8825531ff7078f348a455`, Ente Auth `4.4.28+1007`.
