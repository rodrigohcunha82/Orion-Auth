/**
 * Funções puras sobre URIs otpauth, no mesmo formato que o aplicativo Android
 * grava. Nada aqui acessa a rede: QR Codes e chaves ficam no navegador.
 */
import type { Code } from "@/services/code";

export type Algorithm = "sha1" | "sha256" | "sha512";

export interface CodeDraft {
    type: Code["type"];
    issuer: string;
    account: string;
    secret: string;
    algorithm: Algorithm;
    digits: number;
    period: number;
    counter?: number;
    tags: string[];
    note: string;
    pinned: boolean;
    /** Como no Android: "ente" e vazio significam ícone automático. */
    iconSrc: string;
    iconID: string;
}

export const emptyDraft = (): CodeDraft => ({
    type: "totp",
    issuer: "",
    account: "",
    secret: "",
    algorithm: "sha1",
    digits: 6,
    period: 30,
    tags: [],
    note: "",
    pinned: false,
    iconSrc: "ente",
    iconID: "",
});

export const normalizeSecret = (s: string) =>
    s.replace(/[\s-]/g, "").replace(/=+$/, "").toUpperCase();

export const draftError = (d: CodeDraft): string | undefined => {
    if (!d.issuer.trim()) return "Informe o nome do serviço.";
    const secret = normalizeSecret(d.secret);
    if (!secret) return "Informe a chave secreta.";
    if (!/^[A-Z2-7]+$/.test(secret) || secret.length < 8)
        return "A chave secreta deve usar o formato Base32 (A-Z e 2-7), com 8 caracteres ou mais.";
    const [min, max] = d.type == "steam" ? [5, 5] : [6, 8];
    if (!Number.isInteger(d.digits) || d.digits < min || d.digits > max)
        return `A quantidade de dígitos deve ficar entre ${min} e ${max}.`;
    if (!Number.isInteger(d.period) || d.period < 5 || d.period > 300)
        return "O período deve ficar entre 5 e 300 segundos.";
    return undefined;
};

/** O `codeDisplay` bruto, preservando campos que a Web não edita. */
export const rawDisplay = (uriString: string): Record<string, unknown> => {
    try {
        const s = new URL(uriString.replaceAll("#", "%23")).searchParams.get(
            "codeDisplay",
        );
        const v: unknown = s ? JSON.parse(s) : {};
        return v && typeof v == "object" ? (v as Record<string, unknown>) : {};
    } catch {
        return {};
    }
};

export const tagsOf = (code: Code): string[] => {
    const tags = rawDisplay(code.uriString).tags;
    return Array.isArray(tags)
        ? tags.filter((t): t is string => typeof t == "string")
        : [];
};

export const positionOf = (code: Code): number => {
    const p = rawDisplay(code.uriString).position;
    return typeof p == "number" ? p : 0;
};

const otherParams = (uriString: string) => {
    try {
        return [
            ...new URL(uriString.replaceAll("#", "%23")).searchParams.entries(),
        ];
    } catch {
        return [];
    }
};

const enc = encodeURIComponent;

/**
 * Monta a URI. Ao editar, passe a URI anterior para manter parâmetros e campos
 * de exibição desconhecidos (criados por outros clientes).
 */
export const buildURI = (
    type: Code["type"],
    issuer: string,
    account: string,
    params: Record<string, string>,
    display: Record<string, unknown>,
    previous?: string,
) => {
    const query = new Map(previous ? otherParams(previous) : []);
    for (const [k, v] of Object.entries(params)) query.set(k, v);
    query.set("issuer", issuer);
    query.set("codeDisplay", JSON.stringify(display));
    const label = `${enc(issuer.replaceAll(":", " "))}:${enc(account)}`;
    const search = [...query].map(([k, v]) => `${k}=${enc(v)}`).join("&");
    return `otpauth://${type}/${label}?${search}`;
};

export const draftToURI = (d: CodeDraft, previous?: string) =>
    buildURI(
        d.type,
        d.issuer.trim(),
        d.account.trim(),
        {
            algorithm: d.algorithm.toUpperCase(),
            digits: String(d.digits),
            period: String(d.period),
            secret: normalizeSecret(d.secret),
            ...(d.type == "hotp" && { counter: String(d.counter ?? 0) }),
        },
        {
            ...(previous ? rawDisplay(previous) : {}),
            pinned: d.pinned,
            tags: d.tags,
            note: d.note,
            iconSrc: d.iconSrc,
            iconID: d.iconID,
        },
        previous,
    );

const iconOf = (code: Code) => {
    const { iconSrc, iconID } = rawDisplay(code.uriString);
    return {
        iconSrc: typeof iconSrc == "string" ? iconSrc : "ente",
        iconID: typeof iconID == "string" ? iconID : "",
    };
};

export const codeToDraft = (code: Code): CodeDraft => ({
    type: code.type,
    issuer: code.issuer,
    account: code.account ?? "",
    secret: code.secret,
    algorithm: code.algorithm,
    digits: code.length,
    period: code.period,
    counter: code.counter,
    tags: tagsOf(code),
    note: code.codeDisplay?.note ?? "",
    pinned: !!code.codeDisplay?.pinned,
    ...iconOf(code),
});

/** A mesma URI com alguns campos de exibição alterados. */
export const withDisplay = (
    uriString: string,
    patch: Record<string, unknown>,
) => {
    const url = uriString.replaceAll("#", "%23");
    const display = JSON.stringify({ ...rawDisplay(url), ...patch });
    const [base, query = ""] = url.split("?", 2) as [string, string?];
    const rest = query
        .split("&")
        .filter((p) => p && !p.startsWith("codeDisplay="));
    return `${base}?${[...rest, `codeDisplay=${enc(display)}`].join("&")}`;
};

export type SortMode = "alpha" | "manual" | "category";

export const sortCodes = (codes: Code[], mode: SortMode): Code[] => {
    const name = (c: Code) => `${c.issuer}\u0000${c.account ?? ""}`;
    const byName = (a: Code, b: Code) => name(a).localeCompare(name(b), "pt-BR");
    const byPin = (a: Code, b: Code) =>
        Number(!!b.codeDisplay?.pinned) - Number(!!a.codeDisplay?.pinned);
    return [...codes].sort((a, b) => {
        if (mode == "manual")
            return positionOf(a) - positionOf(b) || byName(a, b);
        if (mode == "category") {
            const [x, y] = [tagsOf(a)[0], tagsOf(b)[0]];
            if (x != y) {
                if (x === undefined) return 1;
                if (y === undefined) return -1;
                return x.localeCompare(y, "pt-BR");
            }
        }
        return byPin(a, b) || byName(a, b);
    });
};
