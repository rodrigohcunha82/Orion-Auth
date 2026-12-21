import { createTheme } from "@mui/material/styles";
import { authTheme } from "ente-base/components/utils/theme";
import i18n from "i18next";
import ptBR from "./pt-BR.json";

/**
 * Orion Auth overlay: dark-only theme with the Orion accent, and pt-BR
 * strings that upstream has not translated (or that mention Ente).
 * Upstream code and locale files stay untouched.
 */

const accent = { main: "#5B8CFF", dark: "#3F6FE6", light: "#7CA3FF" };

export const orionTheme = createTheme(authTheme, {
    defaultColorScheme: "dark",
    colorSchemes: {
        dark: {
            palette: {
                accent: { ...accent, contrastText: "#0B1020" },
                background: { default: "#0B1020", paper: "#121A33" },
            },
        },
    },
});

// i18next fires "loaded" once the locale bundle was fetched, before init
// resolves, so no string is ever rendered without the overlay.
i18n.on("loaded", () => {
    i18n.addResourceBundle("pt-BR", "translation", ptBR, true, true);
});
