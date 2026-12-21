// Teste de integracao (dados ficticios). Cliente de teste que segue o formato do
// Ente (o mesmo do app Android) para semear dados, e o navegador real (Edge) para ler.
import { chromium } from "playwright-core";
import { execSync } from "node:child_process";
import sodium from "libsodium-wrappers-sumo";

// Homologacao local: valida TLS de verdade. Node confia na CA do lab via NODE_EXTRA_CA_CERTS (definido por
// Test-OrionAuth.ps1) e o navegador recebe o hash SPKI da CA (ORION_LAB_CA_SPKI) - sem ignorar erros em geral.
// Nomes *.orion.test sao mapeados para 127.0.0.1 no navegador; o Node usa o hosts do Windows ou o mapeamento abaixo.
import dns from "node:dns";
const realLookup = dns.lookup;
dns.lookup = (h, o, cb) => (/\.orion\.test$/.test(h) ? (typeof o === "function" ? o(null, "127.0.0.1", 4) : o?.all ? cb(null, [{ address: "127.0.0.1", family: 4 }]) : cb(null, "127.0.0.1", 4)) : realLookup(h, o, cb));
const API = "https://api-auth.orion.test", WEB = "https://auth.orion.test", PFX = "orion-lab";
const SPKI = process.env.ORION_LAB_CA_SPKI;
if (!SPKI || !process.env.NODE_EXTRA_CA_CERTS) throw new Error("defina ORION_LAB_CA_SPKI e NODE_EXTRA_CA_CERTS (use Test-OrionAuth.ps1)");
const results = [];
const rec = (name, ok, info = "") => { results.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"}  ${name} ${info}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const otp = async () => { await sleep(2500); const out = execSync(`docker logs --since 40s ${PFX}-api 2>&1`).toString(); const m = [...out.matchAll(/Verification code: (\d+)/g)]; return m.at(-1)?.[1]; };
const call = async (method, path, body, token) => { const r = await fetch(API + path, { method, headers: { "Content-Type": "application/json", "X-Client-Package": "io.ente.auth", ...(token ? { "X-Auth-Token": token } : {}) }, body: body ? JSON.stringify(body) : undefined }); const t = await r.text(); return { status: r.status, json: t ? (() => { try { return JSON.parse(t); } catch { return t; } })() : null }; };

await sodium.ready;
const S = sodium, b64 = (u) => S.to_base64(u, S.base64_variants.ORIGINAL);
const EMAIL = `web-${Date.now()}@example.invalid`;
const PASS = "Orion-Teste-" + Math.random().toString(36).slice(2) + "!9Z";

// 1. Conta + chaves (formato Ente)
await call("POST", "/users/ott", { email: EMAIL, purpose: "signup" });
const v = await call("POST", "/users/verify-email", { email: EMAIL, ott: await otp() });
const token = v.json.token;
rec("signup via API (ott + verify-email)", !!token);
const master = S.randombytes_buf(32), recovery = S.randombytes_buf(32), salt = S.randombytes_buf(16);
const ops = 8, mem = 536870912;
const kek = S.crypto_pwhash(32, PASS, salt, ops, mem, S.crypto_pwhash_ALG_ARGON2ID13);
const box = (m, k) => { const n = S.randombytes_buf(24); return [b64(S.crypto_secretbox_easy(m, n, k)), b64(n)]; };
const kp = S.crypto_box_keypair();
const [encKey, encKeyN] = box(master, kek), [encSk, encSkN] = box(kp.privateKey, master);
const [mkRec, mkRecN] = box(master, recovery), [rcMk, rcMkN] = box(recovery, master);
const a = await call("PUT", "/users/attributes", { keyAttributes: { kekSalt: b64(salt), encryptedKey: encKey, keyDecryptionNonce: encKeyN, publicKey: b64(kp.publicKey), encryptedSecretKey: encSk, secretKeyDecryptionNonce: encSkN, memLimit: mem, opsLimit: ops, masterKeyEncryptedWithRecoveryKey: mkRec, masterKeyDecryptionNonce: mkRecN, recoveryKeyEncryptedWithMasterKey: rcMk, recoveryKeyDecryptionNonce: rcMkN } }, token);
rec("set-attributes (200)", a.status === 200, `status=${a.status} ${JSON.stringify(a.json)}`);

// 2. Chave do autenticador + entidades ficticias
const authKey = S.randombytes_buf(32);
const [akEnc, akN] = box(authKey, master);
rec("criar chave do autenticador", (await call("POST", "/authenticator/key", { encryptedKey: akEnc, header: akN }, token)).status === 200);
const seeds = [
  ["Alpha Bank", "ana@example.invalid", "JBSWY3DPEHPK3PXP"],
  ["Beta Mail", "bia@example.invalid", "GEZDGNBVGY3TQOJQ"],
  ["Gamma Cloud", "gil@example.invalid", "MFRGGZDFMZTWQ2LK"],
];
const ids = [];
for (const [iss, acc, sec] of seeds) {
  const uri = `otpauth://totp/${iss}:${acc}?secret=${sec}&issuer=${encodeURIComponent(iss)}&algorithm=SHA1&digits=6&period=30`;
  const { state, header } = S.crypto_secretstream_xchacha20poly1305_init_push(authKey);
  const ct = S.crypto_secretstream_xchacha20poly1305_push(state, new TextEncoder().encode(JSON.stringify(uri)), null, S.crypto_secretstream_xchacha20poly1305_TAG_FINAL);
  const r = await call("POST", "/authenticator/entity", { encryptedData: b64(ct), header: b64(header) }, token);
  ids.push(r.json?.id);
}
rec("criar 3 entidades TOTP ficticias", ids.every(Boolean));

// 3. Navegador real
const b = await chromium.launch({
  executablePath: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  args: ["--host-resolver-rules=MAP *.orion.test 127.0.0.1", `--ignore-certificate-errors-spki-list=${SPKI}`],
});
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
const p = await ctx.newPage();
const origins = new Set(); const csp = []; const errs = [];
p.on("request", (r) => origins.add(new URL(r.url()).origin));
p.on("console", (m) => { const t = m.text(); if (/Content Security/i.test(t)) csp.push(t); else if (m.type() === "error") errs.push(t.slice(0, 160)); });
await p.clock.install();
await p.goto(WEB + "/");
await p.waitForURL(/login/);
await p.fill("input[name=email]", EMAIL);
await p.getByRole("button", { name: "Entrar" }).click();
await p.waitForSelector("input", { timeout: 15000 });
await sleep(500);
await p.clock.resume?.();
const code = await otp();
await p.keyboard.type(code);
await p.waitForTimeout(1500);
const pw = p.locator("input[type=password]").first();
await pw.waitFor({ timeout: 15000 });
await pw.fill(PASS);
await p.getByRole("button", { name: /Entrar|Continuar|Verificar/i }).first().click();
await p.waitForURL(/\/auth/, { timeout: 60000 }).catch(() => {});
await p.waitForSelector("text=Alpha Bank", { timeout: 30000 }).catch(() => {});
const body = await p.innerText("body");
rec("login web (pt-BR) e descriptografia no navegador", /Alpha Bank/.test(body) && /Beta Mail/.test(body) && /Gamma Cloud/.test(body));
rec("codigos TOTP de 6 digitos exibidos", (body.match(/\b\d{3}\s?\d{3}\b/g) ?? []).length >= 3);
await p.screenshot({ path: "codes.png" });
await p.fill("input[type=text], input[type=search]", "beta").catch(() => {});
await p.waitForTimeout(500);
const filtered = await p.innerText("body");
rec("busca filtra por emissor", /Beta Mail/.test(filtered) && !/Alpha Bank/.test(filtered));
await p.fill("input[type=text], input[type=search]", "").catch(() => {});

// 4. Auto-lock (relogio simulado)
await p.clock.fastForward(4 * 60 * 1000 + 40 * 1000);
await p.waitForTimeout(1500);
const warn = await p.innerText("body");
rec("aviso de bloqueio proximo exibido", /inatividade/i.test(warn));
await p.clock.fastForward(60 * 1000);
await p.waitForTimeout(2500);
const locked = p.url() + (await p.innerText("body"));
rec("bloqueio automatico por inatividade (volta ao login)", /login/.test(p.url()) && !/Alpha Bank/.test(locked));
rec("mensagem de sessao encerrada por inatividade", /inatividade/i.test(locked));
await p.screenshot({ path: "locked.png" });
const skStore = await p.evaluate(() => JSON.stringify([Object.keys(localStorage), Object.keys(sessionStorage)]));
rec("sessao limpa apos bloqueio (sem masterKey no storage)", !/masterKey|encryptionKey/i.test(skStore), skStore.slice(0, 120));

// 5. Rede e CSP
const bad = [...origins].filter((o) => ![WEB, API].includes(o) && !o.startsWith("blob:") && !o.startsWith("data:"));
rec("somente origens permitidas contatadas (auth.orion.test + api-auth.orion.test)", bad.length === 0, JSON.stringify([...origins]));
rec("nenhuma violacao de CSP", csp.length === 0, csp[0] ?? "");
console.log("console errors:", errs);
await b.close();

// 6. Persistencia: API reiniciada; dados idem
execSync(`docker restart ${PFX}-api`); for (let i = 0; i < 40; i++) { try { if ((await fetch(API + "/ping")).ok) break; } catch {} await sleep(2000); }
const d = await call("GET", "/authenticator/entity/diff?sinceTime=0&limit=50", null, token);
rec("entidades persistem apos reiniciar a API", d.json?.diff?.length === 3);

const f = results.filter((r) => !r.ok).length;
console.log(`TOTAL pass=${results.length - f} fail=${f}`);
process.exit(f ? 1 : 0);
