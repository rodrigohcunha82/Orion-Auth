import {
    Alert,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import React, { useState } from "react";
import { encryptBackup, isEncryptedBackup, minBackupPassword, readBackup } from "./backup";
import { isLastPassCsv, lastPassURIs } from "./lastpass";
import { dialogPaper, plainButton, primaryButton } from "./ui";

interface Props {
    uris: string[];
    onImport: (uris: string[]) => Promise<string>;
    onClose: () => void;
}

export const TransferDialog: React.FC<Props> = ({ uris, onImport, onClose }) => {
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [file, setFile] = useState<{ name: string; text: string }>();
    const [importPassword, setImportPassword] = useState("");
    const [message, setMessage] = useState<{ ok: boolean; text: string }>();
    const [busy, setBusy] = useState(false);

    const run = async (work: () => Promise<string>) => {
        setBusy(true);
        setMessage(undefined);
        try {
            setMessage({ ok: true, text: await work() });
        } catch (e) {
            setMessage({ ok: false, text: e instanceof Error ? e.message : String(e) });
        }
        setBusy(false);
    };

    const importFile = async (text: string) => {
        if (isLastPassCsv(text)) {
            const { uris: found, invalid } = lastPassURIs(text);
            if (!found.length)
                throw new Error(
                    "Este arquivo do LastPass não tem nenhum código 2FA (coluna totp vazia). " +
                        "Os códigos ficam no LastPass Authenticator: exporte por lá e importe o arquivo no aplicativo Android.",
                );
            const result = await onImport(found);
            return `${result}${invalid ? ` ${invalid} com chave inválida foram ignorados.` : ""} Apague o CSV: ele contém suas senhas.`;
        }
        const found = await readBackup(text, importPassword);
        if (!found.length)
            throw new Error("Nenhum código foi reconhecido neste arquivo.");
        return onImport(found);
    };

    const exportFile = () =>
        run(async () => {
            if (password != confirm) throw new Error("As senhas não conferem.");
            const content = await encryptBackup(uris, password);
            const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
            const a = document.createElement("a");
            a.href = url;
            a.download = `orion-auth-backup-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            URL.revokeObjectURL(url);
            return `Backup com ${uris.length} autenticadores gerado. Sem a senha, ele não pode ser aberto.`;
        });

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="xs" slotProps={dialogPaper}>
            <DialogTitle>Importar e exportar</DialogTitle>
            <DialogContent>
                <Stack sx={{ gap: 1.5, pt: 0.5 }}>
                    {message && <Alert severity={message.ok ? "success" : "error"}>{message.text}</Alert>}
                    <Typography sx={{ fontWeight: 600 }}>Exportar backup criptografado</Typography>
                    <TextField type="password" autoComplete="new-password" label={`Senha do backup (mín. ${minBackupPassword})`}
                        value={password} onChange={(e) => setPassword(e.target.value)} />
                    <TextField type="password" autoComplete="new-password" label="Repita a senha"
                        value={confirm} onChange={(e) => setConfirm(e.target.value)} />
                    <Button sx={primaryButton} disabled={busy || !uris.length} onClick={() => void exportFile()}>
                        {busy ? "Aguarde…" : "Exportar"}
                    </Button>
                    <Typography sx={{ fontWeight: 600, mt: 2 }}>Importar</Typography>
                    <Button component="label" sx={plainButton}>
                        {file?.name ?? "Escolher arquivo"}
                        <input hidden type="file" accept=".json,.txt,.csv"
                            onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void f.text().then((text) => setFile({ name: f.name, text }));
                            }} />
                    </Button>
                    {file && isEncryptedBackup(file.text) && (
                        <TextField type="password" autoComplete="off" label="Senha do backup"
                            value={importPassword} onChange={(e) => setImportPassword(e.target.value)} />
                    )}
                    <Button sx={primaryButton} disabled={busy || !file}
                        onClick={() => void run(() => importFile(file!.text))}>
                        {busy ? "Aguarde…" : "Importar"}
                    </Button>
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button sx={plainButton} onClick={onClose}>Fechar</Button>
            </DialogActions>
        </Dialog>
    );
};
