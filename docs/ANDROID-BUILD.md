# Build Android, assinatura e distribuição privada

## Visão geral

- Flavor Gradle/Flutter **`orion`** (`mobile/apps/auth/android/app/build.gradle`), `applicationId = br.com.orion.auth`, namespace interno `io.ente.auth` (inalterado, evita tocar no núcleo).
- Sem Google Play Services/Firebase (mesmas fontes `noPlay` do flavor F-Droid), sem Sentry (DSN removido do manifest e `sentryDsn: null`), `usesCleartextTraffic=false`.
- Endereço do servidor **em tempo de build**: `--dart-define=endpoint=https://...` (mecanismo oficial do Ente: `BaseConfiguration.endpoint`). O build **falha** se o endpoint estiver vazio, não for `https://` ou for `api.ente.com`; em runtime, um build Orion com o endpoint público do Ente se recusa a iniciar a rede (`mobile/packages/network/lib/network.dart`).
- Ambientes dev/staging/prod = o mesmo código com `-Endpoint` diferente (e `ORION_ENDPOINT_DEV/STAGING/PROD` como *variables* do GitHub Environment no CI).
- Versão semântica: `-Version 1.0.0` → `--build-name`; `-BuildNumber` → `versionCode`.
- Limpeza da área de transferência: `--dart-define=ORION_CLIPBOARD_CLEAR_SECONDS=30` (0 desativa).

## Build reprodutível (container)

```powershell
# testes
.\scripts\orion\build-android.ps1 -Mode test
# release assinado
.\scripts\orion\build-android.ps1 -Mode build -Endpoint https://SEU-SERVIDOR -Version 1.0.0 `
    -KeystorePath $env:USERPROFILE\.orion-signing\orion-release.jks
```

- A imagem (`scripts/orion/Dockerfile.android`) fixa: Ubuntu 24.04 por digest, Flutter 3.50.3 (SHA256 do tar), command-line tools (SHA256), NDK 28.2.13676358, JDK 17, Rust estável (+ alvos Android). `simple-icons` (submódulo) é baixado pelo SHA fixado do upstream.
- `flutter pub get --enforce-lockfile` (lockfile `mobile/pubspec.lock`) e `cargo codegen frb auth` (bindings gerados, não versionados).
- Exige **árvore git limpa** no modo `build`: o commit (`git rev-parse HEAD`) é embutido (recurso Android `orion_source_commit`).
- Saídas em `D:\LAB\Orion-Auth\dist`: `Orion-Auth-v<versão>-release.apk`, `.sha256`, `apksigner.txt` (verificação de assinatura), `dependencies.txt` (relatório de dependências), `build-info.txt`, `build.log`.

## Keystore (assinatura)

- `scripts/orion/new-keystore.ps1` cria um **novo** keystore PKCS12 (RSA 4096, validade ~27 anos) em `%USERPROFILE%\.orion-signing\` com ACL somente do usuário. As senhas são aleatórias, nunca exibidas, e ficam cifradas com **DPAPI** (`orion-passwords.dpapi.xml`, só legíveis por este usuário neste PC).
- **Nunca** versionar `.jks`/senhas. `.gitignore` do Android já ignora `key.properties`/`*.jks`.
- **Pendência do dono:** (1) fazer **backup offline cifrado** do `.jks` + senhas (ex.: `7z a -p -mhe=on` ou cofre de senhas) em pelo menos duas mídias; (2) como DPAPI prende as senhas a este Windows, anotar as senhas em cofre de senhas **antes** de trocar de PC/reinstalar. Perder o keystore = impossível atualizar o app instalado (nova assinatura exige desinstalar e perder dados locais).
- Anotar a impressão digital SHA-256 do certificado (`apksigner.txt`) e conferi-la em cada release.

## CI (GitHub Actions)

`.github/workflows/orion-ci.yml`: analyze + testes, OSV (dependências), validação do Compose em `deploy/` (se existir), e job de release manual/tag.
- `pull_request` (inclusive forks) só tem `contents: read` e **nenhum segredo**.
- Release exige `environment: orion-release` (configure revisores obrigatórios) com segredos `ORION_KEYSTORE_BASE64`, `ORION_KEY_ALIAS`, `ORION_KEY_PASSWORD`, `ORION_STORE_PASSWORD` e variáveis `ORION_ENDPOINT_DEV|STAGING|PROD`.
- Por padrão publica apenas SHA256/relatórios. O APK só vai como artifact se `publish_apk_artifact=true`; **como o repositório é público, qualquer usuário logado do GitHub baixaria o artifact** — prefira não publicar e distribuir o APK por canal privado.
- Não criar GitHub Release público nem publicar no Google Play.

## Distribuição privada do APK

1. Gere o APK localmente (ou baixe o artifact temporário) e calcule o SHA256.
2. Envie por canal privado (cabo USB/`adb`, compartilhamento de rede interno, cofre). Envie o SHA256 por **outro** canal.
3. No aparelho: confira o hash, instale, desative "fontes desconhecidas" depois.
4. Atualizações: aumente `-BuildNumber`, mantenha o mesmo keystore; `adb install -r`.

## Gradle/Android: pontos de atenção

- Debug builds (`.debug`) não são usados para dados reais.
- O manifest do flavor (`src/orion/AndroidManifest.xml`) remove a categoria LAUNCHER da `MainActivity` (o ícone vem dos *activity-alias*, como nos flavors `independent`/`fdroid`).
- `FLAG_SECURE` em todas as telas via `OrionApplication.kt` (flavor `orion`).

## Variante LAB (homologação local)

- Flavor `orionlab`: `br.com.orion.auth.lab`, nome "Orion Auth LAB", ícone com selo "LAB", endpoint `https://api-auth.orion.test`.
- Build: `pwsh scripts\orion\Build-OrionAuthLab.ps1` (parâmetros `-Version -BuildNumber -Endpoint -CaPath -OutDir -KeystorePath -KeyAlias`). Gera `D:\LAB\Orion-Auth\dist\Orion-Auth-v1.0.0-lab.apk` + `.sha256`. Não há `gradlew assembleLab` nem `android/scripts/build-lab.ps1`.
- Assinatura com keystore LAB própria, fora do git (`%USERPROFILE%\.orion-lab-signing`); nunca a chave de produção.
- A CA pública do lab (`lab\pki\orion-lab-ca.crt`) é injetada só no build LAB (`res/raw`, ignorado pelo git) e confiada via `network_security_config` (âncora adicional; cleartext desligado). O cliente Rust (rustls) ignora o NSC, por isso `OrionLabApplication` define `SSL_CERT_FILE`.
- `python scripts\orion\verify_release_clean.py <apk>` comprova que o APK de release não contém CA do lab nem endpoint `.test` (também executado no CI).
- Emulador: `emulator -avd orion_lab -dns-server 127.0.0.1` com `Start-OrionAuth.ps1 -WithDns` (CoreDNS) ativo; sem editar `hosts` nem desabilitar TLS.
