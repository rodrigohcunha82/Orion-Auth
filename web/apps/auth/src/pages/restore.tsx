import { readBackup, isEncryptedBackup } from "@/orion/backup";
import { CodeItem } from "@/orion/CodeItem";
import { panel, primaryButton, plainButton } from "@/orion/ui";
import { codeFromURIString, type Code } from "@/services/code";
import { Alert, Box, Button, Stack, TextField, Typography } from "@mui/material";
import React, { useEffect, useState } from "react";

/**
 * Restauração de um backup sem servidor e sem login: decifra no navegador e
 * mostra os códigos. Nada é gravado nem enviado.
 */
const Page: React.FC = () => {
    const [file, setFile] = useState<{ name: string; text: string }>();
    const [password, setPassword] = useState("");
    const [codes, setCodes] = useState<Code[]>([]);
    const [error, setError] = useState<string>();
    const [busy, setBusy] = useState(false);
    const [now, setNow] = useState(Date.now());

    useEffect(() => {
        const id = window.setInterval(() => setNow(Date.now()), 500);
        return () => window.clearInterval(id);
    }, []);

    const open = async () => {
        setBusy(true);
        setError(undefined);
        try {
            const uris = await readBackup(file!.text, password);
            setCodes(uris.map((u, i) => codeFromURIString(String(i), u)));
            setPassword("");
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
        }
        setBusy(false);
    };

    return (
        <Stack sx={{ minHeight: "100svh", p: 2, gap: 2, maxWidth: 560, mx: "auto" }}>
            <Stack direction="row" sx={{ gap: 1, alignItems: "center" }}>
                <Box component="img" src="/images/orion-auth.svg" alt="" sx={{ width: 30 }} />
                <Typography sx={{ fontWeight: 700 }}>Orion Auth · Restaurar backup</Typography>
            </Stack>
            <Typography sx={{ color: "text.secondary" }}>
                O arquivo é aberto neste navegador, sem conexão com o servidor. Feche a aba para descartar os códigos.
            </Typography>
            {error && <Alert severity="error">{error}</Alert>}
            <Button component="label" sx={plainButton}>
                {file?.name ?? "Escolher arquivo de backup"}
                <input hidden type="file" accept=".json,.txt"
                    onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void f.text().then((text) => setFile({ name: f.name, text }));
                    }} />
            </Button>
            {file && isEncryptedBackup(file.text) && (
                <TextField type="password" autoComplete="off" label="Senha do backup"
                    value={password} onChange={(e) => setPassword(e.target.value)} />
            )}
            <Button sx={primaryButton} disabled={!file || busy} onClick={() => void open()}>
                {busy ? "Abrindo…" : "Abrir"}
            </Button>
            {!!codes.length && (
                <Box sx={[panel as object, { overflow: "hidden" }]}>
                    {codes.map((code) => (
                        <CodeItem key={code.id} code={code} view="list" now={now} hidden={false} actions={[]}
                            onCopy={(otp) => void navigator.clipboard.writeText(otp)} />
                    ))}
                </Box>
            )}
        </Stack>
    );
};

export default Page;
