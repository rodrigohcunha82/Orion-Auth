# Versões upstream — Orion Auth

<!-- BEGIN backend -->
## Backend (Museum / infraestrutura)

| Componente | Versão / referência |
|---|---|
| Código upstream (ente-io/ente) no repositório | commit `d4ebed04f4` (base da branch) |
| Museum (imagem) | `ghcr.io/ente/server@sha256:a6017ea58c2499bc0c5818d368093e1e8e68fcc8c261c6c49cdcc981a03996e4` — build de 2026-12-15, `GIT_COMMIT=0ff1d2c49460a197e041035aceab44a4a1b1a132` (obtida pela tag `latest`, fixada por digest) |
| PostgreSQL | `postgres@sha256:9b8a3e9df409af98166c2faa940273f65a7a09fe4d5639c12027106aaaf3f8c1` (15-alpine) |
| Storage S3 | `pgsty/silo@sha256:e4c99e238f95c277084ff4ea3d1767cda5cd53739d1405d86f5bb6cfa5022d8f` (fork MinIO, RELEASE.2026-12-16) |
| Proxy | `caddy@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0` (2-alpine) |

Documentação de referência: `server/RUNNING.md` do upstream (revisada nesta data). A imagem usada pelo `server/Dockerfile` upstream e o commit da imagem diferem do commit do repositório; para atualizar, use `deploy/scripts/update.sh` com novos digests (nunca `latest`).
<!-- END backend -->
