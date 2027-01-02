import { requiresShopifyBilling } from "./shopify-billing.js";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import * as paddleBilling from "./paddle-billing.js";
import { foundingDiscountForCheckout, foundingOfferState, isFoundingDiscountId, paddleCheckoutMatchesTenant, paddleDiscountIdFromEvent, paddleEventIsStale, paddlePlanNameFromItems, paddleRenewalDate, verifyPaddleSignature } from "./paddle-billing.js";

test("Paddle signatures require a valid recent HMAC and support rotated signatures", () => {
  const secret = "pdl_ntfset_test";
  const body = Buffer.from('{"event_type":"transaction.completed"}');
  const now = 1_800_000_000_000;
  const timestamp = Math.floor(now / 1000);
  const signature = createHmac("sha256", secret).update(`${timestamp}:${body}`).digest("hex");
  assert.equal(verifyPaddleSignature({ header: `ts=${timestamp};h1=wrong;h1=${signature}`, rawBody: body, secret, now }), true);
  assert.equal(verifyPaddleSignature({ header: `ts=${timestamp - 301};h1=${signature}`, rawBody: body, secret, now }), false);
  assert.equal(verifyPaddleSignature({ header: `ts=${timestamp};h1=${signature}`, rawBody: Buffer.from("changed"), secret, now }), false);
});

test("Paddle plan is derived from the server-confirmed item price", () => {
  const prices = { Starter: "pri_starter", Pro: "pri_pro", Enterprise: "pri_enterprise" };
  assert.equal(paddlePlanNameFromItems([{ price: { id: "pri_pro" } }], prices), "Pro");
  assert.equal(paddlePlanNameFromItems([{ status: "inactive", price: { id: "pri_pro" } }, { price_id: "pri_starter" }], prices), "Starter");
  assert.equal(paddlePlanNameFromItems([{ price: { id: "pri_unknown" } }], prices), "");
});

test("Paddle renewal date prefers a future provider date and otherwise uses 30 days", () => {
  const now = Date.parse("2026-09-29T00:00:00Z");
  assert.equal(paddleRenewalDate("2026-10-15T00:00:00Z", now), "2026-10-15T00:00:00.000Z");
  assert.equal(paddleRenewalDate("invalid", now), "2026-10-29T00:00:00.000Z");
});

test("new Paddle purchases must match the pending invoice and signed price plan", () => {
  const tenant = { pendingInvoiceNo: "tenant-INV001", pendingPlan: "Starter", paddleSubscriptionId: "sub_existing" };
  assert.equal(paddleCheckoutMatchesTenant(tenant, { invoiceNo: "tenant-INV001", planName: "Starter" }).ok, true);
  assert.equal(paddleCheckoutMatchesTenant(tenant, { invoiceNo: "tenant-INV001", planName: "Enterprise" }).ok, false);
  assert.equal(paddleCheckoutMatchesTenant(tenant, { invoiceNo: "other-INV001", planName: "Starter" }).ok, false);
  assert.deepEqual(paddleCheckoutMatchesTenant(tenant, { subscriptionId: "sub_existing", invoiceNo: "old", planName: "Starter" }), { ok: true, renewal: true });
});

