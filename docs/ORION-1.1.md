# Orion Auth 1.1

## O que mudou

| Área | Mudança |
|---|---|
| Identidade | Cores Orion, Inter e JetBrains Mono locais, temas claro e escuro, marca própria gerada por `scripts/orion/brand.py` |
| E-mail | Modelos pt-BR sem marca de terceiros, logotipo incorporado, versão em texto simples, código fora do assunto |
| SMTP | Correção homologada no MEXFS02 (Message-ID, EHLO, CRLF, STARTTLS obrigatório) agora no repositório |
| Servidor | Removidos os envios de marketing e a exclusão automática de contas inativas |
| Web | Cadastro (câmera, imagem, chave), edição, lixeira, ordenações, visualizações, backup criptografado, `/restore`, sessões ([WEB.md](WEB.md)) |
| Ícones | Mesmo catálogo de serviços na Web e no Android, sem consultar serviços externos |
| Segurança da conta | Verificação por e-mail, 2FA (TOTP) e chave de recuperação nas configurações da Web; senha conferida antes do código por e-mail |
| Acesso Orion | Área do app para o TOTP da própria conta, fora da lista de códigos, só no aparelho |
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

## Segurança da conta

As camadas são opcionais, ligadas em **Configurações → Segurança** na Web. Desativar uma delas ou ver a chave de recuperação exige a senha.

Entrada na Web com tudo ligado: e-mail e senha, código por e-mail, código TOTP, cofre. O servidor confere a prova SRP da senha e só então envia o código; nenhuma sessão é emitida nessa etapa.

**Acesso Orion** (Android, em Opções → Segurança): guarda o TOTP da conta no armazenamento seguro do aparelho. Abre somente depois do desbloqueio do Android (digital ou PIN), não sincroniza, não entra no backup exportado e permanece após sair da conta. Sem o aparelho, use a chave de recuperação.

O bloqueio do app usa o desbloqueio do Android. O rosto só é aceito quando o aparelho o oferece aos apps como biometria segura.

## Menus, temas e importação

- **Android:** "Excluir conta" isolado, com duas confirmações antes da tela final; explicações nos itens de Dados; "Chave de acesso" (que abria o site do Ente) virou "Segurança na Web"; links, rodapé, avaliação e produtos do Ente removidos; Suporte só exporta os registros; tema claro cinza-azulado e, no escuro, azul, verde diamante, roxo ou dourado.
- **Web, CSV do LastPass:** só os códigos da coluna `totp` são importados. Senhas e notas não são lidas. O arquivo contém as senhas em texto puro: apague-o depois.
- **LastPass Authenticator:** o JSON dele é importado pelo aplicativo Android.
- **Microsoft Authenticator:** não exporta códigos; é preciso cadastrar o 2FA de novo em cada serviço.

## Implantação

Implantado em 22/12/2026, com autorização a cada etapa. Ramo ainda não mesclado.

| Versão | Conteúdo | Banco |
|---|---|---|
| 1.1.0 (API e Web) | Base da 1.1 | Migrações 177, 178 e 179 |
| 1.1.1 (Web) | Opções de segurança | Sem mudança |
| 1.1.2 (API e Web) | Senha antes do código por e-mail | Sem mudança |
| 1.1.3 (Web) | Sair numa aba encerra as outras | Sem mudança |
| 1.1.4 (API e Web) | O 2FA da conta aparece como "Orion Auth", com ícone próprio | Sem mudança |
| 1.1.5 (Web) | Importação do CSV do LastPass | Sem mudança |

O cadastro de contas novas está desativado no servidor. Antes de cada troca da API foi feita cópia do banco; só a primeira teve a restauração testada.

Imagens, a partir do commit aprovado:

```
docker build --build-arg GIT_COMMIT=<commit> -t orion-auth-api:<versão> server
docker build -t orion-auth-web:<versão> -f deploy/web/Dockerfile .
```

Android: `scripts\orion\build-android.ps1 -Mode build` (ver [ANDROID-BUILD.md](ANDROID-BUILD.md)). O APK de produção é `br.com.orion.auth` 1.1.0, versionCode 7.

## Reversão

- **Para uma versão 1.1 anterior:** voltar as tags das imagens e subir API e Web. O banco não muda.
- **Para antes da 1.1:** parar API e Web, restaurar o banco copiado antes da 1.1.0 e voltar as imagens anteriores. Um binário antigo não sobe sobre o banco migrado, e dados criados depois da cópia se perdem.

## Testes

- `node deploy/homolog/e2e.mjs`: 46 verificações em navegador real, incluindo as três camadas.
- Android: 290 testes passam (`build-android.ps1 -Mode test`); a análise aponta só um aviso de API obsoleta.
- Servidor: pacotes `pkg/controller/user`, `pkg/repo` e `pkg/api` passam nos testes de login, SRP e 2FA. `TestProcessInactiveUsersWarn2mIntegration` falha também sem as mudanças de entrada. A bateria completa não foi concluída: parte dela depende de armazenamento de arquivos que o ambiente de teste não tinha.

## Pendências

- Cópia de backup fora do servidor, criptografada, com restauração testada.
- Análise de vulnerabilidades das dependências de Android, Go e Rust (a da Web está em [WEB.md](WEB.md)).
- Revalidar SPF, DKIM e DMARC na entrega para Gmail e Microsoft 365.
- Trocar o fundo da tela de entrada da Web, que ainda é o do projeto original.

## Limitações conhecidas

- A ordem antiga (código antes da senha) continua aceita para o app atual; quem conhece apenas o e-mail ainda consegue provocar o envio de códigos.
- Para contas com verificação por e-mail, a senha agora pode ser testada antes do código, limitada a 10 tentativas não concluídas por hora.
- A API aceita sempre a última gravação; o aviso de conflito é feito pela Web antes de gravar.
- A imagem própria como ícone só aparece em clientes Orion 1.1; em outros, o item mostra o ícone padrão.
- A limpeza da área de transferência usa alarme do Android e pode atrasar alguns segundos. Em segundo plano o Android não permite ler o conteúdo, então ele é apagado mesmo que outro texto tenha sido copiado depois.
- `/restore` funciona sem a API, mas a página precisa vir de um servidor Web (ou já estar aberta).
