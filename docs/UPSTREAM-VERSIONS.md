# Versões upstream e como atualizar (seção Android)

> Seções do backend ficam em arquivo/seção própria do outro workstream.

## Base atual

| Item | Valor |
|---|---|
| Repositório | `ente-io/ente` (monorepo) |
| Commit base | `d4ebed04f433f44f32a8825531ff7078f348a455` |
| Ente Auth | `4.4.28+1007` (`mobile/apps/auth/pubspec.yaml`) |
| Flutter / Dart | 3.50.3 / 3.14.3 (`.github/actions/setup-flutter`) |
| Rust | 1.100.1 (bindings FRB em `rust/bindings/frb/auth`) |
| Android | compileSdk 36, build-tools 36.0.0, NDK 28.2.13676358, JDK 17 |

## Princípio de customização

Tudo do Orion está em **arquivos novos** (sobreposição) ou em poucos trechos marcados `ORION PATCH`:

- Novos: `mobile/apps/auth/lib/orion/`, `android/app/src/orion/`, `test/orion/`, `scripts/orion/`, `.github/workflows/orion-ci.yml`, `docs/`, `README.md`.
- Trechos `ORION PATCH`: `lib/main.dart`, `lib/locale.dart`, `lib/services/auth_theme_preferences.dart`, `lib/ui/code_widget.dart`, `mobile/packages/network/lib/network.dart`; mais o flavor `orion` em `android/app/build.gradle`; e `scripts/orion/apply_branding.py` (troca "Ente Auth" por "Orion Auth" nos ARBs en/pt_BR).

## Procedimento de atualização

```powershell
git remote add upstream https://github.com/ente-io/ente.git   # uma vez
git fetch upstream
git checkout -b orion/upstream-<tag-ou-sha> rodrigohcunha82-orion-android
git merge upstream/main          # resolver conflitos apenas nos arquivos acima
git grep -n "ORION PATCH"        # confirmar que todos os 6 pontos continuam
```

1. Releia o diff do upstream em `mobile/apps/auth`, `mobile/packages/network`, `rust/` e `.github/actions/setup-flutter` (versões de Flutter/Rust).
2. Atualize `Dockerfile.android` (versão e SHA256 do Flutter/NDK/cmdline-tools) se mudou.
3. Rode `scripts\orion\apply_branding.py` (reaplica a marca nos ARBs).
4. Rode `.\scripts\orion\build-android.ps1 -Mode test` e **confira** que `test/orion` passa e que a auditoria de rede não ganhou destinos novos: `git diff <base-antiga> upstream/main -- mobile/apps/auth/pubspec.yaml mobile/packages` e grep por `http`, `Sentry`, `analytics`.
5. Compatibilidade cliente/servidor: o Museum deve ser compatível com a versão do app (leia o changelog do servidor).
6. Atualize esta tabela, `CHANGELOG.md` e `TEST-REPORT.md`; abra PR (nunca auto-merge de mudanças de segurança).
7. Versão nova do app = incrementar `-BuildNumber`; manter o mesmo keystore.
