// Homologação automatizada da Web 1.1, só com dados fictícios, num navegador real (Edge).
// Uso: node deploy/homolog/e2e.mjs
// Dependências, uma vez, em lab/tests-node: npm install playwright-core libsodium-wrappers-sumo@0.7.15 qrcode
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(path.join(ROOT, "lab/tests-node/package.json"));
const { chromium } = require("playwright-core");
const S = require("libsodium-wrappers-sumo");
const QR = require("qrcode");

const API = "http://localhost:8011", WEB = "http://localhost:3011", MAIL = "http://localhost:8026";
const OUT = path.join(ROOT, "lab/evidencias");
mkdirSync(OUT, { recursive: true });
const results = [];
const rec = (name, ok, info = "") => { results.push({ name, ok: !!ok }); console.log(`${ok ? "PASS" : "FAIL"}  ${name} ${ok ? "" : info}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EMAIL = `web-${Date.now()}@example.invalid`;
const PASS = "Orion-Teste-" + Math.random().toString(36).slice(2) + "!9Z";

const lastMail = async () => {
  for (let i = 0; i < 30; i++) {
    const list = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + EMAIL)}`)).json();
    if (list.messages?.length) return (await fetch(`${MAIL}/api/v1/message/${list.messages[0].ID}`)).json();
    await sleep(500);
  }
  throw new Error("e-mail não chegou");
};
const clearMail = () => fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + EMAIL)}`, { method: "DELETE" });
const otpFrom = (m) => m.Text.match(/\b\d{6}\b/)[0];
let token;
const call = async (method, p, body) => {
  const r = await fetch(API + p, { method, headers: { "Content-Type": "application/json", "X-Client-Package": "io.ente.auth", ...(token ? { "X-Auth-Token": token } : {}) }, body: body && JSON.stringify(body) });
  const t = await r.text();
  return { status: r.status, json: t ? JSON.parse(t) : null };
};

// 1. Conta fictícia no formato do Ente (o mesmo do Android)
await S.ready;
const b64 = (u) => S.to_base64(u, S.base64_variants.ORIGINAL);
const unb64 = (s) => S.from_base64(s, S.base64_variants.ORIGINAL);
await call("POST", "/users/ott", { email: EMAIL, purpose: "signup" });
const mail = await lastMail();
rec("e-mail: assunto sem o código", !/\d{6}/.test(mail.Subject) && /Orion Auth/.test(mail.Subject), mail.Subject);
rec("e-mail: texto simples com o código", /\b\d{6}\b/.test(mail.Text));
rec("e-mail: logotipo incorporado e sem imagem externa", mail.Inline?.some((a) => a.ContentID === "orion-logo") && !/<img[^>]+src="https?:/.test(mail.HTML));
rec("e-mail: sem marca do Ente", !/ente\.(io|com)|>\s*Ente\b/i.test(mail.HTML));
writeFileSync(path.join(OUT, "email-verificacao.html"), mail.HTML.replace("cid:orion-logo", "data:image/png;base64," + readFileSync(path.join(ROOT, "server/pkg/utils/email/orion-logo.png")).toString("base64")));
token = (await call("POST", "/users/verify-email", { email: EMAIL, ott: otpFrom(mail) })).json.token;
rec("cadastro (código por e-mail)", token);
const master = S.randombytes_buf(32), recovery = S.randombytes_buf(32), salt = S.randombytes_buf(16);
const ops = 8, mem = 536870912;
const kek = S.crypto_pwhash(32, PASS, salt, ops, mem, S.crypto_pwhash_ALG_ARGON2ID13);
const box = (m, k) => { const n = S.randombytes_buf(24); return [b64(S.crypto_secretbox_easy(m, n, k)), b64(n)]; };
const kp = S.crypto_box_keypair();
const [ek, ekn] = box(master, kek), [sk, skn] = box(kp.privateKey, master), [mr, mrn] = box(master, recovery), [rm, rmn] = box(recovery, master);
rec("chaves da conta gravadas", (await call("PUT", "/users/attributes", { keyAttributes: { kekSalt: b64(salt), encryptedKey: ek, keyDecryptionNonce: ekn, publicKey: b64(kp.publicKey), encryptedSecretKey: sk, secretKeyDecryptionNonce: skn, memLimit: mem, opsLimit: ops, masterKeyEncryptedWithRecoveryKey: mr, masterKeyDecryptionNonce: mrn, recoveryKeyEncryptedWithMasterKey: rm, recoveryKeyDecryptionNonce: rmn } })).status === 200);
await clearMail();

// Leitura independente do servidor, como um segundo dispositivo faria
const remote = async () => {
  const k = await call("GET", "/authenticator/key");
  if (k.status === 404) return { key: null, items: [], raw: "" };
  const key = S.crypto_secretbox_open_easy(unb64(k.json.encryptedKey), unb64(k.json.header), master);
  const d = (await call("GET", "/authenticator/entity/diff?sinceTime=0&limit=500")).json;
  const items = d.diff.filter((e) => !e.isDeleted).map((e) => {
    const st = S.crypto_secretstream_xchacha20poly1305_init_pull(unb64(e.header), key);
    return { id: e.id, uri: JSON.parse(S.to_string(S.crypto_secretstream_xchacha20poly1305_pull(st, unb64(e.encryptedData)).message)) };
  });
  return { key, items, raw: JSON.stringify(d) };
};
const push = async (key, id, uri) => {
  const { state, header } = S.crypto_secretstream_xchacha20poly1305_init_push(key);
  const ct = S.crypto_secretstream_xchacha20poly1305_push(state, S.from_string(JSON.stringify(uri)), null, S.crypto_secretstream_xchacha20poly1305_TAG_FINAL);
  return call(id ? "PUT" : "POST", "/authenticator/entity", { id, encryptedData: b64(ct), header: b64(header) });
};
const find = async (name) => (await remote()).items.find((i) => new URL(i.uri).searchParams.get("issuer") === name);

// 2. QR de imagem e de câmera (vídeo simulado)
const SECRET_IMG = "GEZDGNBVGY3TQOJQ", SECRET_CAM = "MFRGGZDFMZTWQ2LK";
const uriImg = `otpauth://totp/Imagem:qr@example.invalid?secret=${SECRET_IMG}&issuer=Imagem&algorithm=SHA256&digits=8&period=60`;
const uriCam = `otpauth://totp/Camera:qr@example.invalid?secret=${SECRET_CAM}&issuer=Camera`;
await QR.toFile(path.join(OUT, "qr-ficticio.png"), uriImg, { width: 400 });
const writeY4M = (file, text) => {
  const m = QR.create(text, { errorCorrectionLevel: "M" }).modules, W = 640, H = 480, px = Math.floor(400 / (m.size + 8));
  const Y = Buffer.alloc(W * H, 235), off = [(W - m.size * px) >> 1, (H - m.size * px) >> 1];
  for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) if (m.get(r, c))
    for (let y = 0; y < px; y++) Y.fill(16, (off[1] + r * px + y) * W + off[0] + c * px, (off[1] + r * px + y) * W + off[0] + (c + 1) * px);
  const frame = Buffer.concat([Buffer.from("FRAME\n"), Y, Buffer.alloc(W * H / 2, 128)]);
  writeFileSync(file, Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420jpeg\n`), frame, frame]));
};
const y4m = path.join(OUT, "camera.y4m");
writeY4M(y4m, uriCam);

const browser = await chromium.launch({ channel: "msedge", args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-video-capture=${y4m}`] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 }, locale: "pt-BR", colorScheme: "dark", permissions: ["clipboard-read", "clipboard-write", "camera"], acceptDownloads: true });
const p = await ctx.newPage();
const origins = new Set(), csp = [], bodies = [];
p.on("request", (r) => { origins.add(new URL(r.url()).origin); if (r.url().startsWith(API)) bodies.push((r.postData() ?? "") + r.url()); });
p.on("console", (m) => { if (/Content Security/i.test(m.text())) csp.push(m.text()); });
p.on("dialog", (d) => d.accept());
const iconRequests = new Set();
p.on("request", (r) => { const u = new URL(r.url()); if (/icon/i.test(u.pathname)) iconRequests.add(u.pathname); });
const shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") });
const text = () => p.innerText("body");
const visible = async (t) => p.getByText(t, { exact: true }).first().waitFor({ timeout: 15000 }).then(() => true, () => false);
const unlock = async () => {
  const pw = p.locator("input[type=password]").first();
  await pw.waitFor({ timeout: 30000 });
  await pw.fill(PASS);
  await pw.press("Enter");
  await p.waitForURL(/\/auth/, { timeout: 90000 });
};

