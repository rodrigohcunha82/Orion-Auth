import { createTheme } from "@mui/material/styles";
import { authTheme } from "ente-base/components/utils/theme";
import i18n from "i18next";
import ptBR from "./pt-BR.json";

type Palette = Record<string, unknown>;

/** Troca só as cores da marca, mantendo o restante da paleta original. */
const scheme = (mode: "light" | "dark", colors: Palette) => ({
    palette: {
        ...(authTheme.colorSchemes[mode]!.palette as unknown as Palette),
        ...colors,
    },
});

const palette = (c: {
    bg: string;
    panel: string;
    line: string;
    text: string;
    muted: string;
    blue: string;
    blueDark: string;
    onBlue: string;
}) => ({
    accent: { main: c.blue, dark: c.blueDark, light: c.blueDark, contrastText: c.onBlue },
    background: {
        default: c.bg,
        paper: c.panel,
        paper2: c.panel,
        elevatedPaper: c.panel,
        searchInput: c.panel,
    },
    text: { primary: c.text, secondary: c.muted, disabled: c.muted, base: c.text, muted: c.muted, faint: c.muted },
    divider: c.line,
});

/**
 * Orion Auth overlay: paleta própria (temas claro e escuro), Inter como fonte e
 * textos em pt-BR que o projeto original não traduz (ou que citam o Ente).
 */
export const orionTheme = createTheme({
    cssVariables: { colorSchemeSelector: "class" },
    colorSchemes: {
        dark: scheme("dark", palette({
            bg: "#0B1220", panel: "#162338", line: "#293C58", text: "#F1F5F9",
            muted: "#91A4C3", blue: "#5988FF", blueDark: "#7CA0FF", onBlue: "#0B1220",
        })),
        light: scheme("light", palette({
            bg: "#F4F7FB", panel: "#FFFFFF", line: "#D5DEEC", text: "#0B1220",
            muted: "#52627F", blue: "#2F5FD0", blueDark: "#244CAB", onBlue: "#FFFFFF",
        })),
    },
    typography: {
        ...(authTheme.typography as object),
        fontFamily: "'Inter Variable', system-ui, sans-serif",
    },
    components: authTheme.components,
    shape: authTheme.shape,
    transitions: { duration: { leavingScreen: 300 } },
});

// i18next fires "loaded" once the locale bundle was fetched, before init
// resolves, so no string is ever rendered without the overlay.
i18n.on("loaded", () => {
    i18n.addResourceBundle("pt-BR", "translation", ptBR, true, true);
});
