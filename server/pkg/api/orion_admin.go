package api

import (
	"crypto/rand"
	"fmt"
	"math/big"
	"net/http"
	"net/mail"

	"github.com/ente/museum/ente"
	"github.com/ente/museum/pkg/repo"
	"github.com/ente/museum/pkg/utils/auth"
	"github.com/ente/museum/pkg/utils/crypto"
	emailUtil "github.com/ente/museum/pkg/utils/email"
	"github.com/ente/museum/pkg/utils/handler"
	"github.com/ente/museum/pkg/utils/time"
	"github.com/ente/stacktrace"
	"github.com/gin-gonic/gin"
	"github.com/spf13/viper"
)

const (
	orionInviteHours      = 48
	orionWindowMinutes    = 60
	orionElevationMinutes = 10
	orionCodeAttempts     = 5
)

type orionUser struct {
	ID        int64  `json:"id"`
	Email     string `json:"email"`
	CreatedAt int64  `json:"createdAt"`
	Suspended bool   `json:"suspended"`
	Admin     bool   `json:"admin"`
	Self      bool   `json:"self"`
}

type orionInvite struct {
	Email     string `json:"email"`
	ExpiresAt int64  `json:"expiresAt"`
}

// OrionAdminStatus diz à web se deve mostrar a Administração.
func (h *AdminHandler) OrionAdminStatus(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"isAdmin": h.IsAdmin(auth.GetUserID(c.Request.Header))})
}

func (h *AdminHandler) OrionOverview(c *gin.Context) {
	now := time.Microseconds()
	self := auth.GetUserID(c.Request.Header)
	accounts, err := h.UserRepo.GetAll(0, now)
	if err != nil {
		handler.Error(c, stacktrace.Propagate(err, ""))
		return
	}
	users := make([]orionUser, 0, len(accounts))
	existing := map[string]bool{}
	for _, u := range accounts {
		existing[u.Hash] = true
		users = append(users, orionUser{ID: u.ID, Email: u.Email, CreatedAt: u.CreationTime,
			Suspended: u.IsSuspended, Admin: h.IsAdmin(u.ID), Self: u.ID == self})
	}
	stored, err := h.OrionAdminRepo.ActiveInvites(now)
	if err != nil {
		handler.Error(c, stacktrace.Propagate(err, ""))
		return
	}
	invites := make([]orionInvite, 0, len(stored))
	for _, i := range stored {
		if existing[i.EmailHash] {
			continue
		}
		email, err := crypto.Decrypt(i.EncryptedEmail, h.UserRepo.SecretEncryptionKey, i.Nonce)
		if err != nil {
			handler.Error(c, stacktrace.Propagate(err, ""))
			return
		}
		invites = append(invites, orionInvite{Email: email, ExpiresAt: i.ExpiresAt})
	}
	openUntil, err := h.OrionAdminRepo.WindowOpenUntil()
	if err != nil {
		handler.Error(c, stacktrace.Propagate(err, ""))
		return
	}
	if openUntil <= now {
		openUntil = 0
	}
	c.JSON(http.StatusOK, gin.H{
		"users":   users,
		"invites": invites,
		"registration": gin.H{
			"openByConfig": !viper.GetBool("internal.disable-registration"),
			"openUntil":    openUntil,
		},
	})
}

func (h *AdminHandler) OrionInvite(c *gin.Context) {
	if err := h.isFreshAdminToken(c); err != nil {
		handler.Error(c, err)
		return
	}
	var req struct {
		Email string `json:"email" binding:"required"`
	}
	if err := handler.BindJSON(c, &req); err != nil {
		handler.Error(c, err)
		return
	}
	email := emailUtil.NormalizeEmail(req.Email)
	if parsed, err := mail.ParseAddress(email); err != nil || parsed.Address != email {
		handler.Error(c, ente.NewBadRequestWithMessage("Invalid email"))
		return
	}
	emailHash, err := crypto.GetHash(email, h.HashingKey)
	if err != nil {
		handler.Error(c, stacktrace.Propagate(err, ""))
		return
	}
	encrypted, err := crypto.Encrypt(email, h.UserRepo.SecretEncryptionKey)
	if err != nil {
		handler.Error(c, stacktrace.Propagate(err, ""))
		return
	}
	now := time.Microseconds()
	adminID := auth.GetUserID(c.Request.Header)
	err = h.OrionAdminRepo.UpsertInvite(repo.OrionInvite{
		EmailHash: emailHash, EncryptedEmail: encrypted.Cipher, Nonce: encrypted.Nonce,
		CreatedAt: now, ExpiresAt: now + orionInviteHours*60*time.MicroSecondsInOneMinute,
	}, adminID)
	if err != nil {
		handler.Error(c, stacktrace.Propagate(err, ""))
		return
	}
	h.notifyAdminAction(adminID, "inviting a new %s", "account")
	c.JSON(http.StatusOK, gin.H{})
}

