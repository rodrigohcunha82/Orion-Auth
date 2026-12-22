import { Box } from "@mui/material";
import React, { useEffect, useState } from "react";
import { resolveIcon, type Catalog, type CatalogIcon } from "../../scripts/icon-catalog-lib.mjs";

let request: Promise<Catalog | undefined> | undefined;

/** Baixa o catálogo uma única vez; sem ele, ficam as iniciais. */
export const useCatalog = () => {
    const [catalog, setCatalog] = useState<Catalog>();
    useEffect(() => {
        request ??= fetch("/icons.json")
            .then((r) => (r.ok ? (r.json() as Promise<Catalog>) : undefined))
            .catch(() => undefined);
        void request.then(setCatalog);
    }, []);
    return catalog;
};

const colors = ["#3A6EA8", "#B0493C", "#3B4A66", "#9A6A1F", "#8A4A2A", "#2E7D68", "#6B4FA8"];

const dataURL = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** Preto ou branco, o que contrastar com a cor da marca. */
const glyphColor = (hex: string) => {
    const [r, g, b] = [0, 2, 4].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#000" : "#fff";
};

export const Glyph: React.FC<{ icon: CatalogIcon; size: number }> = ({ icon, size }) => {
    const frame = {
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: `${size / 3.6}px`,
        display: "grid",
        placeItems: "center",
        overflow: "hidden",
    };
    const url = dataURL(icon.svg);
    if (icon.fill || !icon.hex) {
        const art = size * (icon.fill ? 1 : 0.7);
        return (
            <Box aria-hidden sx={{ ...frame, backgroundColor: "#fff" }}>
                <img alt="" src={url} style={{ width: art, height: art, objectFit: "contain" }} />
            </Box>
        );
    }
    const mask = `url("${url}") center / contain no-repeat`;
    return (
        <Box aria-hidden sx={{ ...frame, backgroundColor: `#${icon.hex}` }}>
            <span
                style={{
                    width: size * 0.62,
                    height: size * 0.62,
                    backgroundColor: glyphColor(icon.hex),
                    mask,
                    WebkitMask: mask,
                }}
            />
        </Box>
    );
};

interface Props {
    name: string;
    size: number;
    iconSrc?: string;
    iconID?: string;
}

/**
 * Ícone do serviço, com as mesmas escolhas do Android: imagem própria, ícone
 * escolhido à mão ou reconhecido pelo nome; sem correspondência, a inicial.
 */
export const ServiceIcon: React.FC<Props> = ({ name, size, iconSrc, iconID }) => {
    const catalog = useCatalog();
    if (iconSrc == "orionImage" && iconID && /^[A-Za-z0-9_=-]+$/.test(iconID))
        return (
            <Box
                component="img"
                alt=""
                src={`data:image/png;base64,${iconID.replaceAll("-", "+").replaceAll("_", "/")}`}
                sx={{ width: size, height: size, flexShrink: 0, borderRadius: `${size / 3.6}px` }}
            />
        );
    const icon = catalog && resolveIcon(catalog, (iconSrc && iconID) || name);
    if (icon) return <Glyph icon={icon} size={size} />;

    let hash = 0;
    for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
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
