import { createTheme } from "@mui/material/styles";
import { authTheme } from "ente-base/components/utils/theme";
import i18n from "i18next";
import ptBR from "./pt-BR.json";

/**
 * Orion Auth overlay: paleta própria (temas claro e escuro), Inter como fonte e
 * textos em pt-BR que o projeto original não traduz (ou que citam o Ente).
 */
export const orionTheme = createTheme(authTheme, {
    typography: { fontFamily: "'Inter Variable', system-ui, sans-serif" },
    colorSchemes: {
        dark: {
            palette: {
                accent: { main: "#5988FF", dark: "#7CA0FF", light: "#7CA0FF", contrastText: "#0B1220" },
                background: { default: "#0B1220", paper: "#162338" },
                text: { primary: "#F1F5F9", secondary: "#91A4C3" },
                divider: "#293C58",
            },
        },
        light: {
            palette: {
                accent: { main: "#2F5FD0", dark: "#244CAB", light: "#5988FF", contrastText: "#FFFFFF" },
                background: { default: "#F4F7FB", paper: "#FFFFFF" },
                text: { primary: "#0B1220", secondary: "#52627F" },
                divider: "#D5DEEC",
            },
        },
    },
});

// i18next fires "loaded" once the locale bundle was fetched, before init
// resolves, so no string is ever rendered without the overlay.
i18n.on("loaded", () => {
    i18n.addResourceBundle("pt-BR", "translation", ptBR, true, true);
});
