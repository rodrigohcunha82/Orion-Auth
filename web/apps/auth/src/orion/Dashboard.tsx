import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { useVaultOpening, VaultOpening } from "./sky/VaultOpening";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import {
    Alert,
    Box,
    Button,
    IconButton,
    InputBase,
    MenuItem,
    Select,
    Snackbar,
    Stack,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from "@mui/material";
import { useBaseContext } from "ente-base/context";
import log from "ente-base/log";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminPanel } from "./admin/AdminPanel";
import { isAdmin } from "./admin/api";
import { CodeItem, type CodeAction, type ViewMode } from "./CodeItem";
import { DownloadDialog } from "./download/DownloadDialog";
import { EditorDialog, type EditorSource } from "./EditorDialog";
import {
    codeToDraft,
    draftToURI,
    positionOf,
    sortCodes,
    tagsOf,
    withDisplay,
    type CodeDraft,
    type SortMode,
} from "./otp";
import { SettingsDialog } from "./SettingsDialog";
import { TransferDialog } from "./TransferDialog";
import { lockVault } from "./lock";
import { panel, plainButton, primaryButton } from "./ui";
import { useVault, type Sync } from "./useVault";
import { ConflictError, createCode, deleteCode, updateCode, type Entry } from "./vault";

type Filter = { kind: "all" | "favorites" | "trash" | "admin" } | { kind: "tag"; tag: string };

const clipboardClearMs = 30_000;

const pref = <T extends string>(key: string, allowed: readonly T[], fallback: T): T => {
    const v = typeof window == "undefined" ? null : localStorage.getItem(key);
    return allowed.includes(v as T) ? (v as T) : fallback;
};

const useNow = (offset: number) => {
    const [now, setNow] = useState(() => Date.now() + offset);
    useEffect(() => {
        const tick = () => setNow(Date.now() + offset);
        tick();
        const id = window.setInterval(tick, 500);
        return () => window.clearInterval(id);
    }, [offset]);
    return now;
};

const SyncBadge: React.FC<{ sync: Sync; now: number; onRetry: () => void }> = ({ sync, now, onRetry }) => {
    const ago = sync.at ? Math.max(0, Math.round((now - sync.at) / 1000)) : undefined;
    const [color, text] = {
        syncing: ["#5988FF", "Sincronizando…"],
        ok: ["#42C8BC", `Sincronizado há ${ago ?? 0} s`],
        offline: ["#E8A33D", "Sem conexão"],
        error: ["#E8736A", "Falha ao sincronizar"],
    }[sync.state] as [string, string];
    return (
        <Button variant="text" color="inherit" onClick={onRetry} title="Sincronizar agora"
            sx={{ textTransform: "none", color: "text.secondary", fontSize: 12, gap: 0.75, whiteSpace: "nowrap" }}>
            <Box sx={{ width: 8, height: 8, borderRadius: "50%", backgroundColor: color }} />
            {text}
        </Button>
    );
};