func (h *AdminHandler) OrionCancelInvite(c *gin.Context) {
	emailHash, err := crypto.GetHash(emailUtil.NormalizeEmail(c.Query("email")), h.HashingKey)
	if err != nil {
		handler.Error(c, stacktrace.Propagate(err, ""))
		return
	}
	if err := h.OrionAdminRepo.DeleteInvite(emailHash); err != nil {
		handler.Error(c, stacktrace.Propagate(err, ""))
		return
	}
	c.JSON(http.StatusOK, gin.H{})
}

// OrionSetRegistration abre o cadastro por tempo limitado ou o fecha.
// Fechar nunca pede confirmação.
func (h *AdminHandler) OrionSetRegistration(c *gin.Context) {
	var req struct {
		Open *bool `json:"open" binding:"required"`
	}
	if err := handler.BindJSON(c, &req); err != nil {
		handler.Error(c, err)
		return
	}
	until := int64(0)
	if *req.Open {
		if err := h.isFreshAdminToken(c); err != nil {
			handler.Error(c, err)
			return
		}
		until = time.Microseconds() + orionWindowMinutes*time.MicroSecondsInOneMinute
	}
	if err := h.OrionAdminRepo.SetWindow(until); err != nil {
		handler.Error(c, stacktrace.Propagate(err, ""))
		return
	}
	h.notifyAdminAction(auth.GetUserID(c.Request.Header), "setting registration open=%t", *req.Open)
	c.JSON(http.StatusOK, gin.H{"openUntil": until})
}

func (h *AdminHandler) OrionSendElevationCode(c *gin.Context) {
	admin, err := h.UserRepo.Get(auth.GetUserID(c.Request.Header))
	if err != nil {
		handler.Error(c, stacktrace.Propagate(err, ""))
		return
	}
	n, err := rand.Int(rand.Reader, big.NewInt(1000000))
	if err != nil {
		handler.Error(c, stacktrace.Propagate(err, ""))
		return
	}
	code := fmt.Sprintf("%06d", n.Int64())
	codeHash, err := crypto.GetHash(code, h.HashingKey)
	if err != nil {
		handler.Error(c, stacktrace.Propagate(err, ""))
		return
	}
	tokenHash := auth.HashToken(auth.GetToken(c))
	expires := time.Microseconds() + orionElevationMinutes*time.MicroSecondsInOneMinute
	if err := h.OrionAdminRepo.SetElevationCode(tokenHash[:], codeHash, expires); err != nil {
		handler.Error(c, stacktrace.Propagate(err, ""))
		return
	}
	if err := h.UserController.SendAdminCode(admin.Email, code); err != nil {
		handler.Error(c, stacktrace.Propagate(err, ""))
		return
	}
	c.JSON(http.StatusOK, gin.H{})
}

func (h *AdminHandler) OrionElevate(c *gin.Context) {
	var req struct {
		Code string `json:"code" binding:"required"`
	}
	if err := handler.BindJSON(c, &req); err != nil {
		handler.Error(c, err)
		return
	}
	codeHash, err := crypto.GetHash(req.Code, h.HashingKey)
	if err != nil {
		handler.Error(c, stacktrace.Propagate(err, ""))
		return
	}
	tokenHash := auth.HashToken(auth.GetToken(c))
	now := time.Microseconds()
	ok, err := h.OrionAdminRepo.Elevate(tokenHash[:], codeHash, now,
		now+orionElevationMinutes*time.MicroSecondsInOneMinute, orionCodeAttempts)
	if err != nil {
		handler.Error(c, stacktrace.Propagate(err, ""))
		return
	}
	if !ok {
		handler.Error(c, ente.NewBadRequestWithMessage("Invalid or expired code"))
		return
	}
	c.JSON(http.StatusOK, gin.H{})
}
