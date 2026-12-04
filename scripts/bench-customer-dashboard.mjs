#!/usr/bin/env node
// Local benchmark for the customer dashboard (GET /api/dashboard as a customer).
//
// Seeds a throwaway DATA_DIR with one high-volume tenant (default 200K events
// over 30 days in events.db, today's lines also in its access log) plus 99 small
// tenants, starts server.js against it, then times:
//   - the first (cold) load and a warm load for the big tenant,
//   - 100 concurrent cold loads, one per tenant ("100 customers log in at once"),
//   - 100 concurrent loads of the big tenant,
//   - event-loop stalls seen by a tiny probe request (/api/session) during load.
// It also writes a fingerprint of the big tenant's numbers so two runs (before /
// after a change) can be diffed to prove the numbers did not move.
//
// Never run this on the production VPS: it spawns its own server.js.
//
// Usage: node scripts/bench-customer-dashboard.mjs [--events 200000] [--today 20000]
//        [--tenants 100] [--port 3195] [--out fingerprint.json] [--keep]

import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, appendFileSync, rmSync, statSync } from "node:fs";
import { createHash, scryptSync } from "node:crypto";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { createHmac } from "node:crypto";
import { fileURLToPath } from "node:url";
import { openEventStore } from "../db.js";

const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, arg, index, all) => {
  if (arg.startsWith("--")) pairs.push([arg.slice(2), all[index + 1] && !all[index + 1].startsWith("--") ? all[index + 1] : "true"]);
  return pairs;
}, []));
const TOTAL_EVENTS = Number(args.events || 200000);
const TODAY_EVENTS = Number(args.today || 20000);
const TENANTS = Number(args.tenants || 100);
const SMALL_EVENTS = Number(args.small || 3000);
const PORT = Number(args.port || 3195);
const INGEST_MS = Number(args.ingest || 15000);
const SECRET = "bench-secret-not-real";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = args.dir || mkdtempSync(join(tmpdir(), "tagioo-bench-"));
const dataDir = join(dir, "data");
const logDir = join(dir, "logs");
mkdirSync(dataDir, { recursive: true });
mkdirSync(logDir, { recursive: true });

// ── deterministic PRNG so before/after runs see identical data ──
let seed = 42;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const pick = (items) => items[Math.floor(rand() * items.length)];

const DHAKA_MS = 6 * 3600000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dhakaKey = (ms) => new Date(ms + DHAKA_MS).toISOString().slice(0, 10);
function nginxTime(ms) {
  const d = new Date(ms + DHAKA_MS);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}/${MONTHS[d.getUTCMonth()]}/${d.getUTCFullYear()}:${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} +0600`;
}
const EVENT_MIX = [
  ...Array(60).fill("page_view"), ...Array(20).fill("view_item"), ...Array(10).fill("add_to_cart"),
  ...Array(5).fill("begin_checkout"), ...Array(3).fill("purchase"), ...Array(2).fill("scroll")
];
let txn = 1000;
function eventLine(ms, host, site) {
  const en = pick(EVENT_MIX);
  const cid = `${Math.floor(rand() * 1e9)}.${Math.floor(rand() * 1e9)}`;
  let extra = "";
  if (en === "purchase") {
    // ~30% of purchases are a browser + server pair for the same order (dedup by txn).
    const id = rand() < 0.3 ? txn : ++txn;
    extra = `&ep.transaction_id=${id}&epn.value=${(1000 + Math.floor(rand() * 9000))}&cu=BDT`;
  }
  const dl = encodeURIComponent(`https://${site}/p/${Math.floor(rand() * 500)}`);
  const agent = rand() < 0.02 ? "Googlebot/2.1 (+http://www.google.com/bot.html)" : "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
  return `203.0.113.${Math.floor(rand() * 250)} - - [${nginxTime(ms)}] "POST /g/collect?v=2&tid=G-BENCH&en=${en}&cid=${cid}&dl=${dl}&dt=Shop${extra} HTTP/2.0" 204 0 "https://${site}/" "${agent}" host="${host}"`;
}

