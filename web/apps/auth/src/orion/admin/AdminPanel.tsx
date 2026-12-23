// Administração do Orion Auth: quem entra, quem está dentro e a porta do cadastro.
import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    InputBase,
    Stack,
    Switch,
    Typography,
} from "@mui/material";
import { LoadingIndicator } from "ente-base/components/loaders";
import log from "ente-base/log";
import React, { useCallback, useEffect, useState } from "react";
import { dialogPaper, mono, panel, plainButton, primaryButton } from "../ui";
import * as api from "./api";
import { Constellation, type Star } from "./Constellation";

const day = (micros: number) => new Date(micros / 1000).toLocaleDateString("pt-BR");
const when = (micros: number) =>
    new Date(micros / 1000).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

const Tag: React.FC<React.PropsWithChildren<{ color: string }>> = ({ color, children }) => (
    <Box component="span" sx={{ fontSize: 11, fontWeight: 700, px: 1, py: 0.25, borderRadius: "999px", border: `1px solid ${color}`, color, whiteSpace: "nowrap" }}>
        {children}
    </Box>
);

const Initial: React.FC<{ email: string; color: string }> = ({ email, color }) => (
    <Box sx={{ width: 36, height: 36, borderRadius: "50%", display: "grid", placeItems: "center", flexShrink: 0, fontWeight: 700, color, border: `2px solid ${color}` }}>
        {email.charAt(0).toUpperCase()}
    </Box>
);

const Row: React.FC<React.PropsWithChildren> = ({ children }) => (
    <Stack direction="row" sx={{ alignItems: "center", flexWrap: "wrap", gap: 1.25, px: 2, py: 1.25, borderTop: "1px solid", borderColor: "divider" }}>
        {children}
    </Stack>
);

