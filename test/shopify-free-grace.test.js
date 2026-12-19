import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { requiresShopifyBilling } from "../shopify-billing.js";

const source = readFileSync(new URL("../server.js", import.meta.url), "utf8");
function extractFunction(name, async = false) {
  const start = source.indexOf(`${async ? "async " : ""}function ${name}(`);
  assert.ok(start >= 0, name);
  return source.slice(start, source.indexOf("\n}\n", start) + 3);
}
const constants = source.slice(source.indexOf("const FREE_NUDGE_THRESHOLD = 12000;"), source.indexOf("// The grace end for this cycle"));
const HOUR = 60 * 60 * 1000;

function run({ tenant, used }) {
  const emails = [];
  const foundings = [];
  const lifecycle = [];
  const data = { tenants: [tenant], customerAccounts: [{ tenantId: tenant.id, email: "owner@example.com" }] };
  const ctx = vm.createContext({
    requiresShopifyBilling,
    localDateKey: (date) => date.toISOString().slice(0, 10),
    tenantUsageInCycle: () => used,
    tenantRequestBaselineNow: () => 0,
    tenantContainerName: () => "sgtm-review",
    controlContainerLifecycle: async (name, action) => { lifecycle.push(action); return { ok: true }; },
    cyclePurchaseStats: () => ({}),
    shopifyEmailFounding: (_data, t) => (requiresShopifyBilling(t) ? { firstMonthUsd: 3, remaining: 1 } : null),
    emailFreeTierNudge: async (...args) => { emails.push("nudge"); foundings.push(args[6]); },
    emailFreeTierCapped: async (...args) => { emails.push("capped"); foundings.push(args[3]); },
    emailFreeTierGrace: async (_to, _tenant, until, _stats, founding) => { emails.push(`grace:${until}`); foundings.push(founding); },
    console: { error: () => {} },
  });
  vm.runInContext([
    constants.replace(/^const /gm, "var "),
    extractFunction("activeFreeGraceUntil"),
    extractFunction("enforceFreeTierUsage", true),
  ].join("\n"), ctx);
  return { ctx, data, emails, foundings, lifecycle, enforce: () => ctx.enforceFreeTierUsage(data) };
}

const cycleStart = new Date(Date.now() - 10 * 24 * HOUR).toISOString();
const cycleEnd = new Date(Date.now() + 20 * 24 * HOUR).toISOString();
const shopifyFree = () => ({ id: "review", plan: "Free", subscriptionStatus: "free", shopifyBillingRequired: true, cycleStart, cycleEnd, nudgedAt: "x" });

test("a Shopify workspace keeps tracking for 48 hours after the Free cap and is told once", async () => {
  const tenant = shopifyFree();
  const run1 = run({ tenant, used: 15000 });
  const before = Date.now();
  await run1.enforce();
  assert.equal(tenant.subscriptionStatus, "free");
  assert.deepEqual(run1.lifecycle, []);
  assert.equal(tenant.freeGraceCycleStart, cycleStart);
  const until = Date.parse(tenant.freeGraceUntil);
  assert.ok(until >= before + 48 * HOUR - 1000 && until <= Date.now() + 48 * HOUR);
  assert.deepEqual(run1.emails, [`grace:${tenant.freeGraceUntil}`]);
  assert.equal(run1.foundings[0]?.firstMonthUsd, 3, "the grace email carries the founding offer");
  assert.equal(run1.ctx.activeFreeGraceUntil(tenant), tenant.freeGraceUntil);

  await run1.enforce();
  assert.equal(run1.emails.length, 1, "the grace email is sent once per cycle");
  assert.deepEqual(run1.lifecycle, []);
});

test("tracking pauses when the grace ends or traffic reaches twice the cap", async () => {
  const expired = { ...shopifyFree(), freeGraceCycleStart: cycleStart, freeGraceUntil: new Date(Date.now() - 1000).toISOString() };
  const late = run({ tenant: expired, used: 16000 });
  await late.enforce();
  assert.equal(expired.subscriptionStatus, "free_capped");
  assert.deepEqual(late.lifecycle, ["stop"]);
  assert.deepEqual(late.emails, ["capped"]);
  assert.equal(late.ctx.activeFreeGraceUntil(expired), "");

  const busy = { ...shopifyFree(), freeGraceCycleStart: cycleStart, freeGraceUntil: new Date(Date.now() + 40 * HOUR).toISOString() };
  const flood = run({ tenant: busy, used: 30000 });
  await flood.enforce();
  assert.equal(busy.subscriptionStatus, "free_capped");
  assert.deepEqual(flood.lifecycle, ["stop"]);
});

test("workspaces billed outside Shopify still pause at the cap with no grace", async () => {
  const tenant = { id: "web", plan: "Free", subscriptionStatus: "free", cycleStart, cycleEnd, nudgedAt: "x" };
  const direct = run({ tenant, used: 15000 });
  await direct.enforce();
  assert.equal(tenant.subscriptionStatus, "free_capped");
  assert.equal(tenant.freeGraceUntil, undefined);
  assert.deepEqual(direct.emails, ["capped"]);
});

test("a grace from an earlier cycle is never reused", async () => {
  const tenant = { ...shopifyFree(), freeGraceCycleStart: "2026-01-01T00:00:00.000Z", freeGraceUntil: new Date(Date.now() + 10 * HOUR).toISOString() };
  const next = run({ tenant, used: 15000 });
  assert.equal(next.ctx.activeFreeGraceUntil(tenant), "");
  await next.enforce();
  assert.equal(tenant.freeGraceCycleStart, cycleStart);
  assert.ok(Date.parse(tenant.freeGraceUntil) > Date.now() + 47 * HOUR, "a fresh 48-hour grace starts");
  assert.equal(next.emails.length, 1);
});

test("the Shopify app gets Free usage and the grace end for its banner", () => {
  const ctx = vm.createContext({ tenantUsageInCycle: () => 15200 });
  vm.runInContext([
    constants.replace(/^const /gm, "var "),
    extractFunction("activeFreeGraceUntil"),
    extractFunction("shopifyWorkspaceUsage"),
  ].join("\n"), ctx);
  const graceUntil = new Date(Date.now() + 5 * HOUR).toISOString();
  const usage = ctx.shopifyWorkspaceUsage({}, { ...shopifyFree(), freeGraceCycleStart: cycleStart, freeGraceUntil: graceUntil });
  assert.deepEqual({ ...usage }, { plan: "Free", used: 15200, limit: 15000, paused: false, graceUntil });
  assert.equal(ctx.shopifyWorkspaceUsage({}, { ...shopifyFree(), subscriptionStatus: "free_capped" }).paused, true);
  assert.deepEqual({ ...ctx.shopifyWorkspaceUsage({}, { plan: "Pro" }) }, { plan: "Pro" });
});

test("dashboard and emails send Shopify workspaces straight to Shopify's plan page", () => {
  const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  const nudge = app.slice(app.indexOf("function renderUpgradeNudge("), app.indexOf("\n}\n", app.indexOf("function renderUpgradeNudge(")));
  assert.match(nudge, /window\.location\.assign\(usage\.shopifyPlanSelectionUrl\)/);
  assert.match(nudge, /Choose a plan in Shopify/);
  assert.match(extractFunction("emailFreeTierGrace", true), /upgradeCta\(tenant, "Choose a plan", founding\)/);
});
