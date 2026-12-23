import { SkyCanvas } from "@/orion/sky/SkyCanvas";
import { stepForPath } from "@/orion/sky/logic";
import { markSignIn } from "@/orion/sky/VaultOpening";
import { Box, GlobalStyles, Typography } from "@mui/material";
import {
    createAuthColorVariables,
    type AuthPresentationConfig,
} from "ente-accounts/components/auth/styles";
import { useRouter } from "next/router";
import type React from "react";
import { useEffect } from "react";

interface AuthShellProps extends React.PropsWithChildren {
    contentWidth?: 400 | 420;
    viewportHeight?: string;
}

const authenticatorAuthTheme: AuthPresentationConfig = {
    // ORION PATCH: Orion accent palette (upstream: purple #9610d6).
    primary: "#3F6BE0",
    primaryHover: "#3459C0",
    primaryActive: "#2A479A",
    focus: "#5B8CFF",
    focusDark: "#7CE0D3",
    link: "#000",
    linkDark: "#fff",
    termsLink: "#000",
    termsLinkDark: "#fff",
    passwordMessage: "#666",
    passwordMessageDark: "#999",
    textDisabledDark: "#808080",
    darkContentBackground: "#162338",
    mobileBrandHeight: 196,
    illustrationHeights: { desktop: 245, tablet: 185, mobile: 137, wide: 278 },
};

/**
 * Moldura das telas de entrada: o céu na tela inteira e o formulário num cartão
 * no centro. O céu é sempre noturno, então o conteúdo usa o tema escuro.
 */
export function AuthShell({
    children,
    contentWidth = 400,
    viewportHeight = "100svh",
}: AuthShellProps): React.JSX.Element {
    const { pathname } = useRouter();
    const step = stepForPath(pathname);

    useEffect(() => {
        if (step !== undefined) markSignIn();
    }, [step]);

    return (
        <Box
            component="main"
            className="dark"
            sx={{
                minHeight: viewportHeight,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                boxSizing: "border-box",
                color: "#F1F5F9",
                px: 2,
                pt: "104px",
                pb: 3,
                // O endereço do servidor não aparece nas telas de entrada.
                "& [data-server-host]": { display: "none" },
            }}
        >
            <GlobalStyles
                styles={createAuthColorVariables(authenticatorAuthTheme)}
            />
            <SkyCanvas step={step} />
            <Typography
                sx={{
                    position: "absolute",
                    top: 16,
                    left: 20,
                    fontWeight: 700,
                }}
            >
                Orion Auth
            </Typography>
            <Box
                sx={{
                    position: "relative",
                    width: "100%",
                    maxWidth: contentWidth + 64,
                    my: "auto",
                    p: { xs: 3, sm: 4 },
                    display: "flex",
                    flexDirection: "column",
                    gap: "24px",
                    boxSizing: "border-box",
                    borderRadius: "20px",
                    border: "1px solid #293C58",
                    backgroundColor: "var(--auth-ui-content-background)",
                }}
            >
                {children}
            </Box>
        </Box>
    );
}
