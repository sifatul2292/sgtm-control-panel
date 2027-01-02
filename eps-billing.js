import Database from "better-sqlite3";
import { createHmac, randomInt } from "node:crypto";
import { chmodSync, mkdirSync } from "node:fs";
import { join } from "node:path";

// EPS (Easy Payment System, eps.com.bd): BDT checkout with bKash, Nagad and cards.
// EPS has no documented way to charge a saved wallet or card again, so every month
// is a new one-time payment. A payment counts only when EPS's own status API says
// so; nothing in the browser redirect is trusted.
const EPS_API = {
  sandbox: "https://sandboxpgapi.eps.com.bd",
  production: "https://pgapi.eps.com.bd"
};
const TOKEN_TTL_MS = 10 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
export const EPS_WATCH_MS = 72 * HOUR_MS;

function isLocalUrl(value) {
  try {
    return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(value).hostname);
  } catch {
    return false;
  }
}

export function epsConfigFromEnv(env = {}) {
  const mode = env.EPS_ENV === "production" ? "production" : "sandbox";
  const settings = {
    mode,
    // A stand-in server on this machine, for local tests only.
    apiBase: isLocalUrl(env.EPS_API_BASE) ? env.EPS_API_BASE.replace(/\/$/, "") : EPS_API[mode],
    username: env.EPS_USERNAME || "",
    password: env.EPS_PASSWORD || "",
    hashKey: env.EPS_HASH_KEY || "",
    merchantId: env.EPS_MERCHANT_ID || "",
    storeId: env.EPS_STORE_ID || "",
    tenants: String(env.EPS_TENANTS || "").split(",").map((id) => id.trim()).filter(Boolean)
  };
  settings.ready = env.EPS_ENABLED === "true"
    && Boolean(settings.username && settings.password && settings.hashKey && settings.merchantId && settings.storeId);
  return settings;
}

// EPS_TENANTS limits EPS to the listed workspaces (a pilot). Sandbox payments are
// not real money, so on a public site sandbox mode works for listed workspaces only.
export function epsAllowedForTenant(settings, tenantId, appUrl = "") {
  if (!settings?.ready) return false;
  if (settings.tenants.length) return settings.tenants.includes(tenantId);
  return settings.mode === "production" || isLocalUrl(appUrl);
}

// Founding offer for Bangladesh: Starter for ৳499 in the first month, then the normal
// price. Paid through EPS only; everyone else gets the $3 offer through Paddle.
// twoMonths = first month + one normal month, paid together. It includes setup by Tagioo.
// shopifyMonthlyUsd: the same plan on a Bangladeshi store's Shopify bill, after the $3 first month.
// A Bangladesh mobile number as +8801XXXXXXXXX, or "" when it isn't one. Accepts 01..., 8801...,
// +8801..., spaces, dashes and Bangla digits.
export function bdMobile(value) {
  const digits = String(value || "").replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d)).replace(/[\s().-]/g, "");
  const match = /^(?:\+?88)?(01[3-9]\d{8})$/.exec(digits);
  return match ? `+88${match[1]}` : "";
}

export const BD_OFFER = { plan: "Starter", firstMonth: 499, twoMonths: 1699, monthly: 1200, shopifyMonthlyUsd: 12 };

// Whether visitors from Bangladesh see the offer on the public pages. False during a
// pilot (EPS_TENANTS) or while EPS is off: a visitor could not pay for it.
export function bdOfferPublic(settings, appUrl = "") {
  return Boolean(settings?.ready) && !settings.tenants.length && epsAllowedForTenant(settings, "", appUrl);
}

// Offer price for this workspace (one month or two months together), or 0. Once per workspace, before any payment,
// for the first `limit` stores. Paddle and Shopify count their own offer separately.
export function bdOfferAmount({ tenant, data = {}, plan, billingCycle = "monthly", limit = 25 } = {}) {
  const price = { monthly: BD_OFFER.firstMonth, bimonthly: BD_OFFER.twoMonths }[billingCycle];
  if (!tenant || plan !== BD_OFFER.plan || !price || tenant.country !== "BD") return 0;
  if (tenant.plan !== "Free" || tenant.foundingOffer || tenant.paddleSubscriptionId || tenant.lastPaddleSubscriptionId) return 0;
  if ((data.payments || []).some((item) => item.tenantId === tenant.id && ["confirmed", "trial"].includes(item.status))) return 0;
  const claimed = (data.tenants || []).filter((item) => item.foundingOffer?.source === "eps").length;
  return claimed < limit ? price : 0;
}

