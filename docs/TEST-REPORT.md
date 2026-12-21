# Relatório de testes (seção Android / app)

Executado em container Linux (`scripts/orion/build-android.ps1 -Mode test`), Flutter 3.50.3, commit base do Orion `1951b6da24`.

| Verificação | Resultado |
|---|---|
| `flutter analyze` (auth) | 0 problemas |
| `flutter test` (auth) | **283 aprovados, 0 falhas** (inclui os testes Rust-FRB reais) |
| OSV Dart | 0 vulnerabilidades |
| OSV Rust (workspace) | 16 avisos, ver `SECURITY.md` |

## Testes adicionados (`mobile/apps/auth/test/orion`)
- RFC 4226 (HOTP, contadores 0–9) e RFC 6238 (SHA1/SHA256/SHA512, 8 dígitos; SHA1 6 dígitos), janelas de tempo, relógio errado, período 60 s, UTC vs fuso, parsing de `otpauth://` (algoritmo/dígitos/período, padrões, URIs malformados). Usam apenas dados fictícios.
- Clipboard guard: não limpa fora do flavor orion.
- A suíte upstream cobre ainda importadores, backup/restauração e outras telas (teste de widget).

## NÃO EXECUTADOS (sem emulador/aparelho)
Escaneamento de QR com câmera, biometria/PIN real, `FLAG_SECURE` efetivo, limpeza de clipboard no Android, instalação do APK, operação offline e sincronização contra o servidor real, backup/restauração ponta a ponta no aparelho, captura de tráfego. **Não declarar homologação Android completa.**

Nota: o APK é validado por assinatura/metadados (`apksigner`, `aapt2`), não por execução.

## APK de release (1.0.0+1, commit cf4febf9e5)

- Assinatura: `apksigner verify` OK (esquema v2; signatário CN=Orion Auth; cert SHA-256 `5f710731...fd2246`). minSdk 24, targetSdk 36, pacote `br.com.orion.auth`, apenas permissões INTERNET e READ_EXTERNAL_STORAGE (<=32).
- Tamanho 77.824.043 bytes; SHA256 `9eb204f00e161d643d85c93ffb30fe609190b2fa1671a032ec0fd8f61619227f`.
- Endereço do servidor no build: **placeholder** `https://orion-auth.invalid`. Refaça o build com o endpoint real antes de usar.
- `OrionApplication` presente no dex (FLAG_SECURE ligado por código; efeito em aparelho não testado).
