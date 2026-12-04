// Automated store-review request emails.
//
// Pure helpers only (no I/O) so the rules can be unit-tested; server.js owns the
// timer, the database writes and the actual send.
//
// Rules (agreed with the owner 2026-12-04):
//   - Shopify or WooCommerce workspaces only, each sent to its own store's review page.
//   - At least MIN_PURCHASES tracked purchases in the last 30 days, at least one in
//     the last 7 days (tracking still working), account at least MIN_AGE_DAYS old.
//   - Skip: open support ticket, opted out, already clicked, internal/lifetime/excluded.
//   - One email plus at most one reminder (REMINDER_AFTER_DAYS later), ever.
//   - Honest review, no incentive; unsubscribe link in every email.
import { createHmac, timingSafeEqual } from "node:crypto";

export const REVIEW_LINKS = {
  shopify: { store: "Shopify App Store", url: "https://apps.shopify.com/tagioo-tracking#modal-show=ReviewListingModal" },
  woocommerce: { store: "WordPress.org", url: "https://wordpress.org/support/plugin/tagioo-for-woocommerce/reviews/#new-post" }
};

export const MIN_PURCHASES = 3;
export const MIN_AGE_DAYS = 7;
export const REMINDER_AFTER_DAYS = 6;
const DAY_MS = 24 * 60 * 60 * 1000;

export function reviewEmailMode(value) {
  const mode = String(value || "").trim().toLowerCase();
  return ["off", "dry-run", "on"].includes(mode) ? mode : "dry-run";
}

export function reviewPlatformForTenant(tenant, shopifyShop = "") {
  if (!tenant) return "";
  if (shopifyShop || tenant.paymentProvider === "shopify" || tenant.signupPlatform === "shopify") return "shopify";
  const tracking = tenant.tracking || {};
  const platforms = [tracking.platform, ...Object.values(tracking.containerConfigs || {}).map((c) => c?.platform), tenant.signupPlatform]
    .map((p) => String(p || "").toLowerCase());
  return platforms.includes("woocommerce") ? "woocommerce" : "";
}

// Per-day purchase counts from any number of snapshot maps ({date: snapshot}).
// The same day can appear in several sources; take the largest count, never the sum.
export function dailyPurchases(...sources) {
  const byDate = {};
  for (const source of sources) {
    for (const [date, snap] of Object.entries(source || {})) {
      const ps = snap?.purchaseSummary || {};
      const count = Number(ps.uniqueCount || 0) || Number(ps.rawCount || 0);
      byDate[date] = Math.max(byDate[date] || 0, count);
    }
  }
  return byDate;
}

export function purchaseWindow(byDate, todayKey, dateKeyDaysAgo) {
  const from30 = dateKeyDaysAgo(29);
  const from7 = dateKeyDaysAgo(6);
  let last30 = 0;
  let last7 = 0;
  for (const [date, count] of Object.entries(byDate)) {
    if (date > todayKey || date < from30) continue;
    last30 += count;
    if (date >= from7) last7 += count;
  }
  return { last30, last7 };
}

