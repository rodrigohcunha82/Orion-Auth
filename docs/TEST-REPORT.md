# Relatório de testes — Orion Auth

<!-- BEGIN backend -->
## Backend

Ambiente: Docker Desktop local (Windows), stack de teste `orion-test-*` na porta 127.0.0.1:18443, **dados 100% fictícios** (e-mails `@example.invalid`, blobs aleatórios). Não é o MEXFS02. Comando: `bash deploy/tests/run-tests.sh` (saída em `logs/test-results.txt`).

**Resultado: PASS=40 FAIL=0 SKIP=2.**

| Área | Resultado |
|---|---|
| Healthchecks postgres/storage/api/proxy, `/ping` via HTTPS | PASS |
| Rede/exposição: sem porta publicada em postgres/storage/api; proxy só em 127.0.0.1; restart policy; limites de memória; rotação de logs | PASS |
| Signup (ott + verify-email + set-attributes), login, token inválido (401) | PASS |
| Sync: criar chave/entidade, diff contém entidade | PASS |
| Persistência após restart da API e da stack inteira | PASS |
| Banco parado → falha controlada; recuperação e dados intactos | PASS |
| Perda/recuperação de rede da API; dados intactos | PASS |
| Registro fechado: nova conta bloqueada (410), login existente OK | PASS |
| Segredos fora dos logs; permissões 600 | PASS |
| Backup criptografado, sem texto claro, adulteração detectada | PASS |
| **Restore real isolado** (87 tabelas com contagens idênticas, API healthy) | PASS |
| Certificado TLS servido | PASS |
| Reboot real do servidor | **NÃO EXECUTADO** (requer MEXFS02) |
| Renovação automática ACME de certificado | **NÃO EXECUTADO** (requer domínio público/autorização) |

Também verificados manualmente: `install.sh` idempotente (reexecução sem alterações), `update.sh` (no-op) e `rollback.sh` concluídos com stack saudável.

**Não testado:** qualquer ação no MEXFS02 (acesso não disponível); criptografia ponta a ponta real do cliente (responsabilidade do app — o servidor foi testado com blobs opacos); SMTP real.

Observação do ambiente: no Windows, `openssl` emite CRLF; os scripts removem `\r` e usam `tar --force-local`/`cygpath -m`. No Linux (MEXFS02) esses ajustes são inócuos, mas a suíte completa precisa ser repetida lá.
<!-- END backend -->

<!-- BEGIN web -->
## Interface web

Vitest 19/19, build da imagem OK, E2E local `deploy/tests/web-e2e.mjs` 14/14 (dados fictícios). Android↔Web real e MEXFS02: NÃO EXECUTADOS. Detalhes em [WEB.md](WEB.md).
<!-- END web -->


---

<!-- Conteúdo do ramo Android -->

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

## Homologação em emulador (variante LAB) — fase 2

Ambiente: AVD `orion_lab` (Pixel 6, Android 14/API 34, x86_64 google_apis, WHPX), `-dns-server 127.0.0.1` + CoreDNS `orion-lab-dns` (`*.orion.test` -> 10.0.2.2), pilha de laboratório em Docker no host. APK LAB `br.com.orion.auth.lab` 1.0.0+1, SHA256 `334ba54d1c2c166fe482ed4e79a3286f291b1066ad3fba63dfa87312ee8c34c2`. Dados fictícios apenas.

| Teste | Resultado |
|---|---|
| Instalação e atualização (`install -r`, mesma chave LAB) | PASS |
| DNS privado + TLS com CA do lab como âncora adicional (sem bypass) | PASS |
| Criação de conta (OTT via Mailpit), chave de recuperação | PASS |
| Adicionar TOTP manual (SHA1); código == cálculo HOTP independente em Python | PASS |
| Sincronização: `pm clear` + novo login restaura e decifra as entradas (perda de dispositivo, com senha) | PASS |
| Offline (modo avião): abre, mostra códigos, adiciona entrada, sincroniza ao reconectar | PASS |
| Persistência após reinício dos contêineres | PASS |
| Exportação criptografada (exige autenticação do dispositivo; sem segredos em claro) | PASS |
| Importação criptografada (senha errada rejeitada; correta importa) | PASS |
| `FLAG_SECURE` (screencap do app = 0 bytes) | PASS |
| Bloqueio do app (dispositivo/PIN): bloqueia ao voltar do segundo plano; PIN errado não abre, correto abre | PASS |
| Limpeza automática do clipboard em primeiro plano (~30 s) | PASS |
| Limpeza do clipboard com app em segundo plano | **FAIL** (lacuna conhecida: timer Dart não lê clipboard em segundo plano no Android 10+) |
| Tráfego: 26 consultas DNS, todas `api-auth.orion.test`; sockets do app só para 10.0.2.2:443 | PASS |
| `verify_release_clean.py` no APK de produção (sem CA do lab, sem `.test`) | PASS |

NÃO EXECUTADOS: comparação com a UI web (sem navegador disponível; a UI web é somente leitura — a sincronização foi comprovada por novo login), escaneamento de QR, biometria real (só credencial do dispositivo), editar/excluir, SHA256/SHA512/8 dígitos/períodos no aparelho (cobertos só por testes unitários), SaaSPass (sem importador dedicado). Resultado: 14 PASS, 1 FAIL, itens acima não executados. Não equivale a homologação Android completa.
