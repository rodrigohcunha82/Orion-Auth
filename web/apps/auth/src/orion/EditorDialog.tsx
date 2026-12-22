import { codeFromURIString } from "@/services/code";
import {
    Accordion,
    AccordionDetails,
    AccordionSummary,
    Alert,
    Box,
    Button,
    Checkbox,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    MenuItem,
    Stack,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
} from "@mui/material";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { IconPicker } from "./IconPicker";
import { codeToDraft, draftError, emptyDraft, type CodeDraft } from "./otp";
import { decodeQR, decodeQRFile } from "./qr";
import { dialogPaper, plainButton, primaryButton } from "./ui";

export type EditorSource = "manual" | "camera" | "image";

interface Props {
    title: string;
    initial: CodeDraft | undefined;
    source: EditorSource;
    onClose: () => void;
    onSave: (draft: CodeDraft) => Promise<void>;
}

const draftFromQR = (text: string): CodeDraft => {
    if (!text.startsWith("otpauth://"))
        throw new Error("Este QR Code não contém um autenticador (otpauth).");
    return { ...emptyDraft(), ...codeToDraft(codeFromURIString("novo", text)) };
};

export const EditorDialog: React.FC<Props> = ({ title, initial, source, onClose, onSave }) => {
    const [mode, setMode] = useState<EditorSource>(source);
    const [draft, setDraft] = useState(initial ?? emptyDraft());
    const [tags, setTags] = useState((initial?.tags ?? []).join(", "));
    const [error, setError] = useState<string>();
    const [saving, setSaving] = useState(false);
    const [reveal, setReveal] = useState(false);

    const set = <K extends keyof CodeDraft>(k: K, v: CodeDraft[K]) =>
        setDraft((d) => ({ ...d, [k]: v }));

    const accept = useCallback((text: string) => {
        try {
            const d = draftFromQR(text);
            setDraft(d);
            setTags(d.tags.join(", "));
            setError(undefined);
            setMode("manual");
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
        }
    }, []);

    const onFile = async (file: File | undefined) => {
        if (!file) return;
        try {
            const text = await decodeQRFile(file);
            if (text) accept(text);
            else setError("Nenhum QR Code foi encontrado na imagem.");
        } catch {
            setError("Não foi possível ler a imagem.");
        }
    };

    const save = async () => {
        const next = {
            ...draft,
            tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        };
        const invalid = draftError(next);
        if (invalid) {
            setError(invalid);
            return;
        }
        setSaving(true);
        try {
            await onSave(next);
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
            setSaving(false);
        }
    };

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="xs" slotProps={dialogPaper}>
            <DialogTitle>{title}</DialogTitle>
            <DialogContent>
                <Stack sx={{ gap: 1.5, pt: 0.5 }}>
                    {!initial && (
                        <ToggleButtonGroup
                            exclusive
                            fullWidth
                            size="small"
                            value={mode}
                            onChange={(_, v: EditorSource | null) => v && setMode(v)}
                        >
                            <ToggleButton value="manual">Manual</ToggleButton>
                            <ToggleButton value="camera">Câmera</ToggleButton>
                            <ToggleButton value="image">Imagem</ToggleButton>
                        </ToggleButtonGroup>
                    )}
                    {error && <Alert severity="error">{error}</Alert>}
                    {mode == "camera" && <Camera onText={accept} onError={setError} />}
                    {mode == "image" && (
                        <Button component="label" sx={plainButton}>
                            Escolher imagem do QR Code
                            <input
                                hidden
                                type="file"
                                accept="image/*"
                                onChange={(e) => void onFile(e.target.files?.[0])}
                            />
                        </Button>
                    )}
                    {mode == "manual" && (
                        <>
                            <TextField label="Serviço" value={draft.issuer} onChange={(e) => set("issuer", e.target.value)} />
                            <IconPicker name={draft.issuer} iconSrc={draft.iconSrc} iconID={draft.iconID}
                                onChange={(iconSrc, iconID) => setDraft((d) => ({ ...d, iconSrc, iconID }))} />
                            <TextField label="Conta" value={draft.account} onChange={(e) => set("account", e.target.value)} />
                            <TextField
                                label="Chave secreta"
                                type={reveal ? "text" : "password"}
                                autoComplete="off"
                                value={draft.secret}
                                onChange={(e) => set("secret", e.target.value)}
                            />
                            <FormControlLabel
                                control={<Checkbox checked={reveal} onChange={(e) => setReveal(e.target.checked)} />}
                                label="Mostrar a chave"
                            />
                            <TextField label="Categorias (separadas por vírgula)" value={tags} onChange={(e) => setTags(e.target.value)} />
                            <TextField label="Anotação" value={draft.note} onChange={(e) => set("note", e.target.value)} />
                            <FormControlLabel
                                control={<Checkbox checked={draft.pinned} onChange={(e) => set("pinned", e.target.checked)} />}
                                label="Favorito"
                            />
                            <Accordion disableGutters elevation={0} sx={{ background: "transparent" }}>
                                <AccordionSummary>Parâmetros avançados ▾</AccordionSummary>
                                <AccordionDetails>
                                    <Stack direction="row" sx={{ gap: 1 }}>
                                        <TextField select fullWidth label="Algoritmo" value={draft.algorithm}
                                            onChange={(e) => set("algorithm", e.target.value as CodeDraft["algorithm"])}>
                                            <MenuItem value="sha1">SHA1</MenuItem>
                                            <MenuItem value="sha256">SHA256</MenuItem>
                                            <MenuItem value="sha512">SHA512</MenuItem>
                                        </TextField>
                                        <TextField fullWidth type="number" label="Dígitos" value={draft.digits}
                                            onChange={(e) => set("digits", Number(e.target.value))} />
                                        <TextField fullWidth type="number" label="Período (s)" value={draft.period}
                                            onChange={(e) => set("period", Number(e.target.value))} />
                                    </Stack>
                                </AccordionDetails>
                            </Accordion>
                        </>
                    )}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button sx={plainButton} onClick={onClose}>Cancelar</Button>
                <Button sx={primaryButton} disabled={saving || mode != "manual"} onClick={() => void save()}>
                    {saving ? "Salvando…" : "Salvar"}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

const Camera: React.FC<{ onText: (t: string) => void; onError: (m: string) => void }> = ({
    onText,
    onError,
}) => {
    const video = useRef<HTMLVideoElement>(null);

    useEffect(() => {
        let stream: MediaStream | undefined;
        let timer: number | undefined;
        const abort = new AbortController();
        const isStopped = () => abort.signal.aborted;
        const stop = () => {
            abort.abort();
            window.clearInterval(timer);
            stream?.getTracks().forEach((t) => t.stop());
        };
        void (async () => {
            try {
                const s = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: "environment" },
                });
                stream = s;
                // A tela pode ter sido fechada durante o pedido de permissão.
                if (isStopped()) {
                    stop();
                    return;
                }
                const el = video.current!;
                el.srcObject = s;
                await el.play();
                timer = window.setInterval(() => {
                    if (!el.videoWidth) return;
                    const text = decodeQR(el, el.videoWidth, el.videoHeight);
                    if (text) {
                        stop();
                        onText(text);
                    }
                }, 250);
            } catch {
                onError("Não foi possível usar a câmera. Verifique a permissão do navegador.");
            }
        })();
        return stop;
    }, [onText, onError]);

    return (
        <Box component="video" ref={video} muted playsInline sx={{ width: "100%", borderRadius: "12px", background: "#000" }} />
    );
};
