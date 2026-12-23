package user

import (
	"github.com/ente/museum/pkg/utils/crypto"
	"github.com/ente/museum/pkg/utils/time"
	"github.com/ente/stacktrace"
	"github.com/spf13/viper"
)

// signupBlocked aplica o cadastro fechado do servidor, liberando quem tem
// convite válido ou enquanto o administrador deixou a janela aberta.
func (c *UserController) signupBlocked(email string) (bool, error) {
	if !viper.GetBool("internal.disable-registration") {
		return false, nil
	}
	if c.OrionAdminRepo == nil {
		return true, nil
	}
	emailHash, err := crypto.GetHash(email, c.HashingKey)
	if err != nil {
		return true, stacktrace.Propagate(err, "")
	}
	allowed, err := c.OrionAdminRepo.SignupAllowed(emailHash, time.Microseconds())
	if err != nil {
		return true, stacktrace.Propagate(err, "")
	}
	return !allowed, nil
}

// SendAdminCode envia o código que confirma uma ação do administrador.
func (c *UserController) SendAdminCode(email string, code string) error {
	return emailOTT("auth", email, code, "admin", false)
}
