# Orion Auth 1.1

## O que mudou

| Área | Mudança |
|---|---|
| Identidade | Cores Orion, Inter e JetBrains Mono locais, temas claro e escuro, marca própria gerada por `scripts/orion/brand.py` |
| E-mail | Modelos pt-BR sem marca de terceiros, logotipo incorporado, versão em texto simples, código fora do assunto |
| SMTP | Correção homologada no MEXFS02 (Message-ID, EHLO, CRLF, STARTTLS obrigatório) agora no repositório |
| Servidor | Removidos os envios de marketing e a exclusão automática de contas inativas |
| Web | Cadastro (câmera, imagem, chave), edição, lixeira, ordenações, visualizações, backup criptografado, `/restore`, sessões ([WEB.md](WEB.md)) |
| Android | Arte e cores Orion, contador circular com segundos, atalho de câmera, imagem própria como ícone, limpeza da área de transferência em segundo plano |

## Homologação local

```powershell
python deploy\homolog\start.py
```

| Serviço | Endereço |
|---|---|
| Web | http://localhost:3011 |
| API | http://localhost:8011 |
| API com HTTPS (aparelho Android) | https://localhost:8443 |
| E-mails de teste | http://localhost:8026 |

Aparelho ou emulador com o APK LAB:

```powershell
D:\LAB\tools\android-sdk\platform-tools\adb.exe reverse tcp:8443 tcp:8443
```

O APK LAB confia na CA local (`lab\pki\homolog-ca.crt`) somente na variante `br.com.orion.auth.lab`. Nada disso usa DNS, VPN ou o servidor de produção.

## Implantação (NÃO realizada; exige autorização)

Atenção: em relação à revisão em produção (`0ff1d2c`), este ramo traz as migrações de banco **177, 178 e 179**, aplicadas automaticamente quando a API inicia. Um binário antigo não sobe sobre o banco já migrado.

1. Fazer backup e verificá-lo (`deploy/scripts/backup.sh`, `verify-backup.sh`). Guardar uma cópia fora do servidor.
2. Anotar as imagens atuais (`MUSEUM_IMAGE` no `.env`; hoje `orion-auth-api:0ff1d2c-smtp1`).
3. Construir as imagens a partir do commit aprovado: `docker build -t orion-auth-api:1.1.0 server` e `docker build -t orion-auth-web:1.1.0 -f deploy/web/Dockerfile .`
4. Ajustar `MUSEUM_IMAGE` e `ORION_WEB_IMAGE` no `.env` e subir com os dois arquivos Compose (`compose.yaml` e `compose.web.yaml`).
5. Conferir `/ping`, cadastro, login, e-mail recebido no Gmail e no Microsoft 365 (cabeçalhos SPF, DKIM e DMARC).

## Reversão

1. Parar a API e a Web.
2. Restaurar o backup feito antes da implantação (`deploy/scripts/restore.sh`); isso desfaz as migrações.
3. Voltar `MUSEUM_IMAGE` e `ORION_WEB_IMAGE` aos valores anteriores e subir.

Dados criados depois da implantação se perdem na restauração.

## Limitações conhecidas

- A API aceita sempre a última gravação; o aviso de conflito é feito pela Web antes de gravar.
- A imagem própria como ícone só aparece em clientes Orion 1.1; em outros, o item mostra o ícone padrão.
- A limpeza da área de transferência usa alarme do Android e pode atrasar alguns segundos. Em segundo plano o Android não permite ler o conteúdo, então ele é apagado mesmo que outro texto tenha sido copiado depois.
- `/restore` funciona sem a API, mas a página precisa vir de um servidor Web (ou já estar aberta).
