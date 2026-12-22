/**
 * CSV do cofre do LastPass. Só as colunas do autenticador são usadas: a senha
 * e as notas nunca são lidas, e nada sai do navegador.
 */
import { draftError, draftToURI, emptyDraft } from "./otp";

export const csvRows = (text: string): string[][] => {
    const rows: string[][] = [];
    let row: string[] = [];
    let field = "";
    let quoted = false;
    const input = text.replace(/^\uFEFF/, "");
    for (let i = 0; i < input.length; i++) {
        const c = input[i]!;
        if (quoted) {
            if (c != '"') field += c;
            else if (input[i + 1] == '"') {
                field += c;
                i++;
            } else quoted = false;
        } else if (c == '"') quoted = true;
        else if (c == ",") {
            row.push(field);
            field = "";
        } else if (c == "\n" || c == "\r") {
            if (c == "\r" && input[i + 1] == "\n") i++;
            rows.push([...row, field]);
            row = [];
            field = "";
        } else field += c;
    }
    if (field || row.length) rows.push([...row, field]);
    return rows;
};

export const isLastPassCsv = (text: string) => {
    const header = csvRows(text.slice(0, 500))[0]?.map((h) => h.trim().toLowerCase());
    return !!header && ["url", "username", "password", "name"].every((h) => header.includes(h));
};

const hostOf = (url: string) => {
    try {
        return new URL(url).hostname.replace(/^www\./, "");
    } catch {
        return "";
    }
};

export const lastPassURIs = (text: string) => {
    const [header, ...rows] = csvRows(text);
    const names = header!.map((h) => h.trim().toLowerCase());
    const uris: string[] = [];
    let invalid = 0;
    for (const row of rows) {
        const cell = (name: string) => row[names.indexOf(name)]?.trim() ?? "";
        const totp = cell("totp");
        if (!totp) continue;
        if (totp.startsWith("otpauth://")) {
            uris.push(totp);
            continue;
        }
        const group = cell("grouping");
        const draft = {
            ...emptyDraft(),
            issuer: cell("name") || hostOf(cell("url")) || "LastPass",
            account: cell("username"),
            secret: totp,
            tags: group ? [group] : [],
        };
        if (draftError(draft)) invalid++;
        else uris.push(draftToURI(draft));
    }
    return { uris, invalid };
};
