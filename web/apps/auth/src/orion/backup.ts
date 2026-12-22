/**
 * Exportação criptografada no formato 1 do Ente Auth (Argon2id +
 * XChaCha20-Poly1305), o mesmo que o aplicativo Android importa e exporta.
 * Funciona sem o servidor.
 */
import {
    decryptBlobBytes,
    deriveKey,
    encryptBlob,
    toB64,
} from "ente-base/crypto";
import { z } from "zod";

const Export = z.object({
    version: z.literal(1),
    kdfParams: z.object({
        memLimit: z.number().int().positive(),
        opsLimit: z.number().int().positive(),
        salt: z.string(),
    }),
    encryptedData: z.string(),
    encryptionNonce: z.string(),
});

const kdf = { memLimit: 256 * 1024 * 1024, opsLimit: 4 };

export const minBackupPassword = 8;

export const encryptBackup = async (uris: string[], password: string) => {
    if (password.length < minBackupPassword)
        throw new Error(`Use uma senha com ${minBackupPassword} caracteres ou mais.`);
    const salt = await toB64(crypto.getRandomValues(new Uint8Array(16)));
    const key = await deriveKey(password, salt, kdf.opsLimit, kdf.memLimit);
    const lines = uris.map((u) => u.replaceAll(",", "%2C")).join("\n") + "\n";
    const blob = await encryptBlob(new TextEncoder().encode(lines), key);
    return JSON.stringify({
        version: 1,
        kdfParams: { ...kdf, salt },
        encryptedData: blob.encryptedData,
        encryptionNonce: blob.decryptionHeader,
    });
};

export const isEncryptedBackup = (text: string) =>
    text.trimStart().startsWith("{");

/** Devolve as linhas otpauth de um backup criptografado ou em texto puro. */
export const readBackup = async (
    text: string,
    password: string,
): Promise<string[]> => {
    let plain = text;
    if (isEncryptedBackup(text)) {
        const parsed = Export.safeParse(JSON.parse(text));
        if (!parsed.success)
            throw new Error("O arquivo não é um backup do Orion Auth.");
        const { kdfParams, encryptedData, encryptionNonce } = parsed.data;
        const key = await deriveKey(
            password,
            kdfParams.salt,
            kdfParams.opsLimit,
            kdfParams.memLimit,
        );
        try {
            const bytes = await decryptBlobBytes(
                { encryptedData, decryptionHeader: encryptionNonce },
                key,
            );
            plain = new TextDecoder().decode(bytes);
        } catch {
            throw new Error("Senha incorreta ou arquivo danificado.");
        }
    }
    return plain
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.startsWith("otpauth://"));
};
