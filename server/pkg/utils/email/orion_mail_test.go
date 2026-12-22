package email

import (
	"os"
	"strings"
	"testing"

	"github.com/stretchr/testify/require"
)

func TestOrionMailIsBrandedWithTextAlternativeAndEmbeddedLogo(t *testing.T) {
	cwd, err := os.Getwd()
	require.NoError(t, err)
	require.NoError(t, os.Chdir("../../.."))
	t.Cleanup(func() { _ = os.Chdir(cwd) })

	server := newFakeSMTPServer(t)
	orionSMTPConfig(t, server, "none")
	for name := range orionTemplates {
		body, err := getMailBody(name, map[string]any{
			"VerificationCode": "000000", "NewEmail": "novo@example.com", "AccountRecoveryLink": "https://api.example.com/r",
			"App": "Orion Auth", "Date": "01/01", "Device": "Teste", "IP": "192.0.2.1",
		})
		require.NoError(t, err, name)
		require.Contains(t, body, "cid:orion-logo", name)
		lower := strings.ToLower(body)
		for _, forbidden := range []string{"ente.com", "ente.io", ">ente<", " ente ", "<img src=\"http"} {
			require.NotContains(t, lower, forbidden, name)
		}
	}

	require.NoError(t, SendTemplatedEmail([]string{"recipient@example.com"}, "Orion Auth", "sender@example.com", "Teste", "ott.html", map[string]any{"VerificationCode": "000000"}, nil))
	data := server.receivedData()
	require.Contains(t, data, "Content-Type: multipart/alternative;")
	require.Contains(t, data, "Content-Type: text/plain; charset=utf-8")
	require.Contains(t, data, "Content-ID: <orion-logo>")
}

func TestOrionBlocksUnbrandedTemplates(t *testing.T) {
	err := SendTemplatedEmail([]string{"recipient@example.com"}, "x", "x@example.com", "x", "welcome_photos.html", nil, nil)
	require.Error(t, err)
	require.Contains(t, err.Error(), "bloqueado")
}
