import type { SxProps, Theme } from "@mui/material";

export const mono = "'JetBrains Mono Variable', 'JetBrains Mono', monospace";

export const panel: SxProps<Theme> = {
    backgroundColor: "background.paper",
    border: "1px solid",
    borderColor: "divider",
    borderRadius: "14px",
};

export const primaryButton: SxProps<Theme> = {
    textTransform: "none",
    fontWeight: 600,
    borderRadius: "10px",
    backgroundColor: "accent.main",
    color: "accent.contrastText",
    "&:hover": { backgroundColor: "accent.dark" },
};

export const plainButton: SxProps<Theme> = {
    textTransform: "none",
    fontWeight: 600,
    borderRadius: "10px",
    border: "1px solid",
    borderColor: "divider",
    color: "text.primary",
    backgroundColor: "transparent",
    "&:hover": { backgroundColor: "action.hover" },
};

export const dialogPaper = {
    paper: {
        sx: {
            backgroundImage: "none",
            backgroundColor: "background.paper",
            borderRadius: "16px",
        },
    },
};
