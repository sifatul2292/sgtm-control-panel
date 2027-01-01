import * as mail from "../email-template.js";
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import {
  isShopifyOwnerGrant,
  ownerPlanChangeBlocker,
  requiresShopifyBilling,
  shopifyFoundingEligible,
  shopifyPlanSelectionUrl,
  shopifyShopForTenant
} from "../shopify-billing.js";

// An owner plan change on a Shopify store is a free grant: never a Tagioo
// invoice, never bKash/Nagad numbers, and a plan picked in Shopify replaces it.

const source = readFileSync(new URL("../server.js", import.meta.url), "utf8");
function extractFunction(name, async = false) {
  const start = source.indexOf(`${async ? "async " : ""}function ${name}(`);
  assert.ok(start >= 0, name);
  return source.slice(start, source.indexOf("\n}\n", start) + 3);
}
const DAY = 24 * 60 * 60 * 1000;
const profile = (plan) => ({ memoryMb: plan === "Free" ? 320 : 1024, cpuLimit: plan === "Free" ? "0.25" : "0.75", monthlyRequestLimit: plan === "Free" ? 15000 : 2000000, containerLimit: plan === "Free" ? 1 : 3, domainLimit: 1 });
const shopifyFree = (extra = {}) => ({ id: "review", plan: "Free", subscriptionStatus: "free", paymentStatus: "free", shopifyBillingRequired: true, shopifyShop: "review-store.myshopify.com", ...extra });
const grant = (renewalDate, extra = {}) => shopifyFree({
  plan: "Pro", subscriptionStatus: "active", paymentStatus: "paid", paymentProvider: "manual", monthlyAmount: 0,
  planUpdatedAt: new Date(Date.parse(renewalDate) - 30 * DAY).toISOString(),
  paidAt: new Date(Date.parse(renewalDate) - 30 * DAY).toISOString(),
  renewalDate, renewalReminder: 99,
  shopifyOwnerGrant: { plan: "Pro", grantedAt: new Date(Date.parse(renewalDate) - 30 * DAY).toISOString(), endsAt: renewalDate },
  ...extra
});

test("the owner can give a Free Shopify store a plan, but not change a plan it pays for", () => {
  assert.equal(ownerPlanChangeBlocker(shopifyFree()), "");
  // A connected store on Free is recorded as paymentProvider "shopify" by the app's billing sync.
  assert.equal(ownerPlanChangeBlocker(shopifyFree({ paymentProvider: "shopify" })), "");
  assert.match(ownerPlanChangeBlocker(shopifyFree({ plan: "Pro", paymentProvider: "shopify", paymentStatus: "paid" })), /billing provider/);
  assert.match(ownerPlanChangeBlocker({ plan: "Pro", paymentProvider: "paddle" }), /billing provider/);
  assert.match(ownerPlanChangeBlocker({ plan: "Pro", lifetimeAccess: true }), /lifetime/);
  assert.equal(ownerPlanChangeBlocker({ plan: "Pro", paymentProvider: "manual" }), "");
});

test("a manual paid plan on a Shopify store is an owner grant; a pending tagioo.com handover is not", () => {
  const until = new Date(Date.now() + 10 * DAY).toISOString();
  assert.equal(isShopifyOwnerGrant(grant(until)), true);
  assert.equal(isShopifyOwnerGrant(grant(until, { shopifyHandover: { plan: "Pro" } })), false);
  assert.equal(isShopifyOwnerGrant(grant(until, { shopifyHandover: { plan: "Pro", completedAt: "2026-12-01" } })), true);
  assert.equal(isShopifyOwnerGrant({ ...grant(until), shopifyBillingRequired: false, shopifyShop: "" }), false);
  assert.equal(isShopifyOwnerGrant(shopifyFree()), false);
  assert.equal(isShopifyOwnerGrant(grant(until, { paymentProvider: "shopify" })), false);
});

test("a free grant keeps the store's $3 founding offer; a paid plan does not", () => {
  const until = new Date(Date.now() + 10 * DAY).toISOString();
  assert.equal(shopifyFoundingEligible(grant(until), true), true);
  assert.equal(shopifyFoundingEligible(grant(until, { foundingOffer: { plan: "Pro" } }), true), false);
  assert.equal(shopifyFoundingEligible(shopifyFree({ plan: "Pro", paymentStatus: "paid", paymentProvider: "shopify" }), true), false);
  assert.equal(shopifyFoundingEligible(grant(until), false), false);
});

