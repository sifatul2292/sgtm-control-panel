import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import vm from "node:vm";
import { attachEventHistory } from "../history-archive.js";

const server = readFileSync(new URL("../server.js", import.meta.url), "utf8");
const between = (start, end) => server.slice(server.indexOf(start), server.indexOf(end, server.indexOf(start)));
const tick = () => new Promise((resolve) => setImmediate(resolve));

function ownerCache() {
  const builds = [];
  const context = vm.createContext({
    process: { env: { OWNER_DASHBOARD_STALE_WAIT_MS: "50" } }, Date, Promise, setTimeout, clearTimeout,
    unavailable: (message) => ({ message }),
    getDashboardData: () => new Promise((resolve, reject) => builds.push({ resolve, reject }))
  });
  vm.runInContext(`${between("function withTimeout(", "\n}\n")}\n}\n${between("// ── Owner dashboard cache", "function provisioningRequestsForTenant(")}`, context);
  return {
    builds,
    load: () => context.getDashboardDataCached(),
    invalidate: (options) => context.invalidateOwnerDashboardCache(options),
    age: (ms) => vm.runInContext(`ownerDashboardCache.at -= ${ms}; ownerDashboardLastAccess -= ${ms};`, context)
  };
}

test("owner dashboard has no interval rebuild", () => {
  const source = between("// ── Owner dashboard cache", "function provisioningRequestsForTenant(");
  assert.doesNotMatch(source, /setInterval/);
});

test("mutations with no owner on the panel do not rebuild; the next owner load does", async () => {
  const cache = ownerCache();
  const cold = cache.load();
  cache.builds[0].resolve({ total: 1 });
  assert.equal((await cold).timing.cache, "miss");
  cache.age(20 * 60 * 1000);   // owner left 20 minutes ago
  cache.invalidate();
  cache.invalidate();
  assert.equal(cache.builds.length, 1);
  const next = cache.load();
  await tick();
  assert.equal(cache.builds.length, 2);
  cache.builds[1].resolve({ total: 2 });
  const result = await next;
  assert.equal(result.total, 2);
  assert.equal(result.timing.cache, "refreshed");
  assert.equal((await cache.load()).timing.cache, "fresh");
});

test("a mutation while the owner is active rebuilds once in the background", async () => {
  const cache = ownerCache();
  const cold = cache.load();
  cache.builds[0].resolve({ total: 1 });
  await cold;
  cache.invalidate();
  assert.equal(cache.builds.length, 2);
  cache.builds[1].resolve({ total: 2 });
  await tick();
  const result = await cache.load();
  assert.equal(result.total, 2);
  assert.equal(result.timing.cache, "fresh");

  cache.invalidate();
  cache.invalidate();   // joins the rebuild already running
  assert.equal(cache.builds.length, 3);
  cache.builds[2].resolve({ total: 3 });
  await tick();
  // The second mutation may have missed that build, so the next load refreshes.
  const next = cache.load();
  assert.equal(cache.builds.length, 4);
  cache.builds[3].resolve({ total: 4 });
  assert.equal((await next).total, 4);
});

test("a slow refresh falls back to the stale payload and caches the result later", async () => {
  const cache = ownerCache();
  const cold = cache.load();
  cache.builds[0].resolve({ total: 1 });
  await cold;
  cache.age(60 * 1000);
  const stale = await cache.load();
  assert.equal(stale.total, 1);
  assert.equal(stale.timing.cache, "stale");
  cache.builds[1].resolve({ total: 2 });
  await tick();
  assert.equal((await cache.load()).total, 2);
});

test("a mutation during a build makes the next load refresh again", async () => {
  const cache = ownerCache();
  const cold = cache.load();
  cache.invalidate();
  cache.builds[0].resolve({ total: 1 });
  await cold;
  const next = cache.load();
  await tick();
  assert.equal(cache.builds.length, 2);
  cache.builds[1].resolve({ total: 2 });
  assert.equal((await next).total, 2);
});

