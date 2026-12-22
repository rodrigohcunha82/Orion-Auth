// Mesmas regras de rust/crates/auth/src/icons/catalog.rs.
export const providerKey = (raw) => raw.replaceAll(" ", "").toLowerCase();

const accents = { á: "a", à: "a", â: "a", ä: "a", ã: "a", é: "e", è: "e", ê: "e", ë: "e",
    í: "i", ì: "i", î: "i", ï: "i", ó: "o", ò: "o", ô: "o", ö: "o", ú: "u", ù: "u",
    û: "u", ü: "u", ç: "c", ñ: "n", ř: "r", š: "s", ż: "z",
    ".": "dot", "&": "and", "+": "plus" };

export const simpleStem = (key) =>
    [...key].map((c) => accents[c] ?? ("-:'/!_°".includes(c) ? "" : c)).join("").trim();

export const buildCatalog = (simple, custom, readSVG) => {
    const icons = [];
    const lookup = {};
    const seen = new Map();
    const add = (source, title, stem, hex, fill) => {
        const id = `${source}/${stem}/${hex ?? ""}/${fill}`;
        if (seen.has(id)) return seen.get(id);
        const svg = readSVG(source, stem);
        if (!svg) return undefined;
        const index = icons.push({ title, source, hex, fill, svg }) - 1;
        seen.set(id, index);
        return index;
    };
    const valid = (hex) => (/^[0-9a-fA-F]{6}$/.test(hex ?? "") ? hex : undefined);
    for (const item of simple) {
        const key = providerKey(item.title);
        const i = add("simpleIcon", key, item.slug ?? simpleStem(key), valid(item.hex), false);
        if (i !== undefined) lookup[key] = i;
    }
    // Os ícones próprios têm prioridade sobre os do Simple Icons.
    for (const item of custom) {
        const key = providerKey(item.title);
        const i = add("customIcon", key, item.slug ?? key, valid(item.hex), !!item.fill);
        if (i === undefined) continue;
        for (const name of [key, ...(item.altNames ?? []).map(providerKey)]) lookup[name] = i;
    }
    return { icons, lookup };
};

export const resolveIcon = (catalog, provider) => {
    const key = providerKey(provider);
    if (!key) return undefined;
    for (const k of [key, key.split("(")[0], key.split(".")[0]]) {
        if (Object.hasOwn(catalog.lookup, k)) return catalog.icons[catalog.lookup[k]];
    }
    return undefined;
};
