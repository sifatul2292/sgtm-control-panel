import * as mail from "../email-template.js";
import { storeHost } from "../founding-funnel.js";
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { createHmac, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  SHOPIFY_HANDOFF_TTL_MS,
  SIGNUP_STORE_PLATFORMS,
  makeShopifyHandoffCookie,
  normalizeShopDomain,
  readShopifyHandoffCookie,
  requiresShopifyBilling,
  shopifyAdoptionBlocker,
  shopifyFoundingEligible,
  shopifyHandoverFor,
  shopifyPlanSelectionUrl,
  shopifyShopForTenant
} from "../shopify-billing.js";

const source = readFileSync(new URL("../server.js", import.meta.url), "utf8");
const sign = (value) => createHmac("sha256", "test-secret").update(value).digest("hex");
function extractFunction(name, async = false) {
  const start = source.indexOf(`${async ? "async " : ""}function ${name}(`);
  assert.ok(start >= 0, name);
  return source.slice(start, source.indexOf("\n}\n", start) + 3);
}
const extractBetween = (start, end) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));

test("handoff cookie carries only a signed, unexpired myshopify shop", () => {
  const now = Date.now();
  const cookie = makeShopifyHandoffCookie("Review-Store.myshopify.com", sign, now);
  assert.equal(readShopifyHandoffCookie(cookie, sign, now + 1000), "review-store.myshopify.com");
  assert.equal(readShopifyHandoffCookie(cookie, sign, now + SHOPIFY_HANDOFF_TTL_MS + 1), "");
  const [, signature] = cookie.split(".");
  const forged = `${Buffer.from(`other-store.myshopify.com:${now}`).toString("base64url")}.${signature}`;
  assert.equal(readShopifyHandoffCookie(forged, sign, now), "");
  assert.equal(readShopifyHandoffCookie("", sign, now), "");
  assert.equal(readShopifyHandoffCookie("garbage", sign, now), "");
  assert.equal(normalizeShopDomain("evil.example.com"), "");
});

test("plan selection URL points at Shopify App Pricing in the merchant's admin", () => {
  assert.equal(
    shopifyPlanSelectionUrl("review-store.myshopify.com"),
    "https://admin.shopify.com/store/review-store/apps/tagioo-tracking"
  );
  assert.equal(shopifyPlanSelectionUrl(""), "");
  assert.equal(shopifyShopForTenant({ shopifyShop: "a.myshopify.com", tracking: { shopify: { shop: "b.myshopify.com" } } }), "b.myshopify.com");
  assert.equal(shopifyShopForTenant({ shopifyShop: "a.myshopify.com" }), "a.myshopify.com");
});

test("externally paid or pending-claim workspaces cannot be switched to Shopify billing", () => {
  assert.match(shopifyAdoptionBlocker({ id: "t", plan: "Pro", paymentStatus: "paid", paymentProvider: "paddle" }), /billed outside Shopify/);
  assert.match(shopifyAdoptionBlocker({ id: "t", plan: "Free" }, [{ tenantId: "t", status: "pending" }]), /waiting for confirmation/);
  assert.equal(shopifyAdoptionBlocker({ id: "t", plan: "Free", paymentStatus: "free" }, [{ tenantId: "t", status: "rejected" }]), "");
  assert.equal(shopifyAdoptionBlocker({ id: "t", plan: "Pro", paymentStatus: "paid", paymentProvider: "shopify" }), "");
});

function adoptionContext(data) {
  let writes = 0;
  const ctx = vm.createContext({
    requiresShopifyBilling, shopifyAdoptionBlocker, shopifyHandoverFor, normalizeShopDomain,
    withDbLock: async (fn) => fn(),
    readDatabase: async () => ({ available: true, data }),
    writeDatabase: async () => { writes++; },
    resourceProfileForPlan: () => ({ monthlyRequestLimit: 15000, containerLimit: 1, domainLimit: 1 }),
    tenantRequestBaselineNow: () => 0,
    FREE_CYCLE_DAYS: 30,
  });
  vm.runInContext([
    extractFunction("checkoutRequired"),
    extractFunction("unpaidSignupReleasable"),
    extractFunction("unpaidSignupReleasedToFree"),
    extractFunction("adoptShopifyBilling", true),
    extractFunction("paymentInstructionsFor"),
    extractFunction("paddleCheckoutConfigFor"),
  ].join("\n"), ctx);
  return { ctx, writes: () => writes };
}

