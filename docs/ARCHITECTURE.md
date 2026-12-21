# Arquitetura (seção Android / app)

> Seções de backend (Museum, Compose, MEXFS02) pertencem ao outro workstream.

```mermaid
flowchart LR
  A[Orion Auth Android<br/>flavor orion] -- HTTPS + TLS do sistema --> M[Museum privado<br/>endpoint de build]
  A --> L[(Armazenamento local criptografado<br/>sqlite + secure storage)]
  A -. usuário toca em link de ajuda .-> W[ente.com navegador]
```

- Base: Ente Auth (Flutter), **sem alterações** em geração de códigos (`otp`), criptografia (libs Rust/libsodium via FRB), armazenamento local e sincronização.
- Sobreposição Orion: flavor Gradle `orion`, `lib/orion/*`, recursos `src/orion/*`.
- Endpoint: `--dart-define=endpoint=<URL https>` lido por `BaseConfiguration`. Offline: códigos TOTP são calculados localmente; a sincronização é tentada quando há rede.
- Segurança de plataforma: `OrionApplication` aplica `FLAG_SECURE`; clipboard guard; `usesCleartextTraffic=false`.
- Diferenças deliberadas: sem Sentry, sem Play Services, pacote cliente normalizado para `io.ente.auth` ao falar com o Museum (ele identifica o app por esse prefixo).
