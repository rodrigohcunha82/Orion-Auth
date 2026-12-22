import { Autocomplete, Box, Button, Stack, TextField } from "@mui/material";
import React from "react";
import { ServiceIcon, Glyph, useCatalog } from "./ServiceIcon";
import { plainButton } from "./ui";

const size = 96;

/** Reduz a imagem a um PNG pequeno, guardado no próprio item cifrado. */
const encodeOwnIcon = async (file: File) => {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, size, size);
    bitmap.close();
    return canvas.toDataURL("image/png").split(",")[1]!.replaceAll("+", "-").replaceAll("/", "_");
};

interface Props {
    name: string;
    iconSrc: string;
    iconID: string;
    onChange: (iconSrc: string, iconID: string) => void;
}

export const IconPicker: React.FC<Props> = ({ name, iconSrc, iconID, onChange }) => {
    const catalog = useCatalog();
    const options = catalog?.icons ?? [];
    const selected =
        iconSrc != "orionImage" && iconID
            ? (options[catalog?.lookup[iconID] ?? -1] ?? null)
            : null;

    return (
        <Stack sx={{ gap: 1 }}>
            <Stack direction="row" sx={{ gap: 1.5, alignItems: "center" }}>
                <ServiceIcon name={name || "?"} size={44} iconSrc={iconSrc} iconID={iconID} />
                <Autocomplete
                    sx={{ flex: 1 }}
                    options={options}
                    value={selected}
                    getOptionLabel={(o) => o.title}
                    isOptionEqualToValue={(a, b) => a === b}
                    filterOptions={(all, { inputValue }) => {
                        const q = inputValue.replaceAll(" ", "").toLowerCase();
                        return all.filter((o) => o.title.includes(q)).slice(0, 50);
                    }}
                    onChange={(_, o) => onChange(o ? o.source : "ente", o?.title ?? "")}
                    renderOption={({ key: _, ...props }, o) => (
                        <Box component="li" key={`${o.source}-${o.title}`} {...props} sx={{ gap: 1 }}>
                            <Glyph icon={o} size={24} />
                            {o.title}
                        </Box>
                    )}
                    renderInput={(params) => <TextField {...params} label="Ícone (automático pelo nome)" />}
                />
            </Stack>
            <Button component="label" sx={plainButton}>
                Usar uma imagem minha
                <input
                    hidden
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void encodeOwnIcon(f).then((id) => onChange("orionImage", id));
                    }}
                />
            </Button>
        </Stack>
    );
};
