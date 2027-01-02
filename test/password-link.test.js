import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after, before } from "node:test";

const AUTH_SECRET = "password-link-secret-0123456789";
const APP_SECRET = "app-secret-0123456789-0123456789-0123456789";
const EMAIL = "store-owner@example.test";
let child, directory, base;

const session = (tenantId) => {
  const payload = JSON.stringify({ username: EMAIL, role: "customer", tenantId, issuedAt: String(Date.now()) });
  return `sgtm_session=${Buffer.from(payload).toString("base64url")}.${createHmac("sha256", AUTH_SECRET).update(payload).digest("hex")}`;
};
const mails = async () => (await readFile(join(directory, "mail.txt"), "utf8").catch(() => "")).split("\n").filter(Boolean).map((line) => JSON.parse(line));
const login = (password) => fetch(`${base}/login`, { method: "POST", redirect: "manual", body: new URLSearchParams({ username: EMAIL, password }) });

before(async () => {
  directory = await mkdtemp(join(tmpdir(), "tagioo-password-"));
  const port = await new Promise((resolve) => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => resolve(port)); }); });
  base = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ["--import", new URL("./helpers/mail-capture.mjs", import.meta.url).href, "server.js"], {
    cwd: new URL("..", import.meta.url).pathname,
    env: { PATH: process.env.PATH, HOME: process.env.HOME, DATA_DIR: directory, MAIL_FILE: join(directory, "mail.txt"), RESEND_API_KEY: "test", PORT: String(port), HOST: "127.0.0.1", APP_URL: base, AUTH_PASSWORD: "owner-test-password", AUTH_SECRET, TAGIOO_SHOPIFY_APP_SECRET: APP_SECRET, TAGIOO_SGTM_DOMAIN: "http://127.0.0.1:9", AUTO_LAUNCH_ENABLED: "false" },
    stdio: "ignore"
  });
  for (let i = 0; i < 100; i++) {
    if (await fetch(`${base}/login`).then((r) => r.ok).catch(() => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("The server did not start.");
});
after(async () => {
  child?.kill();
  await rm(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

test("a customer from the Shopify app sets a password with an emailed link", async () => {
  const raw = JSON.stringify({ intent: "create", shop: "link-store.myshopify.com", shopName: "Link Store", email: EMAIL, ownerName: "Store Owner", country: "US" });
  const time = String(Math.floor(Date.now() / 1000));
  const created = await fetch(`${base}/api/integrations/shopify/workspace`, { method: "POST", body: raw, headers: { "content-type": "application/json", "x-tagioo-timestamp": time, "x-tagioo-signature": createHmac("sha256", APP_SECRET).update(`${time}.${raw}`).digest("hex") } });
  assert.equal(created.status, 200);
  const cookie = session((await created.json()).tenantId);
  const me = async () => (await (await fetch(`${base}/api/customer/me`, { headers: { cookie } })).json()).account;
  assert.equal((await me()).passwordUnset, true);

  const ask = (headers) => fetch(`${base}/api/customer/me/password-link`, { method: "POST", body: "{}", headers: { "content-type": "application/json", origin: base, ...headers } });
  assert.equal((await ask({})).status, 401);
  assert.equal((await ask({ cookie, origin: "https://other.example" })).status, 401);
  // An address changed in this session does not get the link: it could be someone else's.
  await fetch(`${base}/api/customer/me`, { method: "PATCH", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify({ fullName: "Store Owner", email: "changed@example.test" }) });
  const sent = await ask({ cookie });
  assert.deepEqual([sent.status, await sent.json()], [200, { ok: true, email: EMAIL }]);
  const mail = (await mails()).find((item) => item.subject === "Set your Tagioo password");
  assert.deepEqual([mail.to].flat(), [EMAIL]);
  const token = mail.html.match(/reset-password\?token=([0-9a-f]{64})/)[1];

  const page = await (await fetch(`${base}/reset-password?token=${token}`)).text();
  assert.match(page, /Set new password/);
  const saved = await fetch(`${base}/reset-password`, { method: "POST", redirect: "manual", body: new URLSearchParams({ token, password: "chosen-pass-1", confirm: "chosen-pass-1" }) });
  assert.equal(saved.headers.get("location"), "/login?reset=done");
  assert.equal((await login("chosen-pass-1")).status, 302);
  assert.equal((await login("wrong-pass-1")).status, 401);
  assert.equal("passwordUnset" in (await me()), false);
  // The link works once. From now on the email talks about a reset.
  assert.equal((await fetch(`${base}/reset-password?token=${token}`)).status, 400);
  await ask({ cookie });
  assert.equal((await mails()).at(-1).subject, "Reset your Tagioo password");
});