test("card-update transactions do not activate plans or create purchase invoices", async () => {
  const source = readFileSync(new URL("./server.js", import.meta.url), "utf8");
  const start = source.indexOf('  if (eventType === "transaction.completed")');
  const handler = source.slice(start, source.indexOf('  if (eventType === "subscription.canceled"', start));
  let activations = 0, saved = [];
  let response;
  const context = vm.createContext({
    config: { paddlePriceIds: {} },
    paddlePlanNameFromItems: () => "Starter", paddleDiscountIdFromEvent, paddleAllPriceIds: () => ({}),
    paddlePaymentMethod: paddleBilling.paddlePaymentMethod,
    savePaddlePaymentMethod: async (...args) => { saved.push(args); },
    activatePaddleTenant: async () => { activations += 1; return { ok: true }; },
    invalidateOwnerDashboardCache() {},
    response: (status, body) => { response = { status, body }; return response; },
  });
  vm.runInContext(`async function handle(eventData) {
    const eventType = "transaction.completed", payload = {};
    ${handler}
  }`, context);
  await context.handle({ origin: "subscription_payment_method_change", subscription_id: "sub_1", payments: [{ status: "captured", method_details: { type: "card" } }] });
  assert.equal(activations, 0);
  assert.deepEqual(saved, [["sub_1", "card"]]);
  assert.equal(response.status, 200);
  assert.equal(response.body.ignored, "subscription_payment_method_change");
  // A real checkout discounted to zero still counts; don't filter by amount.
  await context.handle({ origin: "web", details: { totals: { total: "0" } } });
  assert.equal(activations, 1);
  assert.equal(response.status, 202);
  const trialCheckout = { origin: "web", subscription_id: "sub_trial", items: [{ price: { trial_period: { frequency: 3, interval: "day" } } }], details: { totals: { total: "0" } } };
  await context.handle(trialCheckout);
  assert.equal(activations, 1);
  assert.equal(response.body.awaiting, "subscription.trialing");
  await context.handle({ ...trialCheckout, origin: "subscription_recurring" });
  assert.equal(activations, 2);

});

test("Paddle activation, replay, renewal, and cancellation preserve tenant state", async () => {
  const source = readFileSync(new URL("./server.js", import.meta.url), "utf8");
  const extract = (name) => {
    const start = source.indexOf(`async function ${name}(`);
    return source.slice(start, source.indexOf("\n}\n", start) + 3);
  };
  const data = { tenants: [{ id: "test", plan: "Free", pendingPlan: "Starter", pendingInvoiceNo: "test-001" }], payments: [] };
  const profile = { monthlyRequestLimit: 500000, containerLimit: 1, domainLimit: 1, memoryMb: 256, cpuLimit: 1 };
  const context = vm.createContext({
    ...paddleBilling, requiresShopifyBilling,
    planResourceProfiles: { Starter: profile }, resourceProfileForPlan: () => profile,
    paddleUsdMonthly: { Starter: 30 }, FREE_CYCLE_DAYS: 30,
    readDatabase: async () => ({ available: true, data }), writeDatabase: async () => {},
    randomBytes: () => ({ toString: () => "random" }), nextInvoiceNo: () => "test-next",
    storedTagiooVisitor: () => ({}), forwardTagiooOwnEvent: async () => {},
    sendTagiooPurchaseToMetaCapi: async () => {}, emailCustomerActivated: async () => {},
    tenantRequestBaselineNow: () => 0,
  });
  vm.runInContext(extract("activatePaddleTenantLocked") + extract("deactivatePaddleTenantLocked"), context);
  const event = { tenantId: "test", planName: "Starter", amount: 0, currency: "USD", paddleTransactionId: "txn_test", paddleSubscriptionId: "sub_test", paddleInvoiceNo: "test-001", occurredAt: "2026-10-07T01:00:00Z" };
  assert.equal((await context.activatePaddleTenantLocked({ ...event, paddleInvoiceNo: "wrong" })).ok, false);
  assert.equal(data.payments.length, 0);
  const trialEnd = new Date(Date.now() + 3 * 86400000).toISOString();
  let purchases = 0, trials = 0, metaTrials = 0, activationEmails = 0;
  context.forwardTagiooOwnEvent = async (name) => { if (name === "purchase") purchases += 1; if (name === "start_trial") trials += 1; };
  context.sendTagiooFunnelEventToMetaCapi = async (name, tenant, event) => {
    assert.equal(name, "StartTrial"); assert.equal(event.amount, 0); assert.equal(event.currency, "USD");
    assert.equal(event.eventId, "trial_sub_test"); metaTrials += 1;
  };
  context.emailCustomerActivated = async () => { activationEmails += 1; };
  assert.equal((await context.activatePaddleTenantLocked({ ...event, trialEndsAt: "invalid" })).ok, false);
  assert.equal((await context.activatePaddleTenantLocked({ ...event, trialEndsAt: trialEnd, amount: 30 })).ok, false);
  const trialEvent = { ...event, trialEndsAt: trialEnd };
  assert.equal((await context.activatePaddleTenantLocked(trialEvent)).ok, true);
  assert.equal(data.tenants[0].subscriptionStatus, "trial");
  assert.equal(data.tenants[0].paymentStatus, "trial");
  assert.equal(data.tenants[0].renewalDate, trialEnd);
  assert.equal(data.tenants[0].paidAt, "");
  assert.equal(data.payments[0].status, "trial");
  assert.equal(purchases, 0);
  assert.equal(activationEmails, 0);
  assert.equal(data.tenants[0].paymentProvider, "paddle");
  assert.equal(data.payments[0].amount, 0);
  assert.equal((await context.activatePaddleTenantLocked(event)).duplicate, true);
  assert.equal(data.payments.length, 1);
  assert.equal(trials, 0); // GA4 start_trial is sent by the checkout page, not the server
  assert.equal(metaTrials, 1);
  assert.equal((await context.activatePaddleTenantLocked({ ...event, tenantId: "", paddleTransactionId: "txn_renew", amount: 30, occurredAt: "2026-10-07T02:00:00Z" })).ok, true);
  assert.equal(data.payments.length, 2);
  assert.equal(data.tenants[0].subscriptionStatus, "active");
  assert.equal(data.tenants[0].trialEndsAt, "");
  assert.equal(purchases, 1);
  assert.equal(activationEmails, 1);
  assert.equal((await context.deactivatePaddleTenantLocked("sub_test", "2026-10-07T03:00:00Z")).ok, true);
  assert.equal(data.tenants[0].plan, "Free");
  const cycleStart = data.tenants[0].cycleStart;
  assert.equal((await context.deactivatePaddleTenantLocked("sub_test")).unchanged, true);
  assert.equal(data.tenants[0].cycleStart, cycleStart);
  assert.equal((await context.activatePaddleTenantLocked({ ...event, paddleTransactionId: "txn_late" })).stale, true);
  assert.equal(data.tenants[0].plan, "Free");
  assert.equal(data.payments.length, 3); // retain historical receipt, not access
});

