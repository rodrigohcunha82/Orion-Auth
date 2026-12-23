package repo

import (
	"database/sql"
	"errors"

	"github.com/ente/stacktrace"
)

// OrionAdminRepository guarda os convites, a janela de cadastro e a
// confirmação do administrador do Orion Auth.
type OrionAdminRepository struct {
	DB *sql.DB
}

type OrionInvite struct {
	EmailHash      string
	EncryptedEmail []byte
	Nonce          []byte
	CreatedAt      int64
	ExpiresAt      int64
}

func (r *OrionAdminRepository) UpsertInvite(invite OrionInvite, invitedBy int64) error {
	_, err := r.DB.Exec(`INSERT INTO orion_signup_invites
		(email_hash, encrypted_email, email_nonce, invited_by, created_at, expires_at)
		VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT (email_hash) DO UPDATE SET invited_by = $4, created_at = $5, expires_at = $6`,
		invite.EmailHash, invite.EncryptedEmail, invite.Nonce, invitedBy, invite.CreatedAt, invite.ExpiresAt)
	return stacktrace.Propagate(err, "")
}

func (r *OrionAdminRepository) DeleteInvite(emailHash string) error {
	_, err := r.DB.Exec(`DELETE FROM orion_signup_invites WHERE email_hash = $1`, emailHash)
	return stacktrace.Propagate(err, "")
}

func (r *OrionAdminRepository) ActiveInvites(now int64) ([]OrionInvite, error) {
	rows, err := r.DB.Query(`SELECT email_hash, encrypted_email, email_nonce, created_at, expires_at
		FROM orion_signup_invites WHERE expires_at > $1 ORDER BY created_at DESC`, now)
	if err != nil {
		return nil, stacktrace.Propagate(err, "")
	}
	defer rows.Close()
	invites := make([]OrionInvite, 0)
	for rows.Next() {
		var i OrionInvite
		if err := rows.Scan(&i.EmailHash, &i.EncryptedEmail, &i.Nonce, &i.CreatedAt, &i.ExpiresAt); err != nil {
			return nil, stacktrace.Propagate(err, "")
		}
		invites = append(invites, i)
	}
	return invites, stacktrace.Propagate(rows.Err(), "")
}

// SignupAllowed informa se há convite válido para o e-mail ou a janela está aberta.
func (r *OrionAdminRepository) SignupAllowed(emailHash string, now int64) (bool, error) {
	var allowed bool
	err := r.DB.QueryRow(`SELECT
		EXISTS (SELECT 1 FROM orion_signup_invites WHERE email_hash = $1 AND expires_at > $2)
		OR EXISTS (SELECT 1 FROM orion_signup_window WHERE open_until > $2)`,
		emailHash, now).Scan(&allowed)
	return allowed, stacktrace.Propagate(err, "")
}

func (r *OrionAdminRepository) SetWindow(openUntil int64) error {
	_, err := r.DB.Exec(`INSERT INTO orion_signup_window (id, open_until) VALUES (TRUE, $1)
		ON CONFLICT (id) DO UPDATE SET open_until = $1`, openUntil)
	return stacktrace.Propagate(err, "")
}

func (r *OrionAdminRepository) WindowOpenUntil() (int64, error) {
	var until int64
	err := r.DB.QueryRow(`SELECT open_until FROM orion_signup_window`).Scan(&until)
	if errors.Is(err, sql.ErrNoRows) {
		return 0, nil
	}
	return until, stacktrace.Propagate(err, "")
}

// SetElevationCode grava o código enviado ao administrador desta sessão.
func (r *OrionAdminRepository) SetElevationCode(tokenHash []byte, codeHash string, expiresAt int64) error {
	_, err := r.DB.Exec(`INSERT INTO orion_admin_elevations (token_hash, code_hash, code_expires_at, attempts)
		VALUES ($1, $2, $3, 0)
		ON CONFLICT (token_hash) DO UPDATE SET code_hash = $2, code_expires_at = $3, attempts = 0`,
		tokenHash, codeHash, expiresAt)
	return stacktrace.Propagate(err, "")
}

// Elevate troca um código correto por uma confirmação válida até "until".
// Cada chamada consome uma tentativa; o código vale uma vez só.
func (r *OrionAdminRepository) Elevate(tokenHash []byte, codeHash string, now int64, until int64, maxAttempts int) (bool, error) {
	var matched bool
	err := r.DB.QueryRow(`UPDATE orion_admin_elevations SET attempts = attempts + 1
		WHERE token_hash = $1 AND code_expires_at > $2 AND attempts < $3 AND code_hash IS NOT NULL
		RETURNING code_hash = $4`, tokenHash, now, maxAttempts, codeHash).Scan(&matched)
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	if err != nil || !matched {
		return false, stacktrace.Propagate(err, "")
	}
	res, err := r.DB.Exec(`UPDATE orion_admin_elevations SET elevated_until = $3, code_hash = NULL
		WHERE token_hash = $1 AND code_hash = $2`, tokenHash, codeHash, until)
	if err != nil {
		return false, stacktrace.Propagate(err, "")
	}
	n, err := res.RowsAffected()
	return n == 1, stacktrace.Propagate(err, "")
}

func (r *OrionAdminRepository) IsElevated(tokenHash []byte, now int64) (bool, error) {
	var ok bool
	err := r.DB.QueryRow(`SELECT EXISTS (SELECT 1 FROM orion_admin_elevations
		WHERE token_hash = $1 AND elevated_until > $2)`, tokenHash, now).Scan(&ok)
	return ok, stacktrace.Propagate(err, "")
}