// Returns { action: "send" | "remind" | "", reason }.
export function reviewAskDecision({ tenant, platform, email, purchases, hasOpenTicket, excluded, now = Date.now() }) {
  const state = tenant?.reviewAsk || {};
  if (!platform) return { action: "", reason: "not Shopify or WooCommerce" };
  if (!email) return { action: "", reason: "no email" };
  if (excluded) return { action: "", reason: "excluded" };
  if (state.optOut) return { action: "", reason: "unsubscribed" };
  if (state.clickedAt) return { action: "", reason: "already clicked review link" };
  if (state.reminderAt) return { action: "", reason: "email and reminder already sent" };
  const createdAt = Date.parse(tenant?.createdAt || "");
  if (!Number.isFinite(createdAt) || now - createdAt < MIN_AGE_DAYS * DAY_MS) return { action: "", reason: `account younger than ${MIN_AGE_DAYS} days` };
  if (hasOpenTicket) return { action: "", reason: "open support ticket" };
  if ((purchases?.last30 || 0) < MIN_PURCHASES) return { action: "", reason: `${purchases?.last30 || 0} purchases in 30 days (needs ${MIN_PURCHASES})` };
  if ((purchases?.last7 || 0) < 1) return { action: "", reason: "no purchase in the last 7 days" };
  if (!state.sentAt) return { action: "send", reason: `${purchases.last30} purchases in 30 days` };
  const sentAt = Date.parse(state.sentAt);
  if (Number.isFinite(sentAt) && now - sentAt >= REMINDER_AFTER_DAYS * DAY_MS) return { action: "remind", reason: "no click after first email" };
  return { action: "", reason: "waiting before reminder" };
}

export function reviewToken(secret, tenantId, purpose) {
  return createHmac("sha256", String(secret)).update(`review:${purpose}:${tenantId}`).digest("base64url").slice(0, 32);
}

export function verifyReviewToken(secret, tenantId, purpose, token) {
  if (!secret || !tenantId || !token) return false;
  const expected = Buffer.from(reviewToken(secret, tenantId, purpose));
  const given = Buffer.from(String(token));
  return expected.length === given.length && timingSafeEqual(expected, given);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

export const DEFAULT_REVIEW_SENDER = "The Tagioo team";

export function buildReviewEmail({ name, storeName, platform, purchases, clickUrl, unsubscribeUrl, reminder = false, sender = DEFAULT_REVIEW_SENDER }) {
  const signOff = escapeHtml(String(sender || "").trim() || DEFAULT_REVIEW_SENDER);
  const link = REVIEW_LINKS[platform];
  const where = platform === "shopify" ? "the Shopify App Store" : link.store;
  const first = String(name || "").trim().split(/\s+/)[0] || "there";
  const store = storeName ? escapeHtml(storeName) : "your store";
  const n = Number(purchases || 0).toLocaleString("en-US");
  const accountNote = platform === "woocommerce" ? " (you need a free WordPress.org login)" : " (log in to the Shopify store that has Tagioo installed)";
  const subject = reminder ? "Re: Quick favour for Tagioo?" : "Quick favour for Tagioo?";
  const p = (html) => `<p style="font-size:15px;line-height:1.6;color:#2B303B;margin:0 0 14px">${html}</p>`;
  const bodyHtml = reminder
    ? [
        p(`Hi ${escapeHtml(first)},`),
        p(`Just bumping this in case it got buried. If Tagioo has been useful on ${store}, an honest review on ${where} would help a lot${accountNote}:`),
        `<p style="margin:0 0 18px"><a href="${clickUrl}" style="display:inline-block;background:#4F46E5;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">Write a review</a></p>`,
        p("No worries if not. This is the last time we'll ask."),
        p(signOff)
      ].join("")
    : [
        p(`Hi ${escapeHtml(first)},`),
        p(`Tagioo has tracked <strong>${n} purchases</strong> on ${store} in the last 30 days, sent server-side to your ad and analytics platforms. Thanks for being one of our first stores.`),
        p(`We're new on ${where} and reviews are how other store owners find us. Would you leave an honest review? It takes about a minute${accountNote}.`),
        `<p style="margin:0 0 18px"><a href="${clickUrl}" style="display:inline-block;background:#4F46E5;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">Write a review</a></p>`,
        p("If anything isn't working the way you expected, just reply to this email first and we'll fix it."),
        p(signOff)
      ].join("");
  const footer = `<p style="font-size:12px;color:#8A91A0;margin:18px 0 0">You're getting this because you use Tagioo on ${store}. <a href="${unsubscribeUrl}" style="color:#8A91A0">Don't ask me for a review again</a>.</p>`;
  return { subject, bodyHtml: bodyHtml + footer };
}