test("a staged Paddle/bKash signup from Shopify is released to Free and becomes Shopify-billed", async () => {
  const tenant = { id: "test", plan: "Free", subscriptionStatus: "pending_payment", paymentStatus: "pending", pendingPlan: "Enterprise", pendingAmount: 100, pendingInvoiceNo: "test-INV001" };
  const data = { tenants: [tenant], payments: [] };
  const { ctx, writes } = adoptionContext(data);
  const result = await ctx.adoptShopifyBilling("test", "review-store.myshopify.com");
  assert.equal(result.ok, true);
  assert.equal(writes(), 1);
  const adopted = data.tenants[0];
  assert.equal(adopted.shopifyBillingRequired, true);
  assert.equal(adopted.shopifyShop, "review-store.myshopify.com");
  assert.equal(adopted.subscriptionStatus, "free");
  assert.equal(adopted.pendingPlan, "");
  assert.equal(adopted.pendingInvoiceNo, "");
  assert.equal(requiresShopifyBilling(adopted), true);
  assert.equal(ctx.checkoutRequired(adopted, data), false);
  assert.equal(ctx.paymentInstructionsFor(adopted, data), null);
  assert.equal(ctx.paddleCheckoutConfigFor(adopted).enabled, false);
});

test("adoption refuses an externally paid workspace without writing", async () => {
  const data = { tenants: [{ id: "paid", plan: "Pro", paymentStatus: "paid", paymentProvider: "paddle", subscriptionStatus: "active" }], payments: [] };
  const { ctx, writes } = adoptionContext(data);
  const result = await ctx.adoptShopifyBilling("paid", "review-store.myshopify.com");
  assert.equal(result.ok, false);
  assert.equal(result.status, 409);
  assert.equal(writes(), 0);
  assert.equal(data.tenants[0].shopifyBillingRequired, undefined);
});

test("a Paddle-paid workspace keeps its plan and records the Shopify handover", async () => {
  const renewalDate = new Date(Date.now() + 20.5 * 86400000).toISOString();
  const data = { tenants: [{ id: "paid", plan: "Starter", paymentStatus: "paid", paymentProvider: "paddle", subscriptionStatus: "active", paddleSubscriptionId: "sub_test", renewalDate }], payments: [] };
  const { ctx, writes } = adoptionContext(data);
  const result = await ctx.adoptShopifyBilling("paid", "review-store.myshopify.com");
  assert.equal(result.ok, true);
  assert.equal(writes(), 1);
  const adopted = data.tenants[0];
  assert.equal(adopted.plan, "Starter");
  assert.equal(adopted.paymentProvider, "paddle");
  assert.equal(adopted.shopifyBillingRequired, true);
  assert.equal(adopted.shopifyHandover.plan, "Starter");
  assert.equal(adopted.shopifyHandover.trialDays, 21);
  assert.equal(adopted.shopifyHandover.paddleSubscriptionId, "sub_test");
  assert.equal(adopted.shopifyHandover.shop, "review-store.myshopify.com");
});

test("handover trial days cover the paid period and founding is once per store", () => {
  const now = Date.parse("2026-12-05T00:00:00Z");
  const paid = { plan: "Pro", paymentStatus: "paid", paymentProvider: "paddle", paddleSubscriptionId: "sub", renewalDate: "2027-01-05T00:00:00Z" };
  assert.equal(shopifyHandoverFor(paid, now).trialDays, 31);
  assert.equal(shopifyHandoverFor({ ...paid, renewalDate: "2026-12-04T00:00:00Z" }, now), null);
  assert.equal(shopifyHandoverFor({ ...paid, paymentProvider: "shopify" }, now), null);
  assert.equal(shopifyHandoverFor({ ...paid, lifetimeAccess: true }, now), null);
  assert.equal(shopifyHandoverFor({ ...paid, paymentProvider: "", paddleSubscriptionId: "" }, now).paddleSubscriptionId, "");
  assert.equal(shopifyFoundingEligible({ plan: "Free", paymentStatus: "free" }, true), true);
  assert.equal(shopifyFoundingEligible({ plan: "Free", paymentStatus: "free" }, false), false);
  assert.equal(shopifyFoundingEligible({ plan: "Free", foundingOffer: { discountId: "x" } }, true), false);
  assert.equal(shopifyFoundingEligible({ plan: "Free", lastPaddleSubscriptionId: "sub" }, true), false);
  assert.equal(shopifyFoundingEligible(paid, true), false);
});

