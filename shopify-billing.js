import { timingSafeEqual } from "node:crypto";

export const SHOPIFY_BILLING_PLANS = new Set(["Free", "Starter", "Pro", "Enterprise"]);
export const SHOPIFY_APP_HANDLE = "tagioo-tracking";
export const SHOPIFY_HANDOFF_TTL_MS = 24 * 60 * 60 * 1000;
export const SIGNUP_STORE_PLATFORMS = ["shopify", "woocommerce", "custom", "other"];

export function normalizeShopDomain(value) {
  const shop = String(value || "").trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop) ? shop : "";
}

// Plans are picked inside the Tagioo app in the merchant's Shopify admin
// (Billing API: the app creates the charge, Shopify shows the approval page).
export function shopifyPlanSelectionUrl(shop) {
  const handle = normalizeShopDomain(shop).replace(/\.myshopify\.com$/, "");
  return handle ? `https://admin.shopify.com/store/${encodeURIComponent(handle)}/apps/${SHOPIFY_APP_HANDLE}` : "";
}

// The embedded app links merchants here with their shop. The cookie only marks
// the browser's next signup or login as Shopify-billed; `sign` is the panel's
// session HMAC, so the shop cannot be edited client-side.
export function makeShopifyHandoffCookie(shop, sign, now = Date.now()) {
  const payload = `${normalizeShopDomain(shop)}:${now}`;
  return `${Buffer.from(payload).toString("base64url")}.${sign(payload)}`;
}

export function readShopifyHandoffCookie(value, sign, now = Date.now()) {
  const [encoded, signature] = String(value || "").split(".");
  if (!encoded || !signature) return "";
  const payload = Buffer.from(encoded, "base64url").toString("utf8");
  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return "";
  const [shop, issuedAt] = payload.split(":");
  const age = now - Number(issuedAt);
  if (!Number.isFinite(age) || age < 0 || age > SHOPIFY_HANDOFF_TTL_MS) return "";
  return normalizeShopDomain(shop);
}

const DAY_MS = 24 * 60 * 60 * 1000;
// Shopify caps trial days on a recurring app charge; a paid month is at most 31.
export const SHOPIFY_HANDOVER_MAX_TRIAL_DAYS = 31;

// A workspace paid on tagioo.com (Paddle card or confirmed bKash/Nagad) that
// moves to the Shopify app keeps the period it already paid for: the Shopify
// subscription starts with trial days up to that date, and the Paddle renewal is
// cancelled once the merchant approves it. Null when there is nothing to carry.
export function shopifyHandoverFor(tenant, now = Date.now()) {
  if (!tenant || tenant.plan === "Free" || tenant.paymentStatus !== "paid" || tenant.lifetimeAccess) return null;
  if (!["paddle", "eps", "manual", "bkash", "nagad", ""].includes(String(tenant.paymentProvider || ""))) return null;
  const paidThrough = Date.parse(tenant.renewalDate || "");
  if (!Number.isFinite(paidThrough) || paidThrough <= now) return null;
  return {
    provider: tenant.paymentProvider || "manual",
    plan: tenant.plan,
    paidThrough: new Date(paidThrough).toISOString(),
    trialDays: Math.min(SHOPIFY_HANDOVER_MAX_TRIAL_DAYS, Math.ceil((paidThrough - now) / DAY_MS)),
    paddleSubscriptionId: tenant.paymentProvider === "paddle" ? String(tenant.paddleSubscriptionId || "") : ""
  };
}

// Founding $3 first month on Shopify: same shared limit and once-per-store rule
// as the Paddle checkout (a store that already paid a subscription doesn't get it).
// A plan the owner gave for free (isShopifyOwnerGrant) was never paid for.
export function shopifyFoundingEligible(tenant, foundingOpen) {
  if (!tenant || !foundingOpen) return false;
  if (tenant.foundingOffer || tenant.paddleSubscriptionId || tenant.lastPaddleSubscriptionId) return false;
  return !(tenant.paymentStatus === "paid" && tenant.plan !== "Free" && !isShopifyOwnerGrant(tenant));
}

// Owner plan changes from the Tagioo admin. Paddle and paid Shopify plans change
// only through their provider. A Shopify store on Free can be given a plan: it
// becomes a free owner grant (isShopifyOwnerGrant). "" when the change may go ahead.
export function ownerPlanChangeBlocker(tenant) {
  if (!tenant) return "Customer not found.";
  if (tenant.paymentProvider === "paddle" || (tenant.paymentProvider === "shopify" && tenant.plan !== "Free")) {
    return "This subscription is managed by its billing provider.";
  }
  if (tenant.lifetimeAccess) return "Disable lifetime access before changing this customer's plan.";
  return "";
}