await p.goto(WEB + "/");
await p.waitForURL(/login/);
await p.fill("input[name=email]", EMAIL);
await p.locator("input[name=email]").press("Enter");
const loginMail = await lastMail();
await sleep(800);
await p.keyboard.type(otpFrom(loginMail));
await unlock();
rec("login na Web", await visible("Sua constelação começa aqui"));
await shot("01-vazio");

const add = () => p.getByRole("button", { name: "+ Adicionar" }).click();
const save = async () => { await p.getByRole("button", { name: "Salvar" }).click(); await p.getByRole("dialog").waitFor({ state: "detached", timeout: 30000 }); };
const menu = async (name, item) => { await p.getByRole("button", { name: `Opções de ${name}` }).click(); await p.getByRole("menuitem", { name: item, exact: true }).click(); };

// 3. Cadastro manual
await add();
await p.getByLabel("Serviço").fill("Manual");
await p.getByLabel("Conta").fill("manual@example.invalid");
await p.getByLabel("Chave secreta", { exact: true }).fill("JBSW Y3DP EHPK 3PXP");
await p.getByLabel(/Categorias/).fill("Trabalho");
await save();
rec("cadastro manual", await visible("Manual"));
let item = await find("Manual");
rec("gravado cifrado e legível por outro dispositivo", item && item.uri.includes("secret=JBSWY3DPEHPK3PXP"));

