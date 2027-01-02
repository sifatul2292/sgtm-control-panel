// Puts EPS merchant keys into the server .env, or replaces them with another account's.
// Run ON THE SERVER by the owner, in the panel folder. The keys are typed here, never in chat;
// they are hidden while typing, never printed, and saved only after EPS accepted them.
//   node scripts/eps-keys.mjs --workspace <id>   first time: EPS works for this workspace only
//   node scripts/eps-keys.mjs                    replace the keys; who can pay stays the same
//   node scripts/eps-keys.mjs --everyone         open EPS (and the Bangla offer) to all of Bangladesh
//   node scripts/eps-keys.mjs --off              switch EPS off, keys stay saved
// Key changes and --off stop while a payment is still open: only the account that started a
// payment can say whether it was paid. --force skips that stop.
import { spawnSync } from "node:child_process";
import { copyFileSync, chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { Writable } from "node:stream";
import { createEpsClient, epsConfigFromEnv, epsTransactionId, openEpsCheckouts } from "../eps-billing.js";

const KEYS = [["EPS_USERNAME", "Username"], ["EPS_PASSWORD", "Password"], ["EPS_HASH_KEY", "Hash key"], ["EPS_MERCHANT_ID", "Merchant ID"], ["EPS_STORE_ID", "Store ID"]];
const HALF_HOUR = 30 * 60 * 1000;

// Reads .env exactly like loadDotEnv() in server.js: the first of two equal names wins.
export function readEnv(text) {
  const env = {};
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    const at = trimmed.indexOf("=");
    if (!trimmed || trimmed.startsWith("#") || at === -1) continue;
    const key = trimmed.slice(0, at).trim();
    if (key && env[key] === undefined) env[key] = trimmed.slice(at + 1).trim().replace(/^["']|["']$/g, "");
  }
  return env;
}

// Every other line stays as it is, in its place.
export function changeEnv(text, changes) {
  const names = Object.keys(changes);
  const kept = text.replace(/\n+$/, "").split("\n").filter((line) => !names.includes(line.trim().split("=")[0].trim()));
  return `${[...kept, ...names.map((name) => `${name}="${changes[name]}"`)].join("\n")}\n`;
}

// Why the keys must not change right now, or "".
export async function openPaymentProblem(store, client, now = Date.now()) {
  const open = store.recent(now);
  for (const checkout of open) {
    if (now - checkout.createdAt < HALF_HOUR) return "A customer opened the payment page in the last 30 minutes. Try again in half an hour.";
    if ((await client.checkPayment(checkout.id)).paid) return "A payment was just made and Tagioo has not applied it yet. Try again in a few minutes.";
  }
  return "";
}

async function main(args) {
  const root = resolve(process.env.PANEL_DIR || fileURLToPath(new URL("..", import.meta.url)));
  const envPath = join(root, ".env");
  const text = readFileSync(envPath, "utf8");
  const env = readEnv(text);
  const api = process.env.EPS_API_BASE ? { EPS_API_BASE: process.env.EPS_API_BASE } : {}; // tests only: eps-billing.js accepts this machine only
  const has = (flag) => args.includes(flag);
  const workspace = has("--workspace") ? args[args.indexOf("--workspace") + 1] || "" : "";
  const known = ["--workspace", "--everyone", "--off", "--force"];
  if (args.some((arg, i) => !known.includes(arg) && args[i - 1] !== "--workspace") || (has("--workspace") && !/^[\w-]+$/.test(workspace))
    || [has("--workspace"), has("--everyone"), has("--off")].filter(Boolean).length > 1) throw new Error("Unknown option. Use --workspace <id>, --everyone or --off, or no option to replace the keys.");

  const current = epsConfigFromEnv({ ...env, ...api });
  const say = (line) => console.log(line);
  let muted = false;
  const output = new Writable({ write(chunk, encoding, done) { if (!muted) process.stdout.write(chunk, encoding); done(); } });
  const input = createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY) });
  const lines = input[Symbol.asyncIterator]();
  const ask = async (question, hidden = false) => {
    process.stdout.write(question);
    muted = hidden;
    const { value } = await lines.next();
    if (hidden) { muted = false; process.stdout.write("\n"); }
    return String(value ?? "").trim();
  };

  try {
    let changes;
    if (has("--everyone")) {
      if (!current.ready || current.mode !== "production") throw new Error("EPS is not on yet. Run it with --workspace <id> first and make one payment.");
      say("Every customer in Bangladesh will pay through EPS, and /foundingbd opens with the 499 taka offer.");
      changes = { EPS_TENANTS: "" };
    } else {
      if (!has("--off") && !workspace && env.EPS_TENANTS === undefined) throw new Error("First time: add --workspace <id>, so only your own workspace can pay until you have tested it.");
      const dataDir = resolve(root, env.DATA_DIR || "data");
      if (current.ready && !has("--force") && existsSync(join(dataDir, "eps-checkouts.db"))) {
        const store = openEpsCheckouts(dataDir);
        try {
          const problem = await openPaymentProblem(store, createEpsClient(current));
          if (problem) throw new Error(problem);
        } finally { store.close(); }
      }
      if (has("--off")) changes = { EPS_ENABLED: "false" };
      else {
        say("Paste each value and press Enter. Nothing is shown while you paste.");
        changes = { EPS_ENABLED: "true", EPS_ENV: "production", ...(workspace ? { EPS_TENANTS: workspace } : {}) };
        for (const [name, label] of KEYS) {
          changes[name] = await ask(`${label}: `, true);
          if (!changes[name]) throw new Error(`${label} is empty.`);
        }
        const id = epsTransactionId();
        const client = createEpsClient(epsConfigFromEnv({ ...changes, ...api }));
        const payment = await client.createPayment({
          id, invoiceNo: "KEY-CHECK", amount: 10, productName: "Tagioo key check, do not pay",
          returnUrl: `${(env.APP_URL || "https://tagioo.com").replace(/\/$/, "")}/payments/eps/return/${id}`, customer: { name: "Tagioo key check", email: "hello@tagioo.com" }
        });
        if ((await client.checkPayment(id)).paid) throw new Error("EPS says an unpaid test is paid. Nothing was saved.");
        say("EPS accepted the keys. Open this page to see the shop name customers will see. Do not pay it:");
        say(payment.redirectUrl);
      }
    }
    if ((await ask('Save and restart the panel? Type "yes": ')).toLowerCase() !== "yes") { say("Nothing was changed."); return; }

    const backups = process.env.BACKUP_DIR || "/var/backups";
    mkdirSync(backups, { recursive: true });
    const backup = join(backups, `tagioo-env-before-eps-${new Date().toISOString().replace(/[-:.]/g, "")}`);
    copyFileSync(envPath, backup);
    chmodSync(backup, 0o600);
    writeFileSync(envPath, changeEnv(text, changes));
    if (!(await restart(env))) {
      writeFileSync(envPath, text);
      await restart(env);
      throw new Error("The panel did not answer with the new settings, so the old ones are back.");
    }
    const after = epsConfigFromEnv(readEnv(readFileSync(envPath, "utf8")));
    say(after.ready ? `DONE. EPS is on for ${after.tenants.length ? `workspace ${after.tenants.join(", ")} only` : "every customer in Bangladesh"}.` : "DONE. EPS is off.");
    say(`Old settings: ${backup}`);
  } finally { input.close(); }
}

async function restart(env) {
  const command = process.env.RESTART_CMD || "pm2 restart sgtm-control-panel --update-env";
  // Without our own EPS_* names: the panel prefers its environment over .env.
  const clean = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("EPS_")));
  if (spawnSync("sh", ["-c", command], { env: clean, stdio: "ignore" }).status !== 0) return false;
  for (let i = 0; i < 25; i++) {
    await new Promise((done) => setTimeout(done, Number(process.env.WAIT_MS || 1000)));
    const answer = await fetch(`http://127.0.0.1:${env.PORT || 3100}/login`, { signal: AbortSignal.timeout(5000) }).catch(() => null);
    if (answer?.ok) return true;
  }
  return false;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => { console.error(`STOPPED: ${error.message}`); process.exitCode = 1; });
}