export const Dashboard: React.FC = () => {
    const { logout, showMiniDialog } = useBaseContext();
    const { snapshot, masterKey, sync, refresh } = useVault();
    const opening = useVaultOpening(!snapshot && sync.state == "syncing");
    const now = useNow(snapshot?.timeOffset ?? 0);
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState<Filter>({ kind: "all" });
    const [view, setView] = useState<ViewMode>(() => pref("orionView", ["grid", "list", "compact"], "grid"));
    const [sort, setSort] = useState<SortMode>(() => pref("orionSort", ["alpha", "manual", "category"], "alpha"));
    const [hidden, setHidden] = useState(() => pref("orionHidden", ["1", "0"], "0") == "1");
    const [editor, setEditor] = useState<{ entry?: Entry; source: EditorSource }>();
    const [dialog, setDialog] = useState<"transfer" | "settings" | "download">();
    const [toast, setToast] = useState<string>();
    const [admin, setAdmin] = useState(false);
    const searchRef = useRef<HTMLInputElement>(null);
    const clearTimer = useRef<number>(undefined);

    useEffect(() => localStorage.setItem("orionView", view), [view]);
    useEffect(() => localStorage.setItem("orionSort", sort), [sort]);
    useEffect(() => localStorage.setItem("orionHidden", hidden ? "1" : "0"), [hidden]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
            if (e.key == "/" && !typing) {
                e.preventDefault();
                searchRef.current?.focus();
            }
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, []);

    useEffect(() => void isAdmin().then(setAdmin).catch((e: unknown) => log.warn("No admin status", e)), []);

    const entries = useMemo(() => snapshot?.entries ?? [], [snapshot]);
    const active = entries.filter((e) => !e.code.codeDisplay?.trashed);
    const tags = [...new Set(active.flatMap((e) => tagsOf(e.code)))].sort((a, b) => a.localeCompare(b, "pt-BR"));

    const needle = search.toLowerCase();
    const matching = entries.filter(({ code }) => {
        if (!!code.codeDisplay?.trashed != (filter.kind == "trash")) return false;
        if (filter.kind == "favorites" && !code.codeDisplay?.pinned) return false;
        if (filter.kind == "tag" && !tagsOf(code).includes(filter.tag)) return false;
        return [code.issuer, code.account ?? "", code.codeDisplay?.note ?? "", ...tagsOf(code)]
            .some((s) => s.toLowerCase().includes(needle));
    });
    const byID = new Map(matching.map((e) => [e.code.id, e]));
    const visible = sortCodes(matching.map((e) => e.code), sort).map((c) => byID.get(c.id)!);

    const fail = useCallback((e: unknown) => {
        log.error("Vault operation failed", e);
        setToast(e instanceof Error ? e.message : "A operação falhou.");
    }, []);

    const change = async (entry: Entry, uri: string) => {
        try {
            await updateCode(masterKey!, entry, uri);
        } catch (e) {
            fail(e);
        }
        await refresh();
    };

    const copy = async (otp: string) => {
        try {
            await navigator.clipboard.writeText(otp);
            setToast("Código copiado. A área de transferência será limpa em 30 s.");
            window.clearTimeout(clearTimer.current);
            clearTimer.current = window.setTimeout(() => {
                // O navegador só permite gravar com a aba em foco.
                const clear = () => void navigator.clipboard.writeText("").catch(() => {
                    window.addEventListener("focus", clear, { once: true });
                });
                clear();
            }, clipboardClearMs);
        } catch {
            setToast("Não foi possível copiar.");
        }
    };

    const move = async (index: number, delta: number) => {
        const order = [...visible];
        const [item] = order.splice(index, 1);
        order.splice(index + delta, 0, item!);
        try {
            for (const [i, e] of order.entries())
                if (positionOf(e.code) != i + 1)
                    await updateCode(masterKey!, e, withDisplay(e.code.uriString, { position: i + 1 }));
        } catch (e) {
            fail(e);
        }
        await refresh();
    };

    const confirm = (message: string, action: string, run: () => Promise<void>) =>
        showMiniDialog({
            message,
            continue: {
                text: action,
                color: "critical",
                action: async () => {
                    await run();
                    await refresh();
                },
            },
        });

    const actionsFor = (entry: Entry, index: number): CodeAction[] => {
        const { code } = entry;
        if (code.codeDisplay?.trashed)
            return [
                { label: "Restaurar", run: () => void change(entry, withDisplay(code.uriString, { trashed: false })) },
                {
                    label: "Excluir definitivamente",
                    danger: true,
                    run: () => confirm(`Excluir ${code.issuer} definitivamente? Não há como desfazer.`,
                        "Excluir", () => deleteCode(code.id)),
                },
            ];
        return [
            { label: "Editar", run: () => setEditor({ entry, source: "manual" }) },
            ...(sort == "manual" && index > 0 ? [{ label: "Mover para cima", run: () => void move(index, -1) }] : []),
            ...(sort == "manual" && index < visible.length - 1
                ? [{ label: "Mover para baixo", run: () => void move(index, 1) }] : []),
            {
                label: "Excluir",
                danger: true,
                run: () => confirm(`Mover ${code.issuer} para a lixeira?`, "Mover para a lixeira",
                    () => updateCode(masterKey!, entry, withDisplay(code.uriString, { trashed: true }))),
            },
        ];
    };

    const save = async (draft: CodeDraft) => {
        const entry = editor?.entry;
        if (!entry) {
            await createCode(masterKey!, draftToURI(draft));
        } else {
            const uri = draftToURI(draft, entry.code.uriString);
            try {
                await updateCode(masterKey!, entry, uri);
            } catch (e) {
                if (!(e instanceof ConflictError)) throw e;
                if (!window.confirm(`${e.message}\n\nGravar a sua versão por cima?`)) {
                    setEditor(undefined);
                    await refresh();
                    return;
                }
                await updateCode(masterKey!, entry, uri, true);
            }
        }
        setEditor(undefined);
        await refresh();
    };

    const importURIs = async (uris: string[]) => {
        const identity = (uri: string) => {
            const u = new URL(uri.replaceAll("#", "%23"));
            return `${decodeURIComponent(u.pathname)}|${u.searchParams.get("secret")?.toUpperCase()}`;
        };
        const known = new Set(entries.map((e) => identity(e.code.uriString)));
        let added = 0, skipped = 0;
        for (const uri of uris) {
            if (known.has(identity(uri))) {
                skipped++;
                continue;
            }
            await createCode(masterKey!, uri);
            known.add(identity(uri));
            added++;
        }
        await refresh();
        return `${added} importados, ${skipped} já existiam.`;
    };

    if (opening) return <VaultOpening />;

    const navItem = (label: string, selected: boolean, onClick: () => void) => (
        <Button key={label} variant="text" color="inherit" onClick={onClick}
            sx={{
                justifyContent: "flex-start", textTransform: "none", borderRadius: "8px", flexShrink: 0,
                color: selected ? "text.primary" : "text.secondary",
                fontWeight: selected ? 700 : 500,
                backgroundColor: selected ? "background.paper" : "transparent",
            }}>
            {label}
        </Button>
    );

    const grouped = sort == "category";
    const groups = new Map<string, { entry: Entry; index: number }[]>();
    visible.forEach((entry, index) => {
        const key = grouped ? (tagsOf(entry.code)[0] ?? "Sem categoria") : "";
        groups.set(key, [...(groups.get(key) ?? []), { entry, index }]);
    });

    return (
        <Stack sx={{ height: "100svh", backgroundColor: "background.default" }}>
            <Stack component="header" direction="row"
                sx={{ alignItems: "center", flexWrap: "wrap", gap: 1, px: 2, py: 1.25, borderBottom: "1px solid", borderColor: "divider" }}>
                <Box component="img" src="/images/orion-auth.svg" alt="" sx={{ width: 30, height: 30 }} />
                <Typography sx={{ fontWeight: 700, mr: 1 }}>Orion Auth</Typography>
                <InputBase inputRef={searchRef} value={search} onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar autenticador  (/)" inputProps={{ "aria-label": "Buscar autenticador" }}
                    sx={[panel as object, { flex: 1, minWidth: 160, px: 1.5, py: 0.25, borderRadius: "10px" }]} />
                <SyncBadge sync={sync} now={now - (snapshot?.timeOffset ?? 0)} onRetry={() => void refresh()} />
                <IconButton aria-label={hidden ? "Mostrar códigos" : "Ocultar códigos"} title={hidden ? "Mostrar códigos" : "Ocultar códigos"}
                    onClick={() => setHidden((h) => !h)} sx={{ color: "text.primary" }}>
                    {hidden ? <VisibilityOffOutlinedIcon /> : <VisibilityOutlinedIcon />}
                </IconButton>
                <IconButton aria-label="Bloquear cofre" title="Bloquear cofre" onClick={lockVault} sx={{ color: "text.primary" }}>
                    <LockOutlinedIcon />
                </IconButton>
                <IconButton aria-label="Configurações" title="Configurações" onClick={() => setDialog("settings")} sx={{ color: "text.primary" }}>
                    <SettingsOutlinedIcon />
                </IconButton>
                <Button sx={primaryButton} disabled={!masterKey} onClick={() => setEditor({ source: "manual" })}>
                    + Adicionar
                </Button>
            </Stack>
            <Stack direction={{ xs: "column", sm: "row" }} sx={{ flex: 1, minHeight: 0 }}>
                <Stack component="nav" direction={{ xs: "row", sm: "column" }}
                    sx={{ gap: 0.5, p: 1.25, width: { sm: 200 }, flexShrink: 0, overflow: "auto", borderRight: { sm: "1px solid" }, borderColor: { sm: "divider" } }}>
                    {navItem("Todos", filter.kind == "all", () => setFilter({ kind: "all" }))}
                    {navItem("Favoritos", filter.kind == "favorites", () => setFilter({ kind: "favorites" }))}
                    {tags.map((t) => navItem(t, filter.kind == "tag" && filter.tag == t, () => setFilter({ kind: "tag", tag: t })))}
                    {navItem("Lixeira", filter.kind == "trash", () => setFilter({ kind: "trash" }))}
                    {navItem("Importar e exportar", false, () => setDialog("transfer"))}
                    {navItem("Baixar aplicativo", false, () => setDialog("download"))}
                    {admin && navItem("Administração", filter.kind == "admin", () => setFilter({ kind: "admin" }))}
                </Stack>
                <Box component="main" sx={{ flex: 1, minWidth: 0, overflow: "auto", p: 2 }}>
                    {filter.kind == "admin" ? <AdminPanel /> : <>
                    {!!snapshot?.unreadable && (
                        <Alert severity="warning" sx={{ mb: 1.5 }}>
                            {snapshot.unreadable} item(ns) não puderam ser lidos.
                        </Alert>
                    )}
                    {!entries.length && sync.state != "ok" ? (
                        <Alert severity="error" action={<Button onClick={() => void refresh()}>Tentar novamente</Button>}>
                            Não foi possível carregar os autenticadores.
                        </Alert>
                    ) : !active.length && filter.kind != "trash" ? (
                        <Empty onAdd={(source) => setEditor({ source })} onImport={() => setDialog("transfer")} />
                    ) : (
                        <>
                            <Stack direction="row" sx={{ gap: 1, mb: 1.5, justifyContent: "flex-end", flexWrap: "wrap" }}>
                                <Select size="small" value={sort} onChange={(e) => setSort(e.target.value)}
                                    inputProps={{ "aria-label": "Ordenação" }}>
                                    <MenuItem value="alpha">Ordem alfabética</MenuItem>
                                    <MenuItem value="manual">Ordem manual</MenuItem>
                                    <MenuItem value="category">Por categoria</MenuItem>
                                </Select>
                                <ToggleButtonGroup exclusive size="small" value={view}
                                    onChange={(_, v: ViewMode | null) => v && setView(v)}>
                                    <ToggleButton value="grid">Grade</ToggleButton>
                                    <ToggleButton value="list">Lista</ToggleButton>
                                    <ToggleButton value="compact">Compacto</ToggleButton>
                                </ToggleButtonGroup>
                            </Stack>
                            {!visible.length && (
                                <Typography sx={{ textAlign: "center", mt: 6, color: "text.secondary" }}>
                                    Nenhum autenticador encontrado.
                                </Typography>
                            )}
                            {[...groups].map(([group, items]) => (
                                <Box key={group} sx={{ mb: 2 }}>
                                    {group && <Typography sx={{ fontSize: 13, color: "text.secondary", mb: 1 }}>{group}</Typography>}
                                    <Box sx={view == "grid"
                                        ? { display: "grid", gap: 1.5, gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 250px), 1fr))" }
                                        : [panel as object, { overflow: "hidden" }]}>
                                        {items.map(({ entry, index }) => (
                                            <CodeItem key={entry.code.id} code={entry.code} view={view} now={now} hidden={hidden}
                                                actions={actionsFor(entry, index)}
                                                onCopy={(otp) => void copy(otp)}
                                                onToggleFavorite={entry.code.codeDisplay?.trashed ? undefined : () =>
                                                    void change(entry, withDisplay(entry.code.uriString, { pinned: !entry.code.codeDisplay?.pinned }))} />
                                        ))}
                                    </Box>
                                </Box>
                            ))}
                        </>
                    )}
                    </>}
                </Box>
            </Stack>
            {editor && (
                <EditorDialog
                    title={editor.entry ? "Editar autenticador" : "Adicionar autenticador"}
                    initial={editor.entry && codeToDraft(editor.entry.code)}
                    source={editor.source}
                    onClose={() => setEditor(undefined)}
                    onSave={save} />
            )}
            {dialog == "transfer" && (
                <TransferDialog uris={active.map((e) => e.code.uriString)} onImport={importURIs} onClose={() => setDialog(undefined)} />
            )}
            {dialog == "settings" && (
                <SettingsDialog onClose={() => setDialog(undefined)} onLogout={logout} />
            )}
            {dialog == "download" && <DownloadDialog onClose={() => setDialog(undefined)} />}
            <Snackbar open={!!toast} autoHideDuration={4000} onClose={() => setToast(undefined)} message={toast} />
        </Stack>
    );
};

const Empty: React.FC<{ onAdd: (s: EditorSource) => void; onImport: () => void }> = ({ onAdd, onImport }) => (
    <Stack sx={{ alignItems: "center", textAlign: "center", gap: 1, maxWidth: 560, mx: "auto", mt: 4 }}>
        <Box component="img" src="/images/orion-auth.svg" alt="" sx={{ width: 92 }} />
        <Typography sx={{ fontSize: 18, fontWeight: 700 }}>Sua constelação começa aqui</Typography>
        <Typography sx={{ color: "text.secondary" }}>
            Adicione o primeiro autenticador. Os segredos são cifrados neste navegador antes de sincronizar.
        </Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.25, width: "100%", mt: 2 }}>
            {(
                [
                    ["Ler QR com a câmera", () => onAdd("camera")],
                    ["Enviar imagem do QR", () => onAdd("image")],
                    ["Digitar a chave", () => onAdd("manual")],
                    ["Importar arquivo", onImport],
                ] as const
            ).map(([label, run]) => (
                <Button key={label} onClick={run} sx={[plainButton as object, { py: 2, backgroundColor: "background.paper" }]}>
                    {label}
                </Button>
            ))}
        </Box>
    </Stack>
);
