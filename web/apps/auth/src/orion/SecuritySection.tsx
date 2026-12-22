// Segurança da conta: verificação por e-mail, 2FA (TOTP) e chave de recuperação.
// Desativar uma camada ou ver a chave exige a senha novamente.
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { VerifyMasterPasswordForm } from "ente-accounts/components/VerifyMasterPasswordForm";
import { savedKeyAttributes, savedLocalUser } from "ente-accounts/services/accounts-db";
import { decryptBox } from "ente-accounts/services/crypto";
import { disableTwoFactor, getTwoFactorStatus } from "ente-accounts/services/user";
import { authenticatedRequestHeaders, ensureOk } from "ente-base/http";
import { apiURL } from "ente-base/origins";
import { useRouter } from "next/router";
import React, { useCallback, useEffect, useState } from "react";
import { recoveryKeyMnemonic } from "../services/recovery-key";
import { mono, plainButton } from "./ui";

const getEmailMFA = async () => {
    const res = await fetch(await apiURL("/users/details/v2", { memoryCount: false }), {
        headers: await authenticatedRequestHeaders(),
    });
    ensureOk(res);
    const body = (await res.json()) as { profileData?: { isEmailMFAEnabled?: boolean } };
    return !!body.profileData?.isEmailMFAEnabled;
};

const setEmailMFA = async (isEnabled: boolean) =>
    ensureOk(
        await fetch(await apiURL("/users/email-mfa"), {
            method: "PUT",
            headers: await authenticatedRequestHeaders(),
            body: JSON.stringify({ isEnabled }),
        }),
    );

type Action = "email-off" | "totp-off" | "recovery";

export const SecuritySection: React.FC = () => {
    const router = useRouter();
    const [email, setEmail] = useState<boolean>();
    const [totp, setTotp] = useState<boolean>();
    const [asking, setAsking] = useState<Action>();
    const [recoveryKey, setRecoveryKey] = useState<string>();
    const [error, setError] = useState<string>();

    const load = useCallback(async () => {
        try {
            setEmail(await getEmailMFA());
            setTotp(await getTwoFactorStatus());
        } catch {
            setError("Não foi possível carregar a segurança da conta.");
        }
    }, []);

    useEffect(() => void load(), [load]);

    const run = async (work: () => Promise<unknown>) => {
        setError(undefined);
        try {
            await work();
            await load();
        } catch {
            setError("Não foi possível concluir a alteração.");
        }
    };

    const enableEmail = () => {
        if (!window.confirm(
            "Nas próximas entradas enviaremos um código para o seu e-mail. " +
            "Mantenha esta sessão aberta e teste a entrada em uma janela anônima antes de sair. Ativar?",
        )) return;
        void run(() => setEmailMFA(true));
    };

    const confirmed = async () => {
        const action = asking;
        setAsking(undefined);
        if (action === "email-off") await run(() => setEmailMFA(false));
        if (action === "totp-off") await run(disableTwoFactor);
        if (action === "recovery") await run(async () => setRecoveryKey(await recoveryKeyMnemonic()));
    };

    const row = (title: string, help: string, on: boolean | undefined, turnOn: () => void, off: Action) => (
        <Stack direction="row" sx={{ alignItems: "center", gap: 1 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{title}</Typography>
                <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                    {on === undefined ? "Carregando…" : `${on ? "Ativada" : "Desativada"} · ${help}`}
                </Typography>
            </Box>
            {on !== undefined && (
                <Button sx={plainButton} aria-label={`${on ? "Desativar" : "Ativar"} ${title}`}
                    onClick={() => (on ? setAsking(off) : turnOn())}>
                    {on ? "Desativar" : "Ativar"}
                </Button>
            )}
        </Stack>
    );

    const user = savedLocalUser();
    const keyAttributes = savedKeyAttributes();

    return (
        <Stack sx={{ gap: 1.5 }}>
            <Typography sx={{ fontWeight: 600, mt: 1 }}>Segurança</Typography>
            {error && <Alert severity="error">{error}</Alert>}
            {row("Verificação por e-mail", "código enviado a cada nova entrada", email, enableEmail, "email-off")}
            {row("Autenticação em duas etapas (TOTP)", "código de um aplicativo autenticador", totp,
                () => void router.push("/two-factor/setup"), "totp-off")}
            <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                Guarde a chave de recuperação fora do Orion e use outro aplicativo para o código desta conta.
            </Typography>
            <Box>
                <Button sx={plainButton} onClick={() => setAsking("recovery")}>Ver chave de recuperação</Button>
            </Box>
            {recoveryKey && (
                <Typography sx={{ fontFamily: mono, fontSize: 13, userSelect: "all" }}>{recoveryKey}</Typography>
            )}
            {asking && user && keyAttributes && (
                <Box>
                    <Typography sx={{ fontSize: 14, mb: 1 }}>Confirme sua senha para continuar.</Typography>
                    <VerifyMasterPasswordForm
                        userEmail={user.email}
                        keyAttributes={keyAttributes}
                        decryptBox={decryptBox}
                        submitButtonTitle="Confirmar"
                        onVerify={() => confirmed()}
                    />
                    <Button sx={plainButton} onClick={() => setAsking(undefined)}>Cancelar</Button>
                </Box>
            )}
        </Stack>
    );
};
