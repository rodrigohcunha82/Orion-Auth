// Abertura do cofre: o escudo aparece enquanto os códigos são carregados.
import { Box, Typography } from "@mui/material";
import { useEffect, useState } from "react";
import { SkyCanvas } from "./SkyCanvas";

/** Marcado pelas telas de entrada; vale só enquanto a página não é recarregada. */
let cameFromSignIn = false;
export const markSignIn = () => {
    cameFromSignIn = true;
};

/**
 * Mantém a abertura na tela enquanto `loading`. Logo depois de entrar, fica ao
 * menos 1,2 s, para o escudo não apenas piscar.
 */
export const useVaultOpening = (loading: boolean) => {
    const [holding, setHolding] = useState(cameFromSignIn);
    useEffect(() => {
        if (!holding) return;
        cameFromSignIn = false;
        const timer = setTimeout(() => setHolding(false), 1200);
        return () => clearTimeout(timer);
    }, [holding]);
    return loading || holding;
};

export const VaultOpening: React.FC = () => (
    <Box role="status" sx={{ minHeight: "100svh" }}>
        <SkyCanvas shield />
        <Typography
            sx={{
                position: "fixed",
                insetInline: 0,
                top: "calc(45% + 140px)",
                textAlign: "center",
                color: "#7CE0D3",
            }}
        >
            Abrindo seu cofre…
        </Typography>
    </Box>
);
