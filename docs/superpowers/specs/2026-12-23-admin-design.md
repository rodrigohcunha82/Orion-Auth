# Administração do Orion Auth

## Objetivo
Liberar e controlar quem usa o Orion Auth por uma tela, sem comandos no servidor.

## Escopo aprovado
- Item "Administração" na versão web, visível só para administradores, com a identidade visual do Orion Auth (não um CRUD genérico).
- Convite por e-mail (48 h): só o endereço convidado cria conta; o cadastro continua fechado para os demais.
- Chave "cadastro aberto para qualquer pessoa", que se fecha sozinha após 1 h.
- Usuários: listar, suspender, reativar, excluir (com confirmação). Nunca a própria conta.
- Ações sensíveis exigem login recente (10 min) ou um código de 6 dígitos enviado ao e-mail do administrador.
- A tela nunca mostra códigos 2FA.

## Fora do escopo
Painel herdado (`infra/staff`), aplicativo Android, publicação no MEXFS02 (autorização própria).

## Abordagens
1. Tela dentro da web do Orion Auth (escolhida): um só endereço e login.
2. Adaptar `infra/staff`: endereço separado, token colado à mão, sem controle de cadastro.
3. Só scripts no servidor: não resolve o pedido.

## Regras
- `internal.disable-registration` continua sendo o padrão do servidor. Com ele `true`, cria conta quem tem convite válido ou enquanto a janela estiver aberta. Com `false`, a tela informa que o cadastro está aberto pela configuração.
- Administrador: regra já existente do servidor (`internal.admins`; sem ela, a primeira conta).
- E-mail do convite: cifrado e com hash, como o dos usuários. O servidor não envia e-mail de convite; a pessoa recebe o código ao se cadastrar.
