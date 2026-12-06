import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { highestActiveShopifyPlan } from "../shopify-billing.js";
import { primaryContainerId, scopedTrackingEntries, setTrackingForContainer, trackingForContainer } from "../container-scope.js";

const source = readFileSync(new URL("../server.js", import.meta.url), "utf8");
function extractFunction(name, async = false) {
  const start = source.indexOf(`${async ? "async " : ""}function ${name}(`);
  assert.ok(start >= 0, name);
  return source.slice(start, source.indexOf("\n}\n", start) + 3);
}

const shop = "store.myshopify.com";
const RANK = { Free: 0, Starter: 1, Pro: 2, Enterprise: 3 };

function setup(tenant) {
  const lifecycle = [];
  const data = { tenants: [tenant], customerSetupRequests: [], customerAccounts: [] };
  const ctx = vm.createContext({
    data,
    withDbLock: async (fn) => fn(),
    readDatabase: async () => ({ available: true, data }),
    writeDatabase: async () => {},
    trackingForContainer, setTrackingForContainer, scopedTrackingEntries, primaryContainerId,
    retainShopifyPrivacyRoute: () => {},
    shopifyHandoverPending: () => false,
    highestActiveShopifyPlan,
    planRankFor: (plan) => RANK[plan] || 0,
    tenantContainerName: () => "sgtm-store",
    resourceProfileForPlan: (plan) => ({ monthlyRequestLimit: plan === "Free" ? 15000 : 2000000, containerLimit: 1, domainLimit: 1, memoryMb: 256, cpuLimit: 0.5 }),
    tenantRequestBaselineNow: () => 0,
    tenantUsageInCycle: () => 0,
    localDateKey: (date) => date.toISOString().slice(0, 10),
    requiresShopifyBilling: () => true,
    controlContainerLifecycle: async (_name, action) => { lifecycle.push(action); return { ok: true }; },
    clearTenantRuntimeMarkers: async (id) => { const t = data.tenants.find((x) => x.id === id); t.suspensionEnforcedAt = ""; return true; },
    resizeContainer: async () => ({ ok: true }),
    finishPaddleHandover: async () => {},
    console: { error: () => {} },
  });
  vm.runInContext([
    "var FREE_CYCLE_DAYS = 30; var FREE_HARD_CAP = 15000; var FREE_NUDGE_THRESHOLD = 12000;",
    extractFunction("syncShopifySubscription", true),
    extractFunction("markShopifyPauseEnforced", true),
    extractFunction("enforceFreeTierUsage", true),
  ].join("\n"), ctx);
  return { ctx, data, lifecycle };
}

const billing = (plan, status = plan === "Free" ? "free" : "active") => ({ shop, plan, status, amount: plan === "Free" ? 0 : 50, cycleStart: "", cycleEnd: "" });
const paidTenant = () => ({
  id: "store", plan: "Pro", subscriptionStatus: "active", paymentProvider: "shopify", suspensionEnforcedAt: "",
  tracking: { shopify: { shop, billing: billing("Pro") } },
});

test("cancelling a paid Shopify plan pauses tracking instead of starting a Free allowance", async () => {
  const tenant = paidTenant();
  const { ctx, data, lifecycle } = setup(tenant);
  const result = await ctx.syncShopifySubscription("store", "", billing("Free"));
  assert.equal(result.ok, true);
  const after = data.tenants[0];
  assert.equal(after.plan, "Free");
  assert.equal(after.subscriptionStatus, "free_capped");
  assert.ok(after.shopifyPausedAt);
  assert.ok(after.suspensionEnforcedAt, "the container stop is recorded");
  assert.deepEqual(lifecycle, ["stop"]);

  // The periodic re-sync and the Free-tier sweep keep it paused, even past the cycle end.
  await ctx.syncShopifySubscription("store", "", billing("Free"));
  assert.equal(data.tenants[0].subscriptionStatus, "free_capped");
  data.tenants[0].cycleEnd = new Date(Date.now() - 1000).toISOString();
  await ctx.enforceFreeTierUsage(data);
  assert.equal(data.tenants[0].subscriptionStatus, "free_capped");
  assert.deepEqual(lifecycle, ["stop"], "no resume on cycle rollover");
});

test("approving a plan again resumes tracking", async () => {
  const tenant = paidTenant();
  const { ctx, data, lifecycle } = setup(tenant);
  await ctx.syncShopifySubscription("store", "", billing("Free"));
  await ctx.syncShopifySubscription("store", "", billing("Starter"));
  const after = data.tenants[0];
  assert.equal(after.plan, "Starter");
  assert.equal(after.subscriptionStatus, "active");
  assert.equal(after.shopifyPausedAt, "");
  assert.equal(after.cappedAt, "");
  assert.deepEqual(lifecycle, ["stop", "start"]);
});

test("a stop that fails is retried by the Free-tier sweep", async () => {
  const tenant = paidTenant();
  const { ctx, data, lifecycle } = setup(tenant);
  ctx.controlContainerLifecycle = async (_name, action) => { lifecycle.push(action); return { ok: false }; };
  await ctx.syncShopifySubscription("store", "", billing("Free"));
  assert.equal(data.tenants[0].suspensionEnforcedAt, "");
  ctx.controlContainerLifecycle = async (_name, action) => { lifecycle.push(action); return { ok: true }; };
  await ctx.enforceFreeTierUsage(data);
  assert.ok(data.tenants[0].suspensionEnforcedAt);
  assert.deepEqual(lifecycle, ["stop", "stop"]);
});

test("uninstalling the app does not pause the workspace", async () => {
  const tenant = paidTenant();
  const { ctx, data, lifecycle } = setup(tenant);
  await ctx.syncShopifySubscription("store", "", { ...billing("Free"), status: "disconnected" });
  assert.equal(data.tenants[0].subscriptionStatus, "free");
  assert.equal(data.tenants[0].shopifyPausedAt, "");
  assert.deepEqual(lifecycle, []);
});

test("a store that never paid keeps the normal Free behaviour", async () => {
  const tenant = { id: "store", plan: "Free", subscriptionStatus: "free", paymentProvider: "shopify", tracking: { shopify: { shop } } };
  const { ctx, data, lifecycle } = setup(tenant);
  await ctx.syncShopifySubscription("store", "", billing("Free"));
  assert.equal(data.tenants[0].subscriptionStatus, "free");
  assert.equal(data.tenants[0].shopifyPausedAt, "");
  assert.deepEqual(lifecycle, []);
});

test("the billing offer reports why tracking is paused", () => {
  const start = source.indexOf("function shopifyBillingOffer(");
  const fn = source.slice(start, source.indexOf("\n}\n", start) + 3);
  const ctx = vm.createContext({
    shopifyHandoverPending: () => false, shopifyHandoverFor: () => null, shopifyFoundingEligible: () => false,
    foundingOfferState: () => ({ open: false, remaining: 0 }), config: { foundingOfferLimit: 0 }, FOUNDING_FIRST_MONTH_USD: 3,
  });
  vm.runInContext(fn, ctx);
  const offer = (tenant) => ctx.shopifyBillingOffer({ tenants: [tenant] }, tenant).paused;
  assert.equal(offer({ plan: "Free", subscriptionStatus: "free_capped", shopifyPausedAt: "2026-12-07" }), "cancelled");
  assert.equal(offer({ plan: "Free", subscriptionStatus: "free_capped" }), "limit");
  assert.equal(offer({ plan: "Free", subscriptionStatus: "free" }), "");
});
