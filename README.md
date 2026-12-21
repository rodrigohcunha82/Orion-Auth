# Orion Auth — Private Authenticator

<p align="center"><img src="docs/assets/orion-auth-icon-512.png" width="160" alt="Orion Auth"/></p>

Autenticador TOTP privado para Android, baseado no **[Ente Auth](https://github.com/ente-io/ente/tree/main/mobile/apps/auth)** (AGPL-3.0),
sincronizando de forma criptografada de ponta a ponta com um servidor **Museum auto-hospedado**.

- Nome exibido: **Orion Auth** · Pacote: `br.com.orion.auth` · Idioma padrão: português (Brasil) · Tema padrão: escuro
- Ícone original (escudo + constelação de Órion), sem marcas de terceiros.
- Geração de códigos, criptografia, armazenamento local e sincronização são **os do Ente Auth, sem reimplementação**.

> ⚠️ **Estado:** o APK só deve receber credenciais reais após os testes em dispositivo físico listados em
> [`docs/TEST-REPORT.md`](docs/TEST-REPORT.md) (seção Android) serem executados. Use apenas dados fictícios até lá.

## Documentação (pt-BR)

| Documento | Conteúdo |
|---|---|
| [`docs/INSTALL-WINDOWS.md`](docs/INSTALL-WINDOWS.md) | Preparar o Windows, instalar o APK, migrar do SaaSPass |
| [`docs/ANDROID-BUILD.md`](docs/ANDROID-BUILD.md) | Build reprodutível, assinatura, distribuição privada |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Arquitetura (seção Android) |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Modelo de segurança, destinos de rede, riscos de recuperação |
| [`docs/TEST-REPORT.md`](docs/TEST-REPORT.md) | Resultados reais dos testes (e o que **não** foi executado) |
| [`docs/UPSTREAM-VERSIONS.md`](docs/UPSTREAM-VERSIONS.md) | Versões, como atualizar do Ente sem perder as customizações |
| [`docs/CHANGELOG.md`](docs/CHANGELOG.md) | Histórico de versões |

## Início rápido (build)

```powershell
# 1) Testes (Linux em container; Windows sem Modo Desenvolvedor não faz symlinks do Flutter)
.\scripts\orion\build-android.ps1 -Mode test
# 2) APK de release (commit limpo, endpoint https obrigatório, nunca hard-coded)
.\scripts\orion\build-android.ps1 -Mode build -Endpoint https://SEU-SERVIDOR -Version 1.0.0 -KeystorePath $env:USERPROFILE\.orion-signing\orion-release.jks
```

O README original do monorepo Ente foi preservado em [`docs/README-ente-upstream.md`](docs/README-ente-upstream.md).
Licença: AGPL-3.0 (ver [`LICENSE`](LICENSE)); avisos e atribuições do Ente foram mantidos.
