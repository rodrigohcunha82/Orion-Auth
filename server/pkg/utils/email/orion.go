package email

import (
	_ "embed"
	"encoding/base64"
	"html"
	"regexp"
	"strings"
)

// orionLogoCID identifica o logotipo incorporado à própria mensagem.
const orionLogoCID = "orion-logo"

//go:embed orion-logo.png
var orionLogo []byte

// orionTemplates são os únicos modelos com a identidade do Orion Auth. Os
// demais trazem a marca e os contatos do projeto original e não são enviados.
var orionTemplates = map[string]bool{
	"ott.html":                        true,
	"ott_mobile.html":                 true,
	"ott_change_email.html":           true,
	"email_changed.html":              true,
	"on_login.html":                   true,
	"account_deleted.html":            true,
	"account_deleted_active_sub.html": true,
}

func orionLogoImage() map[string]any {
	return map[string]any{
		"mime_type": "image/png",
		"cid":       orionLogoCID,
		"content":   base64.StdEncoding.EncodeToString(orionLogo),
	}
}

var (
	reDrop   = regexp.MustCompile(`(?is)<(head|style|script)\b.*?</(head|style|script)>`)
	reLink   = regexp.MustCompile(`(?is)<a\b[^>]*href="([^"]*)"[^>]*>(.*?)</a>`)
	reBreak  = regexp.MustCompile(`(?i)</(p|h1|h2|h3|div|tr|table|li)>|<br\s*/?>`)
	reCell   = regexp.MustCompile(`(?i)</td>`)
	reTag    = regexp.MustCompile(`(?s)<[^>]*>`)
	reSpaces = regexp.MustCompile(`[ \t]+`)
	reBlank  = regexp.MustCompile(`\n{3,}`)
)

// plainText deriva a versão em texto simples do corpo HTML.
func plainText(body string) string {
	s := reDrop.ReplaceAllString(body, "")
	s = strings.ReplaceAll(s, "\r", "")
	s = strings.ReplaceAll(s, "\n", " ")
	s = reLink.ReplaceAllString(s, "$2: $1")
	s = reBreak.ReplaceAllString(s, "\n")
	s = reCell.ReplaceAllString(s, " ")
	s = html.UnescapeString(reTag.ReplaceAllString(s, ""))
	s = reSpaces.ReplaceAllString(s, " ")
	lines := strings.Split(s, "\n")
	for i := range lines {
		lines[i] = strings.TrimSpace(lines[i])
	}
	return strings.TrimSpace(reBlank.ReplaceAllString(strings.Join(lines, "\n"), "\n\n")) + "\n"
}