// Ícones por serviço, sem pedidos por serviço ao servidor
const before3b = (await remote()).items.length;
for (const [name, secret] of [["GitHub", "JBSWY3DPEHPK3PXP"], ["AWS", "GEZDGNBVGY3TQOJQ"], ["Azure", "MFRGGZDFMZTWQ2LK"]]) {
  await add();
  await p.getByLabel("Serviço").fill(name);
  await p.getByLabel("Chave secreta", { exact: true }).fill(secret);
  await save();
}
await sleep(1500);
const painted = (name) => p.locator("article", { has: p.getByText(name, { exact: true }) }).locator("img, span[style*=mask]").count();
rec("ícones de GitHub, AWS e Azure", (await painted("GitHub")) && (await painted("AWS")) && (await painted("Azure")) && !(await painted("Manual")));
await shot("02b-icones");
for (const name of ["GitHub", "AWS", "Azure"]) {
  await menu(name, "Excluir");
  await p.getByRole("button", { name: "Mover para a lixeira" }).click();
  await sleep(1500);
}
await p.getByRole("button", { name: "Lixeira" }).click();
for (const name of ["GitHub", "AWS", "Azure"]) {
  await menu(name, "Excluir definitivamente");
  await p.getByRole("button", { name: "Excluir", exact: true }).click();
  await sleep(1500);
}
await p.getByRole("button", { name: "Todos" }).click();
rec("itens de ícone removidos", (await remote()).items.length === before3b);

// 4. Imagem e câmera
await add();
await p.getByRole("button", { name: "Imagem", exact: true }).click();
await p.locator("input[type=file]").setInputFiles(path.join(OUT, "qr-ficticio.png"));
await p.getByLabel("Serviço").waitFor();
await save();
item = await find("Imagem");
rec("QR por imagem com SHA256/8 dígitos/60 s", item && /algorithm=SHA256/.test(item.uri) && /digits=8/.test(item.uri) && /period=60/.test(item.uri));
await add();
await p.getByRole("button", { name: "Câmera", exact: true }).click();
const cam = await p.getByLabel("Serviço").waitFor({ timeout: 20000 }).then(() => true, () => false);
if (cam) await save(); else await p.getByRole("button", { name: "Cancelar" }).click();
rec("QR pela câmera (vídeo simulado)", cam && (await find("Camera")));

