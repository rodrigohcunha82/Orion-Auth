import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from "@mui/material";
import React, { useEffect, useState } from "react";
import { dialogPaper, panel, plainButton, primaryButton } from "../ui";
import { apkInfo, apkPath } from "./logic";

export const DownloadDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    // null = verificando; undefined = nenhum APK publicado neste servidor.
    const [apk, setApk] = useState<ReturnType<typeof apkInfo> | null>(null);

    useEffect(() => {
        void fetch(apkPath, { method: "HEAD", cache: "no-store" })
            .then((res) => setApk(apkInfo(res)))
            .catch(() => setApk(undefined));
    }, []);

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm" slotProps={dialogPaper}>
            <DialogTitle sx={{ fontWeight: 700 }}>Baixar aplicativo</DialogTitle>
            <DialogContent>
                <Stack sx={{ gap: 1.5 }}>
                    <Box sx={[panel as object, { p: 2 }]}>
                        <Typography sx={{ fontWeight: 700 }}>Android</Typography>
                        <Typography sx={{ color: "text.secondary", fontSize: 14, mb: 1.5 }}>
                            Android 7 ou mais novo. Ao abrir o arquivo, permita instalar apps desconhecidos.
                        </Typography>
                        {apk ? (
                            <Stack direction="row" sx={{ gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
                                <Button component="a" href={apkPath} download sx={primaryButton}>
                                    Baixar para Android
                                </Button>
                                <Typography sx={{ color: "text.secondary", fontSize: 13 }}>{apk.detail}</Typography>
                            </Stack>
                        ) : (
                            <Typography sx={{ color: "text.secondary", fontSize: 14 }}>
                                {apk === null ? "Verificando…" : "O aplicativo ainda não está disponível para download."}
                            </Typography>
                        )}
                    </Box>
                    <Box sx={[panel as object, { p: 2 }]}>
                        <Typography sx={{ fontWeight: 700 }}>iPhone</Typography>
                        <Typography sx={{ color: "text.secondary", fontSize: 14, mb: 1 }}>
                            Ainda não há aplicativo. Você pode criar um atalho para o Orion Auth, que precisa de
                            internet:
                        </Typography>
                        <Box component="ol" sx={{ m: 0, pl: 2.5, fontSize: 14, lineHeight: 1.8 }}>
                            <li>Abra este endereço no Safari.</li>
                            <li>Toque em Compartilhar.</li>
                            <li>Escolha Adicionar à Tela de Início.</li>
                        </Box>
                    </Box>
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button onClick={onClose} sx={plainButton}>Fechar</Button>
            </DialogActions>
        </Dialog>
    );
};