export function epsHash(value, hashKey) {
  return createHmac("sha512", Buffer.from(hashKey, "utf8")).update(String(value), "utf8").digest("base64");
}

// EPS wants a unique numeric ID of at least 10 digits.
export function epsTransactionId(now = Date.now()) {
  return `${now}${String(randomInt(10000)).padStart(4, "0")}`;
}

// EPS mixes camelCase and PascalCase between endpoints.
function field(body, name) {
  const key = Object.keys(body || {}).find((item) => item.toLowerCase() === name.toLowerCase());
  return key ? body[key] : undefined;
}

export function createEpsClient(settings, { fetchImpl = fetch, timeoutMs = 15000 } = {}) {
  let token = "";
  let tokenAt = 0;

  async function request(path, { method = "GET", hashValue, body, auth = true }) {
    const response = await fetchImpl(`${settings.apiBase}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        "x-hash": epsHash(hashValue, settings.hashKey),
        ...(auth ? { authorization: `Bearer ${await getToken()}` } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(timeoutMs)
    });
    const result = await response.json().catch(() => ({}));
    if (response.status === 401 && auth) token = "";
    const message = field(result, "errorMessage");
    if (!response.ok || message || field(result, "errorCode")) {
      throw new Error(`EPS ${path.split("?")[0]}: ${String(message || `HTTP ${response.status}`).slice(0, 200)}`);
    }
    return result;
  }

  async function getToken() {
    if (token && Date.now() - tokenAt < TOKEN_TTL_MS) return token;
    const result = await request("/v1/Auth/GetToken", {
      method: "POST",
      auth: false,
      hashValue: settings.username,
      body: { userName: settings.username, password: settings.password }
    });
    token = String(field(result, "token") || "");
    if (!token) throw new Error("EPS /v1/Auth/GetToken: no token returned");
    tokenAt = Date.now();
    return token;
  }

  // One retry when the cached token was refused.
  async function authorized(path, options) {
    try {
      return await request(path, options);
    } catch (error) {
      if (token) throw error;
      return request(path, options);
    }
  }

  return {
    async createPayment({ id, invoiceNo, amount, productName, returnUrl, customer = {}, ip = "" }) {
      const name = customer.name || "Tagioo customer";
      const result = await authorized("/v1/EPSEngine/InitializeEPS", {
        method: "POST",
        hashValue: id,
        body: {
          merchantId: settings.merchantId,
          storeId: settings.storeId,
          CustomerOrderId: `${invoiceNo}-${id.slice(-6)}`,
          merchantTransactionId: id,
          transactionTypeId: 1,
          financialEntityId: 0,
          transitionStatusId: 0,
          totalAmount: amount,
          ipAddress: ip,
          version: "1",
          successUrl: `${returnUrl}/success`,
          failUrl: `${returnUrl}/fail`,
          cancelUrl: `${returnUrl}/cancel`,
          customerName: name,
          customerEmail: customer.email,
          // Required by EPS, not collected by Tagioo: the same fallbacks EPS uses
          // in its own WooCommerce plugin.
          customerAddress: "Dhaka",
          customerCity: "Dhaka",
          customerState: "Dhaka",
          customerPostcode: "1207",
          customerCountry: "BD",
          customerPhone: String(customer.phone || "").replace(/^\+88(?=01)/, "") || "123456789",
          valueA: invoiceNo,
          noOfItem: "1",
          productName,
          productProfile: "non-physical-goods",
          productCategory: "Software subscription"
        }
      });
      const redirectUrl = String(field(result, "redirectURL") || "");
      let allowed = false;
      try {
        allowed = new URL(redirectUrl).protocol === "https:" || (isLocalUrl(settings.apiBase) && isLocalUrl(redirectUrl));
      } catch {}
      if (!allowed) throw new Error("EPS /v1/EPSEngine/InitializeEPS: no payment page returned");
      return { redirectUrl, epsTransactionId: String(field(result, "transactionId") || "") };
    },

    async checkPayment(id) {
      const result = await authorized(`/v1/EPSEngine/CheckMerchantTransactionStatus?merchantTransactionId=${encodeURIComponent(id)}`, { hashValue: id });
      const returnedId = String(field(result, "merchantTransactionId") || "");
      if (returnedId && returnedId !== id) throw new Error("EPS status: answer is for another transaction");
      const amount = Number(String(field(result, "totalAmount") ?? "").replace(/,/g, "") || NaN);
      return {
        paid: String(field(result, "status") || "").trim().toLowerCase() === "success",
        status: String(field(result, "status") || "").slice(0, 40),
        amount: Number.isFinite(amount) ? amount : null,
        epsTransactionId: String(field(result, "epsTransactionId") || "").slice(0, 64),
        method: String(field(result, "financialEntity") || "").slice(0, 40)
      };
    }
  };
}

// How long to wait before asking EPS again about an unpaid checkout: every minute
// at first, then a quarter of its age, at most every six hours.
export function epsNextCheckDelay(ageMs) {
  return Math.min(6 * HOUR_MS, Math.max(60 * 1000, Math.floor(ageMs / 4)));
}

// Small separate store: starting or checking a payment must not parse history.json.
export function openEpsCheckouts(dataDir) {
  mkdirSync(dataDir, { recursive: true });
  const path = join(dataDir, "eps-checkouts.db");
  const db = new Database(path);
  chmodSync(path, 0o600);
  db.pragma("journal_mode = WAL");
  db.pragma("synchronous = FULL");
  db.pragma("busy_timeout = 1000");
  db.exec(`CREATE TABLE IF NOT EXISTS eps_checkouts (
    id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, kind TEXT NOT NULL,
    invoice_no TEXT NOT NULL, plan TEXT NOT NULL, billing_cycle TEXT NOT NULL,
    amount REAL NOT NULL, offer INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'open',
    created_at INTEGER NOT NULL, due_at INTEGER NOT NULL
  ); CREATE INDEX IF NOT EXISTS eps_checkouts_due ON eps_checkouts(status, due_at);`);
  const toCheckout = (row) => row && {
    id: row.id, tenantId: row.tenant_id, kind: row.kind, invoiceNo: row.invoice_no, plan: row.plan,
    billingCycle: row.billing_cycle, amount: row.amount, offer: Boolean(row.offer), status: row.status, createdAt: row.created_at
  };
  return {
    create(checkout, now = Date.now()) {
      db.prepare("INSERT INTO eps_checkouts(id,tenant_id,kind,invoice_no,plan,billing_cycle,amount,offer,created_at,due_at) VALUES(?,?,?,?,?,?,?,?,?,?)")
        .run(checkout.id, checkout.tenantId, checkout.kind, checkout.invoiceNo, checkout.plan, checkout.billingCycle, checkout.amount, checkout.offer ? 1 : 0, now, now + 60 * 1000);
    },
    get(id) {
      return toCheckout(db.prepare("SELECT * FROM eps_checkouts WHERE id=?").get(id)) || null;
    },
    openFor(tenantId, kind, now = Date.now()) {
      return db.prepare("SELECT * FROM eps_checkouts WHERE tenant_id=? AND kind=? AND status='open' AND created_at>? ORDER BY created_at DESC LIMIT 3")
        .all(tenantId, kind, now - EPS_WATCH_MS).map(toCheckout);
    },
    // Every unpaid checkout still being watched, newest first (scripts/eps-keys.mjs).
    recent(now = Date.now()) {
      return db.prepare("SELECT * FROM eps_checkouts WHERE status='open' AND created_at>? ORDER BY created_at DESC").all(now - EPS_WATCH_MS).map(toCheckout);
    },
    due(now = Date.now()) {
      return db.prepare("SELECT * FROM eps_checkouts WHERE status='open' AND due_at<=? ORDER BY due_at LIMIT 10").all(now).map(toCheckout);
    },
    postpone(checkout, now = Date.now()) {
      const age = now - checkout.createdAt;
      if (age > EPS_WATCH_MS) db.prepare("UPDATE eps_checkouts SET status='expired' WHERE id=? AND status='open'").run(checkout.id);
      else db.prepare("UPDATE eps_checkouts SET due_at=? WHERE id=?").run(now + epsNextCheckDelay(age), checkout.id);
    },
    finish(id, status) {
      db.prepare("UPDATE eps_checkouts SET status=? WHERE id=?").run(status, id);
    },
    remove(id) {
      db.prepare("DELETE FROM eps_checkouts WHERE id=?").run(id);
    },
    close() { db.close(); }
  };
}