const signupFunctions = [
  extractBetween("async function addCustomerAccountLocked", "async function resetCustomerAccountPassword"),
  extractBetween("function signupTenantBase", "// Validate signup fields"),
  extractBetween("async function addCustomerSignup(", "// Read the owner's manual-payment"),
  extractBetween("async function selectCustomerPlanLocked", "// Customer reports they paid")
].join("\n");

async function runSignup(input) {
  let saved;
  const context = {
    requiresShopifyBilling, randomBytes, storeHost, SIGNUP_STORE_PLATFORMS, normalizeShopDomain,
    withDbLock: async (fn) => fn(),
    readDatabase: async () => ({ available: true, data: { tenants: [], customerAccounts: [], payments: [] } }),
    writeDatabase: async (data) => { saved = structuredClone(data); },
    validateCustomerAccountInput: (value) => ({ errors: [], value }),
    publicCustomerAccount: (account) => account,
    resourceProfileForPlan: () => ({ monthlyRequestLimit: 15000, containerLimit: 1, domainLimit: 1 }),
    monthlyAmountForPlan: () => 0,
    sanitizeId: (value) => value.toLowerCase().replace(/\s/g, "-"),
    emailWelcome: async () => {},
    billingCycleConfig: { monthly: { months: 1 } },
    planResourceProfiles: { Free: {}, Starter: {}, Pro: {}, Enterprise: {} },
    planRankFor: (value) => ["Free", "Starter", "Pro", "Enterprise"].indexOf(value),
    computeCycleAmount: () => 2900,
    EXTRA_CONTAINER_PRICE: 1200,
    nextInvoiceNo: () => "test-INV001",
    paymentInstructionsFor: (tenant) => ({ amount: tenant.pendingAmount, invoiceNo: tenant.pendingInvoiceNo }),
    input: { fullName: "Shopify Merchant", email: "merchant@example.invalid", phone: "0000000000", passwordHash: "test-hash", ...input },
  };
  const result = await vm.runInNewContext(`${signupFunctions}\naddCustomerSignup(input)`, context);
  return { result, tenant: saved.tenants[0] };
}

test("a Shopify signup never stages an external checkout, even with a paid plan in the URL", async () => {
  const { result, tenant } = await runSignup({ storePlatform: "shopify", shopifyShop: "Review-Store.myshopify.com", plan: "Enterprise" });
  assert.equal(result.ok, true);
  assert.equal(Boolean(result.checkout), false);
  assert.equal(tenant.pendingPlan, undefined);
  assert.equal(tenant.signupPlatform, "shopify");
  assert.equal(tenant.shopifyShop, "review-store.myshopify.com");
  assert.equal(requiresShopifyBilling(tenant), true);
});

test("other platforms keep the existing paid-plan checkout", async () => {
  const { result, tenant } = await runSignup({ storePlatform: "woocommerce", plan: "Pro" });
  assert.equal(result.checkout, true);
  assert.equal(tenant.pendingPlan, "Pro");
  assert.equal(tenant.signupPlatform, "woocommerce");
  assert.equal(requiresShopifyBilling(tenant), false);
});