// A paid plan the owner gave a Shopify store from the admin: no Shopify charge,
// no Tagioo invoice. It ends at renewalDate (back to Free), and a plan the store
// picks in Shopify replaces it. Shopify stores cannot pay Tagioo by card or
// bKash, so a "manual" paid plan on one is such a grant, unless it is a paid
// tagioo.com plan still being handed over to Shopify (shopifyHandover).
export function isShopifyOwnerGrant(tenant) {
  return Boolean(tenant && requiresShopifyBilling(tenant) && tenant.plan !== "Free"
    && tenant.paymentProvider === "manual" && !tenant.lifetimeAccess
    && !(tenant.shopifyHandover && !tenant.shopifyHandover.completedAt));
}

// A workspace waiting on a manual claim must settle that first; flipping it to
// Shopify billing would strand the payment. A paid tagioo.com plan is carried
// over (shopifyHandoverFor) instead of blocking.
export function shopifyAdoptionBlocker(tenant, payments = [], now = Date.now()) {
  if (!tenant) return "Customer account was not found.";
  if (tenant.plan !== "Free" && tenant.paymentStatus === "paid" && tenant.paymentProvider !== "shopify"
    && !tenant.lifetimeAccess && !shopifyHandoverFor(tenant, now)) {
    return "This workspace has a paid plan billed outside Shopify that Tagioo cannot carry over. Contact Tagioo support to move it to Shopify billing.";
  }
  if (payments.some((payment) => payment.tenantId === tenant.id && payment.status === "pending")) {
    return "This workspace has a payment waiting for confirmation. Contact Tagioo support before connecting it to Shopify.";
  }
  return "";
}

export function shopifyShopForTenant(tenant) {
  const tracking = tenant?.tracking || {};
  const connected = [tracking, ...Object.values(tracking.containerConfigs || {})]
    .map((entry) => normalizeShopDomain(entry?.shopify?.shop))
    .find(Boolean);
  return connected || normalizeShopDomain(tenant?.shopifyShop);
}

export function normalizeShopifyBillingState(payload) {
  const plan = String(payload?.plan || "").trim();
  const shop = String(payload?.shop || "").trim().toLowerCase();
  const cycleStart = String(payload?.cycleStart || "").trim();
  const cycleEnd = String(payload?.cycleEnd || "").trim();
  const amount = Number(payload?.amount || 0);
  const currency = String(payload?.currency || "USD").trim().toUpperCase();
  if (!SHOPIFY_BILLING_PLANS.has(plan)) return { ok: false, error: "Unknown Shopify billing plan." };
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(shop)) return { ok: false, error: "Invalid Shopify store domain." };
  if (payload?.status === "disconnected" && plan !== "Free") return { ok: false, error: "A disconnected Shopify store must use the Free entitlement." };
  if (plan !== "Free" && (!cycleEnd || Number.isNaN(new Date(cycleEnd).getTime()))) {
    return { ok: false, error: "A paid Shopify plan requires a valid billing-cycle end date." };
  }
  if (cycleStart && Number.isNaN(new Date(cycleStart).getTime())) return { ok: false, error: "Invalid billing-cycle start date." };
  if (!Number.isFinite(amount) || amount < 0) return { ok: false, error: "Invalid Shopify billing amount." };
  if (!/^[A-Z]{3}$/.test(currency)) return { ok: false, error: "Invalid Shopify billing currency." };
  return {
    ok: true,
    value: {
      shop,
      plan,
      status: payload?.status === "disconnected" ? "disconnected" : plan === "Free" ? "free" : "active",
      billingPeriod: String(payload?.billingPeriod || "").trim().slice(0, 40),
      cycleStart,
      cycleEnd,
      cancelAtEndOfCycle: Boolean(payload?.cancelAtEndOfCycle),
      amount,
      currency,
      // The approved Shopify charge carries the founding $3 first-month discount.
      founding: plan !== "Free" && Boolean(payload?.founding)
    }
  };
}

export function highestActiveShopifyPlan(billings, rankFor) {
  return (billings || [])
    .filter((billing) => billing?.status === "active" && SHOPIFY_BILLING_PLANS.has(billing.plan))
    .sort((a, b) => rankFor(b.plan) - rankFor(a.plan))[0] || null;
}

// Reserve Shopify workspaces before the first successful billing sync.
export function requiresShopifyBilling(tenant) {
  if (!tenant) return false;
  if (tenant.paymentProvider === "shopify" || tenant.shopifyBillingRequired
    || String(tenant.platform || "").toLowerCase() === "shopify") return true;
  const tracking = tenant.tracking || {};
  return [tracking, ...Object.values(tracking.containerConfigs || {})].some((entry) =>
    String(entry?.platform || "").toLowerCase() === "shopify"
    || Boolean(entry?.shopify?.shop || entry?.shopify?.connectCodeHash)
  );
}
