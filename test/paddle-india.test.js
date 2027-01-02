import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { UPI_MAX_INR, isFoundingDiscountId, paddleChangeBilling, paddleEventIsStale, paddleInrMonthly, paddleMonthlyPrice, paddlePaymentMethod, paddleUsdMonthly } from "../paddle-billing.js";
import { foundingDiscountBody, indiaOverrides, indiaPaisa, percentOff, percentOffIndia } from "../scripts/paddle-setup.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const server = read("../server.js");
const fn = (name, kind = "async function") => {
  const start = server.indexOf(`${kind} ${name}(`);
  assert.notEqual(start, -1, name);
  return server.slice(start, server.indexOf("\n}\n", start) + 3);
};

test("the discounts leave $3 abroad and ₹299 with GST in India, on every plan", () => {
  const cents = (value) => Math.round(value * 100) / 100;
  for (const [plan, usd] of Object.entries(paddleUsdMonthly)) {
    assert.equal(cents(usd * (100 - Number(percentOff(usd))) / 100), 3, plan);
    // The way Paddle counts: price without GST, minus the discount, plus GST.
    const inr = paddleMonthlyPrice(plan, "INR"), base = indiaPaisa(plan) / 100;
    assert.equal(cents(base + cents(base * 0.18)), inr, `${plan} monthly`);
    const sub = cents(base - cents(base * Number(percentOffIndia(inr)) / 100)), first = cents(sub + cents(sub * 0.18));
    assert.ok(first <= 299 && first > 298.9, `${plan} first month ${first}`);
    assert.ok(inr < UPI_MAX_INR, `${plan} fits UPI`);
  }
  assert.equal(foundingDiscountBody("Pro", ["pri_a"], 25, true).custom_data.tagioo, "founding-percent-india");
  const body = foundingDiscountBody("Pro", ["pri_a", "pri_b"], 25);
  assert.equal(body.type, "percentage");
  assert.equal("currency_code" in body, false, "a percentage has no currency");
  assert.equal(body.recur, false);
  assert.deepEqual(body.restrict_to, ["pri_a", "pri_b"]);
});

test("setting the rupee price keeps other countries and changes nothing twice", () => {
  const gb = { country_codes: ["GB", "IN"], unit_price: { amount: "2500", currency_code: "GBP" } };
  const next = indiaOverrides("Starter", [gb]);
  assert.deepEqual(next, [
    { country_codes: ["GB"], unit_price: gb.unit_price },
    { country_codes: ["IN"], unit_price: { amount: "279576", currency_code: "INR" } }
  ]);
  assert.equal(indiaOverrides("Starter", next), null);
  // The live trial prices include tax.
  assert.equal(indiaOverrides("Starter", [], "account_setting")[0].unit_price.amount, "329900");
});

test("UPI plan changes never ask Paddle for a charge outside the approved amount", () => {
  const now = Date.parse("2027-01-10T00:00:00Z");
  const upi = { paddlePaymentMethod: "upi", paddleSubscriptionStatus: "active" };
  assert.equal(paddleChangeBilling(upi, true, now), "do_not_bill");
  assert.equal(paddleChangeBilling(upi, false, now), "prorated_next_billing_period");
  assert.equal(paddleChangeBilling({ ...upi, upiUpgradeUntil: "2027-01-30T00:00:00Z" }, false, now), "do_not_bill", "no credit for an unpaid difference");
  assert.equal(paddleChangeBilling({ paddlePaymentMethod: "card" }, true, now), "prorated_immediately");
  assert.equal(paddleChangeBilling({}, true, now), "prorated_immediately");
  assert.equal(paddlePaymentMethod({ payments: [{ status: "error", method_details: { type: "card" } }, { status: "captured", method_details: { type: "upi" } }] }), "upi");
  assert.equal(paddlePaymentMethod({}), "");
});

