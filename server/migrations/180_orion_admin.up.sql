-- Orion Auth: administração (convites, janela de cadastro e confirmação do administrador).
CREATE TABLE IF NOT EXISTS orion_signup_invites (
    email_hash TEXT PRIMARY KEY,
    encrypted_email BYTEA NOT NULL,
    email_nonce BYTEA NOT NULL,
    invited_by BIGINT NOT NULL,
    created_at BIGINT NOT NULL,
    expires_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS orion_signup_window (
    id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
    open_until BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS orion_admin_elevations (
    token_hash BYTEA PRIMARY KEY,
    code_hash TEXT,
    code_expires_at BIGINT NOT NULL DEFAULT 0,
    attempts INT NOT NULL DEFAULT 0,
    elevated_until BIGINT NOT NULL DEFAULT 0
);
