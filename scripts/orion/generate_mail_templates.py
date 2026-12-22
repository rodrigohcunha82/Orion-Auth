"""Gera os modelos de e-mail do Orion Auth. Uso: python scripts/orion/generate_mail_templates.py"""
import os

from brand import BG, BLUE, ROOT, TEAL

MAIL = os.path.join(ROOT, "server", "mail-templates")
WEB = os.path.join(ROOT, "server", "web-templates")
FONT = "Inter,'Segoe UI',Helvetica,Arial,sans-serif"


def p(text):
    return f'<p style="margin:10px 0;color:#3A4A66;">{text}</p>\n'


def notice(text):
    return (f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;"><tr>'
            f'<td style="border-left:4px solid {TEAL};background:#EFFAF9;padding:12px 14px;font-size:13px;'
            f'line-height:20px;color:#24403D;">{text}</td></tr></table>\n')


def page(title, body):
    return f"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>{title}</title>
</head>
<body style="margin:0;padding:0;background:#E9EEF6;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#E9EEF6"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#FFFFFF;border-radius:14px;overflow:hidden;font-family:{FONT};font-size:15px;line-height:23px;color:{BG};">
<tr><td bgcolor="{BG}" style="padding:16px 28px;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td><img src="cid:orion-logo" width="40" height="40" alt="" style="display:block;border:0;"></td>
<td style="padding-left:12px;color:#F1F5F9;font-size:20px;font-weight:700;">Orion Auth</td>
</tr></table>
</td></tr>
<tr><td style="padding:26px 28px 28px;">
<h1 style="margin:0 0 8px;font-size:22px;line-height:28px;">{title}</h1>
{body}</td></tr>
<tr><td style="padding:14px 28px;border-top:1px solid #E3E9F3;font-size:11px;color:#67758F;">Mensagem automática do Orion Auth · autentykator.mexcloud.com.br</td></tr>
</table>
</td></tr></table>
</body>
</html>
"""


def otp(title, intro):
    body = p(intro)
    body += ('<div style="margin:18px 0;padding:16px;text-align:center;background:#EEF3FF;border:1px solid #C9D8FF;'
             "border-radius:12px;font-family:'JetBrains Mono',Consolas,'Courier New',monospace;font-size:36px;"
             'line-height:44px;letter-spacing:6px;color:#1D3F94;">{{.VerificationCode}}</div>\n')
    body += p("Digite o código na tela em que ele foi solicitado. Não o compartilhe com ninguém.")
    body += notice("<b>Não foi você?</b> Ignore esta mensagem. Se os códigos continuarem chegando sem que "
                   "você peça, altere a sua senha.")
    return page(title, body)


def button(href, label):
    return (f'<p style="margin:22px 0;"><a href="{href}" style="background:{BLUE};color:{BG};font-weight:700;'
            f'text-decoration:none;padding:11px 22px;border-radius:10px;display:inline-block;">{label}</a></p>\n')


ott = otp("Confirme seu e-mail", "Use o código abaixo para continuar no Orion Auth:")
deleted = page("Sua conta foi excluída",
               p("A exclusão da sua conta do Orion Auth foi registrada.")
               + p("Se quiser recuperar a conta, use o botão abaixo. O link tem prazo de validade.")
               + button("{{.AccountRecoveryLink}}", "Recuperar minha conta")
               + notice("<b>Não foi você?</b> Recupere a conta e altere a sua senha."))
rows = "".join(f'<tr><td style="padding:6px 0;color:#67758F;width:110px;">{k}</td><td style="padding:6px 0;">{v}</td></tr>'
               for k, v in (("Aplicativo", "{{ .App }}"), ("Dispositivo", "{{ .Device }}"), ("Endereço IP", "{{ .IP }}")))

MAILS = {
    "ott.html": ott,
    "ott_mobile.html": ott,
    "ott_change_email.html": otp("Confirme o novo e-mail",
                                 "Use o código abaixo para confirmar a troca de e-mail da sua conta:"),
    "email_changed.html": page("Seu e-mail foi alterado",
                               p("O e-mail da sua conta do Orion Auth passou a ser <b>{{.NewEmail}}</b>.")
                               + notice("<b>Não foi você?</b> Fale agora com o administrador do seu Orion Auth.")),
    "on_login.html": page("Novo acesso à sua conta",
                          p("Registramos um novo acesso em {{ .Date }} (UTC).")
                          + "{{ if .App }}"
                          + f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0">{rows}</table>\n'
                          + "{{ end }}"
                          + notice("<b>Não reconhece este acesso?</b> Altere a sua senha e encerre as sessões "
                                   "desconhecidas nas configurações.")),
    "account_deleted.html": deleted,
    "account_deleted_active_sub.html": deleted,
}


def web_page(title, text):
    return f"""<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title} · Orion Auth</title></head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:{BG};color:#F1F5F9;font-family:{FONT};text-align:center;">
<main style="max-width:420px;padding:24px;"><h1 style="font-size:22px;">{title}</h1><p style="color:#91A4C3;">{text}</p></main>
</body>
</html>
"""


WEBS = {
    "account_recovered.html": web_page("Conta recuperada", "Sua conta foi restaurada. Você já pode entrar novamente."),
    "account_recovery_error.html": web_page("Não foi possível recuperar a conta",
                                            "O link pode ter expirado ou já ter sido usado."),
}


def write(folder, files):
    for name, content in files.items():
        with open(os.path.join(folder, name), "w", encoding="utf-8", newline="\n") as f:
            f.write(content)


if __name__ == "__main__":
    write(MAIL, MAILS)
    write(WEB, WEBS)