// 5. Editar, favoritar, visualizações, ordenação
await menu("Manual", "Editar");
await p.getByLabel("Conta").fill("editado@example.invalid");
await save();
rec("edição sincronizada", (await find("Manual"))?.uri.includes("editado"));
await p.getByRole("button", { name: "Adicionar aos favoritos" }).first().click();
await sleep(2500);
rec("favorito sincronizado", (await remote()).items.some((i) => JSON.parse(new URL(i.uri).searchParams.get("codeDisplay")).pinned));
await shot("02-grade");
await p.getByRole("button", { name: "Lista", exact: true }).click(); await shot("03-lista");
await p.getByRole("button", { name: "Compacto", exact: true }).click(); await shot("04-compacto");
await p.getByRole("button", { name: "Grade", exact: true }).click();
await p.getByLabel("Buscar autenticador").fill("camer");
rec("busca", /Camera/.test(await text()) && !/editado@/.test(await text()));
await p.getByLabel("Buscar autenticador").fill("");
await p.getByRole("button", { name: "Ocultar códigos" }).click();
rec("ocultar códigos", !/\b\d{3} \d{3}\b/.test(await text()));
await p.getByRole("button", { name: "Mostrar códigos" }).click();
await p.getByRole("button", { name: "Copiar", exact: true }).first().click();
await sleep(300);
rec("copiar código", /^\d{6,8}$/.test(await p.evaluate(() => navigator.clipboard.readText())));
await p.getByRole("combobox", { name: "Ordenação" }).click();
await p.getByRole("option", { name: "Ordem manual" }).click();
const names = () => p.locator("article [aria-label^=\"Opções de \"]").evaluateAll((a) => a.map((e) => e.getAttribute("aria-label").slice(10)));
const before = await names();
await menu(before[0], "Mover para baixo");
await sleep(3000);
rec("ordem manual", (await names())[1] === before[0], JSON.stringify([before, await names()]));

// 6. Conflito entre dispositivos
await menu("Camera", "Editar");
await p.getByLabel("Conta").fill("web@example.invalid");
const { key } = await remote();
item = await find("Camera");
await push(key, item.id, item.uri.replace("qr@example.invalid", "celular@example.invalid").replace("qr%40example.invalid", "celular%40example.invalid"));
let warned = "";
p.removeAllListeners("dialog");
p.once("dialog", (d) => { warned = d.message(); void d.dismiss(); });
await save();
p.on("dialog", (d) => d.accept());
rec("conflito de edição avisado e versão do outro dispositivo preservada", /outro dispositivo/.test(warned) && (await find("Camera")).uri.includes("celular"), warned);

// 7. Alteração feita no "celular" aparece na Web
await push(key, undefined, "otpauth://totp/Celular:a@example.invalid?secret=JBSWY3DPEHPK3PXP&issuer=Celular");
await p.getByTitle("Sincronizar agora").click();
rec("sincronização celular → Web", await visible("Celular"));

// 8. Lixeira e exclusão definitiva
await menu("Celular", "Excluir");
await p.getByRole("button", { name: "Mover para a lixeira" }).click();
await sleep(2500);
await p.getByRole("button", { name: "Lixeira" }).click();
rec("exclusão com confirmação vai para a lixeira", await visible("Celular"));
await menu("Celular", "Excluir definitivamente");
await p.getByRole("button", { name: "Excluir", exact: true }).click();
await sleep(2500);
rec("exclusão definitiva", !(await find("Celular")));
await p.getByRole("button", { name: "Todos" }).click();

