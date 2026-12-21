# Arquitetura — Orion Auth

<!-- BEGIN backend -->
## Backend (self-hosted, MEXFS02)

```mermaid
flowchart LR
  App[App Orion Auth] -- HTTPS/VPN --> P[orion-auth-proxy<br/>Caddy]
  subgraph orion-auth-network [rede isolada]
    P --> A[orion-auth-api<br/>Museum]
    A --> D[(orion-auth-postgres)]
    A --> S[(orion-auth-storage<br/>S3)]
  end
```

- **Museum** (backend oficial do Ente) em modo mínimo para Ente Auth. Os dados do autenticador (chave e entidades TOTP, já cifrados no cliente) ficam no PostgreSQL; o storage S3 é um requisito interno mínimo do Museum.
- Somente o proxy publica porta (padrão `127.0.0.1:8443`); API, DB e storage ficam na rede interna.
- Healthchecks, `restart: unless-stopped`, limites de CPU/memória, logs com rotação, `no-new-privileges`, `cap_drop: ALL` (API com sistema de arquivos somente leitura).
- Imagens fixadas por digest; artefatos em `deploy/` (separado do código upstream).
- Scripts: `install`, `update`, `rollback`, `backup`, `verify-backup`, `restore`, `signup`, `inventory` (`deploy/scripts/`).
- Detalhes: `DEPLOY-MEXFS02.md`, `BACKUP-RESTORE.md`.
<!-- END backend -->
