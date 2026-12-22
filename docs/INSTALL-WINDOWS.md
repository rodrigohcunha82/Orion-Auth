# Instalação no Windows e uso do APK (Orion Auth)

> Este documento cobre o **aplicativo Android**. A instalação do servidor (Museum/MEXFS02) é documentada separadamente pelo workstream de backend.

## 1. Pré-requisitos para compilar (opcional)

Para apenas **instalar** o APK pronto, só é necessário o Android com "Instalar apps desconhecidos" habilitado para o app usado (gerenciador de arquivos/`adb`).
Para **compilar**, a forma suportada é via Docker (Linux), pois o Flutter no Windows exige *symlinks* (Modo Desenvolvedor ou admin):

| Ferramenta | Versão registrada neste ambiente |
|---|---|
| Docker Desktop (engine Linux) | 29.6.2 |
| Git | o do sistema |
| JDK (apenas para `keytool`/`apksigner` locais) | Microsoft OpenJDK 17.0.20.8 |
| PowerShell | 5.1+ |

Versões de Flutter 3.50.3 / Dart 3.14.3, Rust 1.100.1, Android SDK 36 / NDK 28.2.13676358 ficam **dentro da imagem Docker** (`scripts/orion/Dockerfile.android`) e, opcionalmente, em `D:\LAB\tools` (instalação local sem alterar outros projetos; `. D:\LAB\tools\env.ps1`).

> Alternativa sem Docker: ativar *Configurações > Para desenvolvedores > Modo desenvolvedor* no Windows (permite symlinks) e seguir `mobile/apps/auth/README.md`.

## 2. Gerar o APK

Ver [`ANDROID-BUILD.md`](ANDROID-BUILD.md). Resultado esperado: `D:\LAB\Orion-Auth\dist\Orion-Auth-v1.0.0-release.apk` + `.sha256`.

## 3. Instalar no aparelho

1. Verifique o hash: `Get-FileHash .\Orion-Auth-v1.0.0-release.apk -Algorithm SHA256` e compare com o `.sha256`.
2. Via USB: `adb install -r Orion-Auth-v1.0.0-release.apk` (depuração USB ativa), ou copie o arquivo e abra-o no aparelho.
3. Não distribua o APK por canais públicos (veja a seção de distribuição privada em `ANDROID-BUILD.md`).
4. Abra o Orion Auth, crie a conta **no seu servidor** (o endereço está embutido no build) e **guarde a chave de recuperação** (ver riscos em [`SECURITY.md`](SECURITY.md)).

## 4. Migrar do SaaSPass

**Estado da investigação:** não há, até esta data, formato de exportação do SaaSPass documentado/verificado por este projeto, e o Orion Auth **não** possui importador nativo do SaaSPass. Não foram feitas suposições sobre o formato. Caminhos, do mais seguro ao menos:

1. **Reconfigurar por serviço (recomendado e sempre possível):** em cada serviço (Google, GitHub, etc.) gere um novo segredo TOTP/QR (ou use "reconfigurar autenticador") e escaneie no Orion Auth. Mantenha o SaaSPass **instalado e funcional** até validar cada conta.
2. **Se o SaaSPass lhe permitir ver/exportar o `otpauth://` ou o QR do segredo** (verifique no app): use *Adicionar > Importar > Texto simples/otpauth* (um URI `otpauth://totp/...` por linha) ou escaneie o QR. Formatos compatíveis já suportados pelo importador do Ente Auth: Aegis, andOTP, Bitwarden, Ente (criptografado), Google Authenticator (QR de migração), LastPass, Open Authenticator, otpauth/texto simples, Proton, Raivo, 2FAS.
3. **Nunca** apague o SaaSPass nem desabilite o 2FA antigo antes de confirmar que os códigos do Orion batem com os do serviço (mesmo horário automático no aparelho).

Após importar: confira cada conta (emissor, algoritmo, dígitos, período), apague arquivos de exportação em texto claro (a exportação contém segredos) e esvazie a lixeira.

## 5. Riscos de recuperação (resumo)

- O Orion/Ente criptografa de ponta a ponta: **sem a senha mestra E sem a chave de recuperação, os dados no servidor não são recuperáveis, nem pelo administrador.**
- Guarde a chave de recuperação offline (papel/cofre). Exporte periodicamente um **backup criptografado** (Configurações > Dados).
- Perda do aparelho: instale o APK em outro aparelho, entre com e-mail + senha mestra; os códigos sincronizam do servidor. Se perder a senha mestra, use a chave de recuperação; se perder ambos, será preciso refazer o 2FA em cada serviço.