// 9. Backup cifrado, restauração sem servidor e importação
await p.getByRole("button", { name: "Importar e exportar" }).click();
await p.getByLabel(/Senha do backup/).first().fill("backup-ficticio-123");
await p.getByLabel("Repita a senha").fill("backup-ficticio-123");
const [download] = await Promise.all([p.waitForEvent("download", { timeout: 90000 }), p.getByRole("button", { name: "Exportar", exact: true }).click()]);
const backup = path.join(OUT, "backup-ficticio.json");
await download.saveAs(backup);
const content = readFileSync(backup, "utf8");
rec("backup sem chave em texto claro", JSON.parse(content).version === 1 && !/otpauth|JBSWY/.test(content));
await p.getByRole("button", { name: "Fechar" }).click();
const offline = await ctx.newPage();
await offline.goto(WEB + "/restore");
await offline.route(`${API}/**`, (r) => r.abort());
await offline.locator("input[type=file]").setInputFiles(backup);
await offline.getByLabel("Senha do backup", { exact: true }).fill("backup-ficticio-123");
await offline.getByRole("button", { name: "Abrir" }).click();
rec("restauração com a API indisponível", await offline.getByText("Manual", { exact: true }).waitFor({ timeout: 90000 }).then(() => true, () => false));
await offline.screenshot({ path: path.join(OUT, "05-restaurar.png") });
await offline.close();
const count = (await remote()).items.length;
await menu("Imagem", "Excluir");
await p.getByRole("button", { name: "Mover para a lixeira" }).click();
await sleep(2000);
await p.getByRole("button", { name: "Lixeira" }).click();
await menu("Imagem", "Excluir definitivamente");
await p.getByRole("button", { name: "Excluir", exact: true }).click();
await sleep(2000);
await p.getByRole("button", { name: "Todos" }).click();
await p.getByRole("button", { name: "Importar e exportar" }).click();
await p.locator("input[type=file]").setInputFiles(backup);
await p.getByLabel("Senha do backup", { exact: true }).fill("backup-ficticio-123");
await p.getByRole("button", { name: "Importar", exact: true }).click();
rec("importação sem duplicar", await p.getByText(/1 importados/).waitFor({ timeout: 90000 }).then(() => true, () => false));
rec("total restaurado", (await remote()).items.length === count);
await p.getByRole("button", { name: "Fechar" }).click();

// 10. Configurações, tema claro, bloqueio e persistência
await p.getByRole("button", { name: "Configurações" }).click();
rec("sessões listadas", await visible("atual"));
await shot("06-configuracoes");
await p.getByRole("button", { name: "Claro", exact: true }).click();
await p.getByRole("button", { name: "Fechar" }).click();
await sleep(1500);
await shot("07-claro");
await p.getByRole("button", { name: "Bloquear cofre" }).click();
await p.waitForURL(/credentials/, { timeout: 30000 });
rec("bloqueio apaga a chave da aba", !(await p.evaluate(() => sessionStorage.getItem("encryptionKey"))));
await unlock();
rec("desbloqueio com a senha e dados persistidos", await visible("Manual"));

