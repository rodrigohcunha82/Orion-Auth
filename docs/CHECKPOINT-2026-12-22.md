# Checkpoint 2026-12-22

## Ramificações
- A `main` passa a conter o Orion Auth 1.1. É a única branch.
- A ponta de cada branch removida está na etiqueta `arquivo/<nome-da-branch>` (inclui `arquivo/main`, a `main` anterior).
- Para recuperar uma delas: `git switch -c <nome> arquivo/<nome>`.

## Estado conhecido
- Aplicativo Android 1.1.0 (build 9): ocultar códigos, tela de Grupos e nome "Orion Auth". Testado no aparelho pelo proprietário.
- A versão web publicada ainda não tem as funções da build 9.
- Backup: criado e verificado; restauração validada em cópia local isolada (contagens idênticas ao backup). Sem rotina automática.

## Verificações que não passam
- Servidor, por bloqueio proposital de e-mails com a marca original:
  `TestSendStorageWarningMailsActiveOverageIntegration`, `TestSendStorageWarningMailsExpiredIntegration`,
  `TestProcessInactiveUsersWarn2mIntegration`. Efeito: avisos de armazenamento e de conta inativa não são enviados,
  e a exclusão por inatividade não avança.
- `TestPQVectorsSharedWithRust` e estouros de tempo aparecem também na `main` anterior (ambiente local, a confirmar).
- Estilo: comentários de documentação no código web do Orion.
- Não reproduzidos localmente: testes do CLI (Rust), lint/testes web e lint mobile.

## Próximos passos sugeridos
- Criar modelos Orion Auth para os avisos bloqueados.
- Corrigir as verificações vermelhas do CI.
- Publicar na web as funções da build 9.
- Automatizar o backup e a cópia para fora do servidor.
