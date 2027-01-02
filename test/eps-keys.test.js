import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after, before, beforeEach } from "node:test";
import { openEpsCheckouts } from "../eps-billing.js";
import { changeEnv, readEnv } from "../scripts/eps-keys.mjs";
import { startEpsStandIn, STAND_IN_ENV } from "./helpers/eps-stand-in.mjs";

const script = new URL("../scripts/eps-keys.mjs", import.meta.url).pathname;
const keys = ["EPS_USERNAME", "EPS_PASSWORD", "EPS_HASH_KEY", "EPS_MERCHANT_ID", "EPS_STORE_ID"].map((name) => STAND_IN_ENV[name]);
let eps, panel, panelUp = true, directory, start;
const envFile = () => readFile(join(directory, ".env"), "utf8");
function run(args, typed, extra = {}) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [script, ...args], { env: { PATH: process.env.PATH, PANEL_DIR: directory, BACKUP_DIR: join(directory, "backups"), RESTART_CMD: "true", WAIT_MS: "5", EPS_API_BASE: eps.url, ...extra } });
    let output = "";
    child.stdout.on("data", (chunk) => { output += chunk; });
    child.stderr.on("data", (chunk) => { output += chunk; });
    child.stdin.end(`${typed.join("\n")}\n`);
    child.on("close", (code) => done({ code, output }));
  });
}
before(async () => {
  eps = await startEpsStandIn();
  panel = createServer((req, res) => { res.writeHead(panelUp ? 200 : 502); res.end(); });
  await new Promise((done) => panel.listen(0, "127.0.0.1", done));
});
after(async () => { panel.close(); await eps.close(); await rm(directory, { recursive: true, force: true }); });
beforeEach(async () => {
  if (directory) await rm(directory, { recursive: true, force: true });
  directory = await mkdtemp(join(tmpdir(), "tagioo-eps-keys-"));
  start = `# panel\nAUTH_SECRET=keep=this\nPORT=${panel.address().port}\n# EPS_ENABLED=false\nDATA_DIR=data\n`;
  await writeFile(join(directory, ".env"), start, { mode: 0o600 });
  panelUp = true;
});

test("first keys are checked with EPS, hidden, and open EPS for one workspace only", async () => {
  const refused = await run([], [...keys, "yes"]);
  assert.match(refused.output, /STOPPED: First time: add --workspace/);
  assert.equal(await envFile(), start);

  const { code, output } = await run(["--workspace", "my-shop"], [...keys, "yes"]);
  assert.equal(code, 0, output);
  assert.match(output, /EPS accepted the keys[\s\S]*\/pay\/\d+[\s\S]*DONE. EPS is on for workspace my-shop only/);
  for (const secret of keys) assert.ok(!output.includes(secret));
  const saved = await envFile();
  assert.ok(saved.startsWith(start));
  const env = readEnv(saved);
  assert.deepEqual([env.EPS_ENABLED, env.EPS_ENV, env.EPS_TENANTS, env.EPS_PASSWORD, env.AUTH_SECRET], ["true", "production", "my-shop", STAND_IN_ENV.EPS_PASSWORD, "keep=this"]);
  const [backup] = await readdir(join(directory, "backups"));
  assert.equal(await readFile(join(directory, "backups", backup), "utf8"), start);
  assert.equal((await stat(join(directory, "backups", backup))).mode & 0o777, 0o600);
});

test("wrong keys, a changed mind or a panel that does not start leave the old settings", async () => {
  const wrong = await run(["--workspace", "my-shop"], [keys[0], "wrong", ...keys.slice(2), "yes"]);
  assert.match(wrong.output, /STOPPED: EPS .*Invalid login/);
  assert.match((await run(["--workspace", "my-shop"], [...keys, "no"])).output, /Nothing was changed/);
  assert.equal(await envFile(), start);
  panelUp = false;
  assert.match((await run(["--workspace", "my-shop"], [...keys, "yes"])).output, /the old ones are back/);
  assert.equal(await envFile(), start);
});

test("replacing the account keeps who can pay, and waits for open payments", async () => {
  await run(["--workspace", "my-shop"], [...keys, "yes"]);
  const before = await envFile();
  const store = openEpsCheckouts(join(directory, "data"));
  const open = (id, minutes) => store.create({ id, tenantId: "t", kind: "plan", invoiceNo: "I", plan: "Starter", billingCycle: "monthly", amount: 499 }, Date.now() - minutes * 60000);
  const request = { totalAmount: 499, paidAmount: 499, status: "Pending" };
  try {
    open("10000000001", 5);
    assert.match((await run([], [...keys, "yes"])).output, /STOPPED: A customer opened the payment page/);
    store.remove("10000000001");
    open("10000000002", 60);
    eps.payments.set("10000000002", { ...request, status: "Success" });
    assert.match((await run([], [...keys, "yes"])).output, /STOPPED: A payment was just made/);
    assert.match((await run(["--off"], ["yes"])).output, /STOPPED: A payment was just made/);
    assert.equal(await envFile(), before);
    eps.payments.get("10000000002").status = "Cancelled";
    assert.match((await run([], [...keys.slice(0, 4), "new-store", "yes"])).output, /DONE. EPS is on for workspace my-shop only/);
  } finally { store.close(); }
  const text = await envFile();
  assert.equal(readEnv(text).EPS_STORE_ID, "new-store");
  assert.equal(text.match(/^EPS_/gm).length, 8);
});

test("--everyone needs a tested account first; --off keeps the keys", async () => {
  assert.match((await run(["--everyone"], ["yes"])).output, /STOPPED: EPS is not on yet/);
  await run(["--workspace", "my-shop"], [...keys, "yes"]);
  assert.match((await run(["--everyone"], ["yes"])).output, /DONE. EPS is on for every customer in Bangladesh/);
  // Replacing keys later must not ask for a workspace again or close it for customers.
  assert.match((await run([], [...keys, "yes"])).output, /on for every customer in Bangladesh/);
  assert.match((await run(["--off"], ["yes"])).output, /DONE. EPS is off/);
  assert.equal(readEnv(await envFile()).EPS_PASSWORD, STAND_IN_ENV.EPS_PASSWORD);
  assert.match((await run(["--everyone", "--off"], ["yes"])).output, /STOPPED: Unknown option/);
});

test("values survive the same reader the panel uses", () => {
  for (const value of ["a=b#c", "'quoted'", 'ends"', "$HOME `x`"]) assert.equal(readEnv(changeEnv("A=1\n", { EPS_HASH_KEY: value })).EPS_HASH_KEY, value);
});