// 11. Três camadas: e-mail + 2FA ligados nas configurações e exigidos numa entrada nova
const totpNow = async (secret) => {
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...secret.replace(/=+$/, "")].map((c) => abc.indexOf(c).toString(2).padStart(5, "0")).join("");
  const { createHmac } = await import("node:crypto");
  const k = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const c = Buffer.alloc(8);
  c.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = createHmac("sha1", k).update(c).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
};
await p.getByRole("button", { name: "Configurações" }).click();
await p.getByRole("button", { name: "Ativar Verificação por e-mail", exact: true }).click();
rec("verificação por e-mail ligada", await p.getByRole("button", { name: "Desativar Verificação por e-mail", exact: true }).waitFor({ timeout: 15000 }).then(() => true, () => false));
const setup = p.waitForResponse((r) => r.url().endsWith("/users/two-factor/setup") && r.ok());
await p.getByRole("button", { name: "Ativar Autenticação em duas etapas (TOTP)", exact: true }).click();
const totpSecret = (await (await setup).json()).secretCode;
await p.locator("img[src^='data:image/png']").waitFor();
await shot("08-2fa-configurar");
await p.locator("input[type=tel]").first().click();
await p.keyboard.type(await totpNow(totpSecret));
await p.waitForURL(/\/auth/, { timeout: 60000 }).catch(() => undefined);
await sleep(2000);
rec("2FA ligado", (await call("GET", "/users/two-factor/status")).json.status === true);
const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 820 }, locale: "pt-BR" });
const q = await ctx2.newPage();
await clearMail();
await q.goto(WEB + "/");
await q.waitForURL(/login/);
await q.fill("input[name=email]", EMAIL);
await q.locator("input[name=email]").press("Enter");
const pw = q.locator("input[type=password]").first();
await pw.waitFor({ timeout: 30000 });
const mails = async () => (await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + EMAIL)}`)).json()).messages?.length ?? 0;
rec("entrada nova pede a senha antes de enviar código", (await mails()) === 0);
await pw.fill("senha-errada-123");
await pw.press("Enter");
await sleep(8000);
rec("senha errada é recusada e não envia código", (await mails()) === 0 && /credentials/.test(q.url()));
await pw.fill(PASS);
await pw.press("Enter");
await q.waitForURL(/verify/, { timeout: 90000 });
const second = await lastMail();
rec("depois da senha certa envia o código por e-mail", second);
await sleep(800);
await q.keyboard.type(otpFrom(second));
await q.waitForURL(/two-factor/, { timeout: 30000 });
rec("depois pede o código TOTP", true);
await q.screenshot({ path: path.join(OUT, "09-2fa-entrada.png") });
await sleep(31000);
await q.keyboard.type(await totpNow(totpSecret));
rec("cofre abre com as três camadas sem pedir a senha de novo", await q.waitForURL(/\/auth$/, { timeout: 90000 }).then(() => true, () => false));
await ctx2.close();
// Desativar e ver a chave de recuperação exigem a senha
await p.getByRole("button", { name: "Configurações" }).click();
const dialog = p.getByRole("dialog");
const confirm = async (value) => {
  await dialog.locator("input[type=password]").fill(value);
  await dialog.getByRole("button", { name: "Confirmar" }).click();
};
await p.getByRole("button", { name: "Desativar Autenticação em duas etapas (TOTP)", exact: true }).click();
await confirm("senha-errada-123");
await sleep(8000);
rec("senha errada não desativa o 2FA", (await call("GET", "/users/two-factor/status")).json.status === true);
await shot("10-seguranca");
await confirm(PASS);
rec("2FA desativado com a senha", await p.getByRole("button", { name: "Ativar Autenticação em duas etapas (TOTP)", exact: true }).waitFor({ timeout: 30000 }).then(() => true, () => false));
await p.getByRole("button", { name: "Ver chave de recuperação" }).click();
await confirm(PASS);
const phrase = dialog.locator("text=/^([a-z]+ ){23}[a-z]+$/");
rec("chave de recuperação exibida após a senha", await phrase.waitFor({ timeout: 30000 }).then(() => true, () => false));
await p.getByRole("button", { name: "Desativar Verificação por e-mail", exact: true }).click();
await confirm(PASS);
rec("verificação por e-mail desativada com a senha", await p.getByRole("button", { name: "Ativar Verificação por e-mail", exact: true }).waitFor({ timeout: 30000 }).then(() => true, () => false));
await p.getByRole("button", { name: "Fechar" }).click();


// 12. Sair numa aba encerra as outras: nenhum código fica na tela
const other = await ctx.newPage();
await other.goto(WEB + "/");
const otherPw = other.locator("input[type=password]").first();
await otherPw.waitFor({ timeout: 30000 });
await otherPw.fill(PASS);
await otherPw.press("Enter");
await other.getByText("Manual", { exact: true }).waitFor({ timeout: 90000 });
await p.getByRole("button", { name: "Configurações" }).click();
await p.getByRole("button", { name: "Sair da conta" }).click();
await p.waitForURL(/login/, { timeout: 30000 });
const left = await other.waitForURL(/login/, { timeout: 15000 }).then(() => true, () => false);
rec("sair numa aba encerra as outras e tira os códigos da tela", left && !(await other.getByText("Manual", { exact: true }).count()));
await other.close();

const secrets = ["JBSWY3DPEHPK3PXP", SECRET_IMG, SECRET_CAM, "otpauth"];
rec("nenhuma chave em texto claro enviada à API", !bodies.some((b) => secrets.some((s) => b.includes(s))));
rec("só origens locais contatadas", [...origins].every((o) => [WEB, API, "null"].includes(o) || o.startsWith("data")), JSON.stringify([...origins]));
rec("catálogo de ícones em um único arquivo", iconRequests.size === 1 && iconRequests.has("/icons.json"), JSON.stringify([...iconRequests]));
rec("sem violação de CSP", !csp.length, csp[0]);
await browser.close();
const failed = results.filter((r) => !r.ok).length;
writeFileSync(path.join(OUT, "resultado-web.json"), JSON.stringify({ data: new Date().toISOString(), results }, null, 2));
console.log(`TOTAL pass=${results.length - failed} fail=${failed}`);
process.exit(failed ? 1 : 0);
