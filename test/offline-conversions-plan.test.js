import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const server = readFileSync(new URL("../server.js", import.meta.url), "utf8");
const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const cut = (source, from, to) => {
  const start = source.indexOf(from);
  assert.ok(start >= 0, from);
  return source.slice(start, source.indexOf(to, start) + to.length);
};

const CSV = "event_name,email\nPurchase,a@example.com";
function upload(tenant, options = {}, metaOk = true) {
  let sent = 0;
  const ctx = vm.createContext({
    parseOfflineCsv: () => ({ rows: [{ event_name: "Purchase" }], errors: [] }),
    tenantForSession: async () => tenant,
    buildOfflineMetaEvents: (rows) => ({ events: rows, rowErrors: [] }),
    storeCountry: () => "",
    sendMetaOfflineConversions: async (_, events) => { sent += events.length; return metaOk ? { ok: true, sent: events.length } : { ok: false, sent: 0, fbErrors: ["Invalid token"] }; },
    recordOfflineUpload: async () => {},
    invalidateCustomerDashboardCache: () => {}
  });
  vm.runInContext([
    cut(server, "const planRankOrder =", ";\n"),
    cut(server, "const planRankFor =", ";\n"),
    cut(server, "async function handleOfflineConversionUpload(", "\n}\n"),
    "globalThis.run = handleOfflineConversionUpload;"
  ].join("\n"), ctx);
  return ctx.run({ tenantId: "t", role: "customer" }, CSV, options).then((result) => ({ ...result, sentToMeta: sent }));
}
const tenantOn = (plan, extra = {}) => ({ id: "t", plan, tracking: { meta: { pixelId: "1", capiToken: "x" } }, ...extra });

test("offline uploads below Pro are refused before anything reaches Meta", async () => {
  for (const plan of ["Free", "Starter", "Growth", "", undefined]) {
    for (const validateOnly of [true, false]) {
      const result = await upload(tenantOn(plan), { validateOnly });
      assert.equal(result.status, 403, String(plan));
      assert.equal(result.sentToMeta, 0, String(plan));
      assert.match(result.errors[0], /Pro and Enterprise/);
    }
  }
});

test("an unpaid upgrade to Pro does not unlock offline uploads", async () => {
  assert.equal((await upload(tenantOn("Starter", { pendingPlan: "Pro" }))).status, 403);
});

test("Pro, Enterprise and the legacy Agency plan can validate and upload", async () => {
  for (const plan of ["Pro", "Enterprise", "Agency"]) {
    assert.equal((await upload(tenantOn(plan), { validateOnly: true })).willSend, 1, plan);
    const result = await upload(tenantOn(plan));
    assert.equal(result.status, 200, plan);
    assert.equal(result.sentToMeta, 1, plan);
  }
});

test("a finished upload answers with a real HTTP status, not the log label", async () => {
  const done = await upload(tenantOn("Pro"));
  assert.deepEqual([done.status, done.sent, done.received], [200, 1, 1]);
  const refused = await upload(tenantOn("Pro"), {}, false);
  assert.equal(refused.status, 502);
  assert.deepEqual([...refused.errors], ["Invalid token"]);
});

function page(usage, tracking = { meta: { hasToken: true } }, { container = "", typed = "" } = {}) {
  const field = { value: typed };
  const mount = { dataset: { container }, querySelector: (id) => (id === "#offlineCsvInput" ? field : null), set innerHTML(html) { this.html = html; field.value = ""; } };
  const els = { offlineConversionsBody: mount };
  vm.runInNewContext(`${cut(app, "const planRank =", ";\n")}
    let offlineTracking = tracking; let selectedCustomerContainerId = ""; const OFFLINE_CSV_HEADER = "event_name";
    const offlineUploadHistoryHtml = () => ""; const wireOfflineConversions = () => {};
    ${cut(app, "function paintOfflineConversions()", "\n}\n")}
    paintOfflineConversions();`, { els, tracking, latestData: usage && { usage }, escapeHtml: String });
  page.typed = field.value;
  return mount.html;
}

test("the page offers an upgrade below Pro and keeps cookie settings open to all", () => {
  for (const plan of ["Free", "Starter"]) {
    const html = page({ plan });
    assert.match(html, /id="offlineUpgradeBtn"/);
    assert.doesNotMatch(html, /id="offlineSendBtn"/);
    assert.match(html, /id="cookieExtSaveBtn"/);
  }
  for (const usage of [{ plan: "Pro" }, { plan: "Enterprise" }, null]) assert.match(page(usage), /id="offlineSendBtn"/);
  assert.match(page({ plan: "Pro" }, { meta: {} }), /id="offlineGoSetupBtn"/);
});

test("a background repaint keeps pasted rows, but not across containers", () => {
  page({ plan: "Pro" }, undefined, { typed: CSV });
  assert.equal(page.typed, CSV);
  page({ plan: "Pro" }, undefined, { typed: CSV, container: "other" });
  assert.equal(page.typed, "");
});
