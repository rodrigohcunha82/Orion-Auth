package user

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/ente/go-srp"
	"github.com/ente/museum/ente"
	"github.com/ente/museum/internal/testutil"
	"github.com/ente/museum/pkg/repo"
	"github.com/ente/museum/pkg/repo/passkey"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/stretchr/testify/require"
)

// Senha primeiro: com a verificação por e-mail ligada, o código só é enviado
// depois de a prova SRP da senha ser conferida, e nenhuma sessão é emitida.
func TestSRPWithEmailMFASendsCodeOnlyAfterCorrectPassword(t *testing.T) {
	testutil.WithServerRoot(t)
	db := testutil.RequireTestDB(t)
	testutil.ResetTables(t, db)
	t.Cleanup(func() { testutil.ResetTables(t, db) })
	const email = "srp-mfa@example.com"
	userRepo := &repo.UserRepository{
		DB: db, SecretEncryptionKey: testutil.SecretEncryptionKey(), HashingKey: testutil.HashingKey(),
		PasskeysRepository: &passkey.Repository{DB: db},
	}
	controller := &UserController{
		UserAuthRepo:   &repo.UserAuthRepository{DB: db},
		UserRepo:       userRepo,
		HashingKey:     testutil.HashingKey(),
		OTTSendLimiter: NewOTTSendLimiter(),
		HardCodedOTT:   HardCodedOTT{Emails: []HardCodedOTTEmail{{Email: email, Value: "123456"}}},
	}
	gin.SetMode(gin.TestMode)
	ctx, _ := gin.CreateTestContext(httptest.NewRecorder())
	ctx.Request = httptest.NewRequest(http.MethodPost, "/users/srp/verify-session", nil)

	userID := testutil.InsertUser(t, db, testutil.UserFixture{Email: email, CreationTime: 1})
	require.NoError(t, userRepo.SetKeyAttributes(userID, sendOTTTestKeyAttributes()))
	srpID := uuid.New()
	t.Cleanup(func() {
		_, err := db.Exec(`DELETE FROM srp_sessions WHERE srp_user_id = $1`, srpID)
		require.NoError(t, err)
		_, err = db.Exec(`DELETE FROM otts`)
		require.NoError(t, err)
	})
	params := srp.GetParams(Srp4096Params)
	verifier := srp.ComputeVerifier(params, []byte("salt"), srpID[:], []byte("right-password"))
	require.NoError(t, controller.UserAuthRepo.InsertSRPAuth(ctx, userID, srpID, convertBytesToString(verifier), "salt"))
	require.NoError(t, controller.UserAuthRepo.UpdateEmailMFA(ctx, userID, true))

	login := func(password string) (*ente.EmailAuthorizationResponse, error) {
		client := srp.NewClient(params, []byte("salt"), srpID[:], []byte(password), srp.GenKey())
		session, err := controller.CreateSrpSession(ctx, ente.CreateSRPSessionRequest{
			SRPUserID: srpID, SRPA: convertBytesToString(client.ComputeA()),
		})
		require.NoError(t, err)
		b, err := convertStringToBytes(session.SRPB)
		require.NoError(t, err)
		client.SetB(b)
		return controller.VerifySRPSession(ctx, ente.VerifySRPSessionRequest{
			SessionID: session.SessionID, SRPUserID: srpID, SRPM1: convertBytesToString(client.ComputeM1()),
		})
	}
	count := func(query string) (n int) {
		require.NoError(t, db.QueryRow(query).Scan(&n))
		return n
	}

	response, err := login("wrong-password")
	require.ErrorIs(t, err, ente.ErrInvalidPassword)
	require.Nil(t, response)
	require.Zero(t, count(`SELECT COUNT(*) FROM otts`))

	response, err = login("right-password")
	var apiError *ente.ApiError
	require.ErrorAs(t, err, &apiError)
	require.Equal(t, ente.ErrorCode("EMAIL_MFA_ENABLED"), apiError.Code)
	require.Nil(t, response)
	require.Equal(t, 1, count(`SELECT COUNT(*) FROM otts`))
	require.Zero(t, count(`SELECT COUNT(*) FROM tokens`))
}