test("Paddle plan changes use supported proration fields", async () => {
  const source = readFileSync(new URL("./server.js", import.meta.url), "utf8");
  const start = source.indexOf("async function updatePaddleSubscriptionPlan(");
  let request;
  const context = vm.createContext({
    requiresShopifyBilling, paddleChangeBilling: paddleBilling.paddleChangeBilling,
    config: { paddlePriceIds: { Starter: "pri_starter", Pro: "pri_pro" } },
    planRankFor: (name) => name === "Pro" ? 2 : 1,
    callPaddleApi: async (_path, _method, body) => { request = body; return { ok: true }; },
  });
  vm.runInContext(source.slice(start, source.indexOf("\n}\n", start) + 3), context);
  await context.updatePaddleSubscriptionPlan({ plan: "Starter", paddleSubscriptionId: "sub_test" }, "Pro");
  assert.equal(request.proration_billing_mode, "prorated_immediately");
  assert.equal(request.on_payment_failure, "prevent_change");
  assert.equal("effective_from" in request, false);
  await context.updatePaddleSubscriptionPlan({ plan: "Pro", paddleSubscriptionId: "sub_test" }, "Starter");
  assert.equal(request.proration_billing_mode, "prorated_next_billing_period");
  await context.updatePaddleSubscriptionPlan({ plan: "Starter", paddleSubscriptionId: "sub_test", paddleSubscriptionStatus: "trialing" }, "Pro");
  assert.equal(request.proration_billing_mode, "do_not_bill");
});