test("signup and login honour only the signed handoff cookie and clear it once used", () => {
  const signup = extractBetween('if (pathname === "/signup" && req.method === "POST")', 'if (pathname === "/verify" && req.method === "GET")');
  assert.match(signup, /delete values\.shopifyShop/);
  // The live server reads the same signed cookie through readShopifyHandoff().
  assert.match(signup, /readShopifyHandoff(?:Cookie)?\(/);
  assert.match(signup, /values\.plan = ""/);
  const verify = extractBetween('if (pathname === "/verify" && req.method === "POST")', 'if (pathname === "/checkout" && req.method === "GET")');
  assert.match(verify, /tg_shopify=; HttpOnly; SameSite=Lax; Path=\/; Max-Age=0/);
  const login = extractBetween('if (pathname === "/login" && req.method === "POST")', 'if (pathname === "/logout")');
  assert.match(login, /adoptShopifyBilling\(account\.tenantId, shopifyShop(?:, \{ verified: handoff\.verified \})?\)/);
  const start = extractBetween('if (pathname === "/shopify/start" && req.method === "GET")', 'if (pathname === "/signup" && req.method === "GET")');
  // The GET only sets a cookie or asks for confirmation; the workspace changes on POST.
  assert.doesNotMatch(start.slice(0, start.indexOf('req.method === "POST"')), /adoptShopifyBilling\(/);
});

test("Free-tier emails send Shopify-billed workspaces to Shopify plan selection", () => {
  const ctx = vm.createContext({ ...mail, requiresShopifyBilling, shopifyPlanSelectionUrl, shopifyShopForTenant });
  vm.runInContext([extractFunction("foundingFirstMonthUsd"), extractFunction("upgradeCta")].join("\n"), ctx);
  const store = { shopifyBillingRequired: true, shopifyShop: "review-store.myshopify.com" };
  const shopify = ctx.upgradeCta(store, "Upgrade now");
  assert.equal(shopify.href, "https://admin.shopify.com/store/review-store/apps/tagioo-tracking");
  assert.equal(shopify.label, "Choose a plan in Shopify");
  assert.match(shopify.note, /billed through Shopify/);
  assert.doesNotMatch(shopify.note, /View or change|Founding|\$3/);
  assert.doesNotMatch(shopify.note + shopify.label, /bKash|Nagad|Paddle|card/i);
  assert.equal(ctx.upgradeCta({ plan: "Free" }, "Upgrade now").href, "https://tagioo.com/#billing");

  const founding = ctx.upgradeCta(store, "Upgrade now", { firstMonthUsd: 3, remaining: 10 });
  assert.equal(founding.href, shopify.href);
  assert.equal(founding.label, "Claim your $3 first month");
  assert.match(founding.note, /Founding offer:<\/strong> your first month on any plan is <strong>\$3<\/strong>/);
  assert.match(founding.note, /billed through Shopify/);
  assert.doesNotMatch(founding.note + founding.label, /bKash|Nagad|Paddle|card/i);
  // The founding offer never reaches a workspace billed outside Shopify.
  assert.equal(ctx.upgradeCta({ plan: "Free" }, "Upgrade now", { firstMonthUsd: 3 }).note, "");
});

function renderShopifyWorkspaceEmail(...args) {
  const sent = [];
  const ctx = vm.createContext({
    ...mail,
    shopifyPlanSelectionUrl,
    paddleUsdMonthly: { Starter: 30, Pro: 50, Enterprise: 100 },
    sendEmail: async (message) => { sent.push(message); return { ok: true }; },
  });
  vm.runInContext([
    extractFunction("escapeHtml"),
    extractFunction("foundingFirstMonthUsd"),
    extractFunction("emailShopifyWorkspaceReady", true),
  ].join("\n"), ctx);
  return ctx.emailShopifyWorkspaceReady(...args).then(() => sent[0]);
}

test("Shopify workspace email leads with the founding $3 first month", async () => {
  const email = await renderShopifyWorkspaceEmail("owner@example.com", "Sifatul Alam", "review-store.myshopify.com",
    { firstMonthUsd: 3, remaining: 10 }, "https://calendly.com/hello-tagioo/30min");
  assert.equal(email.to, "owner@example.com");
  assert.equal(email.subject, "Your Tagioo workspace is ready: your first month is $3");
  assert.match(email.bodyHtml, /Welcome, Sifatul!/);
  assert.match(email.bodyHtml, /\$3 for your first month \+ free setup/);
  assert.match(email.bodyHtml, /Starter \$30, Pro \$50 or Enterprise \$100 a month on your Shopify bill/);
  assert.match(email.bodyHtml, /href="https:\/\/admin\.shopify\.com\/store\/review-store\/apps\/tagioo-tracking"[^>]*>Claim your \$3 first month/);
  assert.match(email.bodyHtml, /href="https:\/\/calendly\.com\/hello-tagioo\/30min"/);
  assert.match(email.bodyHtml, /Forgot password/);
  // Free is no longer the headline: no "ready on the Free plan".
  assert.doesNotMatch(email.bodyHtml, /on the <strong>Free<\/strong> plan/);
  assert.doesNotMatch(email.bodyHtml, /bKash|Nagad|Paddle|card/i);
});

test("Shopify workspace email shows the lower Starter price of a store in Bangladesh", async () => {
  const email = await renderShopifyWorkspaceEmail("owner@example.com", "", "review-store.myshopify.com", { firstMonthUsd: 3, monthlyUsd: { Starter: 12 } }, "");
  assert.match(email.bodyHtml, /Starter \$12, Pro \$50 or Enterprise \$100 a month/);
});

test("Shopify workspace email asks for a reply when no booking link is set", async () => {
  const email = await renderShopifyWorkspaceEmail("owner@example.com", "", "review-store.myshopify.com", { firstMonthUsd: 3 }, "");
  assert.match(email.bodyHtml, /Welcome, there!/);
  assert.match(email.bodyHtml, /Reply to this email and we'll set up your tracking with you/);
  assert.doesNotMatch(email.bodyHtml, /calendly/);
});

test("Shopify workspace email drops the $3 offer once the store cannot claim it", async () => {
  const email = await renderShopifyWorkspaceEmail("owner@example.com", "Sifatul", "review-store.myshopify.com", null, "https://calendly.com/x");
  assert.equal(email.subject, "Your Tagioo workspace for Shopify is ready");
  assert.doesNotMatch(email.bodyHtml, /\$3|Founding|founding/);
  assert.match(email.bodyHtml, /Open Tagioo in Shopify/);
  assert.match(email.bodyHtml, /15,000 tracked events every 30 days are included while you choose a plan/);
});

test("new Shopify workspaces get the founding offer the store can still claim", () => {
  assert.match(extractFunction("createShopifyAppWorkspace", true), /founding: shopifyBillingOffer\(data, tenant\)\.founding/);
  const route = extractBetween('if (pathname === "/api/integrations/shopify/workspace" && req.method === "POST")', 'const loaded = await readDatabaseCached();');
  assert.match(route, /emailShopifyWorkspaceReady\(result\.email, result\.fullName, shop, result\.founding, setupUrl\)/);
});

test("Shopify workspaces never receive Tagioo's manual invoices or payment numbers", async () => {
  const data = {
    tenants: [{ id: "review", plan: "Pro", paymentProvider: "shopify", shopifyBillingRequired: true }],
    payments: [{ tenantId: "review", status: "rejected", invoiceNo: "review-INV001", method: "bkash", amount: 2900, claimedAt: "2026-10-09" }],
  };
  const ctx = vm.createContext({
    requiresShopifyBilling,
    readDatabase: async () => ({ available: true, data }),
    getTenantContainers: () => [],
    listPayments: () => [],
    paymentInstructionsFor: () => null,
    config: {}, epsAvailableFor: () => false,
    paymentSettings: () => ({ bkashNumber: "01700000000", nagadNumber: "01800000000" }),
    resourceProfileForPlan: () => ({ monthlyRequestLimit: 2000000, containerLimit: 3, domainLimit: 2 }),
    EXTRA_CONTAINER_PRICE: 1200,
  });
  vm.runInContext(extractFunction("getCustomerBilling", true), ctx);
  const result = await ctx.getCustomerBilling({ tenantId: "review" });
  assert.equal(result.ok, true);
  assert.equal(result.billing.claims.length, 0);
  assert.equal(result.billing.latestPending, null);
  assert.equal(result.billing.paymentNumbers, null);
  assert.doesNotMatch(JSON.stringify(result.billing), /bkash|01700000000|INV001/i);
});