function planChangeContext(tenant) {
  const data = { tenants: [tenant], customerAccounts: [{ tenantId: tenant.id, email: "owner@example.com", fullName: "Store Owner" }], provisioning: { requests: [] }, payments: [] };
  const emails = [];
  const ctx = vm.createContext({
    planResourceProfiles: { Free: profile("Free"), Starter: profile("Starter"), Pro: profile("Pro") },
    resourceProfileForPlan: profile,
    withDbLock: async (fn) => fn(),
    readDatabase: async () => ({ available: true, data }),
    writeDatabase: async () => {},
    controlContainerLifecycle: async () => ({ ok: true }),
    resizeContainer: async () => ({ ok: true }),
    readFile: async () => "", writeFile: async () => {},
    ownerPlanChangeBlocker, requiresShopifyBilling,
    monthlyAmountForPlan: (plan) => ({ Starter: 2900, Pro: 4900 }[plan] || 0),
    tenantRequestBaselineNow: () => 0,
    EXTRA_CONTAINER_PRICE: 1000, FREE_CYCLE_DAYS: 30,
    emailShopifyPlanGranted: async (to, name, t) => { emails.push(["granted", to, t.plan]); },
    emailPlanUpgradedByAdmin: async (to, name, plan) => { emails.push(["admin", to, plan]); },
  });
  vm.runInContext(extractFunction("changeTenantPlan", true), ctx);
  return { ctx, data, emails };
}

test("an owner plan change on a Shopify store is recorded as a free grant with no amount owed", async () => {
  const { ctx, data, emails } = planChangeContext(shopifyFree({ paymentProvider: "shopify" }));
  const result = await ctx.changeTenantPlan("review", "Pro");
  assert.equal(result.ok, true);
  const tenant = data.tenants[0];
  assert.equal(tenant.plan, "Pro");
  assert.equal(tenant.paymentProvider, "manual");
  assert.equal(tenant.monthlyAmount, 0);
  assert.equal(tenant.shopifyOwnerGrant.plan, "Pro");
  assert.equal(tenant.shopifyOwnerGrant.endsAt, tenant.renewalDate);
  assert.equal(isShopifyOwnerGrant(tenant), true);
  assert.deepEqual(emails, [["granted", "owner@example.com", "Pro"]]);

  // Back to Free clears the grant.
  await ctx.changeTenantPlan("review", "Free");
  assert.equal(data.tenants[0].shopifyOwnerGrant, null);
  assert.equal(data.tenants[0].paymentProvider, "");
});

test("a plan change for a store billed outside Shopify keeps the manual price and email", async () => {
  const { ctx, data, emails } = planChangeContext({ id: "review", plan: "Free", subscriptionStatus: "free", paymentStatus: "free" });
  await ctx.changeTenantPlan("review", "Pro");
  assert.equal(data.tenants[0].monthlyAmount, 4900);
  assert.equal(data.tenants[0].shopifyOwnerGrant, null);
  assert.deepEqual(emails, [["admin", "owner@example.com", "Pro"]]);
});

test("a store paying through Shopify cannot be changed from the admin", async () => {
  const { ctx, data } = planChangeContext(shopifyFree({ plan: "Starter", paymentProvider: "shopify", paymentStatus: "paid", subscriptionStatus: "active" }));
  const result = await ctx.changeTenantPlan("review", "Pro");
  assert.equal(result.status, 409);
  assert.equal(data.tenants[0].plan, "Starter");
});

function renewalContext(tenant) {
  const data = { tenants: [tenant], customerAccounts: [{ tenantId: tenant.id, email: "owner@example.com" }], payments: [] };
  const emails = [];
  const ctx = vm.createContext({
    planResourceProfiles: { Free: profile("Free"), Starter: profile("Starter"), Pro: profile("Pro") },
    resourceProfileForPlan: profile,
    tenantContainerName: () => "sgtm-review",
    requiresShopifyBilling, isShopifyOwnerGrant,
    shopifyEmailFounding: () => ({ firstMonthUsd: 3 }),
    emailRenewalReminder: async () => { emails.push("bkash-reminder"); },
    emailShopifyPlanEnding: async (_to, _t, daysLeft, founding) => { emails.push(`ending:${daysLeft}:${founding?.firstMonthUsd}`); },
    billingCycleConfig: { monthly: {} },
    computeCycleAmount: () => 4900,
    nextInvoiceNo: () => "review-INV009",
    tenantRequestBaselineNow: () => 0,
    planRankFor: (plan) => ["Free", "Starter", "Pro"].indexOf(plan),
    FREE_CYCLE_DAYS: 30,
  });
  vm.runInContext([
    source.slice(source.indexOf("const RENEWAL_REMINDER_DAYS"), source.indexOf("// Evaluate manual paid plans")).replace(/^const /gm, "var "),
    extractFunction("validDate"),
    extractFunction("enforcePaidRenewals", true),
  ].join("\n"), ctx);
  return { data, emails, run: () => ctx.enforcePaidRenewals(data) };
}

// Moves a grant's whole 30-day window (the sweep re-derives a renewal date
// that does not match planUpdatedAt + 30 days).
function endGrantAt(tenant, msFromNow) {
  const end = Date.now() + msFromNow;
  tenant.renewalDate = new Date(end).toISOString();
  tenant.planUpdatedAt = tenant.paidAt = new Date(end - 30 * DAY).toISOString();
}