test("signed trial event grants access without subscription API permissions", async () => {
  const source = readFileSync(new URL("./server.js", import.meta.url), "utf8");
  const start = source.indexOf("async function processPaddleWebhook(");
  let activation;
  const context = vm.createContext({
    config: { paddlePriceIds: { Starter: "pri_starter" } }, paddlePlanNameFromItems, paddleDiscountIdFromEvent, paddleAllPriceIds: () => ({ Starter: ["pri_starter"] }),
    activatePaddleTenant: async (event) => { activation = event; return { ok: true }; },
    invalidateOwnerDashboardCache() {},
  });
  vm.runInContext(source.slice(start, source.indexOf("\n}\n", start) + 3), context);
  const event = { event_type: "subscription.trialing", occurred_at: "2026-10-17T00:00:00Z", data: {
    id: "sub_trial", status: "trialing", next_billed_at: "2026-10-20T00:00:00Z",
    custom_data: { tenantId: "test", invoiceNo: "test-001", planName: "Enterprise" },
    items: [{ price: { id: "pri_starter" } }],
  } };
  assert.equal((await context.processPaddleWebhook(event)).status, 202);
  assert.equal(activation.planName, "Starter");
  assert.equal(activation.amount, 0);
  assert.equal(activation.trialEndsAt, "2026-10-20T00:00:00Z");
  assert.equal(activation.paddleTransactionId, "trial_sub_trial");
  assert.equal((await context.processPaddleWebhook({ ...event, data: { ...event.data, next_billed_at: "" } })).status, 400);
});

test("founding discount id is read from trialing and transaction payloads", () => {
  assert.equal(paddleDiscountIdFromEvent({ discount: { id: "dsc_a" } }), "dsc_a");
  assert.equal(paddleDiscountIdFromEvent({ discount_id: "dsc_b" }), "dsc_b");
  assert.equal(paddleDiscountIdFromEvent({}), "");
  assert.equal(isFoundingDiscountId("dsc_a", { Pro: "dsc_a" }), true);
  assert.equal(isFoundingDiscountId("dsc_x", { Pro: "dsc_a" }), false);
  assert.equal(isFoundingDiscountId("", { Pro: "" }), false);
});

test("founding discount applies only to new tenants while spots remain", () => {
  const ids = { Starter: "dsc_s", Pro: "dsc_p", Enterprise: "dsc_e" };
  const fresh = { id: "t1" };
  const claimedTenants = Array.from({ length: 25 }, (_, i) => ({ id: `c${i}`, foundingOffer: { discountId: "dsc_p" } }));
  assert.equal(foundingDiscountForCheckout({ tenant: fresh, tenants: [fresh], planName: "Starter", discountIds: ids }), "dsc_s");
  assert.equal(foundingDiscountForCheckout({ tenant: fresh, tenants: [fresh, ...claimedTenants], planName: "Pro", discountIds: ids }), "");
  assert.equal(foundingDiscountForCheckout({ tenant: { foundingOffer: { discountId: "dsc_p" } }, planName: "Pro", discountIds: ids }), "");
  assert.equal(foundingDiscountForCheckout({ tenant: { lastPaddleSubscriptionId: "sub_1" }, planName: "Pro", discountIds: ids }), "");
  assert.equal(foundingDiscountForCheckout({ tenant: fresh, planName: "Pro", discountIds: {} }), "");
  assert.deepEqual(foundingOfferState(claimedTenants.slice(0, 11), 25), { claimed: 11, limit: 25, remaining: 14, open: true });
});

test("a plan can map several Paddle prices (regular trial + founding no-trial)", () => {
  const ids = { Starter: ["pri_trial", "pri_founding"], Pro: ["pri_pro"], Enterprise: [] };
  assert.equal(paddlePlanNameFromItems([{ price: { id: "pri_founding" } }], ids), "Starter");
  assert.equal(paddlePlanNameFromItems([{ price: { id: "pri_trial" } }], ids), "Starter");
  assert.equal(paddlePlanNameFromItems([{ price: { id: "pri_pro" } }], { Pro: "pri_pro" }), "Pro");
  assert.equal(paddlePlanNameFromItems([{ price: { id: "pri_other" } }], ids), "");
});

