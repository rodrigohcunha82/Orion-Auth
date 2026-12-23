package user

import (
	"testing"

	"github.com/ente/museum/internal/testutil"
	"github.com/ente/museum/pkg/repo"
	"github.com/ente/museum/pkg/utils/crypto"
	"github.com/ente/museum/pkg/utils/time"
	"github.com/spf13/viper"
)

func TestOrionSignupInviteAndWindow(t *testing.T) {
	testutil.WithServerRoot(t)
	db := testutil.RequireTestDB(t)
	clean := func() {
		if _, err := db.Exec(`TRUNCATE orion_signup_invites, orion_signup_window, orion_admin_elevations`); err != nil {
			t.Fatal(err)
		}
	}
	clean()
	previous := viper.Get("internal.disable-registration")
	viper.Set("internal.disable-registration", true)
	t.Cleanup(func() { viper.Set("internal.disable-registration", previous); clean() })

	admin := &repo.OrionAdminRepository{DB: db}
	c := &UserController{OrionAdminRepo: admin, HashingKey: testutil.HashingKey()}
	blocked := func(email string) bool {
		t.Helper()
		b, err := c.signupBlocked(email)
		if err != nil {
			t.Fatal(err)
		}
		return b
	}
	hash, err := crypto.GetHash("convidado@example.com", testutil.HashingKey())
	if err != nil {
		t.Fatal(err)
	}
	invite := func(expires int64) {
		t.Helper()
		if err := admin.UpsertInvite(repo.OrionInvite{EmailHash: hash, EncryptedEmail: []byte("x"),
			Nonce: []byte("n"), CreatedAt: 1, ExpiresAt: expires}, 1); err != nil {
			t.Fatal(err)
		}
	}

	if !blocked("convidado@example.com") {
		t.Fatal("sem convite deveria bloquear")
	}
	invite(time.Microseconds() + time.MicroSecondsInOneMinute)
	if blocked("convidado@example.com") || !blocked("outro@example.com") {
		t.Fatal("o convite deve liberar só o convidado")
	}
	invite(time.Microseconds() - 1)
	if !blocked("convidado@example.com") {
		t.Fatal("convite vencido deveria bloquear")
	}
	if err := admin.SetWindow(time.Microseconds() + time.MicroSecondsInOneMinute); err != nil {
		t.Fatal(err)
	}
	if blocked("outro@example.com") {
		t.Fatal("janela aberta deveria liberar")
	}
	if err := admin.SetWindow(0); err != nil {
		t.Fatal(err)
	}
	if !blocked("outro@example.com") {
		t.Fatal("janela fechada deveria bloquear")
	}
}

func TestOrionAdminElevationCode(t *testing.T) {
	testutil.WithServerRoot(t)
	db := testutil.RequireTestDB(t)
	admin := &repo.OrionAdminRepository{DB: db}
	token := []byte("token-de-teste")
	t.Cleanup(func() { _, _ = db.Exec(`TRUNCATE orion_admin_elevations`) })
	now := time.Microseconds()
	later := now + time.MicroSecondsInOneMinute
	try := func(code string) bool {
		t.Helper()
		ok, err := admin.Elevate(token, code, now, later, 3)
		if err != nil {
			t.Fatal(err)
		}
		return ok
	}
	if err := admin.SetElevationCode(token, "certo", later); err != nil {
		t.Fatal(err)
	}
	if try("errado") || !try("certo") || try("certo") {
		t.Fatal("só o código certo vale, e uma vez")
	}
	if ok, err := admin.IsElevated(token, now); err != nil || !ok {
		t.Fatalf("deveria estar confirmado: %v %v", ok, err)
	}
	if err := admin.SetElevationCode(token, "novo", later); err != nil {
		t.Fatal(err)
	}
	try("a")
	try("b")
	try("c")
	if try("novo") {
		t.Fatal("tentativas esgotadas deveriam invalidar o código")
	}
}

func TestOrionInviteConsumedWhenSignupCompletes(t *testing.T) {
	testutil.WithServerRoot(t)
	db := testutil.RequireTestDB(t)
	testutil.ResetTables(t, db)
	t.Cleanup(func() {
		testutil.ResetTables(t, db)
		_, _ = db.Exec(`TRUNCATE orion_signup_invites`)
	})
	userID := testutil.InsertUser(t, db, testutil.UserFixture{Email: "novo@example.com", CreationTime: 1})
	admin := &repo.OrionAdminRepository{DB: db}
	c := &UserController{
		OrionAdminRepo: admin,
		HashingKey:     testutil.HashingKey(),
		UserRepo: &repo.UserRepository{DB: db, SecretEncryptionKey: testutil.SecretEncryptionKey(),
			HashingKey: testutil.HashingKey()},
	}
	hash, err := crypto.GetHash("novo@example.com", testutil.HashingKey())
	if err != nil {
		t.Fatal(err)
	}
	now := time.Microseconds()
	if err := admin.UpsertInvite(repo.OrionInvite{EmailHash: hash, EncryptedEmail: []byte("x"),
		Nonce: []byte("n"), CreatedAt: now, ExpiresAt: now + time.MicroSecondsInOneMinute}, 1); err != nil {
		t.Fatal(err)
	}
	c.consumeInvite(userID)
	invites, err := admin.ActiveInvites(now)
	if err != nil || len(invites) != 0 {
		t.Fatalf("o convite deveria ter sido consumido: %d %v", len(invites), err)
	}
}
