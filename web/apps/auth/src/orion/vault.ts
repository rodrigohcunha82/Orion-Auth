/**
 * Leitura e gravação dos autenticadores. Tudo é cifrado no navegador com a
 * chave do autenticador antes de sair; o servidor só recebe texto cifrado.
 */
import { codeFromURIString, type Code } from "@/services/code";
import {
    authenticatorEntityDiff,
    decryptAuthenticatorKey,
    getAuthenticatorEntityKey,
} from "@/services/remote";
import { encryptBox, encryptMetadataJSON, generateKey } from "ente-auth-wasm";
import { authenticatedRequestHeaders, ensureOk } from "ente-base/http";
import log from "ente-base/log";
import { apiURL } from "ente-base/origins";
import { ensureString } from "ente-utils/ensure";
import { z } from "zod";

export interface Entry {
    code: Code;
    updatedAt: number;
}

export interface Snapshot {
    entries: Entry[];
    timeOffset: number;
    unreadable: number;
}

/** Outro dispositivo alterou o item depois que a edição começou. */
export class ConflictError extends Error {}

const jsonHeaders = async () => ({
    ...(await authenticatedRequestHeaders()),
    "Content-Type": "application/json",
});

const existingKey = async (masterKey: string) => {
    const remote = await getAuthenticatorEntityKey();
    return remote ? decryptAuthenticatorKey(remote, masterKey) : undefined;
};

const ensureKey = async (masterKey: string) => {
    const key = await existingKey(masterKey);
    if (key) return key;
    const newKey = await generateKey();
    const box = await encryptBox(newKey, masterKey);
    const res = await fetch(await apiURL("/authenticator/key"), {
        method: "POST",
        headers: await jsonHeaders(),
        body: JSON.stringify({
            encryptedKey: box.encryptedData,
            header: box.nonce,
        }),
    });
    ensureOk(res);
    // Relê: se outro dispositivo criou a chave antes, vale a do servidor.
    return (await existingKey(masterKey)) ?? newKey;
};

export const loadVault = async (masterKey: string): Promise<Snapshot> => {
    const key = await existingKey(masterKey);
    if (!key) return { entries: [], timeOffset: 0, unreadable: 0 };
    const { entities, timeOffset } = await authenticatorEntityDiff(key);
    let unreadable = 0;
    const entries: Entry[] = [];
    for (const e of entities) {
        try {
            const code = codeFromURIString(e.id, ensureString(e.data));
            entries.push({ code, updatedAt: e.updatedAt ?? 0 });
        } catch (err) {
            log.error(`Unreadable authenticator entity ${e.id}`, err);
            unreadable++;
        }
    }
    return { entries, timeOffset: timeOffset ?? 0, unreadable };
};

const Created = z.object({ id: z.string() });

export const createCode = async (masterKey: string, uri: string) => {
    const blob = await encryptMetadataJSON(uri, await ensureKey(masterKey));
    const res = await fetch(await apiURL("/authenticator/entity"), {
        method: "POST",
        headers: await jsonHeaders(),
        body: JSON.stringify({
            encryptedData: blob.encryptedData,
            header: blob.decryptionHeader,
        }),
    });
    ensureOk(res);
    return Created.parse(await res.json()).id;
};

const assertUnchanged = async (masterKey: string, expected: Entry) => {
    const { entries } = await loadVault(masterKey);
    const current = entries.find((e) => e.code.id == expected.code.id);
    if (current?.updatedAt != expected.updatedAt)
        throw new ConflictError(
            current
                ? "Este autenticador foi alterado em outro dispositivo."
                : "Este autenticador foi excluído em outro dispositivo.",
        );
};

/**
 * Grava a nova URI. Sem `force`, confere antes se o item mudou no servidor,
 * pois a API aceita sempre a última gravação.
 */
export const updateCode = async (
    masterKey: string,
    entry: Entry,
    uri: string,
    force = false,
) => {
    if (!force) await assertUnchanged(masterKey, entry);
    const blob = await encryptMetadataJSON(uri, await ensureKey(masterKey));
    const res = await fetch(await apiURL("/authenticator/entity"), {
        method: "PUT",
        headers: await jsonHeaders(),
        body: JSON.stringify({
            id: entry.code.id,
            encryptedData: blob.encryptedData,
            header: blob.decryptionHeader,
        }),
    });
    ensureOk(res);
};

export const deleteCode = async (id: string) => {
    const url = await apiURL("/authenticator/entity");
    const res = await fetch(`${url}?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: await authenticatedRequestHeaders(),
    });
    ensureOk(res);
};
