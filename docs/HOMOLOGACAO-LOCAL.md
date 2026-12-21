# Homologação local do Orion Auth

Stack **somente local** (Docker Desktop no Windows RODRIGO-ENG), sem domínio público, DNS externo, VPN ou servidor de produção. **Nenhuma ação em MEXFS02.** Configuração separada da futura produção (`deploy/local/` × `deploy/`).

## Arquitetura

| Container | Função | Porta no host |
|---|---|---|
| `orion-lab-proxy` | Caddy HTTPS (CA exclusiva do laboratório) | `127.0.0.1:443` |
| `orion-lab-web` | Orion Auth Web (pt-BR) | interna |
| `orion-lab-api` | Museum (API) | interna |
| `orion-lab-postgres` | PostgreSQL | interna |
| `orion-lab-storage` | MinIO/S3 | interna |
| `orion-lab-dns` (opcional) | CoreDNS: `*.orion.test → 10.0.2.2`, demais nomes `REFUSED` | `127.0.0.1:53` |

Rede `orion-lab-network`, volumes `orion-lab-pgdata`, `orion-lab-minio`, `orion-lab-caddy-*`. Estado/PKI/segredos em `D:\LAB\Orion-Auth\lab\` (fora do git; variável `ORION_LAB_DIR` altera). O checkout em `D:\LAB\Orion-Auth` aparece com `lab/` como não rastreado; o estado git dele não foi alterado.

## 1. Entradas do arquivo hosts (você edita; o script não altera)

Arquivo `C:\Windows\System32\drivers\etc\hosts` (como Administrador):

```
127.0.0.1 auth.orion.test
127.0.0.1 api-auth.orion.test
127.0.0.1 s3-auth.orion.test
```

## 2. Instalar a CA de homologação no Windows

Certificado público: `D:\LAB\Orion-Auth\lab\pki\orion-lab-ca.crt` (restrita por *name constraints* a `orion.test`).

PowerShell como Administrador:

```powershell
Import-Certificate -FilePath D:\LAB\Orion-Auth\lab\pki\orion-lab-ca.crt -CertStoreLocation Cert:\LocalMachine\Root
```

ou, só para o seu usuário: `certutil -user -addstore Root D:\LAB\Orion-Auth\lab\pki\orion-lab-ca.crt` (confirme o diálogo). Impressão digital SHA-256: confira com `certutil -hashfile ...crt SHA256` / `openssl x509 -fingerprint -sha256`. Para remover: `certutil -user -delstore Root "Orion Auth LAB Root CA (homologacao)"`.

Nunca compartilhe nem commite `orion-lab-ca.key` e `orion-lab-server.key`. A CA **não** deve entrar em nenhuma build de produção.

## 3. Subir e testar

```powershell
cd deploy\local\scripts
.\Start-OrionAuth.ps1            # primeira vez: gera PKI, segredos e constrói a web (demora)
.\Start-OrionAuth.ps1 -WithDns   # idem, com DNS privado p/ emulador
.\Get-OrionAuthStatus.ps1
.\Test-OrionAuth.ps1             # saúde, TLS, conexões externas, E2E em navegador (Edge)
.\Backup-OrionAuth.ps1
.\Restore-OrionAuth.ps1 -BackupDir D:\LAB\Orion-Auth\lab\backups\orion-lab-AAAAMMDD-HHMMSS   # restore isolado + integridade
.\Stop-OrionAuth.ps1             # preserva volumes; Restart-OrionAuth.ps1 reinicia
.\Build-OrionAuthLab.ps1 -AndroidRepoDir <checkout da branch android>   # APK LAB (contrato abaixo)
```

Todos os scripts atuam só em recursos `orion-lab-*`; nenhum `prune` ou remoção de volumes. `Restore -InPlace -Confirmar` substitui os dados da stack (uso explícito).

Abra `https://auth.orion.test` no navegador.

## 4. O que testar na interface web

A web do Ente Auth upstream é **somente leitura**: permite entrar, ver/pesquisar/copiar códigos TOTP, organizar por visualização e bloquear por inatividade, mas **não** cadastra, edita, exclui, importa nem exporta. Essas operações são feitas no app Android (LAB); a web mostra o resultado depois de sincronizar.

- Criar conta: o app Android (ou cliente de teste) cria a conta; o código de verificação aparece em `docker logs orion-lab-api` (não há SMTP).
- Verificado automaticamente (`Test-OrionAuth.ps1`): cadastro de conta ficticia via API no formato Ente, login na web, descriptografia no navegador, códigos TOTP, busca, aviso e bloqueio por inatividade, limpeza de sessão, CSP sem violações, origens contatadas apenas `auth.orion.test`/`api-auth.orion.test`, persistência após reiniciar.
- **Não verificado automaticamente:** sincronização Android↔Web (depende do APK LAB em emulador/dispositivo), importação/exportação (não existem na web).

## 5. Android (emulador)

O emulador alcança o loopback do Windows em `10.0.2.2:443`. Resolução de nomes, sem tocar no hosts do Windows nem desabilitar TLS:

- **A (testada do lado do host):** `Start-OrionAuth.ps1 -WithDns` e iniciar o emulador com `-dns-server <IP do Windows na LAN>` (defina `ORION_DNS_BIND=<esse IP>` em `lab\.env` e libere a porta 53 apenas para a rede local). O CoreDNS responde `*.orion.test → 10.0.2.2` (verificado com `nslookup` no host) e recusa o resto.
- **B:** em emulador sem Play Store: `adb root; adb remount; adb shell "echo '10.0.2.2 auth.orion.test api-auth.orion.test s3-auth.orion.test' >> /system/etc/hosts"`.

A variante LAB (`br.com.orion.auth.lab`) confia **somente** em `orion-lab-ca.crt` via *network security config*; para o navegador do emulador, instale a CA em Configurações → Segurança → Instalar certificado de CA.

## 6. Conexões externas

O teste confere: nenhum socket TCP estabelecido para IP público em cada container, portas publicadas só em `127.0.0.1`, requisições do navegador somente aos dois hosts do lab, TLS validado contra a CA do lab (o certificado não é válido para outros domínios). Os containers podem iniciar conexões de saída pela NAT do Docker; a rede não é `internal` (precisaria de regra de firewall do Windows para impedir saída — pendência).

## 7. Limitações

- `curl.exe` usa `--ssl-no-revoke` (a CA privada não publica CRL/OCSP); cadeia e hostname continuam validados.
- O E2E em navegador pina a CA por hash SPKI (`--ignore-certificate-errors-spki-list`), sem ignorar erros em geral.
- O build do APK LAB e o teste de sincronização no Android são responsabilidade da branch `rodrigohcunha82-orion-android`.
