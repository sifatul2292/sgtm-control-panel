import test from "node:test";
import assert from "node:assert/strict";
import { buildReviewEmail, dailyPurchases, purchaseWindow, reviewAskDecision, reviewEmailMode, reviewPlatformForTenant, reviewToken, verifyReviewToken } from "../review-ask.js";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse("2026-12-04T12:00:00Z");
const old = new Date(NOW - 30 * DAY).toISOString();
const base = { tenant: { createdAt: old }, platform: "woocommerce", email: "a@shop.test", purchases: { last30: 5, last7: 2 }, hasOpenTicket: false, excluded: false, now: NOW };
const decide = (over = {}) => reviewAskDecision({ ...base, ...over, tenant: { ...base.tenant, ...(over.tenant || {}) } });

test("mode defaults to dry-run", () => {
  assert.equal(reviewEmailMode(""), "dry-run");
  assert.equal(reviewEmailMode("ON"), "on");
  assert.equal(reviewEmailMode("yes"), "dry-run");
  assert.equal(reviewEmailMode("off"), "off");
});

test("platform detection", () => {
  assert.equal(reviewPlatformForTenant({}, "x.myshopify.com"), "shopify");
  assert.equal(reviewPlatformForTenant({ paymentProvider: "shopify" }), "shopify");
  assert.equal(reviewPlatformForTenant({ tracking: { platform: "woocommerce" } }), "woocommerce");
  assert.equal(reviewPlatformForTenant({ tracking: { containerConfigs: { c2: { platform: "woocommerce" } } } }), "woocommerce");
  assert.equal(reviewPlatformForTenant({ signupPlatform: "woocommerce" }), "woocommerce");
  assert.equal(reviewPlatformForTenant({ tracking: { platform: "custom" } }), "");
});

test("purchases: max per day across sources, 30/7 day windows", () => {
  const a = { "2026-12-04": { purchaseSummary: { uniqueCount: 2 } }, "2026-11-01": { purchaseSummary: { uniqueCount: 9 } } };
  const b = { "2026-12-04": { purchaseSummary: { uniqueCount: 3 } }, "2026-11-20": { purchaseSummary: { rawCount: 1 } } };
  const byDate = dailyPurchases(a, b, undefined);
  assert.deepEqual(byDate, { "2026-12-04": 3, "2026-11-01": 9, "2026-11-20": 1 });
  const ago = (n) => new Date(Date.parse("2026-12-04T00:00:00Z") - n * DAY).toISOString().slice(0, 10);
  assert.deepEqual(purchaseWindow(byDate, "2026-12-04", ago), { last30: 4, last7: 3 });
});

test("sends first email when all rules pass", () => {
  assert.equal(decide().action, "send");
});

test("skips on each guard", () => {
  assert.equal(decide({ platform: "" }).action, "");
  assert.equal(decide({ email: "" }).action, "");
  assert.equal(decide({ excluded: true }).action, "");
  assert.equal(decide({ hasOpenTicket: true }).action, "");
  assert.equal(decide({ purchases: { last30: 2, last7: 2 } }).action, "");
  assert.equal(decide({ purchases: { last30: 10, last7: 0 } }).action, "");
  assert.equal(decide({ tenant: { createdAt: new Date(NOW - 3 * DAY).toISOString() } }).action, "");
  assert.equal(decide({ tenant: { createdAt: "" } }).action, "");
  assert.equal(decide({ tenant: { reviewAsk: { optOut: true } } }).action, "");
  assert.equal(decide({ tenant: { reviewAsk: { sentAt: old, clickedAt: old } } }).action, "");
});

test("one reminder after 6 days, then never again", () => {
  const sent = (days) => new Date(NOW - days * DAY).toISOString();
  assert.equal(decide({ tenant: { reviewAsk: { sentAt: sent(2) } } }).action, "");
  assert.equal(decide({ tenant: { reviewAsk: { sentAt: sent(6) } } }).action, "remind");
  assert.equal(decide({ tenant: { reviewAsk: { sentAt: sent(20), reminderAt: sent(10) } } }).action, "");
});

test("signed tokens are per tenant and purpose", () => {
  const t = reviewToken("secret", "tenant-1", "click");
  assert.ok(verifyReviewToken("secret", "tenant-1", "click", t));
  assert.ok(!verifyReviewToken("secret", "tenant-2", "click", t));
  assert.ok(!verifyReviewToken("secret", "tenant-1", "unsubscribe", t));
  assert.ok(!verifyReviewToken("other", "tenant-1", "click", t));
  assert.ok(!verifyReviewToken("", "tenant-1", "click", t));
  assert.ok(!verifyReviewToken("secret", "tenant-1", "click", "short"));
});

test("email: right store, escaped, unsubscribe link, no incentive words", () => {
  const { subject, bodyHtml } = buildReviewEmail({ name: "Rahim <b>Khan</b>", storeName: "shop<x>.com", platform: "woocommerce", purchases: 1234, clickUrl: "https://app.test/r/review?t=1", unsubscribeUrl: "https://app.test/email/review-unsubscribe?t=1" });
  assert.equal(subject, "Quick favour for Tagioo?");
  assert.match(bodyHtml, /WordPress\.org/);
  assert.match(bodyHtml, /1,234 purchases/);
  assert.match(bodyHtml, /review-unsubscribe/);
  assert.doesNotMatch(bodyHtml, /<b>Khan/);
  assert.doesNotMatch(bodyHtml, /shop<x>/);
  assert.doesNotMatch(bodyHtml, /discount|free month|coupon|5 stars|five stars/i);
  const shop = buildReviewEmail({ name: "", storeName: "", platform: "shopify", purchases: 3, clickUrl: "c", unsubscribeUrl: "u", reminder: true });
  assert.match(shop.subject, /^Re:/);
  assert.match(shop.bodyHtml, /Shopify App Store/);
  assert.match(shop.bodyHtml, /Hi there/);
  assert.match(shop.bodyHtml, /The Tagioo team/);
  assert.doesNotMatch(shop.bodyHtml + bodyHtml, /Sifatul/);
  assert.match(buildReviewEmail({ platform: "shopify", sender: "Maya <x>, Tagioo", clickUrl: "c", unsubscribeUrl: "u" }).bodyHtml, /Maya &lt;x&gt;, Tagioo/);
});
