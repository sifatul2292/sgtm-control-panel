import { createHmac, timingSafeEqual } from "node:crypto";

function constantTimeEqual(left, right) {
  const a = Buffer.from(String(left || ""));
  const b = Buffer.from(String(right || ""));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function verifyPaddleSignature({ header, rawBody, secret, now = Date.now(), toleranceSeconds = 300 }) {
  if (!secret || !header) return false;
  const values = {};
  for (const segment of String(header).split(";")) {
    const index = segment.indexOf("=");
    if (index === -1) continue;
    const key = segment.slice(0, index).trim();
    const value = segment.slice(index + 1).trim();
    if (!key || !value) continue;
    (values[key] ||= []).push(value);
  }
  const timestamp = Number(values.ts?.[0]);
  const signatures = values.h1 || [];
  if (!Number.isFinite(timestamp) || signatures.length === 0) return false;
  if (Math.abs(Math.floor(now / 1000) - timestamp) > toleranceSeconds) return false;
  const body = Buffer.isBuffer(rawBody) ? rawBody.toString("utf8") : String(rawBody || "");
  const expected = createHmac("sha256", secret).update(`${timestamp}:${body}`).digest("hex");
  return signatures.some((signature) => constantTimeEqual(signature, expected));
}

export function paddlePlanNameFromItems(items, priceIds) {
  // A plan can have several prices (regular trial price + founding no-trial price).
  const configured = Object.entries(priceIds || {})
    .flatMap(([plan, ids]) => [].concat(ids || []).filter(Boolean).map((id) => [plan, id]));
  for (const item of items || []) {
    if (item?.status === "inactive") continue;
    const priceId = String(item?.price?.id || item?.price_id || "");
    const match = configured.find(([, id]) => id === priceId);
    if (match) return match[0];
  }
  return "";
}

export function paddleRenewalDate(value, now = Date.now()) {
  const parsed = Date.parse(String(value || ""));
  if (Number.isFinite(parsed) && parsed > now) return new Date(parsed).toISOString();
  return new Date(now + 30 * 86400000).toISOString();
}

// Monthly price per plan. Paddle charges dollars everywhere except India, where
// each plan has a rupee price of its own, because UPI needs one. Rupee prices include
// 18% GST; Paddle holds them without it and adds it back.
export const paddleUsdMonthly = { Starter: 30, Pro: 50, Enterprise: 100 };
export const paddleInrMonthly = { Starter: 3299, Pro: 5499, Enterprise: 10999 };
export const INDIA_GST = 0.18;
// UPI refuses a subscription payment above this, tax included.
export const UPI_MAX_INR = 15000;

export function paddleMonthlyPrice(planName, currency = "USD") {
  return (currency === "INR" ? paddleInrMonthly : paddleUsdMonthly)[planName] || 0;
}

// "upi", "card", "paypal"… from a transaction event, or "" when it names none.
export function paddlePaymentMethod(eventData = {}) {
  const payments = eventData.payments || [];
  const paid = payments.find((payment) => payment.status === "captured") || payments[0];
  return String(paid?.method_details?.type || "");
}

// How a plan change is billed. A UPI customer approved one exact monthly amount, and
// Paddle can't take anything beside it: an immediate charge fails, and the difference on
// the next bill would go over the approved amount. So a UPI upgrade starts now, costs
// nothing extra this month, and the customer approves the new amount once. Going back
// down in that same month gives no credit for the difference that was never paid.
export function paddleChangeBilling(tenant, isUpgrade, now = Date.now()) {
  if (tenant.paddleSubscriptionStatus === "trialing") return "do_not_bill";
  if (isUpgrade) return tenant.paddlePaymentMethod === "upi" ? "do_not_bill" : "prorated_immediately";
  return Date.parse(tenant.upiUpgradeUntil || "") > now ? "do_not_bill" : "prorated_next_billing_period";
}

// Which workspace a Paddle payment belongs to, strongest link first. One Paddle
// customer can pay for several workspaces, so the customer ID alone only decides
// when the event names no workspace.
export function findPaddleTenantIndex(tenants = [], { tenantId, subscriptionId, customerId } = {}) {
  const find = (key, value) => (value ? tenants.findIndex((tenant) => tenant[key] === value) : -1);
  for (const [key, value] of [
    ["paddleSubscriptionId", subscriptionId],
    ["id", tenantId],
    ["lastPaddleSubscriptionId", subscriptionId]
  ]) {
    const index = find(key, value);
    if (index !== -1) return index;
  }
  return tenantId ? -1 : find("paddleCustomerId", customerId);
}

export function paddleCheckoutMatchesTenant(tenant, { subscriptionId, invoiceNo, planName }) {
  const knownSubscription = Boolean(subscriptionId && tenant?.paddleSubscriptionId === subscriptionId);
  if (knownSubscription) return { ok: true, renewal: true };
  if (!tenant?.pendingInvoiceNo || invoiceNo !== tenant.pendingInvoiceNo) {
    return { ok: false, error: "Paddle checkout does not match this customer's pending invoice." };
  }
  if (tenant.pendingPlan !== planName) {
    return { ok: false, error: "Paddle price does not match this customer's pending plan." };
  }
  return { ok: true, renewal: false };
}
// Watermark is scoped to a subscription; a newly purchased subscription must
// not inherit the cancellation watermark of a different subscription.
export function paddleEventIsStale(tenant, subscriptionId, occurredAt) {
  if (!occurredAt || !subscriptionId) return false;
  if (tenant.paddleSubscriptionId && tenant.paddleSubscriptionId !== subscriptionId
    && tenant.lastPaddleSubscriptionId === subscriptionId) return true;
  if (![tenant.paddleSubscriptionId, tenant.lastPaddleSubscriptionId].includes(subscriptionId)) return false;
  const incoming = Date.parse(occurredAt);
  const previous = Date.parse(tenant.paddleStateOccurredAt || "");
  return Number.isFinite(previous) && Number.isFinite(incoming) && incoming <= previous;
}

// Founding offer: $3 first month on any plan for the first N stores. Each plan
// has its own Paddle discount (percentage, one-time, restricted to that plan's prices).
// Paddle carries a one-time discount past the free trial onto the first charge.
export function paddleDiscountIdFromEvent(eventData = {}) {
  return String(eventData.discount?.id || eventData.discount_id || "");
}

export function isFoundingDiscountId(discountId, discountIds = {}) {
  return Boolean(discountId) && Object.values(discountIds).includes(discountId);
}

export function foundingOfferState(tenants = [], limit = 25) {
  const claimed = tenants.filter((tenant) => tenant?.foundingOffer?.discountId).length;
  const max = Math.max(0, Number(limit) || 0);
  return { claimed, limit: max, remaining: Math.max(0, max - claimed), open: claimed < max };
}

// Discount to pre-apply at checkout, or "" when the tenant can't get it:
// offer full, plan has no discount, already claimed, or already had a Paddle
// subscription (a returning customer shouldn't restart the $3 month).
export function foundingDiscountForCheckout({ tenant, tenants = [], planName, discountIds = {}, limit = 25 } = {}) {
  const discountId = discountIds[planName] || "";
  if (!tenant || !discountId) return "";
  if (tenant.foundingOffer || tenant.paddleSubscriptionId || tenant.lastPaddleSubscriptionId) return "";
  return foundingOfferState(tenants, limit).open ? discountId : "";
}
