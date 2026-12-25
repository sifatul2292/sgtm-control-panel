import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const source = await readFile(new URL("../server.js", import.meta.url), "utf8");
const fn = (name) => {
  const start = source.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, name);
  return source.slice(start, source.indexOf("\n}\n", start) + 3);
};
const context = {
  requiresShopifyBilling: (tenant) => Boolean(tenant.shopifyBillingRequired),
  getTenantContainers: (id, _tenant, requests) => requests.filter((r) => r.tenantId === id)
};
runInNewContext(`${fn("checkoutRequired")}\n${fn("isIncompleteSignup")}\nthis.check = isIncompleteSignup;`, context);

const unpaid = { id: "a", plan: "Free", pendingPlan: "Pro", subscriptionStatus: "pending_payment", pendingInvoiceNo: "a-INV001", emailUnverified: true };

test("an account that picked a paid plan and never paid is incomplete", () => {
  assert.equal(context.check(unpaid, {}), true);
  assert.equal(context.check({ ...unpaid, emailUnverified: false }, {}), true);
});

test("paid, free, Shopify-billed and claimed accounts are not", () => {
  assert.equal(context.check({ ...unpaid, plan: "Pro", pendingPlan: "", subscriptionStatus: "active" }, {}), false);
  assert.equal(context.check({ ...unpaid, pendingPlan: "", subscriptionStatus: "free" }, {}), false);
  assert.equal(context.check({ ...unpaid, shopifyBillingRequired: true }, {}), false);
  assert.equal(context.check(unpaid, { payments: [{ tenantId: "a", status: "pending", invoiceNo: "a-INV001" }] }), false);
});

test("former payers and Free users with a container are not new signups", () => {
  assert.equal(context.check(unpaid, { payments: [{ tenantId: "a", status: "confirmed", invoiceNo: "a-INV000" }] }), false);
  assert.equal(context.check(unpaid, { customerSetupRequests: [{ tenantId: "a" }] }), false);
  // A rejected claim is not a payment.
  assert.equal(context.check(unpaid, { payments: [{ tenantId: "a", status: "rejected", invoiceNo: "a-INV001" }] }), true);
});