test("a granted Shopify store gets one Shopify heads-up and never a bKash renewal reminder", async () => {
  const tenant = grant(new Date(Date.now() + 6 * DAY).toISOString());
  const { emails, run } = renewalContext(tenant);
  await run();
  assert.deepEqual(emails, [], "nothing 6 days out");
  endGrantAt(tenant, 2 * DAY + 60_000);
  await run();
  await run();
  assert.deepEqual(emails, ["ending:3:3"], "one heads-up, with the founding offer");
  endGrantAt(tenant, 12 * 60 * 60 * 1000);
  await run();
  assert.deepEqual(emails, ["ending:3:3"]);
});

test("an ended Shopify grant goes back to Free with no invoice and a Shopify email", async () => {
  const tenant = grant(new Date(Date.now() - 60_000).toISOString(), { scheduledPlan: "Starter", scheduledPlanCycle: "monthly" });
  const { emails, run } = renewalContext(tenant);
  const actions = await run();
  assert.equal(tenant.plan, "Free");
  assert.equal(tenant.paymentStatus, "free");
  assert.equal(tenant.paymentProvider, "");
  assert.equal(tenant.shopifyOwnerGrant, null);
  assert.equal(tenant.pendingInvoiceNo, "");
  assert.equal(tenant.pendingAmount, 0);
  assert.equal(tenant.scheduledPlan, "");
  assert.deepEqual(emails, []);
  assert.equal(actions.length, 1);
  assert.equal(actions[0].type, "fallback");
  assert.equal(actions[0].shopify, true);
  assert.equal(actions[0].previousPlan, "Pro");
  const runner = source.slice(source.indexOf('if (action.type === "fallback" || action.type === "email")'));
  assert.match(runner.slice(0, 400), /if \(action\.shopify\) emailShopifyPlanEnded\(action\.toEmail, tenant, action\.previousPlan, shopifyEmailFounding\(data, tenant\)\)/);
});

test("manual bKash plans outside Shopify keep their renewal reminders and invoice", async () => {
  const tenant = { id: "bd", plan: "Pro", subscriptionStatus: "active", paymentStatus: "paid", paymentProvider: "manual",
    planUpdatedAt: new Date(Date.now() - 28 * DAY).toISOString(), paidAt: new Date(Date.now() - 28 * DAY).toISOString(),
    renewalDate: new Date(Date.now() + 2 * DAY + 60_000).toISOString(), renewalReminder: 99 };
  const { emails, run } = renewalContext(tenant);
  await run();
  assert.deepEqual(emails, ["bkash-reminder"]);
});

test("the Shopify app is told about an active grant", () => {
  assert.match(extractFunction("shopifyBillingOffer"), /grant: isShopifyOwnerGrant\(tenant\) \? \{ plan: tenant\.plan, endsAt: tenant\.renewalDate \|\| "" \} : null/);
});

test("a plan picked in Shopify replaces an owner grant instead of being refused", () => {
  const sync = extractFunction("syncShopifySubscription", true);
  assert.match(sync, /!shopifyHandoverPending\(tenant\)\s*&& !isShopifyOwnerGrant\(tenant\)\)/);
  assert.match(sync, /paymentProvider: "shopify",\s*shopifyOwnerGrant: null,/);
});

function renderEmail(name, args) {
  const sent = [];
  const ctx = vm.createContext({
    ...mail, requiresShopifyBilling, shopifyPlanSelectionUrl, shopifyShopForTenant,
    sendEmail: async (message) => { sent.push(message); return { ok: true }; },
  });
  vm.runInContext([
    extractFunction("escapeHtml"),
    extractFunction("foundingFirstMonthUsd"),
    extractFunction("upgradeCta"),
    extractFunction("formatEmailDate"),
    extractFunction("shopifyPlanButton"),
    extractFunction(name, true),
  ].join("\n"), ctx);
  return ctx[name](...args).then(() => sent[0]);
}

test("grant emails point at Shopify and never ask for a Tagioo payment", async () => {
  const tenant = grant("2027-01-17T10:00:00.000Z");
  const granted = await renderEmail("emailShopifyPlanGranted", ["owner@example.com", "Store Owner", tenant]);
  assert.equal(granted.subject, "Your store has Tagioo Pro free until January 17, 2027");
  assert.match(granted.bodyHtml, /review-store\.myshopify\.com/);
  assert.match(granted.bodyHtml, /Nothing is charged/);
  const ending = await renderEmail("emailShopifyPlanEnding", ["owner@example.com", tenant, 3, { firstMonthUsd: 3 }]);
  assert.equal(ending.subject, "Your free Tagioo Pro plan ends in 3 days");
  assert.match(ending.bodyHtml, /Claim your \$3 first month/);
  const ended = await renderEmail("emailShopifyPlanEnded", ["owner@example.com", shopifyFree(), "Pro", null]);
  assert.equal(ended.subject, "Your store is back on Tagioo Free");
  assert.match(ended.bodyHtml, /Choose a plan in Shopify/);
  for (const email of [granted, ending, ended]) {
    assert.match(email.bodyHtml, /https:\/\/admin\.shopify\.com\/store\/review-store\/apps\/tagioo-tracking/);
    assert.doesNotMatch(email.bodyHtml, /bKash|Nagad|Paddle|#billing|invoice/i);
  }
});
