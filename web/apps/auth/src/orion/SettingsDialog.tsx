import { savedLocalUser } from "ente-accounts/services/accounts-db";
import {
    getActiveSessions,
    isCurrentSession,
    terminateSession,
    type Session,
} from "ente-accounts/services/sessions";
import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from "@mui/material";
import { useColorScheme } from "@mui/material/styles";
import { savedAuthToken } from "ente-base/token";
import { useRouter } from "next/router";
import React, { useCallback, useEffect, useState } from "react";
import { SecuritySection } from "./SecuritySection";
import { dialogPaper, plainButton } from "./ui";

export const SettingsDialog: React.FC<{ onClose: () => void; onLogout: () => void }> = ({
    onClose,
    onLogout,
}) => {
    const router = useRouter();
    const { mode, setMode } = useColorScheme();
    const [sessions, setSessions] = useState<Session[]>();
    const [token, setToken] = useState<string>();
    const [error, setError] = useState<string>();

    const load = useCallback(async () => {
        try {
            setToken(await savedAuthToken());
            setSessions(await getActiveSessions());
        } catch {
            setError("Não foi possível carregar as sessões.");
        }
    }, []);

    useEffect(() => void load(), [load]);

    const end = async (s: Session) => {
        if (!window.confirm("Encerrar esta sessão?")) return;
        try {
            await terminateSession(s.token);
            await load();
        } catch {
            setError("Não foi possível encerrar a sessão.");
        }
    };

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm" slotProps={dialogPaper}>
            <DialogTitle>Configurações</DialogTitle>
            <DialogContent>
                <Stack sx={{ gap: 1.5 }}>
                    <Typography sx={{ fontWeight: 600 }}>Conta</Typography>
                    <Typography sx={{ color: "text.secondary" }}>{savedLocalUser()?.email}</Typography>
                    <Stack direction="row" sx={{ gap: 1, flexWrap: "wrap" }}>
                        <Button sx={plainButton} onClick={() => void router.push("/change-password")}>Alterar senha</Button>
                        <Button sx={plainButton} onClick={onLogout}>Sair da conta</Button>
                    </Stack>
                    <SecuritySection />
                    <Typography sx={{ fontWeight: 600, mt: 1 }}>Tema</Typography>
                    <ToggleButtonGroup exclusive size="small" value={mode ?? "system"}
                        onChange={(_, v: "light" | "dark" | "system" | null) => v && setMode(v)}>
                        <ToggleButton value="light">Claro</ToggleButton>
                        <ToggleButton value="dark">Escuro</ToggleButton>
                        <ToggleButton value="system">Sistema</ToggleButton>
                    </ToggleButtonGroup>
                    <Typography sx={{ fontWeight: 600, mt: 1 }}>Sessões ativas</Typography>
                    {error && <Alert severity="error">{error}</Alert>}
                    {!sessions && !error && <Typography>Carregando…</Typography>}
                    {sessions?.map((s) => (
                        <Stack key={s.token} direction="row"
                            sx={{ alignItems: "center", gap: 1, borderBottom: "1px solid", borderColor: "divider", pb: 1 }}>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography noWrap sx={{ fontSize: 14, fontWeight: 600 }}>{s.prettyUA || s.ua}</Typography>
                                <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                                    {s.ip} · último uso {new Date(s.lastUsedTime / 1000).toLocaleString("pt-BR")}
                                </Typography>
                            </Box>
                            {isCurrentSession(s, token) ? (
                                <Typography sx={{ fontSize: 12, color: "text.secondary" }}>atual</Typography>
                            ) : (
                                <Button sx={[plainButton as object, { color: "critical.main" }]} onClick={() => void end(s)}>
                                    Encerrar
                                </Button>
                            )}
                        </Stack>
                    ))}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button sx={plainButton} onClick={onClose}>Fechar</Button>
            </DialogActions>
        </Dialog>
    );
};
