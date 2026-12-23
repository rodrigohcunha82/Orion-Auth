package user

import (
	"github.com/ente/museum/pkg/utils/crypto"
	"github.com/ente/museum/pkg/utils/time"
	"github.com/ente/stacktrace"
	"github.com/sirupsen/logrus"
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

// consumeInvite apaga o convite quando o cadastro termina, para que uma conta
// excluída depois não possa ser recriada com ele.
func (c *UserController) consumeInvite(userID int64) {
	if c.OrionAdminRepo == nil {
		return
	}
	u, err := c.UserRepo.Get(userID)
	if err == nil {
		var emailHash string
		if emailHash, err = crypto.GetHash(u.Email, c.HashingKey); err == nil {
			err = c.OrionAdminRepo.DeleteInvite(emailHash)
		}
	}
	if err != nil {
		logrus.WithError(err).WithField("user_id", userID).Warn("Failed to consume signup invite")
	}
}

// SendAdminCode envia o código que confirma uma ação do administrador.
func (c *UserController) SendAdminCode(email string, code string) error {
	return emailOTT("auth", email, code, "admin", false)
}
