import { generateOTPs, type Code } from "@/services/code";
import { prettyFormatCode } from "@/utils/format";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import StarIcon from "@mui/icons-material/Star";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import {
    Box,
    Button,
    IconButton,
    Menu,
    MenuItem,
    Stack,
    Typography,
} from "@mui/material";
import React, { useState } from "react";
import { rawDisplay, tagsOf } from "./otp";
import { mono, panel, plainButton } from "./ui";

export type ViewMode = "grid" | "list" | "compact";

export interface CodeAction {
    label: string;
    run: () => void;
    danger?: boolean;
}

interface Props {
    code: Code;
    view: ViewMode;
    now: number;
    hidden: boolean;
    actions: CodeAction[];
    onCopy: (otp: string) => void;
    onToggleFavorite?: () => void;
}

const colors = ["#3A6EA8", "#B0493C", "#3B4A66", "#9A6A1F", "#8A4A2A", "#2E7D68", "#6B4FA8"];

export const Avatar: React.FC<{ name: string; size: number; image?: string }> = ({
    name,
    size,
    image,
}) => {
    let hash = 0;
    for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
    // Imagem própria gravada pelo Android (PNG em base64 URL).
    if (image && /^[A-Za-z0-9_=-]+$/.test(image))
        return (
            <Box
                component="img"
                alt=""
                src={`data:image/png;base64,${image.replaceAll("-", "+").replaceAll("_", "/")}`}
                sx={{ width: size, height: size, flexShrink: 0, borderRadius: `${size / 3.6}px` }}
            />
        );
    return (
        <Box
            aria-hidden
            sx={{
                width: size,
                height: size,
                flexShrink: 0,
                borderRadius: `${size / 3.6}px`,
                display: "grid",
                placeItems: "center",
                backgroundColor: colors[Math.abs(hash) % colors.length],
                color: "#fff",
                fontWeight: 700,
                fontSize: size * 0.42,
            }}
        >
            {(name.trim()[0] ?? "?").toUpperCase()}
        </Box>
    );
};

const Ring: React.FC<{ code: Code; now: number; size: number }> = ({ code, now, size }) => {
    if (code.type == "hotp") return null;
    const period = code.period * 1000;
    const left = period - (now % period);
    const seconds = Math.ceil(left / 1000);
    return (
        <Box
            role="timer"
            aria-label={`${seconds} segundos restantes`}
            sx={(theme) => ({
                width: size,
                height: size,
                flexShrink: 0,
                borderRadius: "50%",
                display: "grid",
                placeItems: "center",
                background: `conic-gradient(${seconds <= 5 ? "#E8A33D" : "#42C8BC"} ${(left / period) * 100}%, ${theme.vars.palette.divider} 0)`,
            })}
        >
            <Box
                sx={{
                    width: size - 8,
                    height: size - 8,
                    borderRadius: "50%",
                    backgroundColor: "background.paper",
                    display: "grid",
                    placeItems: "center",
                    fontSize: 11,
                    fontWeight: 700,
                }}
            >
                {seconds}
            </Box>
        </Box>
    );
};

export const CodeItem: React.FC<Props> = ({
    code,
    view,
    now,
    hidden,
    actions,
    onCopy,
    onToggleFavorite,
}) => {
    const [anchor, setAnchor] = useState<HTMLElement>();
    let otp: string;
    try {
        // `now` já inclui a diferença para o relógio do servidor.
        otp = generateOTPs(code, now - Date.now())[0];
    } catch {
        otp = "";
    }
    const shown = !otp
        ? "inválido"
        : hidden
          ? "••• •••"
          : prettyFormatCode(otp);
    const name = code.issuer.trim() || "Sem nome";
    const favorite = !!code.codeDisplay?.pinned;

    const display = rawDisplay(code.uriString);

    const identity = (
        <>
            <Avatar name={name} size={view == "compact" ? 26 : 36}
                image={display.iconSrc == "orionImage" && typeof display.iconID == "string" ? display.iconID : undefined} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontWeight: 600, fontSize: 14 }}>
                    {name}
                </Typography>
                {view != "compact" && (
                    <Typography noWrap sx={{ fontSize: 12, color: "text.secondary" }}>
                        {code.account}
                    </Typography>
                )}
            </Box>
        </>
    );
    const value = (fontSize: number) => (
        <Typography
            component="button"
            onClick={() => otp && onCopy(otp)}
            aria-label={`Copiar código de ${name}`}
            sx={{
                fontFamily: mono,
                fontSize,
                letterSpacing: "0.04em",
                whiteSpace: "nowrap",
                background: "none",
                border: 0,
                p: 0,
                cursor: "pointer",
                color: "text.primary",
            }}
        >
            {shown}
        </Typography>
    );
    const star = onToggleFavorite && (
        <IconButton
            size="small"
            aria-label={favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"}
            onClick={onToggleFavorite}
            sx={{ color: favorite ? "#42C8BC" : "text.secondary" }}
        >
            {favorite ? <StarIcon fontSize="small" /> : <StarBorderIcon fontSize="small" />}
        </IconButton>
    );
    const menu = (
        <>
            <IconButton
                size="small"
                aria-label={`Opções de ${name}`}
                onClick={(e) => setAnchor(e.currentTarget)}
                sx={{ color: "text.secondary" }}
            >
                <MoreVertIcon fontSize="small" />
            </IconButton>
            <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(undefined)}>
                {actions.map((a) => (
                    <MenuItem
                        key={a.label}
                        onClick={() => {
                            setAnchor(undefined);
                            a.run();
                        }}
                        sx={{ fontSize: 14, ...(a.danger && { color: "critical.main" }) }}
                    >
                        {a.label}
                    </MenuItem>
                ))}
            </Menu>
        </>
    );

    if (view != "grid") {
        const compact = view == "compact";
        return (
            <Stack
                direction="row"
                sx={{
                    alignItems: "center",
                    gap: 1.25,
                    px: 1.5,
                    py: compact ? 0.25 : 1,
                    borderBottom: "1px solid",
                    borderColor: "divider",
                }}
            >
                {identity}
                {value(compact ? 17 : 22)}
                <Ring code={code} now={now} size={compact ? 24 : 30} />
                {star}
                {menu}
            </Stack>
        );
    }

    return (
        <Box component="article" sx={[panel as object, { p: 1.75 }]}>
            <Stack direction="row" sx={{ alignItems: "center", gap: 1.25 }}>
                {identity}
                {star}
                {menu}
            </Stack>
            <Stack
                direction="row"
                sx={{ alignItems: "center", justifyContent: "space-between", my: 1.5 }}
            >
                {value(code.length > 6 ? 26 : 32)}
                <Ring code={code} now={now} size={34} />
            </Stack>
            <Stack direction="row" sx={{ alignItems: "center", gap: 0.75 }}>
                <Stack direction="row" sx={{ flex: 1, gap: 0.5, overflow: "hidden" }}>
                    {tagsOf(code).map((t) => (
                        <Box
                            key={t}
                            sx={{
                                fontSize: 11,
                                px: 1,
                                py: 0.25,
                                borderRadius: 99,
                                border: "1px solid",
                                borderColor: "divider",
                                color: "text.secondary",
                                whiteSpace: "nowrap",
                            }}
                        >
                            {t}
                        </Box>
                    ))}
                </Stack>
                <Button size="small" sx={plainButton} disabled={!otp} onClick={() => onCopy(otp)}>
                    Copiar
                </Button>
            </Stack>
        </Box>
    );
};
