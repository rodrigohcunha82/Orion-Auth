// Teste da Administração na homologação local, só com contas fictícias.
// Uso: node deploy/homolog/e2e-admin.mjs   (cadastro fechado em lab/museum.yaml)
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(path.join(ROOT, "lab/tests-node/package.json"));
const { chromium } = require("playwright-core");
const S = require("libsodium-wrappers-sumo");
const API = "http://localhost:8011", WEB = "http://localhost:3011", MAIL = "http://localhost:8026";
const OUT = path.join(ROOT, "lab/evidencias/admin");
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const rec = (name, ok, info = "") => { if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${name} ${ok ? "" : info}`); };
const sql = (q) => execFileSync("docker", ["exec", "orion-v11-postgres-1", "psql", "-U", "orion", "-d", "ente_db", "-Atc", q]).toString().trim();
const stamp = Date.now();
const ADMIN = `chefe-${stamp}@example.invalid`, GUEST = `convidado-${stamp}@example.invalid`;
const PASS = "Orion-Teste-" + Math.random().toString(36).slice(2) + "!9Z";

const call = async (method, p, body, token) => {
  for (;;) {
    const r = await fetch(API + p, { method, headers: { "Content-Type": "application/json", "X-Client-Package": "io.ente.auth", ...(token ? { "X-Auth-Token": token } : {}) }, body: body && JSON.stringify(body) });
    if (r.status === 429) { await sleep(20000); continue; }
    const t = await r.text();
    let json = null; try { json = JSON.parse(t); } catch {}
    return { status: r.status, json };
  }
};
const mailCode = async (to) => {
  for (let i = 0; i < 40; i++) {
    const list = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + to)}`)).json();
    if (list.messages?.length) {
      const m = await (await fetch(`${MAIL}/api/v1/message/${list.messages[0].ID}`)).json();
      await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + to)}`, { method: "DELETE" });
      return m.Text.match(/\b\d{6}\b/)[0];
    }
    await sleep(500);
  }
  throw new Error("e-mail não chegou");
};
await S.ready;
const b64 = (u) => S.to_base64(u, S.base64_variants.ORIGINAL);
const signup = async (email) => {
  const sent = await call("POST", "/users/ott", { email, purpose: "signup" });
  if (sent.status !== 200) return { status: sent.status };
  const v = (await call("POST", "/users/verify-email", { email, ott: await mailCode(email) })).json;
  const master = S.randombytes_buf(32), recovery = S.randombytes_buf(32), salt = S.randombytes_buf(16);
  const ops = 8, mem = 536870912;
  const kek = S.crypto_pwhash(32, PASS, salt, ops, mem, S.crypto_pwhash_ALG_ARGON2ID13);
  const box = (m, k) => { const n = S.randombytes_buf(24); return [b64(S.crypto_secretbox_easy(m, n, k)), b64(n)]; };
  const kp = S.crypto_box_keypair();
  const [ek, ekn] = box(master, kek), [sk, skn] = box(kp.privateKey, master), [mr, mrn] = box(master, recovery), [rm, rmn] = box(recovery, master);
  await call("PUT", "/users/attributes", { keyAttributes: { kekSalt: b64(salt), encryptedKey: ek, keyDecryptionNonce: ekn, publicKey: b64(kp.publicKey), encryptedSecretKey: sk, secretKeyDecryptionNonce: skn, memLimit: mem, opsLimit: ops, masterKeyEncryptedWithRecoveryKey: mr, masterKeyDecryptionNonce: mrn, recoveryKeyEncryptedWithMasterKey: rm, recoveryKeyDecryptionNonce: rmn } }, v.token);
  return { status: 200, id: v.id };
};
const restartApi = async () => {
  execFileSync("docker", ["restart", "orion-v11-api-1"]);
  for (let i = 0; i < 60; i++) { try { if ((await fetch(API + "/ping")).ok) return; } catch {} await sleep(1000); }
  throw new Error("API não voltou");
};
const windowUntil = (micros) => sql(`insert into orion_signup_window(id, open_until) values (true, ${micros}) on conflict (id) do update set open_until=${micros}`);

// Conta administradora fictícia, criada por uma janela aberta e fixada na configuração local.
windowUntil((Date.now() + 120000) * 1000);
const admin = await signup(ADMIN);
windowUntil(0);
rec("conta administradora criada", admin.status === 200);
const yaml = path.join(ROOT, "lab/museum.yaml");
const original = readFileSync(yaml, "utf8");
writeFileSync(yaml, original.replace(/^[ \t]*admin: \d+\r?\n/m, "").replace(/^(\s*)disable-registration: true$/m, `$1disable-registration: true\n$1admin: ${admin.id}`));
await restartApi();

const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "pt-BR", colorScheme: "dark" })).newPage();
  const shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png"), fullPage: true });
  const seen = (t) => p.getByText(t).first().waitFor({ timeout: 20000 }).then(() => true, () => false);
  await p.goto(WEB + "/");
  await p.waitForURL(/login/);
  await p.fill("input[name=email]", ADMIN);
  await p.locator("input[name=email]").press("Enter");
  const code = await mailCode(ADMIN);
  await sleep(800);
  await p.keyboard.type(code);
  const pw = p.locator("input[type=password]").first();
  await pw.waitFor({ timeout: 30000 });
  await pw.fill(PASS);
  await pw.press("Enter");
  await p.waitForURL(/\/auth/, { timeout: 90000 });
  await p.getByRole("button", { name: "Administração" }).click();
  rec("item Administração visível ao administrador", await seen("Sua constelação"));
  rec("porta começa fechada", await seen("Cadastro fechado"));

  // Sessão antiga: o convite precisa do código por e-mail.
  sql(`update tokens set creation_time = creation_time - 11*60*1000000::bigint where user_id=${admin.id}`);
  await p.getByLabel("E-mail a convidar").fill(GUEST);
  await p.getByRole("button", { name: "Convidar", exact: true }).click();
  rec("sessão antiga pede confirmação", await seen("Confirme que é você"));
  await p.getByLabel("Código de confirmação").fill(await mailCode(ADMIN));
  await p.getByRole("button", { name: "Confirmar" }).click();
  rec("convite criado após confirmar", await seen("Aguardando cadastro"));
  await shot("01-convite");

  rec("não convidado continua barrado", (await signup(`estranho-${stamp}@example.invalid`)).status === 403);
  rec("convidado consegue se cadastrar", (await signup(GUEST)).status === 200);
  await p.reload();
  await pw.waitFor({ timeout: 8000 }).then(async () => { await pw.fill(PASS); await pw.press("Enter"); }, () => {});
  await p.getByRole("button", { name: "Administração" }).click({ timeout: 90000 });
  await seen("Pessoas com acesso");
  const row = p.getByText(GUEST, { exact: true }).locator("xpath=../..");
  rec("convidado aparece em Pessoas com acesso", await row.getByText("Ativo").isVisible());
  await shot("02-pessoas");

  await row.getByRole("button", { name: "Suspender" }).click();
  rec("suspender", await row.getByText("Suspenso").waitFor({ timeout: 15000 }).then(() => true, () => false));
  await row.getByRole("button", { name: "Reativar" }).click();
  rec("reativar", await row.getByText("Ativo").waitFor({ timeout: 15000 }).then(() => true, () => false));
  await row.getByRole("button", { name: "Excluir" }).click();
  await p.getByRole("button", { name: "Excluir definitivamente" }).click();
  rec("excluir", await p.getByText(GUEST, { exact: true }).waitFor({ state: "detached", timeout: 20000 }).then(() => true, () => false));

  rec("conta excluída não volta com o convite antigo", (await call("POST", "/users/ott", { email: GUEST, purpose: "signup" })).status === 403);

  const toggle = p.getByRole("switch", { name: "Abrir cadastro por 1 hora" }).or(p.getByRole("checkbox", { name: "Abrir cadastro por 1 hora" }));
  await toggle.click();
  rec("janela aberta", await seen("Cadastro aberto"));
  await shot("03-aberto");
  rec("qualquer pessoa pede código com a janela aberta", (await call("POST", "/users/ott", { email: `livre-${stamp}@example.invalid`, purpose: "signup" })).status === 200);
  await toggle.click();
  rec("janela fechada", await seen("Cadastro fechado"));
  rec("barrado após fechar", (await call("POST", "/users/ott", { email: `tarde-${stamp}@example.invalid`, purpose: "signup" })).status === 403);
  rec("sem sessão não há administração", (await call("GET", "/admin/orion/overview")).status === 401);

  await p.emulateMedia({ colorScheme: "light" });
  await shot("04-claro");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("05-celular");
} finally {
  await browser.close();
  writeFileSync(yaml, original);
  await restartApi();
}
console.log(failed ? `${failed} falha(s)` : "tudo passou");
process.exit(failed ? 1 : 0);
