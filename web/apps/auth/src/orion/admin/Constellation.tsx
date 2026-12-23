// As pessoas com acesso, desenhadas como a constelação do Orion Auth: o centro é
// o administrador, cada conta é uma estrela e cada convite uma estrela por acender.
import { Box } from "@mui/material";
import React from "react";

export interface Star {
    key: string;
    label: string;
    state: "admin" | "active" | "suspended" | "invited";
}

const colors = { admin: "#42C8BC", active: "#5988FF", suspended: "#E8A33D", invited: "#91A4C3" };

export const Constellation: React.FC<{ stars: Star[] }> = ({ stars }) => {
    const center = stars.find((s) => s.state == "admin");
    const others = stars.filter((s) => s !== center).slice(0, 14);
    const at = (i: number) => {
        const angle = (i / Math.max(others.length, 1)) * 2 * Math.PI - Math.PI / 2 + 0.35;
        const reach = i % 2 ? 0.68 : 1;
        return { x: 160 + Math.cos(angle) * 140 * reach, y: 90 + Math.sin(angle) * 72 * reach };
    };
    return (
        <Box component="svg" viewBox="0 0 320 180" role="img"
            aria-label={`${stars.length} pessoa(s) na constelação`}
            sx={{ width: "100%", maxWidth: 360, height: "auto" }}>
            {others.map((s, i) => (
                <line key={s.key} x1={160} y1={90} x2={at(i).x} y2={at(i).y} stroke="#91A4C3"
                    strokeOpacity={0.35} strokeDasharray={s.state == "invited" ? "3 4" : undefined} />
            ))}
            {others.map((s, i) => (
                <circle key={s.key} cx={at(i).x} cy={at(i).y} r={6} stroke={colors[s.state]} strokeWidth={2}
                    fill={s.state == "invited" ? "none" : colors[s.state]}>
                    <title>{s.label}</title>
                </circle>
            ))}
            <circle cx={160} cy={90} r={17} fill={colors.admin} fillOpacity={0.18} />
            <circle cx={160} cy={90} r={9} fill={colors.admin}>
                <title>{center?.label}</title>
            </circle>
        </Box>
    );
};