// ── seed ──
const now = Number(args.now || Date.now());
const todayKey = dhakaKey(now);
const dhakaMidnight = Date.parse(`${todayKey}T00:00:00+06:00`);
const store = openEventStore(dataDir);
const tenants = [];
const setupRequests = [];
const provisioning = [];
const tenantDailyRequests = {};
const tenantEventHistory = {};
const startedSeed = Date.now();
for (let t = 0; t < TENANTS; t += 1) {
  const big = t === 0;
  const id = big ? "bigshop" : `shop${String(t).padStart(3, "0")}`;
  const host = `track.${id}.test`;
  const site = `${id}.test`;
  const accessLog = join(logDir, `${id}-sgtm-access.log`);
  tenants.push({
    id, name: big ? "Big Shop" : `Shop ${t}`, domain: host, plan: big ? "Pro" : "Starter",
    subscriptionStatus: "active", paymentStatus: "paid", requestLimit: big ? 2000000 : 500000,
    renewalDate: new Date(now + 20 * 86400000).toISOString(), billingStartedAt: new Date(now - 10 * 86400000).toISOString(),
    containerLimit: 1, monthlyAmount: 2900
  });
  setupRequests.push({
    id: `req-${id}`, tenantId: id, tenantName: id, containerName: id, trackingDomain: host,
    websiteUrl: `https://${site}`, status: "live", createdAt: new Date(now - 60 * 86400000).toISOString()
  });
  provisioning.push({
    id: `prov-${id}`, tenantId: id, sourceRequestId: `req-${id}`, status: "running", domain: host,
    instanceName: id, plan: { accessLog, errorLog: join(logDir, `${id}-sgtm-error.log`) }
  });
  const total = big ? TOTAL_EVENTS : SMALL_EVENTS;
  const today = big ? TODAY_EVENTS : Math.round(SMALL_EVENTS / 30);
  const past = total - today;
  const rows = [];
  const todayLines = [];
  const daily = {};
  // past 29 days evenly, today's lines spread from Dhaka midnight to now
  for (let i = 0; i < past; i += 1) {
    const day = 1 + (i % 29);
    const ms = dhakaMidnight - day * 86400000 + Math.floor(rand() * 86400000);
    const line = eventLine(ms, host, site);
    rows.push({ tenantId: id, workerId: "local", source: accessLog, dateKey: dhakaKey(ms), line });
  }
  const span = Math.max(60000, now - dhakaMidnight - 60000);
  const todayMs = [];
  for (let i = 0; i < today; i += 1) todayMs.push(dhakaMidnight + Math.floor(rand() * span));
  todayMs.sort((a, b) => a - b);
  for (const ms of todayMs) {
    const line = eventLine(ms, host, site);
    rows.push({ tenantId: id, workerId: "local", source: accessLog, dateKey: dhakaKey(ms), line });
    todayLines.push(line);
  }
  for (const row of rows) daily[row.dateKey] = (daily[row.dateKey] || 0) + 1;
  for (let i = 0; i < rows.length; i += 20000) store.insertLines(rows.slice(i, i + 20000));
  writeFileSync(accessLog, todayLines.join("\n") + "\n");
  const st = statSync(accessLog);
  store.setCursor(accessLog, st.ino, st.size); // already "ingested"
  // JSON daily counts for closed days (what runPersistenceCycle stores)
  tenantDailyRequests[id] = Object.fromEntries(Object.entries(daily).filter(([k]) => k < todayKey));
  // Filler to make history.json about as heavy as production (~19 MB)
  if (!big && t <= 12) {
    tenantEventHistory[id] = {};
    for (let d = 1; d <= 29; d += 1) {
      const key = dhakaKey(now - d * 86400000);
      tenantEventHistory[id][key] = {
        date: key, total: daily[key] || 0, errors: 0, events: [], hourly: [],
        recentEvents: Array.from({ length: 150 }, (_, n) => ({
          date: new Date(now - d * 86400000 + n * 1000).toISOString(), eventName: "PageView", client: "GA4",
          host, status: "204", method: "POST", path: `/g/collect?v=2&en=page_view&cid=${n}&dl=https%3A%2F%2F${site}%2Fp%2F${n}`,
          referer: `https://${site}/`, agent: "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36"
        }))
      };
    }
  }
}
store.close();
const PASSWORD = "bench-customer-password";
const PASSWORD_HASH = `scrypt:benchsalt:${scryptSync(PASSWORD, "benchsalt", 64).toString("hex")}`;
const history = {
  version: 3, settings: {}, daily: {}, tenantDailyRequests, tenantEventHistory,
  provisioning: { requests: provisioning }, workerNodes: [], orders: [], tenants,
  customerAccounts: tenants.map((tenant) => ({
    id: `acct-${tenant.id}`, tenantId: tenant.id, username: `${tenant.id}@example.test`, email: `${tenant.id}@example.test`,
    role: "customer", status: "active", passwordHash: PASSWORD_HASH
  })),
  customerSetupRequests: setupRequests, payments: [], alerts: [], integrations: []
};
writeFileSync(join(dataDir, "history.json"), JSON.stringify(history));
const historyMb = (statSync(join(dataDir, "history.json")).size / 1048576).toFixed(1);
console.log(`seeded ${dir} in ${Date.now() - startedSeed} ms: ${TENANTS} tenants, bigshop ${TOTAL_EVENTS} events (${TODAY_EVENTS} today), history.json ${historyMb} MB`);

