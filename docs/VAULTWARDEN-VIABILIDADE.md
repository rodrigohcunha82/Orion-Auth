# Viabilidade: gerenciador de senhas (Vaultwarden) ao lado do cofre TOTP

Análise apenas; nada foi integrado à stack principal. Nenhuma criptografia própria: o Vaultwarden reutiliza o modelo de cifragem do Bitwarden (cliente cifra; servidor guarda blobs).

## Recomendação: GO condicional (instância totalmente separada)

Viável e de baixo risco **se** isolado do cofre TOTP. NO-GO para qualquer integração de código, banco ou chaves com o Museum/Ente.

## Avaliação

| Tema | Análise |
|---|---|
| Licença | Vaultwarden: AGPL-3.0 (uso interno sem modificação não exige publicação; modificar e expor a terceiros exige oferecer o código). Clientes Bitwarden têm licenças próprias (GPL/Bitwarden License) — conferir por cliente. |
| Independência | Contêiner, volume/DB (SQLite ou Postgres próprio), domínio/porta e senha mestra distintos; nenhuma chave compartilhada; falha de um serviço não afeta o outro. Não reutilizar o Postgres do Museum. |
| Backup | Escopo separado (`data/` do Vaultwarden, incluindo anexos e `rsa_key*`); backup cifrado e teste de restauração próprios. Não misturar com `deploy/scripts` do TOTP sem coordenação. |
| Recursos | Muito leve (~20–60 MB RAM, CPU desprezível) em Rust. |
| Exposição | Somente VPN (bind em IP da VPN/127.0.0.1 atrás do Caddy com TLS). Clientes Bitwarden exigem HTTPS válido. |
| Admin | `ADMIN_TOKEN` como hash Argon2 (`vaultwarden hash`), via secret/arquivo, nunca em texto no compose; desativar `/admin` após configurar. |
| Cadastro | `SIGNUPS_ALLOWED=false`, convites via admin; `SHOW_PASSWORD_HINT=false`. |
| TOTP × senhas | **Recomendado NÃO guardar sementes TOTP no cofre de senhas**: um único segredo comprometido anularia o segundo fator. Manter o Orion Auth como cofre TOTP independente. Trade-off: conveniência de autopreenchimento vs. perda do 2º fator real. |
| Migração | Importação CSV/JSON do Bitwarden nos clientes oficiais (arquivos exportados em texto puro: apagar com segurança). |
| Manutenção | Fixar imagem por digest, acompanhar CVEs/releases; é projeto comunitário não oficial da Bitwarden. |
| Riscos | Projeto não auditado como o Bitwarden oficial; compatibilidade de clientes pode quebrar após atualização; superfície adicional exposta (mitigada por VPN); responsabilidade de backup/restauração. |

## Rascunho de compose (NÃO integrado)

```yaml
# docs-only draft: usar em stack/rede separadas (vw-network), proxy/TLS próprio
services:
  vaultwarden:
    image: vaultwarden/server@sha256:<fixar-digest>
    container_name: orion-vault-vaultwarden
    restart: unless-stopped
    environment:
      DOMAIN: "https://vault.exemplo.interno"
      SIGNUPS_ALLOWED: "false"
      INVITATIONS_ALLOWED: "true"
      ADMIN_TOKEN_FILE: /run/secrets/vw_admin_token   # hash argon2
      WEBSOCKET_ENABLED: "true"
    volumes:
      - vw-data:/data
    ports:
      - "127.0.0.1:8180:80"
    read_only: true
    tmpfs: [/tmp]
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    mem_limit: 256m
    secrets: [vw_admin_token]
volumes:
  vw-data:
secrets:
  vw_admin_token:
    file: ./secrets/vw_admin_token
```

Não executado/testado nesta entrega.