test("a UPI upgrade gives the customer a page to approve the new amount; a card upgrade does not", async () => {
  const tenant = { id: "t", plan: "Starter", paddleSubscriptionId: "sub_1", paddleCustomerId: "ctm_1", paddlePaymentMethod: "upi", renewalDate: "2027-02-01T00:00:00.000Z" };
  const calls = [];
  const data = { tenants: [{ ...tenant }] };
  const context = vm.createContext({
    URL, paddleChangeBilling, requiresShopifyBilling: () => false, shopifyHandoverPending: () => false,
    config: { paddlePriceIds: { Starter: "pri_s", Pro: "pri_p" } },
    planRankFor: (name) => ({ Starter: 1, Pro: 2 })[name], paddleRenewalDate: () => "",
    withDbLock: (run) => run(), readDatabase: async () => ({ available: true, data }), writeDatabase: async () => {},
    callPaddleApi: async (path, _method, body) => {
      calls.push([path, body]);
      return path.endsWith("portal-sessions")
        ? { ok: true, data: { urls: { general: { overview: "https://customer-portal.paddle.com/o" }, subscriptions: [{ update_subscription_payment_method: "https://customer-portal.paddle.com/pay" }] } } }
        : { ok: true };
    }
  });
  vm.runInContext(fn("updatePaddleSubscriptionPlan") + fn("createPaddlePortalSession"), context);
  const result = await context.updatePaddleSubscriptionPlan(tenant, "Pro");
  assert.equal(calls[0][1].proration_billing_mode, "do_not_bill");
  assert.equal(result.approveUrl, "https://customer-portal.paddle.com/pay");
  assert.equal(data.tenants[0].upiUpgradeUntil, tenant.renewalDate);
  assert.equal((await context.createPaddlePortalSession(tenant)).portalUrl, "https://customer-portal.paddle.com/o");
  calls.length = 0;
  const card = await context.updatePaddleSubscriptionPlan({ ...tenant, paddlePaymentMethod: "card" }, "Pro");
  assert.equal(card.approveUrl, undefined);
  assert.equal(calls.length, 1);
});

test("a slow or late UPI renewal keeps the plan on", async () => {
  const tenant = { id: "t", plan: "Pro", paymentProvider: "paddle", subscriptionStatus: "active", paymentStatus: "paid", paddleSubscriptionId: "sub_1", renewalDate: "2027-01-01T00:00:00.000Z" };
  const data = { tenants: [{ ...tenant }] };
  const profile = { monthlyRequestLimit: 1, containerLimit: 1, domainLimit: 1, memoryMb: 1, cpuLimit: 1 };
  const context = vm.createContext({
    paddleEventIsStale, paddleUsdMonthly, planNameForPaddlePriceId: () => "Pro", resourceProfileForPlan: () => profile,
    readDatabase: async () => ({ available: true, data }), writeDatabase: async () => {}
  });
  vm.runInContext(fn("syncPaddleSubscriptionPlanLocked"), context);
  await context.syncPaddleSubscriptionPlanLocked({ id: "sub_1", status: "past_due", items: [{ price: { id: "pri_p" } }] }, "2027-01-02T00:00:00Z");
  assert.equal(data.tenants[0].plan, "Pro");
  assert.equal(data.tenants[0].subscriptionStatus, "active");
  assert.equal(data.tenants[0].paddleSubscriptionStatus, "past_due");
  // The daily sweep that switches off unpaid plans leaves Paddle customers to Paddle.
  const sweep = fn("enforcePaidRenewals");
  const skip = sweep.indexOf('if (["paddle", "shopify"].includes(tenant.paymentProvider)) continue;');
  const overdue = sweep.indexOf('["active", "overdue", "expired"].includes(status)');
  assert.ok(skip !== -1 && overdue > skip, "skipped before the overdue and expiry rules");
});

test("payments made with an earlier founding discount still count", () => {
  const ids = server.match(/isFoundingDiscountId\(discountId, (\[.*?\]\.flatMap\(Object\.values\))\)/)[1];
  const all = vm.runInNewContext(ids, { config: { paddleFoundingDiscountIds: { Pro: "dsc_new" }, paddleFoundingIndiaDiscountIds: { Pro: "dsc_india" }, paddleFoundingOldDiscountIds: ["dsc_old"] } });
  for (const id of ["dsc_new", "dsc_india", "dsc_old"]) assert.equal(isFoundingDiscountId(id, all), true, id);
  assert.equal(isFoundingDiscountId("dsc_other", all), false);
});

test("India gets its own discount only when all three are set up", () => {
  const config = { paddleFoundingDiscountIds: { Pro: "dsc_usd" }, paddleFoundingIndiaDiscountIds: { Starter: "a", Pro: "b", Enterprise: "c" } };
  const context = vm.createContext({ config });
  vm.runInContext(fn("foundingDiscountIdsFor", "function"), context);
  assert.equal(context.foundingDiscountIdsFor("IN").Pro, "b");
  assert.equal(context.foundingDiscountIdsFor("ZA").Pro, "dsc_usd");
  config.paddleFoundingIndiaDiscountIds.Starter = "";
  assert.equal(context.foundingDiscountIdsFor("IN").Pro, "dsc_usd");
});