test("a structural change during a build is not cached", async () => {
  const cache = ownerCache();
  const cold = cache.load();
  cache.invalidate({ structural: true });
  cache.builds[0].resolve({ rows: 1 });
  await cold;
  const next = cache.load();
  assert.equal(cache.builds.length, 2);
  cache.builds[1].resolve({ rows: 2 });
  const result = await next;
  assert.equal(result.rows, 2);
  assert.equal(result.timing.cache, "miss");
});

function dbCache() {
  const file = { ino: 1, size: 10, mtimeMs: 1 };
  const reads = [];
  const context = vm.createContext({
    Promise,
    databasePath: "/data/history.json",
    stat: async () => ({ ...file }),
    readDatabase: () => new Promise((resolve) => reads.push((value) => resolve({ available: true, data: value })))
  });
  vm.runInContext(between("let dbReadCacheEntry = null;", "async function writeDatabase("), context);
  return { file, reads, read: () => context.readDatabaseCached(), write: () => vm.runInContext("dbWriteGeneration += 1;", context) };
}

test("the parsed database is reused until the file changes", async () => {
  const db = dbCache();
  const first = db.read();
  const duplicate = db.read();
  await tick();
  assert.equal(db.reads.length, 1);
  db.reads[0]({ version: 1 });
  assert.equal(await first, await duplicate);
  assert.equal((await db.read()).data.version, 1);
  assert.equal(db.reads.length, 1);

  db.write();
  const afterWrite = db.read();
  await tick();
  assert.equal(db.reads.length, 2);
  db.reads[1]({ version: 2 });
  assert.equal((await afterWrite).data.version, 2);

  db.file.mtimeMs = 2;   // edited outside this process
  const afterEdit = db.read();
  await tick();
  assert.equal(db.reads.length, 3);
  db.reads[2]({ version: 3 });
  assert.equal((await afterEdit).data.version, 3);
});

test("a read that started before a write does not repopulate the cache", async () => {
  const db = dbCache();
  const before = db.read();
  await tick();
  db.write();
  const after = db.read();
  await tick();
  assert.equal(db.reads.length, 2);
  db.reads[1]({ version: 2 });
  db.reads[0]({ version: 1 });
  assert.equal((await before).data.version, 1);
  assert.equal((await after).data.version, 2);
  assert.equal((await db.read()).data.version, 2);
  assert.equal(db.reads.length, 2);
});

test("read-only snapshots share one unpacked event history; writers get their own", () => {
  const history = { tenant: { "2026-10-27": { total: 5 } } };
  const archive = () => ({ codec: "gzip-json-v1", data: gzipSync(JSON.stringify(history)).toString("base64") });
  // Separate string instances with equal bytes, as two reads of one file produce.
  const source = (value) => ({ tenantEventHistoryArchive: { ...value, data: `${value.data}` } });
  const packed = archive();
  const first = attachEventHistory({}, source(packed), { shared: true });
  const second = attachEventHistory({}, source(packed), { shared: true });
  assert.equal(first.tenantEventHistory, second.tenantEventHistory);
  const writer = attachEventHistory({}, source(packed));
  assert.notEqual(writer.tenantEventHistory, first.tenantEventHistory);
  assert.deepEqual(writer.tenantEventHistory, history);

  history.tenant["2026-10-27"].total = 6;
  const changed = attachEventHistory({}, source(archive()), { shared: true });
  assert.equal(changed.tenantEventHistory.tenant["2026-10-27"].total, 6);
  assert.equal(first.tenantEventHistory.tenant["2026-10-27"].total, 5);
});

test("owner reads and the per-minute persistence leave the event archive packed", () => {
  const historySummary = between("async function getHistorySummary()", "\n}\n");
  assert.doesNotMatch(historySummary, /tenantEventHistory/);
  const persist = between("async function persistDailySummaryLocked(", "\n// Read-only history for the dashboard hot path");
  const touches = persist.split("\n").filter((line) => /tenantEventHistory|storeTenantEventSnapshot\(/.test(line));
  assert.ok(touches.length >= 3);
  for (const line of touches) assert.match(line, /if \(snapshotEventHistory\)/);
});
