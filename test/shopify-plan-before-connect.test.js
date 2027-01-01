import * as mail from "../email-template.js";
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { scopedTrackingEntries } from "../container-scope.js";
import { highestActiveShopifyPlan, isShopifyOwnerGrant, normalizeShopifyBillingState } from "../shopify-billing.js";

// A Shopify store may pick its plan before it connects a tracking container.

const source = readFileSync(new URL("../server.js", import.meta.url), "utf8");
function extractFunction(name, async = false) {
  const start = source.indexOf(`${async ? "async " : ""}function ${name}(`);
  assert.ok(start >= 0, name);
  return source.slice(start, source.indexOf("\n}\n", start) + 3);
}
const shop = "new-store.myshopify.com";
const cycleEnd = new Date(Date.now() + 30 * 86400000).toISOString();
const state = (extra = {}) => normalizeShopifyBillingState({ shop, plan: "Starter", status: "active", amount: 30, cycleEnd, founding: true, ...extra }).value;
const ended = () => state({ plan: "Free", status: "disconnected", amount: 0, cycleEnd: "", founding: false });
const free = (extra = {}) => ({ id: "t", plan: "Free", email: "owner@example.com", phone: "+27 82 000 0000", country: "ZA", subscriptionStatus: "free", paymentStatus: "free", shopifyBillingRequired: true, shopifyShop: shop, tracking: {}, ...extra });

function context(tenant) {
  const data = { tenants: [tenant] };
  const sent = [];
  const ctx = vm.createContext({
    ...mail, scopedTrackingEntries, highestActiveShopifyPlan, isShopifyOwnerGrant, config: {}, FOUNDING_FIRST_MONTH_USD: 3, FREE_CYCLE_DAYS: 30,
    withDbLock: async (fn) => fn(),
    readDatabase: async () => ({ available: true, data }),
    writeDatabase: async () => {},
    trackingForContainer: (item) => item.tracking,
    setTrackingForContainer: (item, _requests, _id, next) => { item.tracking = next; return true; },
    planRankFor: (plan) => ["Free", "Starter", "Pro", "Enterprise"].indexOf(plan),
    resourceProfileForPlan: (plan) => ({ memoryMb: 1, cpuLimit: 1, monthlyRequestLimit: plan === "Free" ? 15000 : 500000, containerLimit: 1, domainLimit: 1 }),
    tenantContainerName: () => "", tenantRequestBaselineNow: () => 0, retainShopifyPrivacyRoute: () => {}, primaryContainerId: () => "",
    paymentSettings: () => ({ ownerNotifyEmail: "sif@example.com" }),
    sendEmail: async (message) => { sent.push(message); return { ok: true }; },
  });
  vm.runInContext(["shopifyHandoverPending", "notifyOwnerShopifyPlan", "syncShopifySubscription"]
    .map((name) => extractFunction(name, name !== "shopifyHandoverPending")).join("\n"), ctx);
  return { data, sent, sync: (containerId, value) => ctx.syncShopifySubscription("t", containerId, value) };
}

test("a plan approved before connecting activates the workspace and tells the owner once", async () => {
  const { data, sent, sync } = context(free());
  assert.equal((await sync(null, state())).ok, true);
  const tenant = data.tenants[0];
  assert.deepEqual([tenant.plan, tenant.paymentProvider, tenant.paymentStatus, tenant.requestLimit, tenant.monthlyAmount], ["Starter", "shopify", "paid", 500000, 30]);
  assert.equal(tenant.foundingOffer.source, "shopify");
  assert.equal(tenant.tracking.shopify, undefined);
  await sync(null, state());
  assert.equal(data.tenants[0].shopifyStoreBilling.length, 1);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "sif@example.com");
  assert.match(sent[0].subject, /Starter, new-store\.myshopify\.com/);
  assert.match(sent[0].bodyHtml, /hasn't connected its tracking yet/);
  assert.match(sent[0].bodyHtml, /\$30 a month \(\$3 first month\)/);
});

test("the connected container takes the charge over; ending it there ends the plan", async () => {
  const { data, sent, sync } = context(free());
  await sync(null, state());
  data.tenants[0].tracking = { shopify: { shop, integrationToken: "x" } };
  await sync("", state());
  assert.equal(data.tenants[0].plan, "Starter");
  assert.equal(data.tenants[0].shopifyStoreBilling.length, 0);
  assert.equal(data.tenants[0].tracking.shopify.billing.plan, "Starter");
  assert.equal(sent.length, 1);
  await sync("", ended());
  assert.equal(data.tenants[0].plan, "Free");
});

test("an uninstall before connecting returns the workspace to Free, and never ends a connected store's plan", async () => {
  const { data, sync } = context(free());
  await sync(null, state());
  await sync(null, ended());
  assert.equal(data.tenants[0].plan, "Free");
  assert.equal(data.tenants[0].shopifyStoreBilling.length, 0);

  const connected = context(free({ tracking: { shopify: { shop: "other.myshopify.com" } } }));
  await connected.sync("", state({ shop: "other.myshopify.com", plan: "Pro", amount: 50 }));
  await connected.sync(null, ended());
  assert.equal(connected.data.tenants[0].plan, "Pro");
});

test("a workspace paid elsewhere is still refused", async () => {
  const { data, sync } = context(free({ plan: "Pro", paymentProvider: "paddle", paymentStatus: "paid", shopifyBillingRequired: false }));
  const result = await sync(null, state());
  assert.equal(result.status, 409);
  assert.equal(data.tenants[0].plan, "Pro");
  assert.equal(data.tenants[0].shopifyStoreBilling, undefined);
});
