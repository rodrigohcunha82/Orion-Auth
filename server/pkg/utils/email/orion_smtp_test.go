package email

import (
	"strings"
	"testing"

	"github.com/spf13/viper"
	"github.com/stretchr/testify/require"
)

func orionSMTPConfig(t *testing.T, server *fakeSMTPServer, encryption string) (string, string) {
	host, port := server.hostPort(t)
	for key, value := range map[string]string{
		"smtp.host": host, "smtp.port": port,
		"smtp.encryption": encryption, "smtp.email": "sender@example.com",
	} {
		old := viper.GetString(key)
		viper.Set(key, value)
		t.Cleanup(func() { viper.Set(key, old) })
	}
	return host, port
}

func TestOrionMessageIDAndMIME(t *testing.T) {
	server := newFakeSMTPServer(t)
	orionSMTPConfig(t, server, "none")
	require.NoError(t, sendViaSMTP([]string{"recipient@example.com"}, "Orion Auth", "sender@example.com", "Test", "<p>Test</p>", nil))
	data := server.receivedData()
	require.Contains(t, data, "Message-ID: <")
	require.Contains(t, data, "@autentykator.mexcloud.com.br>")
	require.Contains(t, data, "Content-Type: multipart/related;")
	require.Equal(t, 1, strings.Count(data, "Message-ID:"))
}

// Sem STARTTLS no servidor, o modo padrão não pode enviar em texto claro.
func TestOrionDefaultModeRequiresSTARTTLS(t *testing.T) {
	server := newFakeSMTPServer(t)
	orionSMTPConfig(t, server, "")
	err := sendViaSMTP([]string{"recipient@example.com"}, "Orion Auth", "sender@example.com", "Test", "<p>Test</p>", nil)
	require.Error(t, err)
	require.Contains(t, err.Error(), "STARTTLS")
	require.Empty(t, server.receivedData())
}