// One Paddle customer (one card, one email) can pay for several workspaces.
function twoWorkspaceHarness() {
  const source = readFileSync(new URL("./server.js", import.meta.url), "utf8");
  const extract = (name) => {
    const start = source.indexOf(`async function ${name}(`);
    return source.slice(start, source.indexOf("\n}\n", start) + 3);
  };
  const data = { payments: [], tenants: [
    { id: "first", plan: "Starter", subscriptionStatus: "active", paymentProvider: "paddle", paddleCustomerId: "ctm_same", paddleSubscriptionId: "sub_first", paddleStateOccurredAt: "2026-12-01T00:00:00Z" },
    { id: "second", plan: "Free", subscriptionStatus: "pending_payment", pendingPlan: "Pro", pendingInvoiceNo: "second-INV001" }
  ] };
  const profile = { monthlyRequestLimit: 500000, containerLimit: 1, domainLimit: 1, memoryMb: 256, cpuLimit: 1 };
  const context = vm.createContext({
    ...paddleBilling, requiresShopifyBilling, shopifyHandoverPending: () => false, config: { paddleFoundingDiscountIds: {} },
    planResourceProfiles: { Starter: profile, Pro: profile }, resourceProfileForPlan: () => profile,
    paddleUsdMonthly: { Starter: 30, Pro: 50 }, console: { error() {} },
    readDatabase: async () => ({ available: true, data }), writeDatabase: async () => {},
    randomBytes: () => ({ toString: () => "random" }), nextInvoiceNo: () => "next",
    storedTagiooVisitor: () => ({}), forwardTagiooOwnEvent: async () => {},
    sendTagiooPurchaseToMetaCapi: async () => {}, emailCustomerActivated: async () => {}
  });
  vm.runInContext(extract("activatePaddleTenantLocked"), context);
  return { data, activate: (event) => context.activatePaddleTenantLocked({ amount: 30, currency: "USD", paddleCustomerId: "ctm_same", ...event }) };
}

test("a second workspace paid by the same Paddle customer is the one activated", async () => {
  const { data, activate } = twoWorkspaceHarness();
  const [firstBefore] = structuredClone(data.tenants);
  const paid = await activate({ tenantId: "second", planName: "Pro", paddleTransactionId: "txn_1", paddleSubscriptionId: "sub_second", paddleInvoiceNo: "second-INV001", occurredAt: "2026-12-25T10:00:00Z" });
  assert.equal(paid.ok, true, JSON.stringify(paid.errors));
  assert.equal(data.payments[0].tenantId, "second");
  assert.deepEqual([data.tenants[1].plan, data.tenants[1].subscriptionStatus, data.tenants[1].paddleSubscriptionId], ["Pro", "active", "sub_second"]);
  assert.deepEqual(data.tenants[0], firstBefore);

  // Renewals follow the subscription, with or without the checkout's custom data.
  assert.equal((await activate({ planName: "Pro", paddleTransactionId: "txn_2", paddleSubscriptionId: "sub_second", occurredAt: "2027-01-25T10:00:00Z" })).payment.tenantId, "second");
  assert.equal((await activate({ tenantId: "first", planName: "Starter", paddleTransactionId: "txn_3", paddleSubscriptionId: "sub_first", paddleInvoiceNo: "first-INV001", occurredAt: "2027-01-01T00:00:00Z" })).payment.tenantId, "first");
  assert.equal(data.tenants[0].plan, "Starter");
  assert.equal(data.tenants[1].plan, "Pro");
});

test("Paddle events find their workspace by subscription, then tenant, then customer", () => {
  const find = paddleBilling.findPaddleTenantIndex;
  const tenants = [
    { id: "a", paddleCustomerId: "ctm", paddleSubscriptionId: "sub_a" },
    { id: "b", paddleCustomerId: "ctm", lastPaddleSubscriptionId: "sub_b_old" },
    { id: "c" }
  ];
  assert.equal(find(tenants, { tenantId: "c", subscriptionId: "sub_new", customerId: "ctm" }), 2);
  assert.equal(find(tenants, { subscriptionId: "sub_a", customerId: "ctm" }), 0);
  assert.equal(find(tenants, { subscriptionId: "sub_b_old", customerId: "ctm" }), 1); // late receipt after a cancellation
  assert.equal(find(tenants, { subscriptionId: "sub_new", customerId: "ctm" }), 0);
  assert.equal(find(tenants, { tenantId: "deleted", subscriptionId: "sub_new", customerId: "ctm" }), -1); // never someone's other workspace
  assert.equal(find(tenants, {}), -1);
});
