// Cria uma conta FICTÍCIA de teste na homologação local, com três autenticadores.
// Uso: node deploy/homolog/seed.mjs   (credenciais gravadas em lab/conta-teste.txt, fora do git)
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const S = createRequire(path.join(ROOT, "lab/tests-node/package.json"))("libsodium-wrappers-sumo");
const API = "http://localhost:8011", MAIL = "http://localhost:8026";
const EMAIL = "teste@orion.test";
const PASS = "Orion-" + randomBytes(9).toString("base64url") + "-9a";

let token;
const call = async (method, p, body) => {
  const r = await fetch(API + p, { method, headers: { "Content-Type": "application/json", "X-Client-Package": "io.ente.auth", ...(token ? { "X-Auth-Token": token } : {}) }, body: body && JSON.stringify(body) });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${p}: ${r.status} ${t}`);
  return t ? JSON.parse(t) : null;
};
const code = async () => {
  for (let i = 0; i < 30; i++) {
    const list = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + EMAIL)}`)).json();
    if (list.messages?.length) {
      const m = await (await fetch(`${MAIL}/api/v1/message/${list.messages[0].ID}`)).json();
      return m.Text.match(/\b\d{6}\b/)[0];
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("e-mail não chegou");
};

await S.ready;
const b64 = (u) => S.to_base64(u, S.base64_variants.ORIGINAL);
await call("POST", "/users/ott", { email: EMAIL, purpose: "signup" });
token = (await call("POST", "/users/verify-email", { email: EMAIL, ott: await code() })).token;
const master = S.randombytes_buf(32), recovery = S.randombytes_buf(32), salt = S.randombytes_buf(16);
const ops = 8, mem = 536870912;
const kek = S.crypto_pwhash(32, PASS, salt, ops, mem, S.crypto_pwhash_ALG_ARGON2ID13);
const box = (m, k) => { const n = S.randombytes_buf(24); return [b64(S.crypto_secretbox_easy(m, n, k)), b64(n)]; };
const kp = S.crypto_box_keypair();
const [ek, ekn] = box(master, kek), [sk, skn] = box(kp.privateKey, master), [mr, mrn] = box(master, recovery), [rm, rmn] = box(recovery, master);
await call("PUT", "/users/attributes", { keyAttributes: { kekSalt: b64(salt), encryptedKey: ek, keyDecryptionNonce: ekn, publicKey: b64(kp.publicKey), encryptedSecretKey: sk, secretKeyDecryptionNonce: skn, memLimit: mem, opsLimit: ops, masterKeyEncryptedWithRecoveryKey: mr, masterKeyDecryptionNonce: mrn, recoveryKeyEncryptedWithMasterKey: rm, recoveryKeyDecryptionNonce: rmn } });

const key = S.randombytes_buf(32);
const [akey, akn] = box(key, master);
await call("POST", "/authenticator/key", { encryptedKey: akey, header: akn });
for (const [issuer, secret, tag] of [["GitHub", "JBSWY3DPEHPK3PXP", "Trabalho"], ["Google", "GEZDGNBVGY3TQOJQ", "Pessoal"], ["Microsoft", "MFRGGZDFMZTWQ2LK", "Trabalho"]]) {
  const uri = `otpauth://totp/${issuer}:exemplo?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30&codeDisplay=${encodeURIComponent(JSON.stringify({ tags: [tag] }))}`;
  const { state, header } = S.crypto_secretstream_xchacha20poly1305_init_push(key);
  const ct = S.crypto_secretstream_xchacha20poly1305_push(state, S.from_string(JSON.stringify(uri)), null, S.crypto_secretstream_xchacha20poly1305_TAG_FINAL);
  await call("POST", "/authenticator/entity", { encryptedData: b64(ct), header: b64(header) });
}
writeFileSync(path.join(ROOT, "lab/conta-teste.txt"),
  `Conta FICTÍCIA da homologação local\nWeb:    http://localhost:3011\nE-mail: ${EMAIL}\nSenha:  ${PASS}\nCódigo de verificação: chega em ${MAIL}\n`);
console.log("conta criada; dados em lab/conta-teste.txt");