// ── server ──
const env = {
  ...process.env, PORT: String(PORT), HOST: "127.0.0.1", DATA_DIR: dataDir, AUTH_ENABLED: "true",
  AUTH_USERNAME: "owner", AUTH_PASSWORD: "bench-owner-password", AUTH_SECRET: SECRET,
  NGINX_ACCESS_LOG: join(logDir, "shared-access.log"), NGINX_ERROR_LOG: join(logDir, "shared-error.log"),
  TAGIOO_DATA_ENCRYPTION_KEY: "", PUBLIC_BASE_URL: "http://127.0.0.1", RESEND_API_KEY: "", BREVO_API_KEY: "",
  ALERT_WEBHOOK_URL: "", NODE_ENV: "production", INGEST_INTERVAL_MS: String(INGEST_MS),
  CUSTOMER_SNAPSHOT_WARM_DELAY_MS: "2000"
};
const server = spawn(process.execPath, [...(process.env.BENCH_NODE_ARGS ? process.env.BENCH_NODE_ARGS.split(" ") : []), "server.js"], { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] });
let serverLog = "";
server.stdout.on("data", (chunk) => { serverLog += chunk; });
server.stderr.on("data", (chunk) => { serverLog += chunk; });
const base = `http://127.0.0.1:${PORT}`;
function cookieFor(tenantId) {
  const payload = JSON.stringify({ username: `${tenantId}@example.test`, role: "customer", tenantId, issuedAt: String(Date.now()) });
  return `sgtm_session=${Buffer.from(payload).toString("base64url")}.${createHmac("sha256", SECRET).update(payload).digest("hex")}`;
}
async function waitUp() {
  for (let i = 0; i < 200; i += 1) {
    try { await fetch(`${base}/login`); return; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  throw new Error(`server did not start:\n${serverLog}`);
}
// Real sign-in: POST /login, then the dashboard with the cookie it set. Each
// "customer" gets its own client IP so the per-IP login rate limit does not apply.
async function loginAndLoad(tenantId, index) {
  const started = performance.now();
  const response = await fetch(`${base}/login`, {
    method: "POST", redirect: "manual",
    headers: { "content-type": "application/x-www-form-urlencoded", "x-forwarded-for": `198.51.100.${index % 250}` },
    body: new URLSearchParams({ username: `${tenantId}@example.test`, password: PASSWORD })
  });
  const loginMs = performance.now() - started;
  const cookie = String(response.headers.get("set-cookie") || "").split(";")[0];
  if (response.status !== 302 || !cookie.startsWith("sgtm_session=")) return { loginMs, ms: performance.now() - started, status: response.status };
  const dash = await fetch(`${base}/api/dashboard`, { headers: { cookie, "accept-encoding": "gzip" } });
  await dash.arrayBuffer();
  return { loginMs, ms: performance.now() - started, status: dash.status };
}

// Timed loads read the (decompressed) bytes but only parse JSON when asked:
// parsing 100 x 3 MB in this client would otherwise be what gets measured.
async function load(tenantId, { parse = false } = {}) {
  const started = performance.now();
  const response = await fetch(`${base}/api/dashboard`, { headers: { cookie: cookieFor(tenantId), "accept-encoding": "gzip" } });
  const bytes = await response.arrayBuffer();
  const ms = performance.now() - started;
  return { ms, status: response.status, body: parse || response.status !== 200 ? JSON.parse(Buffer.from(bytes).toString("utf8")) : null };
}
const pct = (values, p) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
};
const fmt = (values) => `p50 ${pct(values, 50).toFixed(0)} ms, p95 ${pct(values, 95).toFixed(0)} ms, max ${Math.max(...values).toFixed(0)} ms`;
// Probe: a cheap request every 20 ms; its latency is the event-loop stall others feel.
function startProbe() {
  const samples = [];
  let running = true;
  (async () => {
    while (running) {
      const started = performance.now();
      try { await fetch(`${base}/api/session`, { headers: { cookie: cookieFor("probe") } }); } catch { /* ignore */ }
      samples.push(performance.now() - started);
      await new Promise((r) => setTimeout(r, 20));
    }
  })();
  return () => { running = false; return samples; };
}

// Stable hash of a payload section, ignoring wall-clock stamps, cache flags and
// the temp directory name.
function hash(value) {
  const json = JSON.stringify(value ?? null, function (key, v) {
    if (["updatedAt", "generatedAt", "cached", "refreshing"].includes(key)) return undefined;
    if (key === "end" && this && "label" in this) return undefined; // billing period end = build time
    return typeof v === "string" ? v.split(dir).join("<dir>") : v;
  });
  return createHash("sha256").update(json).digest("hex").slice(0, 16);
}

function fingerprint(body) {
  const today = body.nginx?.todayEvents || {};
  const retained = body.nginx?.retainedEvents || {};
  return {
    usage: { requestsToday: body.usage?.requestsToday, requestsMonth: body.usage?.requestsMonth, usagePercent: body.usage?.usagePercent, status: body.usage?.status },
    containerUsage: body.containerUsage,
    containerRequestCounts: body.containerRequestCounts,
    today: { count: today.count, errors: today.errors, noise: today.noise, botNoise: today.botNoise, purchases: today.purchases, events: today.events, hourly: today.hourly, recentEvents: (today.recentEvents || []).length },
    tail: { count: body.nginx?.requestCountToday?.count },
    retained: { count: retained.count, purchases: retained.purchases, events: retained.events },
    daily: body.history?.daily,
    reconciliation: body.reconciliation,
    accessLogLines: (body.nginx?.accessLog?.lines || []).length,
    hashes: {
      todayEvents: hash(body.nginx?.todayEvents),
      retainedEvents: hash(body.nginx?.retainedEvents),
      tail: hash(body.nginx?.requestCountToday),
      usage: hash(body.usage),
      daily: hash(body.history?.daily)
    }
  };
}

try {
  await waitUp();
  const results = {};
  // Let the boot-time owner warm / persistence sweep start like in production,
  // and (when the server has it) the background snapshot warmer finish, so the
  // timings show a server that has been up for a while, not one just restarted.
  for (let waited = 0; waited < 30000 && !/warmed \d+ day/.test(serverLog); waited += 250) {
    await new Promise((r) => setTimeout(r, 250));
  }
  results.warmLog = (serverLog.match(/warmed \d+ day.*$/m) || ["(no warmer)"])[0];
  await new Promise((r) => setTimeout(r, 1500));

  const cold = await load("bigshop", { parse: true });
  if (cold.status !== 200) throw new Error(`dashboard ${cold.status}: ${JSON.stringify(cold.body).slice(0, 300)}`);
  results.bigColdMs = Math.round(cold.ms);
  const warm = await load("bigshop");
  results.bigWarmMs = Math.round(warm.ms);
  results.bigServerMs = cold.body.timing;
  results.bigPayloadKb = Math.round(JSON.stringify(cold.body).length / 1024);
  results.bigPayloadParts = Object.fromEntries(Object.entries(cold.body).map(([k, v]) => [k, Math.round(JSON.stringify(v ?? null).length / 1024)]).filter(([, kb]) => kb >= 20));

  // 100 different customers signing in at the same moment (login + first dashboard load).
  const ids = Array.from({ length: TENANTS }, (_, t) => (t === 0 ? "bigshop" : `shop${String(t).padStart(3, "0")}`));
  // Wait past the fresh window so bigshop is not served from cache.
  await new Promise((r) => setTimeout(r, 9000));
  let stop = startProbe();
  let started = performance.now();
  const crowd = await Promise.all(ids.map((id, index) => loginAndLoad(id, index)));
  results.crowdWallMs = Math.round(performance.now() - started);
  results.crowdLogin = fmt(crowd.map((r) => r.loginMs));
  results.crowd = fmt(crowd.map((r) => r.ms));
  results.crowdErrors = crowd.filter((r) => r.status !== 200).length;
  results.crowdProbe = fmt(stop());

  // 100 tabs of the same high-volume tenant.
  await new Promise((r) => setTimeout(r, 9000));
  stop = startProbe();
  started = performance.now();
  const same = await Promise.all(ids.map(() => load("bigshop")));
  results.sameWallMs = Math.round(performance.now() - started);
  results.same = fmt(same.map((r) => r.ms));
  results.sameProbe = fmt(stop());

  // Same 100 customers again: closed days are now cached (the usual production state).
  await new Promise((r) => setTimeout(r, 9000));
  stop = startProbe();
  started = performance.now();
  const again = await Promise.all(ids.map((id) => load(id)));
  results.crowdAgainWallMs = Math.round(performance.now() - started);
  results.crowdAgain = fmt(again.map((r) => r.ms));
  results.crowdAgainProbe = fmt(stop());

  // Today keeps growing: append lines to bigshop's log, let the ingest tick store
  // them, and reload, so the fingerprint also covers the "new lines since last
  // load" path. Lines and timestamps are deterministic.
  const bigLog = join(logDir, "bigshop-sgtm-access.log");
  for (let round = 0; round < 2; round += 1) {
    const extra = Array.from({ length: 500 }, (_, i) => eventLine(now + (round * 500 + i) * 100, "track.bigshop.test", "bigshop.test"));
    appendFileSync(bigLog, extra.join("\n") + "\n");
    await new Promise((r) => setTimeout(r, INGEST_MS + 3000));
    const grown = await load("bigshop");
    results[`growth${round}Ms`] = Math.round(grown.ms);
  }
  // Two spaced loads: the first refreshes the 10 s log-tail summaries in the
  // background, so the second sees post-growth values in both runs (otherwise a
  // stale-while-revalidate hit makes the tail section depend on timing).
  await new Promise((r) => setTimeout(r, 12000));
  await load("bigshop");
  await new Promise((r) => setTimeout(r, 12000));
  const final = await load("bigshop", { parse: true });
  const print = fingerprint(final.body);
  if (args.out) writeFileSync(args.out, JSON.stringify(print, null, 2));
  if (args.dump) writeFileSync(args.dump, JSON.stringify({ tail: final.body.nginx?.requestCountToday, usage: final.body.usage, today: final.body.nginx?.todayEvents }, null, 1));
  console.log(JSON.stringify(results, null, 2));
  const slow = serverLog.split("\n").filter((line) => /dashboard|took|ms/.test(line)).slice(-8);
  if (slow.length) console.log("server log:\n" + slow.join("\n"));
} finally {
  server.kill("SIGTERM");
  if (!args.keep && !args.dir) rmSync(dir, { recursive: true, force: true });
}