test("the dashboard shows rupees to customers who pay in rupees, at the same price as Paddle", () => {
  const app = read("../public/app.js");
  const pick = (name) => { const start = app.indexOf(`function ${name}(`); return app.slice(start, app.indexOf("\n}\n", start) + 3); };
  const context = vm.createContext({});
  vm.runInContext(["paddleMonthly", "formatPlanPrice", "cyclePrice", "invoiceMoney"].map(pick).join(""), context);
  for (const [name, usdMonthly] of Object.entries(paddleUsdMonthly)) {
    assert.equal(context.paddleMonthly({ usdMonthly }, "INR"), paddleMonthlyPrice(name, "INR"));
  }
  const pro = { price: "৳2,900", usdMonthly: 50 };
  assert.equal(context.formatPlanPrice(pro, "INR"), "₹5,499");
  assert.equal(paddleInrMonthly.Pro, 5499);
  assert.equal(context.formatPlanPrice(pro, "USD"), "$50");
  assert.equal(context.formatPlanPrice(pro), "৳2,900");
  assert.equal(context.invoiceMoney(332.76, "INR"), "₹332.76");
  const ctx = vm.createContext({ requiresShopifyBilling: () => false, epsAvailableFor: () => false, paddleCatalogReady: () => true, currencyForCountry: () => "USD" });
  vm.runInContext(fn("billingCurrencyForTenant", "function"), ctx);
  assert.equal(ctx.billingCurrencyForTenant({ paymentProvider: "paddle", paddleCurrency: "INR" }), "INR");
  assert.equal(ctx.billingCurrencyForTenant({ paymentProvider: "paddle", paddleCurrency: "USD" }), "USD");
});

test("/checkout turns its dollar prices into Paddle's rupee prices, and paying works without them", async () => {
  const checkoutPage = vm.createContext({ tagiooCapiDirect: () => true, escapeHtml: String, gtmHead: () => "", gtmNoscript: () => "", offerPeriod: () => "", billingCycleConfig: { monthly: { months: 1 } } });
  vm.runInContext(fn("checkoutPage", "function"), checkoutPage);
  const html = checkoutPage.checkoutPage({ instructions: { plan: "Pro", billingCycle: "monthly" }, paddle: { enabled: true, env: "production", clientToken: "t", priceId: "pri_f", planName: "Pro", tenantId: "t", invoiceNo: "i", usdAmount: 50, foundingDiscountId: "dsc_1", foundingFirstMonthUsd: 3 } });
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
  const run = async (PricePreview) => {
    const nodes = ["Pay $3 for your first month", "first month, then $50/mo", "$3 plus applicable taxes. From next month: $50/month. Billed in USD via Paddle.", "$500"].map((nodeValue) => ({ nodeValue }));
    let click, opened = 0, next = 0;
    vm.runInNewContext(script, {
      NodeFilter: { SHOW_TEXT: 4 }, window: {}, sessionStorage: { getItem: () => null, setItem() {} },
      document: { getElementById: (id) => id === "coPayCard" ? { addEventListener: (_name, run) => { click = run; } } : {}, querySelector: () => ({}), createTreeWalker: () => ({ nextNode: () => nodes[next++] }) },
      Paddle: { Initialize() {}, PricePreview, Checkout: { open() { opened += 1; } } }
    });
    await new Promise((resolve) => setTimeout(resolve, 5));
    click();
    assert.equal(opened, 1);
    return nodes.map((node) => node.nodeValue);
  };
  const preview = (currencyCode) => async (request) => ({ data: { currencyCode, details: { lineItems: [{ formattedTotals: { total: request.discountId ? "₹298.98" : "₹5,499.00" } }] } } });
  assert.deepEqual(await run(preview("INR")), ["Pay ₹299 for your first month", "first month, then ₹5,499/mo", "₹299 with GST. From next month: ₹5,499/month. Billed in rupees via Paddle.", "$500"]);
  assert.match((await run(preview("USD")))[0], /\$3/);
  assert.match((await run(undefined))[0], /\$3/);
});
