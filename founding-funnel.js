// Pure helpers for the /founding page: the inline signup, the browser + server
// Meta event pairs, and the first-party Google Tag Manager loader. No I/O here;
// the routes and the Meta senders live in server.js.

export const FOUNDING_PLANS = ["Starter", "Pro", "Enterprise"];
export const FOUNDING_PLATFORMS = ["shopify", "woocommerce"];
export const FOUNDING_CONTENT_NAME = "Founding Offer";

// Meta events the page may ask the server to copy to the Conversions API, and the
// pages they can come from. Everything else about the event (value, currency,
// plan, customer) is decided on the server. CompleteRegistration and Purchase are
// not listed: the server sends those itself, on account creation and on the
// signed Paddle webhook, so a browser can never invent one.
export const FUNNEL_EVENTS = {
  PageView: {},
  ViewContent: { contentName: FOUNDING_CONTENT_NAME },
  Contact: { contentName: FOUNDING_CONTENT_NAME },
  Schedule: { contentName: FOUNDING_CONTENT_NAME },
  InitiateCheckout: { needsAccount: true }
};
const FUNNEL_PAGES = ["/founding", "/founding/booked", "/foundingbd"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// Browser and server copies of one event share this ID, so Meta counts them once.
export function funnelEventId(value) {
  const id = String(value || "").trim().toLowerCase();
  return UUID_RE.test(id) ? id : "";
}

// Returns the checked event, or null for anything the page would never send.
export function parseFunnelEvent(body) {
  const name = String(body?.event || "");
  const eventId = funnelEventId(body?.event_id);
  if (!Object.hasOwn(FUNNEL_EVENTS, name) || !eventId) return null;
  const emailHash = String(body?.em || "").toLowerCase();
  return {
    name,
    eventId,
    page: FUNNEL_PAGES.includes(body?.page) ? body.page : FUNNEL_PAGES[0],
    // Only a SHA-256 hash is accepted here, never a plain address.
    emailHash: /^[0-9a-f]{64}$/.test(emailHash) ? emailHash : "",
    ...FUNNEL_EVENTS[name]
  };
}

// The form doesn't ask for a name, so the account gets a
// readable name from the address ("jane.doe@shop.com" -> "Jane Doe") until the
// customer changes it in their profile. It is never sent to Meta as a real name.
export function nameFromEmail(email) {
  const local = String(email || "").split("@")[0].split("+")[0];
  const words = local.replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(/\s+/).filter(Boolean);
  return words.map((word) => word[0].toUpperCase() + word.slice(1)).join(" ").slice(0, 60) || "Customer";
}

// Host name of the store a visitor typed ("https://www.shop.co.za/x" -> "www.shop.co.za"),
// or "" when it is not a web address.
export function storeHost(value) {
  const text = String(value || "").trim();
  if (!text || text.length > 300 || /[\s@]/.test(text)) return "";
  try {
    const host = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`).hostname.toLowerCase();
    return /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(host) ? host : "";
  } catch {
    return "";
  }
}

// Paddle's payment links (its reminder emails, "update card" links) are our /checkout
// address plus ?_ptxn=<transaction>. Returns the transaction ID, or "".
export function paddleLinkTransaction(value) {
  return /^txn_[a-z0-9]{20,40}$/.test(String(value || "")) ? String(value) : "";
}

// The owner's own email for a refused payment. method: "paypal", "upi", "card" or "" (unknown).
// It asks only for the contact details the customer has not given yet.
export function paymentRefusedEmail({ method = "", phone = "", store = "", country = "" } = {}) {
  const name = { paypal: "PayPal", upi: "UPI" }[method] || "";
  const missing = [!phone && "your WhatsApp number", !store && "your store link"].filter(Boolean).join(" and ").replace(" and your ", " and ");
  return {
    subject: `Your ${name || "Tagioo"} payment didn't go through`,
    text: [
      "Hi, this is Sif from Tagioo.",
      `I saw your ${name ? `${name} ` : ""}payment didn't go through. Your bank refused it, and you were not charged.`,
      `${method === "card" ? `Another card or ${country === "IN" ? "UPI" : "PayPal"} may work` : "A Visa or Mastercard may work"}: sign in at https://tagioo.com/login and pay there.`,
      `Or ${missing ? `reply with ${missing}` : "just reply to this email"}, and I'll help you and set up your tracking for free.`,
      "Sif\nFounder, Tagioo"
    ].join("\n\n")
  };
}

// Website sign-ups that picked a paid plan, did not pay, and the owner was not told yet.
// Waits 30 minutes, so people who are still paying are left out; older than two days is old news.
export function unpaidSignupsToReport(tenants, now = Date.now()) {
  return (tenants || []).filter((tenant) => {
    const age = now - Date.parse(tenant.createdAt || "");
    return tenant.source === "self_signup" && !tenant.unpaidAlertAt && age >= 30 * 60000 && age <= 48 * 3600000;
  });
}

// The JSON routes sign a visitor in, so they only answer Tagioo's own pages.
export function isSameOriginPost(headers = {}) {
  if (!/^application\/json\b/i.test(String(headers["content-type"] || ""))) return false;
  const host = String(headers["x-forwarded-host"] || headers.host || "").split(",")[0].trim().toLowerCase();
  try {
    return Boolean(host) && new URL(String(headers.origin || "")).host === host;
  } catch {
    return false;
  }
}

const GOOGLE_GTM_SRC = "j.src='https://www.googletagmanager.com/gtm.js?id='+i;";

// Address that serves gtm.js from Tagioo's own domain, e.g.
// https://server.tagioo.com/tagioo-loader. "" keeps the normal Google address.
export function gtmLoaderBase(value) {
  try {
    const url = new URL(String(value || "").trim());
    if (url.protocol !== "https:" || url.search || url.hash || !/^[\w./-]*$/.test(url.pathname)) return "";
    return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
  } catch {
    return "";
  }
}

// Points the shared boot snippet at that address. If it fails to load, the browser
// falls back to Google's, so tracking never depends on our server being up.
export function withFirstPartyGtm(html, base) {
  if (!base) return html;
  return html.replaceAll(GOOGLE_GTM_SRC,
    `j.src='${base}/gtm.js?id='+i;j.onerror=function(){var f=d.createElement('script');f.async=true;f.src='https://www.googletagmanager.com/gtm.js?id='+i;d.head.appendChild(f);};`);
}