export const AdminPanel: React.FC = () => {
    const [data, setData] = useState<api.Overview>();
    const [email, setEmail] = useState("");
    const [error, setError] = useState<string>();
    const [notice, setNotice] = useState<string>();
    const [busy, setBusy] = useState(false);
    const [pending, setPending] = useState<() => Promise<void>>();
    const [code, setCode] = useState("");
    const [codeError, setCodeError] = useState<string>();
    const [removing, setRemoving] = useState<api.AdminUser>();
    const [now, setNow] = useState(() => Date.now());

    const load = useCallback(async () => {
        try {
            setData(await api.getOverview());
        } catch (e) {
            log.error("Admin overview failed", e);
            setError("Não foi possível carregar a administração.");
        }
    }, []);

    useEffect(() => void load(), [load]);
    useEffect(() => {
        const id = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(id);
    }, []);

    /** Executa a ação; se a sessão for antiga, pede o código e repete. */
    const run = async (work: () => Promise<unknown>, done?: string) => {
        const attempt = async () => {
            await work();
            setNotice(done);
            await load();
        };
        setBusy(true);
        setError(undefined);
        setNotice(undefined);
        try {
            await attempt();
        } catch (e) {
            if (e instanceof api.NeedsConfirmation) {
                try {
                    await api.sendConfirmationCode();
                    setCode("");
                    setCodeError(undefined);
                    setPending(() => attempt);
                } catch (e2) {
                    log.error("Could not send confirmation code", e2);
                    setError("Não foi possível enviar o código de confirmação.");
                }
            } else {
                log.error("Admin action failed", e);
                setError("Não foi possível concluir a ação.");
            }
        } finally {
            setBusy(false);
        }
    };

    const confirm = async () => {
        const action = pending!;
        setBusy(true);
        try {
            await api.confirmCode(code);
        } catch (e) {
            log.error("Confirmation code refused", e);
            setCodeError("Código inválido ou vencido.");
            setBusy(false);
            return;
        }
        setPending(undefined);
        try {
            await action();
        } catch (e) {
            log.error("Admin action failed", e);
            setError("Não foi possível concluir a ação.");
        }
        setBusy(false);
    };

    if (!data) return error ? <Alert severity="error">{error}</Alert> : <LoadingIndicator />;

    const { openByConfig, openUntil } = data.registration;
    const left = Math.max(0, Math.round((openUntil / 1000 - now) / 1000));
    const open = openByConfig || left > 0;
    const doorColor = open ? "#E8A33D" : "#42C8BC";
    const stars: Star[] = [
        // Convites primeiro: o desenho mostra poucas estrelas e eles não podem sumir.
        ...data.invites.map((i) => ({ key: i.email, label: `${i.email} (convidado)`, state: "invited" as const })),
        ...data.users.map((u) => ({
            key: `u${u.id}`,
            label: u.email,
            state: u.suspended ? ("suspended" as const) : u.self ? ("admin" as const) : ("active" as const),
        })),
    ];

    return (
        <Stack sx={{ gap: 2, maxWidth: 920, mx: "auto" }}>
            <Stack direction={{ xs: "column", md: "row" }} sx={[panel as object, { p: 2.5, gap: 2, alignItems: "center" }]}>
                <Box sx={{ flex: 1 }}>
                    <Typography sx={{ fontSize: 22, fontWeight: 700 }}>Sua constelação</Typography>
                    <Typography sx={{ color: "text.secondary", mb: 2 }}>
                        {data.users.length} com acesso · {data.invites.length} convite(s) aguardando
                    </Typography>
                    <Stack direction="row" sx={{ alignItems: "center", gap: 1 }}>
                        <Box sx={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: doorColor, boxShadow: `0 0 12px ${doorColor}` }} />
                        <Typography sx={{ fontWeight: 700 }}>
                            {open ? "Cadastro aberto" : "Cadastro fechado"}
                        </Typography>
                        {left > 0 && !openByConfig && (
                            <Typography sx={{ fontFamily: mono, color: doorColor }}>
                                {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
                            </Typography>
                        )}
                    </Stack>
                    <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                        {openByConfig
                            ? "Aberto pela configuração do servidor: qualquer pessoa pode criar conta."
                            : open
                              ? "Qualquer pessoa com o endereço pode criar conta até o tempo acabar."
                              : "Só quem você convidar consegue criar conta."}
                    </Typography>
                    {!openByConfig && (
                        <Stack direction="row" sx={{ alignItems: "center", mt: 1 }}>
                            <Switch checked={left > 0} disabled={busy}
                                slotProps={{ input: { "aria-label": "Abrir cadastro por 1 hora" } }}
                                onChange={(_, v) => void run(() => api.setRegistration(v))} />
                            <Typography sx={{ fontSize: 13 }}>Abrir para qualquer pessoa por 1 hora</Typography>
                        </Stack>
                    )}
                </Box>
                <Box sx={{ width: { xs: "100%", md: 340 }, display: "grid", placeItems: "center" }}>
                    <Constellation stars={stars} />
                </Box>
            </Stack>

            {error && <Alert severity="error">{error}</Alert>}
            {notice && <Alert severity="success">{notice}</Alert>}

            <Box sx={[panel as object, { overflow: "hidden" }]}>
                <Box sx={{ p: 2 }}>
                    <Typography sx={{ fontWeight: 700 }}>Convidar pessoa</Typography>
                    <Typography sx={{ fontSize: 13, color: "text.secondary", mb: 1.5 }}>
                        Vale por 48 horas. Avise a pessoa: ela cria a conta com este e-mail e recebe o código de verificação.
                    </Typography>
                    <Stack component="form" direction={{ xs: "column", sm: "row" }} sx={{ gap: 1 }}
                        onSubmit={(e: React.FormEvent) => {
                            e.preventDefault();
                            const target = email.trim().toLowerCase();
                            void run(async () => {
                                await api.invite(target);
                                setEmail("");
                            }, `Convite criado para ${target}.`);
                        }}>
                        <InputBase value={email} onChange={(e) => setEmail(e.target.value)} type="email" required
                            placeholder="nome@empresa.com.br" inputProps={{ "aria-label": "E-mail a convidar" }}
                            sx={{ flex: 1, px: 1.5, py: 0.75, borderRadius: "10px", border: "1px solid", borderColor: "divider" }} />
                        <Button type="submit" sx={primaryButton} disabled={busy}>Convidar</Button>
                    </Stack>
                </Box>
                {data.invites.map((i) => (
                    <Row key={i.email}>
                        <Initial email={i.email} color="#91A4C3" />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography noWrap sx={{ fontWeight: 600 }}>{i.email}</Typography>
                            <Typography sx={{ fontSize: 12, color: "text.secondary" }}>vale até {when(i.expiresAt)}</Typography>
                        </Box>
                        <Tag color="#91A4C3">Aguardando cadastro</Tag>
                        <Button sx={plainButton} disabled={busy} onClick={() => void run(() => api.cancelInvite(i.email), "Convite cancelado.")}>
                            Cancelar convite
                        </Button>
                    </Row>
                ))}
            </Box>

            <Box sx={[panel as object, { overflow: "hidden" }]}>
                <Typography sx={{ fontWeight: 700, p: 2 }}>Pessoas com acesso</Typography>
                {data.users.map((u) => {
                    const color = u.suspended ? "#E8A33D" : u.admin ? "#42C8BC" : "#5988FF";
                    return (
                        <Row key={u.id}>
                            <Initial email={u.email} color={color} />
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography noWrap sx={{ fontWeight: 600 }}>{u.email}</Typography>
                                <Typography sx={{ fontSize: 12, color: "text.secondary" }}>desde {day(u.createdAt)}</Typography>
                            </Box>
                            <Tag color={color}>
                                {u.suspended ? "Suspenso" : u.admin ? "Administrador" : "Ativo"}
                            </Tag>
                            {!u.self && (
                                <>
                                    <Button sx={plainButton} disabled={busy}
                                        onClick={() => void run(() => api.setSuspended(u.id, !u.suspended),
                                            u.suspended ? "Acesso reativado." : "Acesso suspenso.")}>
                                        {u.suspended ? "Reativar" : "Suspender"}
                                    </Button>
                                    <Button sx={[plainButton as object, { color: "critical.main" }]} disabled={busy} onClick={() => setRemoving(u)}>
                                        Excluir
                                    </Button>
                                </>
                            )}
                        </Row>
                    );
                })}
            </Box>
            <Typography sx={{ fontSize: 12, color: "text.secondary", textAlign: "center" }}>
                Os códigos 2FA de cada pessoa são criptografados e não aparecem aqui.
            </Typography>

            {removing && (
                <Dialog open onClose={() => setRemoving(undefined)} slotProps={dialogPaper}>
                    <DialogTitle>Excluir conta</DialogTitle>
                    <DialogContent>
                        <Typography>
                            Excluir a conta de <b>{removing.email}</b>? Os códigos dessa pessoa serão apagados e isso não pode ser desfeito.
                        </Typography>
                    </DialogContent>
                    <DialogActions>
                        <Button sx={plainButton} onClick={() => setRemoving(undefined)}>Cancelar</Button>
                        <Button sx={[plainButton as object, { color: "critical.main" }]}
                            onClick={() => {
                                const target = removing.email;
                                setRemoving(undefined);
                                void run(() => api.deleteUser(target), "Conta excluída.");
                            }}>
                            Excluir definitivamente
                        </Button>
                    </DialogActions>
                </Dialog>
            )}

            {pending && (
                <Dialog open onClose={() => setPending(undefined)} slotProps={dialogPaper}>
                    <Box component="form" onSubmit={(e: React.FormEvent) => { e.preventDefault(); void confirm(); }}>
                        <DialogTitle>Confirme que é você</DialogTitle>
                        <DialogContent>
                            <Typography sx={{ color: "text.secondary", mb: 1.5 }}>
                                Enviamos um código para o seu e-mail. Ele vale por 10 minutos.
                            </Typography>
                            <InputBase autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                                inputProps={{ "aria-label": "Código de confirmação", inputMode: "numeric" }}
                                sx={{ fontFamily: mono, fontSize: 26, letterSpacing: 8, px: 2, width: "100%", border: "1px solid", borderColor: "divider", borderRadius: "10px" }} />
                            {codeError && <Alert severity="error" sx={{ mt: 1 }}>{codeError}</Alert>}
                        </DialogContent>
                        <DialogActions>
                            <Button sx={plainButton} onClick={() => setPending(undefined)}>Cancelar</Button>
                            <Button type="submit" sx={primaryButton} disabled={busy || code.length != 6}>Confirmar</Button>
                        </DialogActions>
                    </Box>
                </Dialog>
            )}
        </Stack>
    );
};
