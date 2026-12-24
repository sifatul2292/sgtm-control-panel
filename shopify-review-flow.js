// Review collection for the Tagioo Shopify app: when a store may see the in-app
// review request, and the two founder emails after install.
//
// Shopify App Store requirement 1.3.1 applies to all of it. Every store is asked
// the same way: neutral wording, nothing offered in return, and no rule here may
// look at how happy a store seems (tickets, ratings, order volume).
import { createHash } from "node:crypto";
import { scopedTrackingEntries } from "./container-scope.js";
import { normalizeShopDomain } from "./shopify-billing.js";

const DAY_MS = 24 * 60 * 60 * 1000;
export const REVIEW_URL = "https://apps.shopify.com/tagioo-tracking#modal-show=WriteReviewModal";

// Which activation point a connected store has reached, or "".
// verifiedPurchase: a purchase Tagioo sent from the server is in the event log.
// eventDates: YYYY-MM-DD keys with events for this store's container.
export function reviewActivation({ orders = [], verifiedPurchase = false, connectedAt = "", eventDates = [], weekAgoKey, recentKey, now = Date.now() }) {
  if (verifiedPurchase) return "server_purchase";
  if (orders.some((order) => order.recoverySkipReason === "pixel_purchase_seen")) return "deduplicated_purchase";
  const connected = Date.parse(connectedAt || "");
  if (Number.isFinite(connected) && now - connected >= 7 * DAY_MS
    && eventDates.some((key) => key <= weekAgoKey) && eventDates.some((key) => key >= recentKey)) return "active_7_days";
  return "";
}

// "off" | "dry-run" (default: log what would be sent) | "on".
export function founderEmailMode(value) {
  const mode = String(value || "").trim().toLowerCase();
  return mode === "on" || mode === "off" ? mode : "dry-run";
}

// Send history is kept under a hash of the store domain and holds only dates, so
// it survives a disconnect, a move to another workspace and Shopify's shop/redact
// without keeping the store's identity. That is what makes "never twice" hold.
export function founderEmailKey(shop) {
  return createHash("sha256").update(normalizeShopDomain(shop)).digest("hex");
}

// Each email has a window, so a store that installed long before this existed (or
// while the panel was down) is left alone instead of getting a late email.
const FOUNDER_EMAILS = [
  { kind: "day3", field: "day3EmailSentAt", fromDay: 3, beforeDay: 5 },
  { kind: "day7", field: "day7ReviewEmailSentAt", fromDay: 7, beforeDay: 11 }
];

export function dueFounderEmail(record, now = Date.now()) {
  const installed = Date.parse(record?.installedAt || "");
  if (!Number.isFinite(installed)) return null;
  const age = (now - installed) / DAY_MS;
  return FOUNDER_EMAILS.find((email) => !record[email.field] && age >= email.fromDay && age < email.beforeDay) || null;
}

// Every store connected through the Tagioo app, once each. installedAt is the
// first date Tagioo knows: the workspace the app created for the store, else the
// connection itself.
export function connectedShopifyStores(data) {
  const stores = new Map();
  for (const tenant of data.tenants || []) {
    for (const { tracking } of scopedTrackingEntries(tenant, data.customerSetupRequests || [])) {
      const shop = normalizeShopDomain(tracking?.shopify?.shop);
      if (!shop || tracking.shopify.status !== "connected" || stores.has(shop)) continue;
      const ownWorkspace = tenant.source === "shopify_app" && normalizeShopDomain(tenant.shopifyShop) === shop;
      const dates = [tracking.shopify.connectedAt, ownWorkspace ? tenant.createdAt : ""].filter((date) => Number.isFinite(Date.parse(date || "")));
      if (!dates.length) continue;
      const account = (data.customerAccounts || []).find((item) => item.tenantId === tenant.id);
      const fullName = String(account?.fullName || "").trim();
      stores.set(shop, {
        shop,
        tenant,
        email: String(account?.email || account?.username || tenant.email || "").trim(),
        // The app falls back to the store name when Shopify gives no owner name.
        firstName: fullName && fullName !== tenant.name ? fullName.split(/\s+/)[0] : "there",
        storeName: String((ownWorkspace && tenant.name) || shop).replace(/\s+/g, " ").trim(),
        installedAt: dates.sort((a, b) => Date.parse(a) - Date.parse(b))[0]
      });
    }
  }
  return [...stores.values()];
}

// Creates or corrects each store's record. Returns the due emails and whether
// the records changed. A reconnect never moves installedAt forward.
export function planFounderEmails(data, now = Date.now()) {
  const records = data.shopifyFounderEmails ||= {};
  let changed = false;
  const due = [];
  for (const store of connectedShopifyStores(data)) {
    const key = founderEmailKey(store.shop);
    const record = records[key] ||= {};
    if (!record.installedAt || Date.parse(store.installedAt) < Date.parse(record.installedAt)) {
      record.installedAt = store.installedAt;
      changed = true;
    }
    const email = dueFounderEmail(record, now);
    if (!email || !store.email) continue;
    // Someone who already unsubscribed from review requests stays unsubscribed.
    if (email.kind === "day7" && store.tenant.reviewAsk?.optOut) continue;
    due.push({ ...store, key, record, ...email });
  }
  return { due, changed };
}

export function founderEmailContent(kind, { firstName, storeName }) {
  if (kind === "day3") {
    return {
      subject: "How's your Tagioo setup going?",
      text: `Hi ${firstName},

I'm Sif, the founder of Tagioo. Thanks for installing it on ${storeName}.

Did your test order show up in your Tagioo event log? If anything is unclear, like the DNS record, the tag templates or checking Meta Events Manager, just reply to this email and I'll help. Paid plans also include a free 30-minute setup call, and I'm happy to look at a free-plan setup too.

Sif
Founder, Tagioo`
    };
  }
  return {
    subject: "A quick favor, only if you have a minute",
    text: `Hi ${firstName},

It's Sif from Tagioo again. You've had Tagioo running for about a week now.

If you have a minute, would you leave an honest review on the Shopify App Store? Good or bad, it helps other store owners decide and tells me what to improve:
${REVIEW_URL}

If something isn't working, reply here instead and I'll sort it out with you.

Thanks,
Sif`
  };
}
