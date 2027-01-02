import { communicationFeed, updateCommunication } from "./communication.js";
import { scanWebsite } from "./tracking-checker.js";
import { createPreviewManager, PREVIEW_WAKE_ID_RE, PREVIEW_WAKE_PATH, previewWakePage, previewWakeTarget, previewWakeToken, proxyToPreview, verifyPreviewWakeToken } from "./preview-sessions.js";
import { createServer } from "node:http";
import { access, mkdir, open, readdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { constants as fsConstants } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFile, spawn } from "node:child_process";
import { createHash, createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";
import { brotliCompress, constants as zlibConstants, deflateRawSync, gzip } from "node:zlib";
import { promisify } from "node:util";
import { customerContainerRequests, primaryContainerId, scopedTrackingEntries, selectedContainer, setTrackingForContainer, trackingForContainer } from "./container-scope.js";
import { SHOPIFY_HANDOFF_TTL_MS, SIGNUP_STORE_PLATFORMS, highestActiveShopifyPlan, isShopifyOwnerGrant, makeShopifyHandoffCookie, normalizeShopDomain, normalizeShopifyBillingState, ownerPlanChangeBlocker, readShopifyHandoffCookie, requiresShopifyBilling, shopifyAdoptionBlocker, shopifyFoundingEligible, shopifyHandoverFor, shopifyPlanSelectionUrl, shopifyShopForTenant } from "./shopify-billing.js";
import { redactShopifyBackups, privacySafeBackupData } from "./shopify-privacy-backups.js";
import { founderEmailContent, founderEmailMode, planFounderEmails, reviewActivation } from "./shopify-review-flow.js";
import { findShopifyWorkspace, tenantShopifyShops, usableShopifyAppSecret, verifyShopifyAppToken } from "./shopify-workspace.js";
import { privacyTokenHash, retainShopifyPrivacyRoute, removeShopifyOrders, shopifyCustomerOrders } from "./shopify-privacy.js";
import { parseDataProtectionKey, parseProtectedJson, serializeProtectedJson } from "./data-protection.js";
import { appendProtectedDataAudit } from "./protected-data-audit.js";
import { staffPasswordPolicyErrors } from "./staff-password-policy.js";
import { findPaddleTenantIndex, foundingDiscountForCheckout, foundingOfferState, isFoundingDiscountId, paddleChangeBilling, paddleCheckoutMatchesTenant, paddleDiscountIdFromEvent, paddlePaymentMethod, paddlePlanNameFromItems, paddleRenewalDate, paddleUsdMonthly, verifyPaddleSignature } from "./paddle-billing.js";
import { openPaddleInbox } from "./paddle-inbox.js";
import { BD_OFFER, bdMobile, bdOfferAmount, bdOfferPublic, createEpsClient, epsAllowedForTenant, epsConfigFromEnv, epsTransactionId, openEpsCheckouts } from "./eps-billing.js";
import { withSiteChrome } from "./auth-chrome.js";
import { foundingBarEnabled, withFoundingBar } from "./founding-bar.js";
import { renderMarketingRegion } from "./marketing-region.js";
import { paddleEventIsStale } from "./paddle-billing.js";
import { attachEventHistory, archiveEventHistory } from "./history-archive.js";
import { countryName, emailLayout, mailBox, mailButton, mailDetails, mailLink, mailNote, mailSteps, mailText, mailTitle, taka } from "./email-template.js";
import { FOUNDING_PLANS, FOUNDING_PLATFORMS, funnelEventId, gtmLoaderBase, isSameOriginPost, nameFromEmail, paddleLinkTransaction, parseFunnelEvent, paymentRefusedEmail, storeHost, unpaidSignupsToReport, withFirstPartyGtm } from "./founding-funnel.js";
import { applyMarketingContent, foundingLinks } from "./marketing-content.js";

const gzipAsync = promisify(gzip);
const brotliAsync = promisify(brotliCompress);

// Minimal ZIP builder (no extra deps). Used for the WooCommerce plugin and the
// multi-file Laravel Bridge source bundle.
function crc32(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function buildZip(entries) {
  const now = new Date();
  const dosDate = (((now.getFullYear() - 1980) & 0x7F) << 9) | (((now.getMonth() + 1) & 0xF) << 5) | (now.getDate() & 0x1F);
  const dosTime = ((now.getHours() & 0x1F) << 11) | ((now.getMinutes() & 0x3F) << 5) | (Math.floor(now.getSeconds() / 2) & 0x1F);
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const entry of entries) {
    const nameBuf = Buffer.from(String(entry.name).replace(/^\/+/, ""));
    const data = Buffer.isBuffer(entry.content) ? entry.content : Buffer.from(entry.content);
    const crc = crc32(data);
    const deflated = deflateRawSync(data, { level: 9 });
    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0, 6);
    local.writeUInt16LE(8, 8); local.writeUInt16LE(dosTime, 10); local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(deflated.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26); local.writeUInt16LE(0, 28); nameBuf.copy(local, 30);
    localParts.push(local, deflated);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0, 8);
    central.writeUInt16LE(8, 10); central.writeUInt16LE(dosTime, 12); central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(crc, 16); central.writeUInt32LE(deflated.length, 20); central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28); central.writeUInt16LE(0, 30); central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34); central.writeUInt16LE(0, 36); central.writeUInt32LE(0, 38); central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);
    centralParts.push(central);
    offset += local.length + deflated.length;
  }
  const centralDirectory = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(0, 4); eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8); eocd.writeUInt16LE(entries.length, 10); eocd.writeUInt32LE(centralDirectory.length, 12);
  eocd.writeUInt32LE(offset, 16); eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, centralDirectory, eocd]);
}
function buildSingleFileZip(filename, content) {
  return buildZip([{ name: filename, content }]);
}

async function filesForZip(directory, prefix = "") {
  const entries = [];
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${item.name}` : item.name;
    const absolute = join(directory, item.name);
    if (item.isDirectory()) entries.push(...await filesForZip(absolute, relative));
    else if (item.isFile()) entries.push({ name: relative, content: await readFile(absolute) });
  }
  return entries;
}

const rootDir = fileURLToPath(new URL(".", import.meta.url));
const publicDir = join(rootDir, "public");

await loadDotEnv(join(rootDir, ".env"));

const configuredDataDir = process.env.DATA_DIR ? resolve(rootDir, normalize(process.env.DATA_DIR)) : join(rootDir, "data");

const config = {
  host: process.env.HOST || "127.0.0.1",
  port: Number(process.env.PORT || 3000),
  accessLog: process.env.SGTM_ACCESS_LOG || process.env.NGINX_ACCESS_LOG || "/var/log/nginx/access.log",
  errorLog: process.env.SGTM_ERROR_LOG || process.env.NGINX_ERROR_LOG || "/var/log/nginx/error.log",
  usingDedicatedLogs: Boolean(process.env.SGTM_ACCESS_LOG || process.env.SGTM_ERROR_LOG),
  logTailLines: Number(process.env.LOG_TAIL_LINES || 80),
  summaryTailLines: Number(process.env.SUMMARY_TAIL_LINES || 50000),
  customerSummaryTailLines: Number(process.env.CUSTOMER_SUMMARY_TAIL_LINES || Math.min(Number(process.env.SUMMARY_TAIL_LINES || 50000), 10000)),
  eventLogLimit: Number(process.env.EVENT_LOG_LIMIT || 500),
  dataDir: configuredDataDir,
  dataEncryptionKey: process.env.TAGIOO_DATA_ENCRYPTION_KEY || "",
  historyRetentionDays: Number(process.env.HISTORY_RETENTION_DAYS || 90),
  // SQLite event store: raw event lines kept 35 days (30-day dashboard window + buffer)
  eventRetentionDays: Number(process.env.EVENT_RETENTION_DAYS || 35),
  ingestIntervalMs: Number(process.env.INGEST_INTERVAL_MS || 60000),
  ingestMaxBytesPerTick: Number(process.env.INGEST_MAX_BYTES_PER_TICK || 5 * 1024 * 1024),
  workerIngestSecret: process.env.WORKER_INGEST_SECRET || "",
  provisionPortStart: Number(process.env.PROVISION_PORT_START || 8200),
  provisionPortEnd: Number(process.env.PROVISION_PORT_END || 8999),
  provisionDnsTarget: process.env.PROVISION_DNS_TARGET || "",
  provisionOutputDir: process.env.PROVISION_OUTPUT_DIR ? resolve(rootDir, normalize(process.env.PROVISION_OUTPUT_DIR)) : join(configuredDataDir, "provisioning"),
  maxProvisioningRecords: Number(process.env.MAX_PROVISIONING_RECORDS || 2500),
  maxCustomerSetupRecords: Number(process.env.MAX_CUSTOMER_SETUP_RECORDS || 2500),
  localWorkerId: process.env.LOCAL_WORKER_ID || "local-bdix-1",
  localWorkerName: process.env.LOCAL_WORKER_NAME || "Local BDIX Worker",
  localWorkerRegion: process.env.LOCAL_WORKER_REGION || "Bangladesh BDIX",
  localWorkerPublicHost: process.env.LOCAL_WORKER_PUBLIC_HOST || process.env.PROVISION_DNS_TARGET || "",
  localWorkerIp: process.env.LOCAL_WORKER_IP || "",
  localWorkerCpuCores: Number(process.env.LOCAL_WORKER_CPU_CORES || 16),
  localWorkerMemoryGb: Number(process.env.LOCAL_WORKER_MEMORY_GB || 32),
  localWorkerDiskGb: Number(process.env.LOCAL_WORKER_DISK_GB || 400),
  localWorkerMaxContainers: Number(process.env.LOCAL_WORKER_MAX_CONTAINERS || 200),
  defaultContainerMemoryMb: Number(process.env.DEFAULT_CONTAINER_MEMORY_MB || 512),
  defaultContainerCpuLimit: process.env.DEFAULT_CONTAINER_CPU_LIMIT || "0.50",
  autoLaunchEnabled: process.env.AUTO_LAUNCH_ENABLED === "true",
  autoLaunchUseSudo: process.env.AUTO_LAUNCH_USE_SUDO === "true",
  // On-demand GTM server Preview containers (preview-sessions.js).
  previewMaxConcurrent: Math.max(0, Number(process.env.PREVIEW_MAX_CONCURRENT ?? 3)),
  previewMemoryMb: Number(process.env.PREVIEW_MEMORY_MB || 256),
  previewCpus: String(process.env.PREVIEW_CPUS || "0.5"),
  previewSessionMinutes: Number(process.env.PREVIEW_SESSION_MINUTES || 60),
  previewMinFreeMb: Number(process.env.PREVIEW_MIN_FREE_MB || 768),
  // New containers on the local worker get a preview port at creation, so their
  // first launch already carries the nginx route + PREVIEW_SERVER_URL and the
  // customer's Start button works without a later tracking restart.
  // 18200/18201 are the Oct 2026 pilot + test store, hence the 18210 start.
  previewAutoEnable: process.env.PREVIEW_AUTO_ENABLE !== "false",
  previewPortStart: Number(process.env.PREVIEW_PORT_START || 18210),
  previewPortEnd: Number(process.env.PREVIEW_PORT_END || 18999),
  // Auto-start: generated vhosts send a stopped preview's 502 to the panel, which
  // starts it (PREVIEW_WAKE=off: no fallback in new vhosts, wake route answers 404).
  // Upstream defaults to http://127.0.0.1:<PORT>; secret defaults to AUTH_SECRET
  // (rotating it breaks wake in existing vhosts unless PREVIEW_WAKE_SECRET pins it).
  previewWakeEnabled: process.env.PREVIEW_WAKE !== "off",
  previewWakeUpstream: process.env.PREVIEW_WAKE_UPSTREAM || "",
  previewWakeSecret: process.env.PREVIEW_WAKE_SECRET || process.env.AUTH_SECRET || "",
  autoLaunchRequireDns: process.env.AUTO_LAUNCH_REQUIRE_DNS !== "false",
  autoLaunchCertbot: process.env.AUTO_LAUNCH_CERTBOT === "true",
  autoLaunchCertbotEmail: process.env.AUTO_LAUNCH_CERTBOT_EMAIL || "",
  nginxSitesAvailableDir: process.env.NGINX_SITES_AVAILABLE_DIR || "/etc/nginx/sites-available",
  nginxSitesEnabledDir: process.env.NGINX_SITES_ENABLED_DIR || "/etc/nginx/sites-enabled",
  nginxLogFormat: process.env.NGINX_LOG_FORMAT || "",
  trackingPaths: parseCsv(process.env.TRACKING_PATHS || "/g/collect,/collect,/mp/collect,/data"),
  trackingHosts: parseCsv(process.env.TRACKING_HOSTS || inferHostFromCertPath(process.env.SSL_CERT_PATH || "") || process.env.SSL_DOMAIN || ""),
  dockerLogExclude: parseCsv(process.env.DOCKER_LOG_EXCLUDE || "Sending aggregate usage beacon,googletagmanager.com/sgtm/a"),
  authEnabled: process.env.AUTH_ENABLED !== "false",
  authUsername: process.env.AUTH_USERNAME || "admin",
  authPassword: process.env.AUTH_PASSWORD || "",
  authSecret: process.env.AUTH_SECRET || "",
  requireStrongStaffPasswords: process.env.REQUIRE_STRONG_STAFF_PASSWORDS === "true",
  orderWebhookSecret: process.env.ORDER_WEBHOOK_SECRET || "",
  alertWebhookUrl: process.env.ALERT_WEBHOOK_URL || "",
  alertMinIntervalMinutes: Number(process.env.ALERT_MIN_INTERVAL_MINUTES || 60),
  serviceName: process.env.SERVICE_NAME || "SGTM Panel",
  publicBaseUrl: process.env.PUBLIC_BASE_URL || "",
  tenantId: process.env.TENANT_ID || "default",
  tenantName: process.env.TENANT_NAME || "Default Customer",
  tenantDomain: process.env.TENANT_DOMAIN || "",
  billingPlan: process.env.BILLING_PLAN || "Starter",
  subscriptionStatus: process.env.SUBSCRIPTION_STATUS || "active",
  paymentStatus: process.env.PAYMENT_STATUS || "paid",
  renewalDate: process.env.RENEWAL_DATE || "",
  monthlyAmount: Number(process.env.MONTHLY_AMOUNT || 0),
  monthlyRequestLimit: Number(process.env.MONTHLY_REQUEST_LIMIT || 500000),
  monthlyContainerLimit: Number(process.env.MONTHLY_CONTAINER_LIMIT || 1),
  customerSupportEmail: process.env.CUSTOMER_SUPPORT_EMAIL || "",
  emailFrom: process.env.EMAIL_FROM || process.env.CUSTOMER_SUPPORT_EMAIL || "notifications@tagioo.com",
  emailReplyTo: process.env.EMAIL_REPLY_TO || process.env.CUSTOMER_SUPPORT_EMAIL || "",
  // The standalone cPanel bridge is a staged pilot. Keep it off in production
  // until a throwaway Laravel tenant has completed doctor + test-order checks.
  cpanelBridgeEnabled: process.env.CPANEL_BRIDGE_ENABLED === "true",
  cpanelBridgeTenants: parseCsv(process.env.CPANEL_BRIDGE_TENANTS || ""),
  // Founder emails to Shopify stores 3 and 7 days after install:
  // "off" | "dry-run" (default: only log what would be sent) | "on".
  founderEmailMode: founderEmailMode(process.env.TAGIOO_FOUNDER_EMAILS),
  brevoApiKey: process.env.BREVO_API_KEY || "",
  resendApiKey: process.env.RESEND_API_KEY || "",
  appUrl: process.env.APP_URL || `http://localhost:${process.env.PORT || 3100}`,
  sslCertPath: process.env.SSL_CERT_PATH || "",
  sslDomain: process.env.SSL_DOMAIN || "",
  sslPort: Number(process.env.SSL_PORT || 443),
  nginxConfdDir: process.env.NGINX_CONF_D_DIR || "/etc/nginx/conf.d",
  // Picked by PADDLE_ENV so the right key is live regardless of which one
  // is also set — matches the naming Paddle's own Claude Code plugin expects.
  paddleApiKey: (process.env.PADDLE_ENV || "sandbox") === "production"
    ? (process.env.PADDLE_LIVE_API_KEY || "")
    : (process.env.PADDLE_SANDBOX_API_KEY || ""),
  paddleWebhookSecret: process.env.PADDLE_WEBHOOK_SECRET || "",
  // Shared with the Tagioo Shopify app: signs its workspace calls and one-click
  // dashboard links. Unset (or under 32 chars) disables both.
  shopifyAppSecret: usableShopifyAppSecret(process.env.TAGIOO_SHOPIFY_APP_SECRET),
  paddleEnv: process.env.PADDLE_ENV || "sandbox",
  paddleApiBase: (process.env.PADDLE_ENV || "sandbox") === "production"
    ? "https://api.paddle.com"
    : "https://sandbox-api.paddle.com",
  paddleClientToken: process.env.PADDLE_CLIENT_TOKEN || "",
  paddlePriceIds: {
    Starter: process.env.PADDLE_PRICE_ID_STARTER || "",
    Pro: process.env.PADDLE_PRICE_ID_PRO || "",
    Enterprise: process.env.PADDLE_PRICE_ID_ENTERPRISE || ""
  },
  // Founding offer ($3 first month): one Paddle discount per plan, created by
  // scripts/paddle-setup.mjs. Blank → checkout runs at full price.
  paddleFoundingDiscountIds: {
    Starter: process.env.PADDLE_FOUNDING_DISCOUNT_STARTER || "",
    Pro: process.env.PADDLE_FOUNDING_DISCOUNT_PRO || "",
    Enterprise: process.env.PADDLE_FOUNDING_DISCOUNT_ENTERPRISE || ""
  },
  // The same offer for India (₹299 first month). Also a percentage, so it still works if
  // the customer pays from another country. Blank → India gets the discount above.
  paddleFoundingIndiaDiscountIds: {
    Starter: process.env.PADDLE_FOUNDING_DISCOUNT_INDIA_STARTER || "",
    Pro: process.env.PADDLE_FOUNDING_DISCOUNT_INDIA_PRO || "",
    Enterprise: process.env.PADDLE_FOUNDING_DISCOUNT_INDIA_ENTERPRISE || ""
  },
  // Earlier founding discounts. Never offered again, but a payment made with one
  // still counts towards the founding stores.
  paddleFoundingOldDiscountIds: String(process.env.PADDLE_FOUNDING_DISCOUNT_OLD || "").split(",").map((id) => id.trim()).filter(Boolean),
  // Founding checkout charges $3 today with no trial, so it uses its own
  // no-trial monthly prices (same amounts). Blank → founding falls back to the
  // regular trial price with the discount applied after the trial.
  paddleFoundingPriceIds: {
    Starter: process.env.PADDLE_FOUNDING_PRICE_ID_STARTER || "",
    Pro: process.env.PADDLE_FOUNDING_PRICE_ID_PRO || "",
    Enterprise: process.env.PADDLE_FOUNDING_PRICE_ID_ENTERPRISE || ""
  },
  foundingOfferLimit: Number(process.env.FOUNDING_OFFER_LIMIT || 25),
  // Same idea for the ৳499 first month in Bangladesh (EPS), counted on its own.
  bdOfferLimit: Number(process.env.BD_OFFER_LIMIT || 25),
  // EPS (eps.com.bd): BDT checkout that replaces the manual bKash/Nagad flow when on.
  eps: epsConfigFromEnv(process.env),
  // Tagioo's own pages load Google Tag Manager from here (first-party) when set,
  // e.g. https://server.tagioo.com/tagioo-loader. Blank → googletagmanager.com.
  gtmLoaderBase: gtmLoaderBase(process.env.TAGIOO_GTM_LOADER_URL)
};

// Fail before serving requests if an operator supplied a malformed key. Existing
// plaintext files remain readable until the migration rewrites them.
parseDataProtectionKey(config.dataEncryptionKey);
if (config.authEnabled && config.requireStrongStaffPasswords) {
  const staffPasswordErrors = staffPasswordPolicyErrors(config.authPassword, config.authUsername);
  if (staffPasswordErrors.length) throw new Error(staffPasswordErrors.join(" "));
}

const authSecret = config.authSecret || config.authPassword || randomBytes(32).toString("hex");
const protectedDataAuditSecret = config.authSecret || config.dataEncryptionKey || authSecret;

async function recordProtectedDataAccess(entry) {
  try {
    await appendProtectedDataAudit(config.dataDir, protectedDataAuditSecret, entry);
  } catch (error) {
    console.error(`[protected-data-audit] ${entry.action || "unknown"}: ${error.message}`);
  }
}
const PURCHASE_ESTIMATE_WINDOW_MS = 5 * 60 * 1000;
const EVENT_ESTIMATE_WINDOW_MS = 10 * 1000;
const DASHBOARD_COMMAND_TIMEOUT_MS = 1000;
const DOCKER_INSPECT_TIMEOUT_MS = 700;
const SSL_NETWORK_TIMEOUT_MS = 1000;
const SUMMARY_CACHE_TTL_MS = Number(process.env.SUMMARY_CACHE_TTL_MS || 30000);
// Customer summaries are less time-sensitive than owner real-time view.
// Longer TTL means fewer cold-cache misses on customer dashboard reloads.
const CUSTOMER_SUMMARY_CACHE_TTL_MS = Number(process.env.CUSTOMER_SUMMARY_CACHE_TTL_MS || 120000);
const alertMemory = new Map();
const summaryCache = new Map();
const resetTokens = new Map();
// Unverified signups awaiting email code confirmation. Keyed by an opaque token
// stored in an HttpOnly cookie. No customer account exists until the code is
// confirmed, so an unverified email never becomes a usable login.
//
// In-memory fallback only. The real store is SQLite (see pendingSignupStore below):
// a process Map was losing every in-flight signup on each deploy/restart, sending
// the visitor to "Your verification session expired" mid-flow — the prime suspect
// for the signup-page → verified-signup drop-off.
const pendingSignups = new Map();
const SIGNUP_VERIFY_TTL_MS = 60 * 60 * 1000;
const databasePath = join(config.dataDir, "history.json");
const backupsDir = join(config.dataDir, "backups");
const BACKUPS_TO_KEEP = 4;
const BACKUP_ID_PATTERN = /^backup-[0-9]{8}T[0-9]{6}-[a-f0-9]{6}\.json$/;

// SQLite event store (data/events.db). Optional: if the native module fails to load
// the panel keeps working on the log-tail + history.json path, so a bad build can
// never take the dashboard down.
let eventStore = null;
try {
  const { openEventStore } = await import("./db.js");
  eventStore = openEventStore(config.dataDir);
  console.log(`[events] SQLite event store ready: ${join(config.dataDir, "events.db")}`);
} catch (error) {
  console.error(`[events] SQLite event store unavailable (${error.message}); using log tail + history.json only`);
}

// Pending signups persist in SQLite so a restart mid-verification doesn't strand the
// visitor. Falls back to the in-memory Map when the native module didn't load, which
// keeps signup working (just as restart-fragile as before) rather than failing closed.
const pendingSignupStore = {
  put(token, record) {
    if (eventStore) { eventStore.putPendingSignup(token, record); return; }
    pendingSignups.set(token, record);
  },
  get(token) {
    if (eventStore) return eventStore.getPendingSignup(token);
    const record = pendingSignups.get(token);
    if (!record) return null;
    if (record.expires < Date.now()) { pendingSignups.delete(token); return null; }
    return record;
  },
  delete(token) {
    if (eventStore) { eventStore.deletePendingSignup(token); return; }
    pendingSignups.delete(token);
  },
  sweep() {
    if (eventStore) { eventStore.expirePendingSignups(); return; }
    for (const [key, value] of pendingSignups) if (value.expires < Date.now()) pendingSignups.delete(key);
  }
};
const powerUpMapsPath = join(config.nginxConfdDir, "tagioo-powerups-maps.conf");
let powerUpsActive = false;

function parseCsv(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function inferHostFromCertPath(pathname) {
  const match = String(pathname || "").match(/\/live\/([^/]+)\//);
  return match ? match[1] : "";
}

async function loadDotEnv(pathname) {
  try {
    const content = await readFile(pathname, "utf8");
    for (const line of content.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;

      const separator = trimmed.indexOf("=");
      if (separator === -1) continue;

      const key = trimmed.slice(0, separator).trim();
      const value = trimmed.slice(separator + 1).trim().replace(/^["']|["']$/g, "");
      if (key && process.env[key] === undefined) process.env[key] = value;
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".avif": "image/avif",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".vtt": "text/vtt; charset=utf-8",
  ".woff2": "font/woff2"
};

// International marketing HTML is identical for every visitor and never sets
// cookies, so a CDN may cache it. Bangladesh-only markup is rendered per request
// (see servePublicPage) and kept private; BDT prices still switch via /api/geo.
// Everything user-specific must stay out of shared caches.
const MARKETING_CACHE_CONTROL = "public, s-maxage=3600, stale-while-revalidate=86400";
// `/` is the homepage for visitors but the dashboard once logged in, and a
// browser cache can't tell the two apart. Cloudflare's Browser Cache TTL also
// adds max-age=14400 when the origin sends none, so a browser that had seen the
// homepage kept showing it after signup/login (and /login redirects to /).
// Browsers must therefore revalidate `/` every time; Cloudflare's edge keeps
// caching the logged-out homepage through its own header (its cache rule
// already bypasses requests that carry the session cookie).
const HOMEPAGE_CACHE_HEADERS = {
  "cache-control": "no-cache",
  "cloudflare-cdn-cache-control": "max-age=3600, stale-while-revalidate=86400"
};
const PRIVATE_CACHE_CONTROL = "private, no-store";

function jsonResponse(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": PRIVATE_CACHE_CONTROL
  });
  res.end(JSON.stringify(body));
}

async function jsonResponseGzip(req, res, status, body) {
  const json = Buffer.from(JSON.stringify(body), "utf8");
  const acceptsGzip = /gzip/.test(req.headers["accept-encoding"] || "");
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": PRIVATE_CACHE_CONTROL
  };
  if (acceptsGzip && json.length > 2048) {
    try {
      const compressed = await gzipAsync(json);
      headers["content-encoding"] = "gzip";
      headers["vary"] = "Accept-Encoding";
      res.writeHead(status, headers);
      res.end(compressed);
      return;
    } catch {
      // Fall through to uncompressed
    }
  }
  res.writeHead(status, headers);
  res.end(json);
}

function htmlResponse(res, status, body, headers = {}) {
  res.writeHead(status, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": PRIVATE_CACHE_CONTROL,
    ...headers
  });
  // Account pages carry markers for the site header and footer; other pages pass through.
  res.end(withSiteChrome(body, { publicDir, region: marketingRegion(res.req), foundingBar: foundingBarEnabled(), bdOffer: bdOfferPublic(config.eps, config.appUrl) }));
}

function redirect(res, location) {
  res.writeHead(302, {
    location,
    "cache-control": PRIVATE_CACHE_CONTROL
  });
  res.end();
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseCookies(header = "") {
  return Object.fromEntries(
    header
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const index = part.indexOf("=");
        return index === -1
          ? [part, ""]
          : [decodeURIComponent(part.slice(0, index)), decodeURIComponent(part.slice(index + 1))];
      })
  );
}

function signSession(value) {
  return createHmac("sha256", authSecret).update(value).digest("hex");
}

function encodeSessionPayload(account) {
  const issuedAt = String(Date.now());
  return JSON.stringify({
    username: account.username,
    role: account.role,
    tenantId: account.tenantId || config.tenantId,
    issuedAt
  });
}

function makeSessionCookie(account) {
  const payload = encodeSessionPayload(account);
  return `${Buffer.from(payload).toString("base64url")}.${signSession(payload)}`;
}

function parseSessionPayload(payload) {
  try {
    const parsed = JSON.parse(payload);
    return {
      username: String(parsed.username || ""),
      role: parsed.role === "customer" ? "customer" : "owner",
      tenantId: sanitizeId(parsed.tenantId || config.tenantId),
      issuedAt: parsed.issuedAt
    };
  } catch {
    const [username, issuedAt] = payload.split(":");
    return {
      username,
      role: "owner",
      tenantId: config.tenantId,
      issuedAt
    };
  }
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
}

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(String(password), salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  const [scheme, salt, expected] = String(storedHash || "").split(":");
  if (scheme !== "scrypt" || !salt || !expected) return false;
  const actual = scryptSync(String(password), salt, 64);
  const expectedBuffer = Buffer.from(expected, "hex");
  return actual.length === expectedBuffer.length && timingSafeEqual(actual, expectedBuffer);
}

async function findCustomerAccountByEmail(email) {
  const loaded = await readDatabase();
  const normalized = String(email || "").trim().toLowerCase();
  return (loaded.data.customerAccounts || []).find(
    (a) => String(a.email || a.username || "").toLowerCase() === normalized
  ) || null;
}

// Generic transactional email sender. Wraps `bodyHtml` in the shared design
// (email-template.js); `internal` marks a notice for the owner. Resend is the sender; Brevo is
// used only when RESEND_API_KEY is empty, so setting BREVO_API_KEY alone is
// never enough to divert live mail.
// `text` replaces the HTML shell with a plain-text email. `status` is the
// provider's HTTP status, 0 when it never answered.
// Never throws — email failure must not break a signup or payment handler.
async function sendEmail({ to, subject, bodyHtml = "", text = "", internal = false, fromName = "Tagioo", replyTo = config.emailReplyTo, headers }) {
  if (!config.brevoApiKey && !config.resendApiKey) {
    console.error(`[email] no provider key set — cannot send "${subject}" to ${to}`);
    return { ok: false };
  }
  if (!to) {
    console.error(`[email] no recipient for "${subject}"`);
    return { ok: false };
  }
  try {
    const fromAddr = config.emailFrom;
    const mail = text ? { text } : emailLayout({ subject, bodyHtml, internal });
    const provider = config.resendApiKey ? "Resend" : "Brevo";
    const r = config.resendApiKey
      ? await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${config.resendApiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: `${fromName} <${fromAddr}>`,
            to: [to],
            subject,
            ...mail,
            ...(replyTo ? { reply_to: replyTo } : {}),
            ...(headers ? { headers } : {})
          })
        })
      : await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            "api-key": config.brevoApiKey,
            "Content-Type": "application/json",
            Accept: "application/json"
          },
          body: JSON.stringify({
            sender: { name: fromName, email: fromAddr },
            to: [{ email: to }],
            subject,
            ...(mail.html ? { htmlContent: mail.html } : {}), textContent: mail.text,
            ...(replyTo ? { replyTo: { email: replyTo } } : {})
          })
        });
    // `r.ok` covers both: Resend answers 200, Brevo 201. Log the body too — the
    // provider's error message tells a bad key apart from an unverified sender
    // domain, which a bare status code cannot.
    if (!r.ok) {
      const detail = await r.text().catch(() => "");
      console.error(`[email] ${provider} API error for "${subject}":`, r.status, detail.slice(0, 300));
    }
    return { ok: r.ok, status: r.status };
  } catch (e) {
    console.error(`[email] send error for "${subject}":`, e.message);
    return { ok: false, status: 0 };
  }
}

// ── Website tracking checker: shareable reports and report emails ───────────
function saveCheckerReport(report) {
  if (!eventStore) return "";
  try {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    const bytes = randomBytes(12);
    const id = [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
    const { cached, ...clean } = report;
    eventStore.saveTrackingReport(id, new URL(report.url).hostname, report.score, clean);
    return id;
  } catch (error) {
    console.error("[checker] could not save report:", error.message);
    return "";
  }
}

async function emailCheckerReport(email, id, report, optIn) {
  const host = new URL(report.url).hostname;
  const link = `https://tagioo.com/website-tracking-checker/r/${id}`;
  const top = (report.issues || []).slice(0, 5).map((i) =>
    `<strong>${escapeHtml(i.title)}</strong> (${escapeHtml(i.severity)})${i.fix?.[0] ? `<br>${escapeHtml(i.fix[0])}` : ""}`);
  const score = report.score === null ? "Inconclusive" : `${report.score}/100 (grade ${report.grade})`;
  const bodyHtml = [
    mailTitle(`Your tracking report for ${host}`),
    mailDetails([["Score", score]]),
    report.summary ? mailText(escapeHtml(report.summary)) : "",
    top.length ? mailText("<strong>What to fix first</strong>") + mailSteps(top) : "",
    mailButton(link, "View the full report"),
    mailText(`Want it fixed for you? Tagioo sets up GA4, Meta Conversions API, Google Ads and TikTok tracking on your own domain. ${mailLink(`https://tagioo.com/signup?email=${encodeURIComponent(email)}`, "Start free")} or reply to this email for free setup help.`),
    mailNote("You asked for this report on tagioo.com/website-tracking-checker. The link works for 90 days.")
  ].join("");
  const result = await sendEmail({ to: email, subject: `Tracking report for ${host}: ${report.score === null ? "inconclusive" : `${report.score}/100`}`, bodyHtml });
  if (!result.ok) return false;
  try { eventStore?.addCheckerLead(email, id, host, optIn); } catch (error) { console.error("[checker] could not store lead:", error.message); }
  if (config.customerSupportEmail) {
    sendEmail({
      to: config.customerSupportEmail,
      internal: true,
      subject: `New tracking checker lead: ${host}`,
      bodyHtml: [
        mailTitle("New tracking checker lead"),
        mailText("Someone checked their website and emailed themselves the report."),
        mailDetails([["Email", email], ["Website", host], ["Score", score], ["Issues found", (report.issues || []).length], ["Agreed to marketing emails", optIn ? "Yes" : "No"]]),
        mailButton(link, "Open the report")
      ].join("")
    }).catch(() => {});
  }
  return true;
}

async function notifyOwnerLaravelManagedSetup(tenant, setup) {
  const to = config.customerSupportEmail;
  if (!to || !tenant || !setup) return { ok: false };
  return sendEmail({
    to,
    internal: true,
    subject: `Laravel setup requested: ${tenant.id}`,
    bodyHtml: [
      mailTitle("Laravel setup requested"),
      mailText("A customer asked for complete Laravel purchase tracking. Contact them before asking for any temporary, limited website access."),
      mailDetails([
        ["Customer", tenant.fullName || tenant.name],
        ["Email", tenant.email || tenant.username],
        ["Phone", tenant.phone],
        ["Store", setup.storeUrl],
        ["Customer ID", tenant.id]
      ]),
      mailButton(`${config.appUrl}/#customers`, "Open customers")
    ].join("")
  });
}

async function emailWelcome(toEmail, fullName) {
  const name = String(fullName || "").trim().split(" ")[0] || "there";
  return sendEmail({
    to: toEmail,
    subject: "Welcome to Tagioo",
    bodyHtml: [
      mailTitle(`Welcome, ${name}!`),
      mailText("Your Tagioo account is ready. You are on the <strong>Free</strong> plan: 15,000 tracked events every 30 days, no card needed."),
      mailText("<strong>Three steps to go live</strong>"),
      mailSteps([
        "Open <strong>Setup</strong> in your dashboard and add your store's domain.",
        "Install the Tagioo loader on your store.",
        "Run the tracking test to check that Meta and GA4 receive your events."
      ]),
      mailButton("https://tagioo.com/#setupAssistant", "Start setup"),
      mailNote("Need a hand? Reply to this email and we'll help you go live.")
    ].join("")
  });
}

// Free-setup booking link for founding stores, from content/marketing.json
// (hand-edited, read on each send). Blank → the email asks for a reply instead.
async function foundingSetupUrl() {
  try {
    const url = String(JSON.parse(await readFile(MARKETING_CONTENT_PATH, "utf8"))?.founding?.BOOKING_URL || "").trim();
    return /^https:\/\//.test(url) ? url : "";
  } catch {
    return "";
  }
}

// The owner's WhatsApp number from the same file, as a plain wa.me link.
async function foundingWhatsAppUrl() {
  try {
    const url = new URL(String(JSON.parse(await readFile(MARKETING_CONTENT_PATH, "utf8"))?.founding?.WHATSAPP_URL || ""));
    const digits = url.hostname === "wa.me" ? url.pathname.replace(/\D/g, "") : "";
    return digits ? `https://wa.me/${digits}` : "";
  } catch {
    return "";
  }
}

// The founding first-month price a Shopify store can still claim, or null.
function foundingFirstMonthUsd(founding) {
  const amount = Number(founding?.firstMonthUsd);
  return founding && Number.isFinite(amount) ? amount : null;
}

// Sent once, when the Shopify app creates the store's workspace. `founding` is
// shopifyBillingOffer(...).founding: set while the store can claim the $3
// first month, null once the offer is closed or already used.
async function emailShopifyWorkspaceReady(toEmail, fullName, shop, founding = null, setupUrl = "") {
  const name = String(fullName || "").trim().split(" ")[0] || "there";
  const planUrl = shopifyPlanSelectionUrl(shop) || "https://tagioo.com/shopify";
  const firstMonth = foundingFirstMonthUsd(founding);
  const signInNote = mailNote("Plans are billed by Shopify, never on tagioo.com. To sign in at tagioo.com directly, use <strong>Forgot password</strong> with this email address to set a password.");
  if (firstMonth !== null) {
    const prices = ["Starter", "Pro", "Enterprise"]
      .filter((plan) => paddleUsdMonthly[plan])
      .map((plan) => `${plan} $${founding.monthlyUsd?.[plan] || paddleUsdMonthly[plan]}`);
    const after = prices.length
      ? `From month two: ${prices.slice(0, -1).join(", ")}${prices.length > 1 ? " or " : ""}${prices[prices.length - 1]} a month on your Shopify bill.`
      : "From month two, the plan's regular monthly price on your Shopify bill.";
    const setup = setupUrl
      ? `${mailLink(setupUrl, "Book a 30-minute call")} and we'll set up your tracking with you, or reply to this email.`
      : "Reply to this email and we'll set up your tracking with you.";
    return sendEmail({
      to: toEmail,
      subject: `Your Tagioo workspace is ready: your first month is $${firstMonth}`,
      bodyHtml: [
        mailTitle(`Welcome, ${name}!`),
        mailText(`Your Tagioo workspace for <strong>${escapeHtml(shop)}</strong> is ready. As a founding store, you pay <strong>$${firstMonth}</strong> for your first month on any plan, and we set up your tracking for free.`),
        mailBox(`<strong>$${firstMonth} for your first month + free setup</strong><br>${escapeHtml(after)} Cancel anytime.`),
        mailButton(planUrl, `Claim your $${firstMonth} first month`),
        mailText(`The button opens Tagioo in your Shopify admin (<strong>Apps → Tagioo Tracking</strong>). Pick a plan there. Shopify shows the $${firstMonth} charge before you approve it.`),
        mailText(`<strong>Free setup:</strong> ${setup}`),
        mailText("Until you pick a plan, your first 15,000 tracked events every 30 days are included."),
        signInNote
      ].join("")
    });
  }
  return sendEmail({
    to: toEmail,
    subject: "Your Tagioo workspace for Shopify is ready",
    bodyHtml: [
      mailTitle(`Welcome, ${name}!`),
      mailText(`Your Tagioo workspace for <strong>${escapeHtml(shop)}</strong> is ready. Your first 15,000 tracked events every 30 days are included while you choose a plan.`),
      mailButton(planUrl, "Open Tagioo in Shopify"),
      mailText("Pick a plan in Shopify admin under <strong>Apps → Tagioo Tracking</strong>. Shopify shows the exact charge before you approve it."),
      signInNote
    ].join("")
  });
}

// first: the account was made by the Shopify app, so its owner never chose a password.
async function sendPasswordResetEmail(toEmail, resetUrl, first = false) {
  return sendEmail({
    to: toEmail,
    subject: first ? "Set your Tagioo password" : "Reset your Tagioo password",
    bodyHtml: [
      mailTitle(first ? "Set your password" : "Reset your password"),
      mailText(first
        ? `Use the button below to choose a password. Then you can also sign in at tagioo.com with <strong>${escapeHtml(toEmail)}</strong>. The link works for <strong>1 hour</strong>.`
        : "Use the button below to set a new password for your Tagioo account. The link works for <strong>1 hour</strong>."),
      mailButton(resetUrl, first ? "Set password" : "Reset password"),
      mailNote(`Didn't ask for this? You can ignore this email. ${first ? "Nothing changes." : "Your password stays the same."}`)
    ].join("")
  });
}

// Emails a one-hour link that sets a new password for this account.
async function emailPasswordLink(account, toEmail) {
  for (const [token, entry] of resetTokens) if (entry.expires < Date.now()) resetTokens.delete(token);
  const token = randomBytes(32).toString("hex");
  resetTokens.set(token, { email: toEmail, username: account.username, expires: Date.now() + 3_600_000 });
  return sendPasswordResetEmail(toEmail, `${config.appUrl}/reset-password?token=${encodeURIComponent(token)}`, account.passwordUnset === true);
}

// Notify the owner that a customer submitted a manual payment claim to verify.
async function notifyOwnerPaymentClaim(payment, ownerEmail) {
  const to = ownerEmail || config.customerSupportEmail;
  return sendEmail({
    to,
    internal: true,
    subject: `Payment to check: ${taka(payment.amount)} from ${payment.tenantId}`,
    bodyHtml: [
      mailTitle("New payment to check"),
      mailText(`A customer sent a manual payment. Find the transaction ID in your ${escapeHtml(payment.method)} app, then confirm the payment in Admin &amp; payments.`),
      mailDetails([
        ["Customer", payment.tenantId],
        ["Plan", payment.plan],
        ["Amount", taka(payment.amount)],
        ["Paid with", payment.method],
        ["Transaction ID", payment.txnId],
        ["Sent from", payment.senderNumber],
        ["Invoice", payment.invoiceNo]
      ]),
      mailButton(`${config.appUrl}/#admin`, "Check and confirm")
    ].join("")
  });
}

// Tell the owner about an EPS payment: already applied, or paid but needing a look.
async function notifyOwnerEpsPayment(payment, ownerEmail, needsReview) {
  return sendEmail({
    to: ownerEmail || config.customerSupportEmail,
    internal: true,
    subject: `${needsReview ? "EPS payment needs your check" : "EPS payment received"}: ${taka(payment.amount)} from ${payment.tenantId}`,
    bodyHtml: [
      mailTitle(needsReview ? "Paid, but not applied yet" : "Payment received"),
      mailText(needsReview
        ? `EPS says this customer paid, but Tagioo did not apply it: ${escapeHtml(payment.note)} Check it, then confirm or reject it in Admin &amp; payments.`
        : "EPS confirmed this payment and Tagioo applied it. There is nothing for you to do."),
      mailDetails([
        ["Customer", payment.tenantId],
        [payment.type === "addon_container" ? "Extra container" : "Plan", payment.plan],
        ["Amount", taka(payment.amount)],
        ["Paid with", payment.method],
        ["EPS transaction ID", payment.txnId],
        ["Invoice", payment.invoiceNo]
      ]),
      mailButton(`${config.appUrl}/#admin`, "Open Admin & payments")
    ].join("")
  });
}

// Tell the owner about a website sign-up that did not pay, once per customer.
// "refused": the bank or PayPal said no just now. Otherwise 30 minutes passed.
async function notifyOwnerUnpaidSignup(tenant, ownerEmail, refused) {
  const phone = String(tenant.phone || "").replace(/\D/g, "");
  const mailto = `mailto:${encodeURIComponent(tenant.email || "").replace("%40", "@")}`;
  return sendEmail({
    to: ownerEmail || config.customerSupportEmail || "hello@tagioo.com",
    internal: true,
    subject: `${refused ? "Payment refused" : "New sign-up, not paid yet"}: ${tenant.email}`,
    bodyHtml: [
      mailTitle(refused ? "A customer's payment was refused" : "New sign-up, not paid yet"),
      mailText(refused
        ? "The bank or PayPal refused this payment. Tagioo already emailed the customer what to try next. A personal message from you now can save the sale."
        : "This customer created an account more than 30 minutes ago and hasn't paid. A short personal message can help."),
      mailDetails([
        ["Email", tenant.email],
        ["WhatsApp", phone ? `+${phone}` : ""],
        ["Store", tenant.signupStoreUrl],
        ["Store platform", { shopify: "Shopify", woocommerce: "WooCommerce" }[tenant.signupPlatform]],
        ["Country", countryName(tenant.country)],
        ["Chosen plan", tenant.pendingPlan],
        ["Signed up on", "tagioo.com (not the Shopify app)"]
      ]),
      phone ? mailButton(`https://wa.me/${phone}`, "Message on WhatsApp") : "",
      mailButton(mailto, "Write an email", Boolean(phone))
    ].join("")
  });
}

// A Shopify store approved its first paid plan. The free setup call was part of the offer.
async function notifyOwnerShopifyPlan(tenant, shop, { amount, founding, connected, to }) {
  const phone = String(tenant.phone || "").replace(/\D/g, "");
  const mailto = `mailto:${encodeURIComponent(tenant.email || "").replace("%40", "@")}`;
  return sendEmail({
    to: to || config.customerSupportEmail || "hello@tagioo.com",
    internal: true,
    subject: `New Shopify plan: ${tenant.plan}, ${shop}`,
    bodyHtml: [
      mailTitle("A Shopify store chose a paid plan"),
      mailText(connected
        ? "This store approved its plan in Shopify. Check that its tracking setup is finished, and offer the free setup call."
        : "This store approved its plan in Shopify but hasn't connected its tracking yet. Offer the free setup call now."),
      mailDetails([
        ["Store", shop],
        ["Plan", `${tenant.plan}, $${Number(amount || 0)} a month${founding ? ` ($${FOUNDING_FIRST_MONTH_USD} first month)` : ""}`],
        ["Email", tenant.email],
        ["WhatsApp", phone ? `+${phone}` : ""],
        ["Country", countryName(tenant.country)]
      ]),
      phone ? mailButton(`https://wa.me/${phone}`, "Message on WhatsApp") : "",
      mailButton(mailto, "Write an email", Boolean(phone))
    ].join("")
  });
}

// Sent once, right after the payment was refused. Plain text from Sif, so it reads like a
// person. People who only closed the window get Paddle's own reminder instead.
async function emailPaymentRefused(tenant) {
  return sendEmail({
    to: tenant.email,
    fromName: "Sif from Tagioo",
    replyTo: config.emailReplyTo || "hello@tagioo.com",
    ...paymentRefusedEmail({ method: tenant.paymentProblem?.method, phone: tenant.phone, store: tenant.signupStoreUrl, country: tenant.country })
  });
}

// Acknowledge to the customer that we received their payment claim (verifying).
async function emailCustomerClaimReceived(toEmail, payment) {
  return sendEmail({
    to: toEmail,
    subject: "We received your payment details",
    bodyHtml: [
      mailTitle("We are checking your payment"),
      mailText("Thank you. We received your payment details and are checking them now. Your plan usually starts within a few hours."),
      mailDetails([
        ["Plan", payment.plan],
        ["Amount", taka(payment.amount)],
        ["Paid with", payment.method],
        ["Transaction ID", payment.txnId],
        ["Invoice", payment.invoiceNo]
      ]),
      mailNote("We'll email you again as soon as your plan is active.")
    ].join("")
  });
}

// Tell the customer their plan is active after the owner confirms payment.
async function emailCustomerActivated(toEmail, payment, renewalDate) {
  return sendEmail({
    to: toEmail,
    subject: `Your Tagioo ${payment.plan} plan is active`,
    bodyHtml: [
      mailTitle(`Your ${payment.plan} plan is active`),
      mailText("Thank you. We received your payment and your plan is active now."),
      mailDetails([["Plan", payment.plan], ["Active until", renewalDate ? formatEmailDate(renewalDate) : ""], ["Invoice", payment.invoiceNo]]),
      mailButton("https://tagioo.com/#dashboard", "Open dashboard")
    ].join("")
  });
}

// Owner manually changed a customer's plan from the admin dashboard — tell the
// customer their plan was updated by the Tagioo team.
async function emailPlanUpgradedByAdmin(toEmail, fullName, plan) {
  return sendEmail({
    to: toEmail,
    subject: `Your Tagioo plan is now ${plan}`,
    bodyHtml: [
      mailTitle(`Your plan is now ${plan}`),
      mailText(`Hi ${escapeHtml(fullName || "there")}, the Tagioo team changed your account to the <strong>${escapeHtml(plan)}</strong> plan. Your new limits are active now. There is nothing for you to do.`),
      mailButton("https://tagioo.com/#billing", "View your plan")
    ].join("")
  });
}

// Confirm an extra-container add-on purchase to the customer.
async function emailExtraContainerConfirmed(toEmail, fullName, containerLimit) {
  return sendEmail({
    to: toEmail,
    subject: "Your extra container is ready",
    bodyHtml: [
      mailTitle("Your extra container is ready"),
      mailText(`Hi ${escapeHtml(fullName || "there")}, we received your payment and added one more container. You can now run up to <strong>${Number(containerLimit || 0)}</strong> containers. ৳${EXTRA_CONTAINER_PRICE.toLocaleString()} a month is added to your next renewal.`),
      mailButton("https://tagioo.com/#customerContainers", "Create your container")
    ].join("")
  });
}

// Tell the customer their payment claim was rejected (wrong / duplicate TxnID).
async function emailCustomerPaymentRejected(toEmail, payment, reason) {
  return sendEmail({
    to: toEmail,
    subject: "We couldn't confirm your Tagioo payment",
    bodyHtml: [
      mailTitle("We couldn't confirm your payment"),
      mailText("We couldn't match the transaction ID you sent. Please check it and send it again from your dashboard."),
      mailDetails([["Invoice", payment.invoiceNo], ["Transaction ID", payment.txnId], ["Reason", reason]]),
      mailButton("https://tagioo.com/#billing", "Send it again")
    ].join("")
  });
}

// ── Phase 2: Free-tier usage nudges ────────────────────────────────────────
// Locked SaaS rule: one upgrade nudge at 12K, then a hard cap at 15K.
// `purchases`/`revenue` show the customer what's at stake.
const FREE_NUDGE_TIERS = {
  12000: { heading: "You've used 80% of your free events",
    tone: "At 15,000 events your tracking pauses until your 30 days start again, and Meta and GA4 stop receiving your sales." }
};

function purchaseStatHtml({ purchases, revenue, currency }) {
  if (!purchases) return "";
  const rev = revenue ? ` worth ${currency ? escapeHtml(currency) + " " : "৳"}${Math.round(revenue).toLocaleString()}` : "";
  return mailBox(`Tagioo tracked <strong>${purchases.toLocaleString()} purchase${purchases === 1 ? "" : "s"}${rev}</strong> for you in this period. While tracking is paused, sales like these do not reach your ad platforms.`);
}

// Founding offer a Shopify store's Free-tier emails can show; null when the
// store is not Shopify-billed or can no longer claim it.
function shopifyEmailFounding(data, tenant) {
  return requiresShopifyBilling(tenant) ? shopifyBillingOffer(data, tenant).founding : null;
}

// Shopify-billed workspaces upgrade in Shopify admin, never through a Tagioo checkout.
// `founding` (from shopifyEmailFounding) adds the $3 first-month offer.
function upgradeCta(tenant, label, founding = null) {
  if (!requiresShopifyBilling(tenant)) return { href: "https://tagioo.com/#billing", label, note: "" };
  const firstMonth = foundingFirstMonthUsd(founding);
  const offer = firstMonth === null ? "" : mailBox(`<strong>Founding offer:</strong> your first month on any plan is <strong>$${firstMonth}</strong>, and we set up your tracking for free (reply to this email to book it). From month two, the plan's regular monthly price.`);
  return {
    href: shopifyPlanSelectionUrl(shopifyShopForTenant(tenant)) || "https://tagioo.com/#billing",
    label: firstMonth === null ? "Choose a plan in Shopify" : `Claim your $${firstMonth} first month`,
    note: offer + mailText("Paid plans for your Shopify store are billed through Shopify. In Shopify admin, open <strong>Apps → Tagioo Tracking</strong> and pick a plan. Shopify shows the exact charge before you approve it.")
  };
}

async function emailFreeTierNudge(toEmail, tenant, threshold, used, limit, purchaseData, founding = null) {
  const tier = FREE_NUDGE_TIERS[threshold] || FREE_NUDGE_TIERS[12000];
  const cta = upgradeCta(tenant, "See paid plans", founding);
  return sendEmail({
    to: toEmail,
    subject: `${tier.heading} on Tagioo`,
    bodyHtml: [
      mailTitle(tier.heading),
      mailText(escapeHtml(tier.tone)),
      mailDetails([["Used", `${used.toLocaleString()} of ${limit.toLocaleString()} events`], ["Left", `${Math.max(0, limit - used).toLocaleString()} events`]]),
      purchaseStatHtml(purchaseData || {}),
      cta.note,
      mailButton(cta.href, cta.label)
    ].join("")
  });
}

async function emailFreeTierCapped(toEmail, tenant, purchaseData, founding = null) {
  const cta = upgradeCta(tenant, "Upgrade and resume tracking", founding);
  return sendEmail({
    to: toEmail,
    subject: "Your Tagioo tracking is paused",
    bodyHtml: [
      mailTitle("Your tracking is paused"),
      mailText("You've used all 15,000 free events, so your tracking is paused. New sales are <strong>not</strong> reaching Meta, GA4 or Google Ads right now. Choose a paid plan to start tracking again right away."),
      purchaseStatHtml(purchaseData || {}),
      cta.note,
      mailButton(cta.href, cta.label)
    ].join("")
  });
}

function formatUtcTime(iso) {
  return `${new Date(iso).toLocaleString("en-US", { timeZone: "UTC", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} UTC`;
}

async function emailFreeTierGrace(toEmail, tenant, graceUntil, purchaseData, founding = null) {
  const cta = upgradeCta(tenant, "Choose a plan", founding);
  return sendEmail({
    to: toEmail,
    subject: "You've used your free events. Tracking continues for 48 hours",
    bodyHtml: [
      mailTitle("You've used your 15,000 free events"),
      mailText(`Your tracking keeps running until <strong>${escapeHtml(formatUtcTime(graceUntil))}</strong>, or up to 15,000 more events, so you have time to choose a plan. Approve a plan in Shopify before then and tracking continues without a pause.`),
      purchaseStatHtml(purchaseData || {}),
      cta.note,
      mailButton(cta.href, cta.label)
    ].join("")
  });
}

// ── Phase 4: paid-plan renewal + dunning ───────────────────────────────────
// Block showing the customer how to pay their renewal (numbers + invoice).
function renewalPayHtml(tenant, data) {
  const s = paymentSettings(data);
  const eps = epsAvailableFor(tenant);
  const numbers = eps ? "" : [
    s.bkashNumber ? `bKash <strong>${escapeHtml(s.bkashNumber)}</strong>` : "",
    s.nagadNumber ? `Nagad <strong>${escapeHtml(s.nagadNumber)}</strong>` : ""
  ].filter(Boolean).join(" · ");
  return mailBox(`Plan: <strong>${escapeHtml(tenant.plan)}</strong><br>Amount: <strong>৳${Number(tenant.monthlyAmount || 0).toLocaleString()}</strong>${numbers ? `<br>Send to: ${numbers}` : ""}${eps ? "<br>Pay online with bKash, Upay or a card. Paying early keeps your remaining days." : ""}`);
}

async function emailRenewalReminder(toEmail, tenant, daysLeft, data) {
  const when = daysLeft <= 0 ? "today" : daysLeft === 1 ? "tomorrow" : `in ${daysLeft} days`;
  return sendEmail({
    to: toEmail,
    subject: `Your Tagioo ${tenant.plan} plan is due for renewal ${when}`,
    bodyHtml: [
      mailTitle(`Your plan is due for renewal ${when}`),
      mailText(`Your <strong>${escapeHtml(tenant.plan)}</strong> plan ends on <strong>${escapeHtml(formatEmailDate(tenant.renewalDate))}</strong>. Renew before then to keep your tracking running.`),
      renewalPayHtml(tenant, data),
      mailButton("https://tagioo.com/#billing", "Renew now")
    ].join("")
  });
}

async function emailRenewalMovedToFree(toEmail, tenant, previousPlan) {
  return sendEmail({
    to: toEmail,
    subject: "Your Tagioo account moved to the Free plan",
    bodyHtml: [
      mailTitle("Your account is now on the Free plan"),
      mailText(`We didn't receive the renewal for your <strong>${escapeHtml(previousPlan)}</strong> plan, so your account moved to Tagioo Free. Tracking keeps working for up to <strong>15,000 events in the next 30 days</strong>, then pauses until you choose a plan or the 30 days start again.`),
      mailButton("https://tagioo.com/#billing", "Choose a plan")
    ].join("")
  });
}

// ── Shopify owner grants (isShopifyOwnerGrant) ─────────────────────────────
// A Shopify store is never invoiced by Tagioo and never sees bKash/Nagad
// numbers: these emails replace the manual renewal ones for Shopify stores.
function formatEmailDate(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" });
}

function shopifyPlanButton(tenant, label) {
  return mailButton(shopifyPlanSelectionUrl(shopifyShopForTenant(tenant)) || "https://tagioo.com/shopify", label);
}

// Owner gave a Shopify store a paid plan from the admin.
async function emailShopifyPlanGranted(toEmail, fullName, tenant) {
  const name = String(fullName || "").trim().split(" ")[0] || "there";
  const shop = shopifyShopForTenant(tenant);
  const until = formatEmailDate(tenant.renewalDate);
  return sendEmail({
    to: toEmail,
    subject: `Your store has Tagioo ${tenant.plan} free${until ? ` until ${until}` : ""}`,
    bodyHtml: [
      mailTitle(`Your store has the ${tenant.plan} plan for free`),
      mailText(`Hi ${escapeHtml(name)}, the Tagioo team gave ${shop ? `<strong>${escapeHtml(shop)}</strong>` : "your store"} the <strong>${escapeHtml(tenant.plan)}</strong> plan for free${until ? ` until <strong>${escapeHtml(until)}</strong>` : ""}. Your new limits are active now. Nothing is charged and there is nothing to pay.`),
      mailText("When it ends, your store moves back to Free (15,000 tracked events every 30 days) unless you choose a plan in Shopify admin under <strong>Apps → Tagioo Tracking</strong>. A plan you choose there replaces this free one right away."),
      shopifyPlanButton(tenant, "Open Tagioo in Shopify")
    ].join("")
  });
}

// One heads-up a few days before a Shopify store's owner-granted plan ends.
// `founding` (shopifyEmailFounding) adds the $3 first-month offer when open.
async function emailShopifyPlanEnding(toEmail, tenant, daysLeft, founding = null) {
  const until = formatEmailDate(tenant.renewalDate);
  const when = daysLeft <= 0 ? "today" : daysLeft === 1 ? "tomorrow" : `in ${daysLeft} days`;
  const cta = upgradeCta(tenant, "Choose a plan", founding);
  return sendEmail({
    to: toEmail,
    subject: `Your free Tagioo ${tenant.plan} plan ends ${when}`,
    bodyHtml: [
      mailTitle(`Your free ${tenant.plan} plan ends ${when}`),
      mailText(`Your <strong>${escapeHtml(tenant.plan)}</strong> plan ends${until ? ` on <strong>${escapeHtml(until)}</strong>` : ""}. After that your store moves to Free: 15,000 tracked events every 30 days, and tracking pauses at that limit. To keep tracking without a pause, choose a plan before then.`),
      cta.note,
      mailButton(cta.href, cta.label)
    ].join("")
  });
}

// A Shopify store's plan outside Shopify billing (an owner grant, or a paid
// tagioo.com period never handed over) ended and the store is back on Free.
// `founding` (shopifyEmailFounding) adds the $3 first-month offer when open.
async function emailShopifyPlanEnded(toEmail, tenant, previousPlan, founding = null) {
  const cta = upgradeCta(tenant, "Choose a plan", founding);
  return sendEmail({
    to: toEmail,
    subject: "Your store is back on Tagioo Free",
    bodyHtml: [
      mailTitle(`Your ${previousPlan} plan has ended`),
      mailText("Your store is now on Tagioo Free: <strong>15,000 tracked events every 30 days</strong>. Tracking pauses at that limit until you choose a plan or the 30 days start again."),
      cta.note,
      mailButton(cta.href, cta.label)
    ].join("")
  });
}

// What the founding pages show a visitor whose browser is signed in to another account.
function foundingSignedInAs(tenant, session) {
  return {
    code: "signed_in",
    email: String(tenant.email || session.username || "").trim().toLowerCase(),
    shopify: requiresShopifyBilling(tenant),
    error: "You're already signed in."
  };
}

function getSession(req) {
  if (!config.authEnabled) {
    return {
      username: config.authUsername,
      role: "owner",
      tenantId: config.tenantId
    };
  }
  if (!config.authPassword && !config.customerPassword) return null;
  const token = parseCookies(req.headers.cookie).sgtm_session;
  if (!token || !token.includes(".")) return null;

  const [encoded, signature] = token.split(".");
  let payload = "";
  try {
    payload = Buffer.from(encoded, "base64url").toString("utf8");
  } catch {
    return null;
  }

  const session = parseSessionPayload(payload);
  const age = Date.now() - Number(session.issuedAt);
  const knownUser =
    (session.role === "owner" && Boolean(config.authPassword) && session.username === config.authUsername) ||
    (session.role === "customer" && Boolean(session.username) && Boolean(session.tenantId));
  const valid =
    knownUser &&
    Number.isFinite(age) &&
    age >= 0 &&
    age < 1000 * 60 * 60 * 12 &&
    safeEqual(signature, signSession(payload));

  return valid ? session : null;
}

function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

const rateLimitBuckets = new Map();

function checkRateLimit(req, name, limit, windowMs) {
  const key = `${name}:${getClientIp(req)}`;
  const now = Date.now();
  const bucket = rateLimitBuckets.get(key);
  if (!bucket || now - bucket.windowStart >= windowMs) {
    rateLimitBuckets.set(key, { windowStart: now, count: 1 });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

setInterval(() => {
  const cutoff = Date.now() - 15 * 60 * 1000;
  for (const [key, bucket] of rateLimitBuckets) {
    if (bucket.windowStart < cutoff) rateLimitBuckets.delete(key);
  }
}, 5 * 60 * 1000).unref();

function tooManyRequests(res) {
  res.writeHead(429, { "content-type": "text/plain", "retry-after": "60", "cache-control": "no-store" });
  res.end("Too many requests. Try again later.");
}

function isAuthenticated(req) {
  return Boolean(getSession(req));
}

function isOwner(req) {
  return getSession(req)?.role === "owner";
}

async function authenticateLogin(username, password) {
  if (config.authPassword && safeEqual(username, config.authUsername) && safeEqual(password, config.authPassword)) {
    return {
      username: config.authUsername,
      role: "owner",
      tenantId: config.tenantId
    };
  }

  // Keep the data snapshot used for authentication long enough to decide whether
  // this rare account needs the unpaid-signup release. Most customer logins can
  // then redirect after one database parse instead of doing a second parse just
  // to discover that there is nothing to change.
  const readGeneration = dbWriteGeneration;
  const loaded = await readDatabase();
  const account = (loaded.data.customerAccounts || []).find(
    (item) => item.username === String(username || "").trim()
  ) || null;
  if (account && account.status === "active" && verifyPassword(password, account.passwordHash)) {
    // The redirected shell's checkout gate reads the same fresh snapshot. Prime
    // the short-lived read cache so it does not decrypt and parse the file again.
    if (readGeneration === dbWriteGeneration) dbReadCacheEntry = { at: Date.now(), loaded };
    const tenant = (loaded.data.tenants || []).find((item) => item.id === account.tenantId) || null;
    return {
      username: account.username,
      role: "customer",
      tenantId: account.tenantId,
      releaseUnpaidSignup: checkoutRequired(tenant, loaded.data)
    };
  }
  return null;
}

function readForm(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 10000) {
        reject(new Error("Form body too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(new URLSearchParams(body)));
    req.on("error", reject);
  });
}

function readRawBody(req, maxBytes = 4 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("Body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function readJson(req, maxBytes = 50000) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > maxBytes) {
        reject(new Error("JSON body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function cleanTemplateValue(value, fallback = "YOUR_VALUE_HERE") {
  const cleaned = String(value || "").trim();
  return cleaned || fallback;
}

// Google shows the conversion ID as digits in its GTM setup screen, but the
// gtag snippet writes it as AW-123456789. The server tags take digits only.
function googleAdsConversionIdValue(value) {
  return cleanTemplateValue(String(value || "").trim().replace(/^AW-/i, ""));
}

function selectedDestinations(input) {
  const allowed = new Set(["ga4", "meta", "googleAds", "tiktok"]);
  const destinations = Array.isArray(input.destinations) ? input.destinations : String(input.destinations || "").split(",");
  return destinations.map((item) => String(item).trim()).filter((item) => allowed.has(item));
}

function gtmTemplateParam(key, value) {
  return { type: "TEMPLATE", key, value: String(value ?? "") };
}

function gtmBooleanParam(key, value) {
  return { type: "BOOLEAN", key, value: value ? "true" : "false" };
}

function gtmListParam(key, rows) {
  return {
    type: "LIST",
    key,
    list: rows.map((row) => ({
      type: "MAP",
      map: Object.entries(row).map(([parameter, parameterValue]) => gtmTemplateParam(parameter, parameterValue))
    }))
  };
}

function gtmConstVariable(id, name, value, folderId = "1") {
  return {
    accountId: "0",
    containerId: "0",
    variableId: String(id),
    name,
    type: "c",
    parameter: [gtmTemplateParam("value", value)],
    fingerprint: String(Date.now()),
    parentFolderId: folderId
  };
}

function gtmDataLayerVariable(id, name, path, folderId = "2") {
  return {
    accountId: "0",
    containerId: "0",
    variableId: String(id),
    name,
    type: "v",
    parameter: [
      { type: "INTEGER", key: "dataLayerVersion", value: "2" },
      gtmBooleanParam("setDefaultValue", false),
      gtmTemplateParam("name", path)
    ],
    fingerprint: String(Date.now()),
    parentFolderId: folderId
  };
}

function gtmEventDataVariable(id, name, key, folderId = "2") {
  return {
    accountId: "0",
    containerId: "0",
    variableId: String(id),
    name,
    type: "ed",
    parameter: [gtmTemplateParam("keyPath", key)],
    fingerprint: String(Date.now()),
    parentFolderId: folderId
  };
}

function gtmCustomTemplate(id, name, templateData) {
  return {
    accountId: "0",
    containerId: "0",
    templateId: String(id),
    name,
    fingerprint: String(Date.now()),
    templateData
  };
}

function gtmTrigger(id, name, eventName, filterClient = "") {
  const trigger = {
    accountId: "0",
    containerId: "0",
    triggerId: String(id),
    name,
    type: "CUSTOM_EVENT",
    customEventFilter: [
      {
        type: "EQUALS",
        parameter: [gtmTemplateParam("arg0", "{{_event}}"), gtmTemplateParam("arg1", eventName)]
      }
    ],
    fingerprint: String(Date.now())
  };
  if (filterClient) {
    trigger.filter = [
      {
        type: "CONTAINS",
        parameter: [gtmTemplateParam("arg0", "{{Client Name}}"), gtmTemplateParam("arg1", filterClient)]
      }
    ];
  }
  return trigger;
}

// ── Country data for matching keys (phone, address) ─────────────────────────
// Tagioo serves stores in every country, so phone numbers and addresses are put
// in the exact form Meta, TikTok and Google hash, using the buyer's own country.
// Calling codes by ISO 3166-1 alpha-2.
const CALLING_CODES_TABLE = "AD376 AE971 AF93 AG1 AI1 AL355 AM374 AO244 AR54 AS1 AT43 AU61 AW297 AX358 AZ994 " +
  "BA387 BB1 BD880 BE32 BF226 BG359 BH973 BI257 BJ229 BL590 BM1 BN673 BO591 BQ599 BR55 BS1 BT975 BW267 BY375 BZ501 " +
  "CA1 CC61 CD243 CF236 CG242 CH41 CI225 CK682 CL56 CM237 CN86 CO57 CR506 CU53 CV238 CW599 CX61 CY357 CZ420 " +
  "DE49 DJ253 DK45 DM1 DO1 DZ213 EC593 EE372 EG20 EH212 ER291 ES34 ET251 FI358 FJ679 FK500 FM691 FO298 FR33 " +
  "GA241 GB44 GD1 GE995 GF594 GG44 GH233 GI350 GL299 GM220 GN224 GP590 GQ240 GR30 GT502 GU1 GW245 GY592 " +
  "HK852 HN504 HR385 HT509 HU36 ID62 IE353 IL972 IM44 IN91 IO246 IQ964 IR98 IS354 IT39 JE44 JM1 JO962 JP81 " +
  "KE254 KG996 KH855 KI686 KM269 KN1 KP850 KR82 KW965 KY1 KZ7 LA856 LB961 LC1 LI423 LK94 LR231 LS266 LT370 LU352 LV371 LY218 " +
  "MA212 MC377 MD373 ME382 MF590 MG261 MH692 MK389 ML223 MM95 MN976 MO853 MP1 MQ596 MR222 MS1 MT356 MU230 MV960 MW265 MX52 MY60 MZ258 " +
  "NA264 NC687 NE227 NF672 NG234 NI505 NL31 NO47 NP977 NR674 NU683 NZ64 OM968 PA507 PE51 PF689 PG675 PH63 PK92 PL48 PM508 PN64 PR1 PS970 PT351 PW680 PY595 " +
  "QA974 RE262 RO40 RS381 RU7 RW250 SA966 SB677 SC248 SD249 SE46 SG65 SH290 SI386 SJ47 SK421 SL232 SM378 SN221 SO252 SR597 SS211 ST239 SV503 SX1 SY963 SZ268 " +
  "TC1 TD235 TG228 TH66 TJ992 TK690 TL670 TM993 TN216 TO676 TR90 TT1 TV688 TW886 TZ255 UA380 UG256 US1 UY598 UZ998 " +
  "VA39 VC1 VE58 VG1 VI1 VN84 VU678 WF681 WS685 XK383 YE967 YT262 ZA27 ZM260 ZW263";
// Digits of a national number (trunk 0 dropped) where the calling code could
// also open a local number, so 9123456789 stays an Indian local number. Other
// countries use a length floor. NANP (code 1) is 10 everywhere.
const NATIONAL_LENGTHS_TABLE = "US10 BD10 IN10 PK10 NP10 LK9 AE9 SA9 QA8 KW8 OM8 BH8 MY9/10 SG8 HK8 AU9 NZ8/9/10 GB10 IE9 " +
  "DE10/11 FR9 ES9 IT9/10 NL9 BE8/9 CH9 AT10/11 SE9 NO8 DK8 FI9/10 PL9 PT9 GR10 TR10 EG10 NG10 KE9 ZA9 BR10/11 MX10 AR10 " +
  "CO10 CL9 PE9 CN11 JP10 KR9/10 ID9/10/11/12 PH10 TH9 VN9 TW9 IL9 JO9 IQ10 MA9 DZ9 UA9 RO9 CZ9 HU9";
const CALLING_CODES = Object.fromEntries(CALLING_CODES_TABLE.split(" ").map((entry) => [entry.slice(0, 2), entry.slice(2)]));
const NATIONAL_LENGTHS = Object.fromEntries(NATIONAL_LENGTHS_TABLE.split(" ").map((entry) => [entry.slice(0, 2), entry.slice(2).split("/").map(Number)]));
// Currencies used by one country, for a store that has not picked its country.
// Shared currencies (USD, EUR, XOF...) say nothing about the store's country.
const SINGLE_COUNTRY_CURRENCIES = {
  BDT: "BD", INR: "IN", PKR: "PK", NPR: "NP", LKR: "LK", AED: "AE", SAR: "SA", QAR: "QA", KWD: "KW", OMR: "OM", BHD: "BH",
  MYR: "MY", SGD: "SG", HKD: "HK", TWD: "TW", JPY: "JP", CNY: "CN", KRW: "KR", IDR: "ID", PHP: "PH", THB: "TH", VND: "VN",
  GBP: "GB", SEK: "SE", NOK: "NO", DKK: "DK", PLN: "PL", CZK: "CZ", HUF: "HU", RON: "RO", UAH: "UA", RUB: "RU", TRY: "TR",
  ILS: "IL", JOD: "JO", EGP: "EG", MAD: "MA", NGN: "NG", KES: "KE", GHS: "GH", ZAR: "ZA", BRL: "BR", MXN: "MX", ARS: "AR",
  COP: "CO", CLP: "CL", PEN: "PE", CAD: "CA", AUD: "AU", NZD: "NZ"
};

// The store's own country: the one picked in Setup, else the country of a
// single-country currency, else unknown ("").
function storeCountry(input = {}) {
  const picked = String(input.defaultCountry || "").trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(picked) && CALLING_CODES[picked]) return picked;
  return SINGLE_COUNTRY_CURRENCIES[String(input.currency || "").trim().toUpperCase()] || "";
}

// Phone digits with the country code (E.164 without the +), for any country.
// A + or 00 already gives the code. A local number gets the calling code of the
// buyer's country (else the store's), its trunk prefix dropped: a leading 0, or
// 8 in Russia and Kazakhstan; Italy, San Marino and Vatican City keep their 0.
// A number already written with the code but no + is kept when the rest is a
// whole national number. Unknown country: digits as typed.
function phoneE164Digits(value, country = "", fallbackCountry = "") {
  const raw = String(value ?? "").trim();
  let digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (raw.startsWith("+")) return digits;
  if (digits.startsWith("00")) return digits.slice(2);
  let cc = String(country || "").trim().toUpperCase();
  if (!CALLING_CODES[cc]) cc = String(fallbackCountry || "").trim().toUpperCase();
  const code = CALLING_CODES[cc];
  if (!code) return digits;
  if (code === "7") {
    if (/^8\d{10}$/.test(digits)) return `7${digits.slice(1)}`;
    if (/^7\d{10}$/.test(digits)) return digits;
    return `7${digits}`;
  }
  const rest = digits.length - code.length;
  const lengths = NATIONAL_LENGTHS[code === "1" ? "US" : cc];
  if (!digits.startsWith("0") && digits.startsWith(code) &&
      (lengths ? lengths.includes(rest) : rest >= (code.length >= 3 ? 7 : 8))) return digits;
  if (digits.startsWith("0") && !["IT", "SM", "VA"].includes(cc)) digits = digits.replace(/^0+/, "");
  return code + digits;
}

// A customer field in the form Meta matches (Google and TikTok use the same
// for email and names): email lower-cased; phone digits with country code;
// names and city lower-case letters only (no spaces or punctuation, any
// script); state and zip lower-case letters and digits, US zip 5 digits;
// country the 2-letter code. A value that is already a SHA-256 hash is kept.
function normalizeMatchField(key, value, country = "", fallbackCountry = "") {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (/^[a-f0-9]{64}$/i.test(raw)) return raw.toLowerCase();
  const lower = raw.toLowerCase();
  switch (key) {
    case "em": return lower;
    case "ph": return phoneE164Digits(raw, country, fallbackCountry);
    // ASCII spaces, punctuation and symbols only, exactly as the Server GTM
    // copy below can, so every source hashes a name the same way.
    case "fn": case "ln": case "ct": return lower.replace(/[\s!-@[-`{-~]/g, "");
    case "st": return lower.replace(/[\s!-/:-@[-`{-~]/g, "");
    case "zp": {
      const zip = lower.replace(/[\s!-/:-@[-`{-~]/g, "");
      return String(country || fallbackCountry).toUpperCase() === "US" ? zip.slice(0, 5) : zip;
    }
    case "country": return /^[a-z]{2}$/.test(lower) ? lower : "";
    default: return lower;
  }
}

// The same rules for Server GTM's sandboxed JavaScript (no regular expressions
// there), shared by the Meta CAPI, TikTok Events API and Google phone templates
// so every tag hashes a field the same way. Uses makeString and sha256Sync.
function sgtmMatchNormalizerJs() {
  return `
const TAGIOO_CC = '${CALLING_CODES_TABLE}';
const TAGIOO_NL = '${NATIONAL_LENGTHS_TABLE}';
const TAGIOO_ASCII_DROP = ' \\t\\n\\r!"#$%&\\'()*+,-./0123456789:;<=>?@[\\\\]^_\`{|}~';
function tgCallingCode(country) {
  const cc = makeString(country || '').trim().toUpperCase();
  if (cc.length !== 2) return '';
  const list = TAGIOO_CC.split(' ');
  for (let i = 0; i < list.length; i++) if (list[i].substring(0, 2) === cc) return list[i].substring(2);
  return '';
}
function tgNationalLengths(country) {
  const list = TAGIOO_NL.split(' ');
  for (let i = 0; i < list.length; i++) {
    if (list[i].substring(0, 2) === country) return list[i].substring(2).split('/').map((n) => makeString(n));
  }
  return undefined;
}
function tgDigits(value) {
  const raw = makeString(value);
  let digits = '';
  for (let i = 0; i < raw.length; i++) if ('0123456789'.indexOf(raw.charAt(i)) !== -1) digits += raw.charAt(i);
  return digits;
}
// Phone digits with country code (E.164 without +); see phoneE164Digits.
function tgPhoneDigits(value, country, fallbackCountry, fallbackCode) {
  const raw = makeString(value || '').trim();
  let digits = tgDigits(raw);
  if (!digits) return '';
  if (raw.charAt(0) === '+') return digits;
  if (digits.indexOf('00') === 0) return digits.substring(2);
  let cc = makeString(country || '').trim().toUpperCase();
  let code = tgCallingCode(cc);
  if (!code) { cc = makeString(fallbackCountry || '').trim().toUpperCase(); code = tgCallingCode(cc); }
  if (!code) { cc = ''; code = tgDigits(fallbackCode || ''); }
  if (!code) return digits;
  if (code === '7') {
    if (digits.length === 11 && digits.charAt(0) === '8') return '7' + digits.substring(1);
    if (digits.length === 11 && digits.charAt(0) === '7') return digits;
    return '7' + digits;
  }
  const rest = makeString(digits.length - code.length);
  const lengths = tgNationalLengths(code === '1' ? 'US' : cc);
  if (digits.charAt(0) !== '0' && digits.indexOf(code) === 0 &&
      (lengths ? lengths.indexOf(rest) !== -1 : digits.length - code.length >= (code.length >= 3 ? 7 : 8))) return digits;
  if (digits.charAt(0) === '0' && cc !== 'IT' && cc !== 'SM' && cc !== 'VA') {
    while (digits.charAt(0) === '0') digits = digits.substring(1);
  }
  return code + digits;
}
// Lower-case, without ASCII spaces, punctuation and symbols (and digits unless
// keepDigits). Letters of any script are kept.
function tgStrip(value, keepDigits) {
  const lower = makeString(value).trim().toLowerCase();
  let out = '';
  for (let i = 0; i < lower.length; i++) {
    const c = lower.charAt(i);
    if (TAGIOO_ASCII_DROP.indexOf(c) === -1 || (keepDigits && '0123456789'.indexOf(c) !== -1)) out += c;
  }
  return out;
}
function tgIsHash(value) {
  return makeString(value || '').trim().match('^[A-Fa-f0-9]{64}$') !== null;
}
// A customer field in Meta's match form; see normalizeMatchField.
function tgNormalize(key, value, country, fallbackCountry, fallbackCode) {
  if (value === undefined || value === null) return '';
  const raw = makeString(value).trim();
  if (!raw) return '';
  if (tgIsHash(raw)) return raw.toLowerCase();
  if (key === 'em') return raw.toLowerCase();
  if (key === 'ph') return tgPhoneDigits(raw, country, fallbackCountry, fallbackCode);
  if (key === 'fn' || key === 'ln' || key === 'ct') return tgStrip(raw, false);
  if (key === 'st') return tgStrip(raw, true);
  if (key === 'zp') {
    const zip = tgStrip(raw, true);
    const zipCountry = makeString(country || fallbackCountry || '').toUpperCase();
    return zipCountry === 'US' ? zip.substring(0, 5) : zip;
  }
  if (key === 'country') {
    const lower = raw.toLowerCase();
    return lower.length === 2 && 'abcdefghijklmnopqrstuvwxyz'.indexOf(lower.charAt(0)) !== -1 && 'abcdefghijklmnopqrstuvwxyz'.indexOf(lower.charAt(1)) !== -1 ? lower : '';
  }
  return raw.toLowerCase();
}
// SHA-256 of the normalized field (a hash stays as it is), or undefined.
function tgMatchHash(key, value, country, fallbackCountry, fallbackCode) {
  const normalized = tgNormalize(key, value, country, fallbackCountry, fallbackCode);
  if (!normalized) return undefined;
  return tgIsHash(normalized) ? normalized : sha256Sync(normalized, { outputEncoding: 'hex' });
}
`;
}

// Server GTM variable for the Google Ads conversion tags' enhanced conversions:
// the buyer's phone as SHA-256 of its E.164 form (+8801712345678), the only form
// Google matches. Takes phone_e164 when a source already sent that hash (Tagioo
// Shopify pixel, purchase recovery), else puts a plain phone_number in E.164
// with the buyer's (or the store's) country. A phone_number that is already a
// hash is Meta's form and is never used.
function tagiooGooglePhoneTemplateData() {
  return `___TERMS_OF_SERVICE___

By creating or modifying this file you agree to Google Tag Manager's Community
Template Gallery Developer Terms of Service available at
https://developers.google.com/tag-manager/gallery-tos (or such other URL as
Google may provide), as modified from time to time.


___INFO___

{
  "type": "MACRO",
  "id": "cvt_0_103",
  "version": 1,
  "securityGroups": [],
  "displayName": "Tagioo Phone E.164 Hash",
  "categories": ["ADVERTISING", "CONVERSIONS"],
  "brand": {
    "id": "tagioo",
    "displayName": "Tagioo"
  },
  "description": "The buyer's phone as SHA-256 of its E.164 form, for Google Ads enhanced conversions.",
  "containerContexts": ["SERVER"]
}


___TEMPLATE_PARAMETERS___

[
  {
    "type": "TEXT",
    "name": "defaultCountry",
    "displayName": "Store country (2-letter, used when the buyer's country is unknown)",
    "simpleValueType": true
  },
  {
    "type": "TEXT",
    "name": "phoneCountryCode",
    "displayName": "Country calling code for local phone numbers (e.g. 44)",
    "simpleValueType": true
  }
]


___SANDBOXED_JS_FOR_SERVER___

const getAllEventData = require('getAllEventData');
const makeString = require('makeString');
const sha256Sync = require('sha256Sync');
${sgtmMatchNormalizerJs()}
const eventData = getAllEventData() || {};
const userData = eventData.user_data || {};
function pick(key) {
  const nested = userData[key];
  if (nested !== undefined && nested !== null && nested !== '') return nested;
  const flat = eventData['user_data.' + key];
  if (flat !== undefined && flat !== null && flat !== '') return flat;
  return eventData[key];
}
const dedicated = pick('phone_e164');
if (tgIsHash(dedicated)) return makeString(dedicated).trim().toLowerCase();
const plain = dedicated !== undefined && dedicated !== null && dedicated !== '' ? dedicated : pick('phone_number');
if (plain === undefined || plain === null || plain === '' || tgIsHash(plain)) return undefined;
const digits = tgPhoneDigits(plain, pick('country'), data.defaultCountry, data.phoneCountryCode);
return digits ? sha256Sync('+' + digits, { outputEncoding: 'hex' }) : undefined;


___SERVER_PERMISSIONS___

[
  {
    "instance": {
      "key": { "publicId": "read_event_data", "versionId": "1" },
      "param": [{ "key": "eventDataAccess", "value": { "type": 1, "string": "any" } }]
    },
    "isRequired": true
  }
]


___TESTS___

scenarios:
- name: hash sent by the Shopify pixel is passed through
  code: |-
    mock('getAllEventData', { user_data: { phone_e164: 'ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789', phone_number: '01712345678' } });
    assertThat(runCode({ defaultCountry: 'BD', phoneCountryCode: '880' })).isEqualTo('abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789');
- name: local Bangladesh number
  code: |-
    mock('getAllEventData', { user_data: { phone_number: '01712-345678', country: 'bd' } });
    assertThat(runCode({ defaultCountry: '', phoneCountryCode: '' })).isEqualTo('650037f77977759c37e1a76c2e101bc1957b7f52f9567ecaa65a35586e05c08c');
- name: local UK number from a dotted GA4 parameter, store in Bangladesh
  code: |-
    mock('getAllEventData', { 'user_data.phone_number': '07911 123456', 'user_data.country': 'GB' });
    assertThat(runCode({ defaultCountry: 'BD', phoneCountryCode: '880' })).isEqualTo('20b18ac9de7b3aad174961827d8e451c410af9aedfd1d699927f4b29b81aa1fa');
- name: Indian local number that starts with 91, store country only
  code: |-
    mock('getAllEventData', { user_data: { phone_number: '9123456789' } });
    assertThat(runCode({ defaultCountry: 'IN', phoneCountryCode: '91' })).isEqualTo('63fdee3fa08e8f960f872d4c3401dfc5671709db6d244b6a0a22ce096b215419');
- name: international format
  code: |-
    mock('getAllEventData', { user_data: { phone_number: '+44 7911 123456' } });
    assertThat(runCode({ defaultCountry: 'US', phoneCountryCode: '1' })).isEqualTo('20b18ac9de7b3aad174961827d8e451c410af9aedfd1d699927f4b29b81aa1fa');
- name: Meta-form hash alone is not used
  code: |-
    mock('getAllEventData', { user_data: { phone_number: 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789' } });
    assertThat(runCode({ defaultCountry: 'BD', phoneCountryCode: '880' })).isUndefined();
- name: no phone
  code: |-
    mock('getAllEventData', { user_data: { email_address: 'a@b.co' } });
    assertThat(runCode({ defaultCountry: 'BD', phoneCountryCode: '880' })).isUndefined();


___NOTES___

Generated by Tagioo.
`;
}

function tagiooMetaCapiTemplateData() {
  return `___TERMS_OF_SERVICE___

By creating or modifying this file you agree to Google Tag Manager's Community
Template Gallery Developer Terms of Service available at
https://developers.google.com/tag-manager/gallery-tos (or such other URL as
Google may provide), as modified from time to time.


___INFO___

{
  "type": "TAG",
  "id": "cvt_0_101",
  "version": 1,
  "securityGroups": [],
  "displayName": "Tagioo Meta CAPI",
  "categories": ["ADVERTISING", "ANALYTICS", "CONVERSIONS"],
  "brand": {
    "id": "tagioo",
    "displayName": "Tagioo"
  },
  "description": "Sends GA4-client server events from Tagioo Server GTM to Meta Conversions API.",
  "containerContexts": ["SERVER"]
}


___TEMPLATE_PARAMETERS___

[
  {
    "type": "TEXT",
    "name": "pixelId",
    "displayName": "Meta Pixel ID",
    "simpleValueType": true,
    "valueValidators": [{ "type": "NON_EMPTY" }]
  },
  {
    "type": "TEXT",
    "name": "accessToken",
    "displayName": "Meta CAPI Access Token",
    "simpleValueType": true,
    "valueValidators": [{ "type": "NON_EMPTY" }]
  },
  {
    "type": "TEXT",
    "name": "testEventCode",
    "displayName": "Meta Test Event Code",
    "simpleValueType": true
  },
  {
    "type": "TEXT",
    "name": "defaultCountry",
    "displayName": "Default country (2-letter, used when the visitor's country is unknown)",
    "simpleValueType": true
  },
  {
    "type": "SELECT",
    "name": "actionSource",
    "displayName": "Action Source",
    "simpleValueType": true,
    "selectItems": [
      { "value": "website", "displayValue": "Website" },
      { "value": "email", "displayValue": "Email" },
      { "value": "app", "displayValue": "App" },
      { "value": "phone_call", "displayValue": "Phone Call" },
      { "value": "chat", "displayValue": "Chat" },
      { "value": "physical_store", "displayValue": "Physical Store" },
      { "value": "system_generated", "displayValue": "System Generated" },
      { "value": "other", "displayValue": "Other" }
    ],
    "defaultValue": "website"
  },
  {
    "type": "CHECKBOX",
    "name": "enableDebugLog",
    "checkboxText": "Log Meta response in Server GTM preview",
    "simpleValueType": true,
    "defaultValue": true
  }
]


___SANDBOXED_JS_FOR_SERVER___

const getAllEventData = require('getAllEventData');
const getCookieValues = require('getCookieValues');
const getRequestHeader = require('getRequestHeader');
const getTimestampMillis = require('getTimestampMillis');
const getType = require('getType');
const JSON = require('JSON');
const logToConsole = require('logToConsole');
const Math = require('Math');
const makeString = require('makeString');
const makeNumber = require('makeNumber');
const sendHttpRequest = require('sendHttpRequest');
const setCookie = require('setCookie');
const sha256Sync = require('sha256Sync');
${sgtmMatchNormalizerJs()}

const eventData = getAllEventData();
const eventMap = {
  page_view: 'PageView',
  view_item: 'ViewContent',
  add_to_cart: 'AddToCart',
  begin_checkout: 'InitiateCheckout',
  add_payment_info: 'AddPaymentInfo',
  purchase: 'Purchase',
  search: 'Search',
  sign_up: 'CompleteRegistration',
  start_trial: 'StartTrial',
  subscribe: 'Subscribe',
  generate_lead: 'Lead',
  contact: 'Contact',
  schedule: 'Schedule'
};

function firstValue() {
  for (let i = 0; i < arguments.length; i++) {
    const value = arguments[i];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

function isHash(value) {
  return value && makeString(value).match('^[A-Fa-f0-9]{64}$') !== null;
}

function hash(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const stringValue = makeString(value).trim().toLowerCase();
  if (!stringValue) return undefined;
  if (isHash(stringValue)) return stringValue;
  return sha256Sync(stringValue, { outputEncoding: 'hex' });
}

function addHashed(target, key, value) {
  const hashed = hash(value);
  if (hashed !== undefined) target[key] = hashed;
}

function addRaw(target, key, value) {
  if (value !== undefined && value !== null && value !== '') target[key] = makeString(value);
}

// The site's backend already sent this event straight to Meta CAPI with full
// hashed user data under the same event_id; a second, thinner server copy
// would only dilute match-quality reporting.
if (makeString(eventData.tagioo_capi_direct) === '1') {
  if (data.enableDebugLog) {
    logToConsole('Tagioo Meta CAPI: skipping ' + eventData.event_name + ' already sent by backend');
  }
  data.gtmOnSuccess();
  return;
}

// Backend purchase hits (WooCommerce plugin) carry the shopper's consent from
// checkout. Respect an explicit denial; unknown consent is sent as before.
if (eventData.consent_marketing === 'denied') {
  if (data.enableDebugLog) logToConsole('Tagioo Meta CAPI: skipping ' + eventData.event_name + ', marketing consent denied');
  data.gtmOnSuccess();
  return;
}

const mappedEventName = eventMap[makeString(eventData.event_name).replace('tagioo_meta_', '')];
if (!mappedEventName) {
  if (data.enableDebugLog) {
    logToConsole('Tagioo Meta CAPI: skipping unmapped event ' + eventData.event_name);
  }
  data.gtmOnSuccess();
  return;
}

const userData = eventData.user_data || {};
// Browser GA4 tags send customer fields as dotted parameter names
// (user_data.email_address); accept those as well as a nested user_data object.
function ud(key) { return firstValue(userData[key], eventData['user_data.' + key]); }
// The buyer's own country decides a local phone number's calling code; the
// store's country stands in when the hit has none.
const buyerCountry = firstValue(ud('country'), eventData.country);
function addMatch(key, value) {
  const hashed = tgMatchHash(key, value, buyerCountry, data.defaultCountry, '');
  if (hashed !== undefined) event.user_data[key] = hashed;
}

// Meta rejects events whose event_time is older than 7 days. Honor the
// upstream event_time (so COD orders attribute to the real purchase moment),
// but clamp anything stale back to now so a late order still lands instead of
// being dropped.
const nowSec = Math.round(getTimestampMillis() / 1000);
let eventTime = nowSec;
if (eventData.event_time) {
  eventTime = makeNumber(eventData.event_time);
  if (!eventTime || eventTime < nowSec - 604800) eventTime = nowSec;
}

const event = {
  event_name: mappedEventName,
  event_time: eventTime,
  action_source: eventData.action_source || data.actionSource || 'website',
  event_source_url: firstValue(eventData.page_location, getRequestHeader('referer')),
  event_id: firstValue(eventData.event_id, eventData.transaction_id),
  user_data: {},
  custom_data: {}
};

// Returning-visitor identity. Hashed identifiers seen on an earlier event
// (checkout, purchase, logged-in customer) are kept in a first-party HttpOnly
// cookie on the tracking domain and reused when a later PageView, ViewContent,
// AddToCart or InitiateCheckout arrives without them. Only SHA-256 hashes are
// stored. Nothing is read or written when the hit says ad_storage was denied.
const UD_KEYS = ['em', 'ph', 'fn', 'ln', 'ct', 'st', 'zp', 'country', 'external_id'];
const gcs = makeString(eventData['x-ga-gcs'] || '');
const adStorageDenied = gcs.length >= 3 && gcs.charAt(2) === '0';
const stored = {};
let storedTph = '';
const storedRaw = adStorageDenied ? '' : getCookieValues('tagioo_ud', true)[0];
if (storedRaw) {
  makeString(storedRaw).split('~').forEach((pair) => {
    const parts = pair.split(':');
    if (parts.length === 2 && UD_KEYS.indexOf(parts[0]) !== -1 && isHash(parts[1])) stored[parts[0]] = parts[1];
    // tph: the Tagioo TikTok tag's E.164 phone hash, kept for that tag.
    if (parts.length === 2 && parts[0] === 'tph' && isHash(parts[1])) storedTph = parts[1];
  });
}

// Plain values are put in Meta's match form first (phone digits with country
// code, names and city without spaces or punctuation, and so on).
addMatch('em', firstValue(ud('email_address'), userData.email, eventData.email_address, eventData.email, stored.em));
addMatch('ph', firstValue(ud('phone_number'), eventData.phone_number, stored.ph));
addMatch('fn', firstValue(ud('first_name'), eventData.first_name, stored.fn));
addMatch('ln', firstValue(ud('last_name'), eventData.last_name, stored.ln));
// external_id: storefront id, then the id remembered for this visitor, then the
// stable first-party FPID cookie the GA4 client sets on every visitor. Backend
// hits (e.g. WooCommerce purchase recovery) carry no cookies, so a guest order
// falls back to its hashed phone or email rather than going without one.
addHashed(event.user_data, 'external_id', firstValue(ud('external_id'), eventData.external_id, stored.external_id, getCookieValues('FPID', true)[0], event.user_data.ph, event.user_data.em));
addMatch('ct', firstValue(ud('city'), eventData.city, stored.ct));
addMatch('st', firstValue(ud('region'), eventData.region, stored.st));
addMatch('zp', firstValue(ud('postal_code'), eventData.postal_code, stored.zp));
// Country must reflect the actual visitor: the pushed value, then the one
// remembered for them, then Cloudflare's country header (forwarded by Tagioo's
// Nginx), then the store's configured default. Unknown/Tor codes are ignored.
let headerCountry = makeString(firstValue(getRequestHeader('x-tagioo-country'), getRequestHeader('cf-ipcountry')) || '');
if (headerCountry.match('^[A-Za-z]{2}$') === null || headerCountry === 'XX' || headerCountry === 'T1') headerCountry = '';
addMatch('country', firstValue(ud('country'), eventData.country, stored.country, headerCountry, data.defaultCountry));

if (!adStorageDenied && (event.user_data.em || event.user_data.ph)) {
  const remembered = [];
  UD_KEYS.forEach((key) => { if (event.user_data[key]) remembered.push(key + ':' + event.user_data[key]); });
  // Keep the TikTok tag's phone hash while the phone is unchanged.
  if (storedTph && event.user_data.ph === stored.ph) remembered.push('tph:' + storedTph);
  setCookie('tagioo_ud', remembered.join('~'), { domain: 'auto', path: '/', 'max-age': 7776000, secure: true, httpOnly: true, sameSite: 'lax' });
}

addRaw(event.user_data, 'fbp', firstValue(userData.fbp, eventData.fbp, eventData._fbp, getCookieValues('_fbp', true)[0]));
// _fbc: prefer the cookie/event value; else reconstruct from the raw fbclid
// nginx stashed in tagioo_fbclid (covers entry-via-fbclid with no _fbc yet).
let fbcValue = firstValue(userData.fbc, eventData.fbc, eventData._fbc, getCookieValues('_fbc', true)[0]);
if (!fbcValue) {
  const fbclidCookie = getCookieValues('tagioo_fbclid', true)[0];
  if (fbclidCookie) fbcValue = 'fb.1.' + getTimestampMillis() + '.' + fbclidCookie;
}
addRaw(event.user_data, 'fbc', fbcValue);
addRaw(event.user_data, 'client_ip_address', firstValue(eventData.ip_override, getRequestHeader('x-forwarded-for'), getRequestHeader('x-real-ip')));
addRaw(event.user_data, 'client_user_agent', firstValue(eventData.user_agent, getRequestHeader('user-agent')));

addRaw(event.custom_data, 'currency', eventData.currency);
if (eventData.value !== undefined && eventData.value !== null && eventData.value !== '') {
  event.custom_data.value = eventData.value;
}
addRaw(event.custom_data, 'order_id', firstValue(eventData.transaction_id, eventData.order_id));
addRaw(event.custom_data, 'content_name', eventData.content_name);
if (getType(eventData.items) === 'array') {
  let numItems = 0;
  const contentIds = [];
  event.custom_data.contents = eventData.items.map((item) => {
    const id = firstValue(item.item_id, item.id, item.item_name);
    if (id) contentIds.push(makeString(id));
    const qty = makeNumber(item.quantity) || 1;
    numItems = numItems + qty;
    return { id: id, quantity: item.quantity, item_price: item.price };
  });
  // content_ids + num_items drive Meta DPA / Advantage+ catalog retargeting and
  // match the browser Pixel's payload so the deduped event carries both.
  if (contentIds.length) event.custom_data.content_ids = contentIds;
  event.custom_data.content_type = 'product';
  if (numItems > 0) event.custom_data.num_items = numItems;
}

const body = { data: [event], partner_agent: 'tagioo-sgtm-1.1' };
if (data.testEventCode) body.test_event_code = data.testEventCode;

const url = 'https://graph.facebook.com/v20.0/' + data.pixelId + '/events?access_token=' + data.accessToken;
sendHttpRequest(url, {
  method: 'POST',
  headers: { 'content-type': 'application/json' }
}, JSON.stringify(body)).then((response) => {
  if (data.enableDebugLog) {
    logToConsole('Tagioo Meta CAPI response: ' + response.statusCode + ' ' + response.body);
  }
  if (response.statusCode >= 200 && response.statusCode < 300) {
    data.gtmOnSuccess();
  } else {
    data.gtmOnFailure();
  }
}, () => data.gtmOnFailure());


___SERVER_PERMISSIONS___

[
  {
    "instance": {
      "key": { "publicId": "read_event_data", "versionId": "1" },
      "param": [{ "key": "eventDataAccess", "value": { "type": 1, "string": "any" } }]
    },
    "isRequired": true
  },
  {
    "instance": {
      "key": { "publicId": "send_http", "versionId": "1" },
      "param": [
        { "key": "allowedUrls", "value": { "type": 1, "string": "specific" } },
        { "key": "urls", "value": { "type": 2, "listItem": [{ "type": 1, "string": "https://graph.facebook.com/" }] } }
      ]
    },
    "isRequired": true
  },
  {
    "instance": {
      "key": { "publicId": "get_cookies", "versionId": "1" },
      "param": [
        { "key": "cookieAccess", "value": { "type": 1, "string": "specific" } },
        { "key": "cookieNames", "value": { "type": 2, "listItem": [{ "type": 1, "string": "_fbp" }, { "type": 1, "string": "_fbc" }, { "type": 1, "string": "tagioo_fbclid" }, { "type": 1, "string": "FPID" }, { "type": 1, "string": "tagioo_ud" }] } }
      ]
    },
    "isRequired": true
  },
  {
    "instance": {
      "key": { "publicId": "set_cookies", "versionId": "1" },
      "param": [
        {
          "key": "allowedCookies",
          "value": {
            "type": 2,
            "listItem": [
              {
                "type": 3,
                "mapKey": [{ "type": 1, "string": "name" }, { "type": 1, "string": "domain" }, { "type": 1, "string": "path" }, { "type": 1, "string": "secure" }, { "type": 1, "string": "session" }],
                "mapValue": [{ "type": 1, "string": "tagioo_ud" }, { "type": 1, "string": "*" }, { "type": 1, "string": "*" }, { "type": 1, "string": "any" }, { "type": 1, "string": "any" }]
              }
            ]
          }
        }
      ]
    },
    "isRequired": true
  },
  {
    "instance": {
      "key": { "publicId": "read_request", "versionId": "1" },
      "param": [
        { "key": "requestAccess", "value": { "type": 1, "string": "specific" } },
        { "key": "headerAccess", "value": { "type": 1, "string": "specific" } },
        { "key": "headersAllowed", "value": { "type": 8, "boolean": true } },
        {
          "key": "headerWhitelist",
          "value": {
            "type": 2,
            "listItem": [
              { "type": 3, "mapKey": [{ "type": 1, "string": "headerName" }], "mapValue": [{ "type": 1, "string": "x-forwarded-for" }] },
              { "type": 3, "mapKey": [{ "type": 1, "string": "headerName" }], "mapValue": [{ "type": 1, "string": "x-real-ip" }] },
              { "type": 3, "mapKey": [{ "type": 1, "string": "headerName" }], "mapValue": [{ "type": 1, "string": "user-agent" }] },
              { "type": 3, "mapKey": [{ "type": 1, "string": "headerName" }], "mapValue": [{ "type": 1, "string": "referer" }] },
              { "type": 3, "mapKey": [{ "type": 1, "string": "headerName" }], "mapValue": [{ "type": 1, "string": "x-tagioo-country" }] },
              { "type": 3, "mapKey": [{ "type": 1, "string": "headerName" }], "mapValue": [{ "type": 1, "string": "cf-ipcountry" }] }
            ]
          }
        }
      ]
    },
    "isRequired": true
  },
  {
    "instance": {
      "key": { "publicId": "logging", "versionId": "1" },
      "param": [{ "key": "environments", "value": { "type": 1, "string": "debug" } }]
    },
    "isRequired": true
  }
]


___NOTES___

Generated by Tagioo Setup Assistant.`;
}

function tagiooTikTokEventsApiTemplateData() {
  return `___TERMS_OF_SERVICE___

By creating or modifying this file you agree to Google Tag Manager's Community
Template Gallery Developer Terms of Service available at
https://developers.google.com/tag-manager/gallery-tos (or such other URL as
Google may provide), as modified from time to time.


___INFO___

{
  "type": "TAG",
  "id": "cvt_0_102",
  "version": 1,
  "securityGroups": [],
  "displayName": "Tagioo TikTok Events API",
  "categories": ["ADVERTISING", "ANALYTICS", "CONVERSIONS"],
  "brand": {
    "id": "tagioo",
    "displayName": "Tagioo"
  },
  "description": "Sends Tagioo Server GTM events (GA4 client, Data Client purchases) to TikTok Events API.",
  "containerContexts": ["SERVER"]
}


___TEMPLATE_PARAMETERS___

[
  {
    "type": "TEXT",
    "name": "pixelId",
    "displayName": "TikTok Pixel ID",
    "simpleValueType": true,
    "valueValidators": [{ "type": "NON_EMPTY" }]
  },
  {
    "type": "TEXT",
    "name": "accessToken",
    "displayName": "TikTok Events API Access Token",
    "simpleValueType": true,
    "valueValidators": [{ "type": "NON_EMPTY" }]
  },
  {
    "type": "TEXT",
    "name": "testEventCode",
    "displayName": "Test event code (sent only while Server GTM is in Preview)",
    "simpleValueType": true
  },
  {
    "type": "TEXT",
    "name": "phoneCountryCode",
    "displayName": "Country calling code for local phone numbers (e.g. 44)",
    "simpleValueType": true
  },
  {
    "type": "TEXT",
    "name": "defaultCountry",
    "displayName": "Store country (2-letter, used when the buyer's country is unknown)",
    "simpleValueType": true
  },
  {
    "type": "CHECKBOX",
    "name": "skipPageview",
    "checkboxText": "Skip Pageview (the TikTok browser Pixel already sends it)",
    "simpleValueType": true,
    "defaultValue": false
  },
  {
    "type": "CHECKBOX",
    "name": "enableDebugLog",
    "checkboxText": "Log TikTok response in Server GTM preview",
    "simpleValueType": true,
    "defaultValue": true
  }
]


___SANDBOXED_JS_FOR_SERVER___

const getAllEventData = require('getAllEventData');
const getContainerVersion = require('getContainerVersion');
const getCookieValues = require('getCookieValues');
const getRequestHeader = require('getRequestHeader');
const getTimestampMillis = require('getTimestampMillis');
const getType = require('getType');
const JSON = require('JSON');
const logToConsole = require('logToConsole');
const makeNumber = require('makeNumber');
const makeString = require('makeString');
const Math = require('Math');
const parseUrl = require('parseUrl');
const sendHttpRequest = require('sendHttpRequest');
const setCookie = require('setCookie');
const sha256Sync = require('sha256Sync');
${sgtmMatchNormalizerJs()}

const eventData = getAllEventData();
const eventMap = {
  page_view: 'Pageview',
  view_item: 'ViewContent',
  view_cart: 'ViewCart',
  add_to_cart: 'AddToCart',
  add_to_wishlist: 'AddToWishlist',
  begin_checkout: 'InitiateCheckout',
  add_payment_info: 'AddPaymentInfo',
  purchase: 'CompletePayment',
  search: 'Search',
  sign_up: 'CompleteRegistration',
  subscribe: 'Subscribe',
  generate_lead: 'SubmitForm',
  contact: 'Contact'
};

function firstValue() {
  for (let i = 0; i < arguments.length; i++) {
    const value = arguments[i];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

function hash(value, lowerCase) {
  if (value === undefined || value === null || value === '') return undefined;
  let stringValue = makeString(value).trim();
  if (lowerCase) stringValue = stringValue.toLowerCase();
  if (!stringValue) return undefined;
  if (stringValue.match('^[A-Fa-f0-9]{64}$') !== null) return stringValue;
  return sha256Sync(stringValue, { outputEncoding: 'hex' });
}

function addHashed(target, key, value, lowerCase) {
  const hashed = hash(value, lowerCase);
  if (hashed !== undefined) target[key] = hashed;
}

function addRaw(target, key, value) {
  if (value !== undefined && value !== null && value !== '') target[key] = makeString(value);
}

function isSha256(value) {
  return makeString(value).trim().match('^[A-Fa-f0-9]{64}$') !== null;
}

// TikTok matches phone hashes of the E.164 form (+8801712345678): keep digits,
// turn a leading 00 into +, and give a local number its country code (a trunk
// 0, as in 01712345678, becomes +880 1712345678 with code 880). Spaces, dashes
// and brackets would otherwise change the hash.
function hashPhoneE164(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const digits = tgPhoneDigits(value, buyerCountry(), data.defaultCountry, data.phoneCountryCode);
  if (!digits) return undefined;
  return sha256Sync('+' + digits, { outputEncoding: 'hex' });
}

// A field that already holds the TikTok (E.164) hash keeps it; a plain number
// in it is normalised and hashed.
function tiktokPhoneHash(value) {
  if (value === undefined || value === null || value === '') return undefined;
  return isSha256(value) ? makeString(value).trim().toLowerCase() : hashPhoneE164(value);
}

function urlParam(url, name) {
  if (!url) return undefined;
  const parsed = parseUrl(makeString(url));
  if (!parsed || !parsed.searchParams) return undefined;
  const value = parsed.searchParams[name];
  return getType(value) === 'array' ? value[0] : value;
}

const mappedEventName = eventMap[eventData.event_name];
if (!mappedEventName) {
  if (data.enableDebugLog) logToConsole('Tagioo TikTok Events API: skipping unmapped event ' + eventData.event_name);
  data.gtmOnSuccess();
  return;
}

// The browser Pixel's ttq.page() sends Pageview without an event_id, so a
// server copy could never be deduplicated against it: one sender only.
if (mappedEventName === 'Pageview' && data.skipPageview) {
  if (data.enableDebugLog) logToConsole('Tagioo TikTok Events API: skipping Pageview, the browser Pixel sends it');
  data.gtmOnSuccess();
  return;
}

// Backend hits for offline orders (phone, chat, shop counter) say so in
// action_source. They are not web events, so they stay out of the web Pixel.
const actionSource = makeString(eventData.action_source || '').toLowerCase();
if (actionSource && actionSource !== 'website' && actionSource !== 'web') {
  if (data.enableDebugLog) logToConsole('Tagioo TikTok Events API: skipping ' + eventData.event_name + ', action_source ' + actionSource);
  data.gtmOnSuccess();
  return;
}

// Backend purchase hits carry the shopper's consent from checkout.
if (eventData.consent_marketing === 'denied') {
  if (data.enableDebugLog) logToConsole('Tagioo TikTok Events API: skipping ' + eventData.event_name + ', marketing consent denied');
  data.gtmOnSuccess();
  return;
}

const userData = eventData.user_data || {};
// Browser GA4 tags send customer fields as dotted parameter names
// (user_data.email_address); accept those as well as a nested user_data object.
function ud(key) { return firstValue(userData[key], eventData['user_data.' + key]); }
// The buyer's own country decides a local phone number's calling code; the
// store's calling code stands in when the hit has none.
function buyerCountry() { return firstValue(ud('country'), eventData.country); }

// Shared with the Tagioo Meta CAPI tag: hashed identity remembered in a
// first-party HttpOnly cookie and reused on later events. Skipped when the hit
// says ad_storage was denied.
const gcs = makeString(eventData['x-ga-gcs'] || '');
const adStorageDenied = gcs.length >= 3 && gcs.charAt(2) === '0';
const stored = {};
const storedRaw = adStorageDenied ? '' : getCookieValues('tagioo_ud', true)[0];
if (storedRaw) {
  makeString(storedRaw).split('~').forEach((pair) => {
    const parts = pair.split(':');
    if (parts.length === 2 && ['em', 'ph', 'tph', 'external_id'].indexOf(parts[0]) !== -1 && parts[1].match('^[a-f0-9]{64}$') !== null) stored[parts[0]] = parts[1];
  });
}

const user = {};
addHashed(user, 'email', firstValue(ud('email_address'), userData.email, ud('sha256_email_address'), eventData.email_address, eventData.email, stored.em), true);
// Phone: the cookie holds two hashes. 'ph' is the Meta tag's form (digits
// with country code) and stays identical to what that tag writes; 'tph' is
// TikTok's E.164 form. TikTok only gets the E.164 hash: a dedicated field
// (phone_e164 from the Tagioo Shopify pixel and purchase recovery,
// tiktok_sha256_phone from custom backends), else a plain phone_number
// normalised here, else the remembered tph. A phone_number that arrives
// already hashed is Meta's form (no +), so it is never reused for TikTok.
const rawPhone = firstValue(ud('phone_number'), eventData.phone_number);
// Same match form as the Meta tag writes, so both tags remember one 'ph'.
const metaPhone = tgMatchHash('ph', firstValue(rawPhone, stored.ph), buyerCountry(), data.defaultCountry, data.phoneCountryCode);
const dedicatedPhone = firstValue(ud('phone_e164'), eventData.phone_e164, ud('tiktok_sha256_phone'), eventData.tiktok_sha256_phone);
// The remembered tph only stands in while the hit's phone (if any) is the one
// it was made from.
const storedTph = rawPhone === undefined || metaPhone === stored.ph ? stored.tph : undefined;
const tiktokPhone = tiktokPhoneHash(dedicatedPhone) || (rawPhone !== undefined && !isSha256(rawPhone) ? hashPhoneE164(rawPhone) : undefined) || storedTph;
if (tiktokPhone) user.phone = tiktokPhone;
// external_id: storefront id, remembered id, first-party FPID, then the hashed
// phone/email so cookie-less backend purchase hits still carry one. Uses the
// Meta-form phone hash so both tags remember the same external_id.
addHashed(user, 'external_id', firstValue(ud('external_id'), eventData.external_id, eventData.user_id, stored.external_id, getCookieValues('FPID', true)[0], metaPhone, user.email), false);
if (!adStorageDenied && (user.email || user.phone || metaPhone)) {
  const remembered = [];
  if (user.email) remembered.push('em:' + user.email);
  if (metaPhone) remembered.push('ph:' + metaPhone);
  if (tiktokPhone) remembered.push('tph:' + tiktokPhone);
  if (user.external_id) remembered.push('external_id:' + user.external_id);
  // Write the same fields the Meta tag stores (same lower-case + SHA-256
  // normalisation), so whichever tag writes last leaves a complete cookie.
  const extra = { fn: ud('first_name'), ln: ud('last_name'), ct: ud('city'), st: ud('region'), zp: ud('postal_code'), country: ud('country') };
  const kept = {};
  makeString(storedRaw || '').split('~').forEach((pair) => {
    const parts = pair.split(':');
    if (parts.length === 2 && parts[1].match('^[a-f0-9]{64}$') !== null) kept[parts[0]] = parts[1];
  });
  ['fn', 'ln', 'ct', 'st', 'zp', 'country'].forEach((key) => {
    const value = tgMatchHash(key, extra[key], buyerCountry(), data.defaultCountry, data.phoneCountryCode) || kept[key];
    if (value) remembered.push(key + ':' + value);
  });
  setCookie('tagioo_ud', remembered.join('~'), { domain: 'auto', path: '/', 'max-age': 7776000, secure: true, httpOnly: true, sameSite: 'lax' });
}
// ttclid: GA4 hits carry the landing URL in page_location, so read ?ttclid=
// there (a fresh ad click wins) and remember it for later events in a
// first-party cookie, unless the hit says ad_storage was denied.
const urlTtclid = urlParam(eventData.page_location, 'ttclid');
if (urlTtclid && !adStorageDenied) {
  setCookie('tagioo_ttclid', makeString(urlTtclid), { domain: 'auto', path: '/', 'max-age': 7776000, secure: true, httpOnly: true, sameSite: 'lax' });
}
addRaw(user, 'ttclid', firstValue(eventData.ttclid, urlTtclid, getRequestHeader('x-tt-click-id'), getCookieValues('tagioo_ttclid', true)[0]));
addRaw(user, 'ttp', firstValue(eventData.ttp, getCookieValues('_ttp', true)[0]));
addRaw(user, 'ip', firstValue(eventData.ip_override, eventData.ip, getRequestHeader('x-forwarded-for'), getRequestHeader('x-real-ip')));
addRaw(user, 'user_agent', firstValue(eventData.user_agent, getRequestHeader('user-agent')));

const properties = { event_trigger_source: 'TagiooServerGTM' };
if (eventData.currency) properties.currency = makeString(eventData.currency).toUpperCase();
if (eventData.value !== undefined && eventData.value !== null && eventData.value !== '') {
  properties.value = makeNumber(eventData.value);
}
if (getType(eventData.items) === 'array') {
  // content_type belongs on properties (TikTok ignores it inside contents).
  properties.content_type = 'product';
  properties.contents = eventData.items.map((item) => ({
    content_id: makeString(firstValue(item.item_id, item.id, item.item_name) || ''),
    content_name: makeString(firstValue(item.item_name, item.name) || ''),
    quantity: makeNumber(item.quantity) || 1,
    price: makeNumber(item.price) || 0
  }));
}
if (eventData.search_term) properties.query = makeString(eventData.search_term);

// Honor the upstream event_time (WooCommerce sends the order time, so COD
// orders sent later still land on the purchase moment); anything older than
// 7 days is clamped to now so the event is not rejected.
const nowSec = Math.round(getTimestampMillis() / 1000);
let eventTime = nowSec;
if (eventData.event_time) {
  eventTime = makeNumber(eventData.event_time);
  if (!eventTime || eventTime < nowSec - 604800 || eventTime > nowSec + 300) eventTime = nowSec;
}

// A server Pageview is sent only where no browser Pixel runs (see
// skipPageview). It goes without an event_id, so the only fallback TikTok has
// (matching on _ttp) still applies to setups that send both. Every other event
// shares its event_id with the browser Pixel: one id per action, and the order
// id (order_<id> or the raw id, whatever the sender stamped) for purchases.
const eventId = mappedEventName === 'Pageview' ? undefined : firstValue(eventData.event_id, eventData.transaction_id);

const event = {
  event: mappedEventName,
  event_time: eventTime,
  event_id: eventId === undefined ? undefined : makeString(eventId),
  page: {
    url: eventData.page_location,
    referrer: eventData.page_referrer
  },
  user: user,
  properties: properties
};
// No partner_name: TikTok accepts only partner names it has registered and
// rejects the whole request (code 40002) for any other value.
const body = {
  event_source: 'web',
  event_source_id: data.pixelId,
  data: [event]
};
// The test code goes out only while the container runs in Preview/debug, so a
// code left in the tag never diverts live events to Test Events.
const containerVersion = getContainerVersion() || {};
const testEventCode = makeString(data.testEventCode || '').trim();
if (testEventCode && (containerVersion.previewMode || containerVersion.debugMode)) body.test_event_code = testEventCode;

sendHttpRequest('https://business-api.tiktok.com/open_api/v1.3/event/track/', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Access-Token': data.accessToken
  }
}, JSON.stringify(body)).then((response) => {
  if (data.enableDebugLog) {
    logToConsole('Tagioo TikTok Events API response: ' + response.statusCode + ' ' + response.body);
  }
  // TikTok answers HTTP 200 for rejected events too (bad token, bad pixel,
  // invalid field) and puts the outcome in the body: only code 0 is success.
  const result = response.body ? JSON.parse(response.body) : undefined;
  const ok = response.statusCode >= 200 && response.statusCode < 300 && getType(result) === 'object' && result.code === 0;
  if (ok) data.gtmOnSuccess();
  else {
    logToConsole('Tagioo TikTok Events API rejected ' + mappedEventName + ': HTTP ' + response.statusCode + ' code ' + (getType(result) === 'object' ? result.code + ' ' + result.message : 'none'));
    data.gtmOnFailure();
  }
}, () => data.gtmOnFailure());


___SERVER_PERMISSIONS___

[
  {
    "instance": {
      "key": { "publicId": "read_event_data", "versionId": "1" },
      "param": [{ "key": "eventDataAccess", "value": { "type": 1, "string": "any" } }]
    },
    "isRequired": true
  },
  {
    "instance": {
      "key": { "publicId": "send_http", "versionId": "1" },
      "param": [
        { "key": "allowedUrls", "value": { "type": 1, "string": "specific" } },
        { "key": "urls", "value": { "type": 2, "listItem": [{ "type": 1, "string": "https://business-api.tiktok.com/" }] } }
      ]
    },
    "isRequired": true
  },
  {
    "instance": {
      "key": { "publicId": "read_container_data", "versionId": "1" },
      "param": []
    },
    "isRequired": true
  },
  {
    "instance": {
      "key": { "publicId": "get_cookies", "versionId": "1" },
      "param": [
        { "key": "cookieAccess", "value": { "type": 1, "string": "specific" } },
        { "key": "cookieNames", "value": { "type": 2, "listItem": [{ "type": 1, "string": "tagioo_ttclid" }, { "type": 1, "string": "_ttp" }, { "type": 1, "string": "FPID" }, { "type": 1, "string": "tagioo_ud" }] } }
      ]
    },
    "isRequired": true
  },
  {
    "instance": {
      "key": { "publicId": "set_cookies", "versionId": "1" },
      "param": [
        {
          "key": "allowedCookies",
          "value": {
            "type": 2,
            "listItem": [
              {
                "type": 3,
                "mapKey": [{ "type": 1, "string": "name" }, { "type": 1, "string": "domain" }, { "type": 1, "string": "path" }, { "type": 1, "string": "secure" }, { "type": 1, "string": "session" }],
                "mapValue": [{ "type": 1, "string": "tagioo_ud" }, { "type": 1, "string": "*" }, { "type": 1, "string": "*" }, { "type": 1, "string": "any" }, { "type": 1, "string": "any" }]
              },
              {
                "type": 3,
                "mapKey": [{ "type": 1, "string": "name" }, { "type": 1, "string": "domain" }, { "type": 1, "string": "path" }, { "type": 1, "string": "secure" }, { "type": 1, "string": "session" }],
                "mapValue": [{ "type": 1, "string": "tagioo_ttclid" }, { "type": 1, "string": "*" }, { "type": 1, "string": "*" }, { "type": 1, "string": "any" }, { "type": 1, "string": "any" }]
              }
            ]
          }
        }
      ]
    },
    "isRequired": true
  },
  {
    "instance": {
      "key": { "publicId": "read_request", "versionId": "1" },
      "param": [
        { "key": "requestAccess", "value": { "type": 1, "string": "specific" } },
        { "key": "headerAccess", "value": { "type": 1, "string": "specific" } },
        { "key": "headersAllowed", "value": { "type": 8, "boolean": true } },
        {
          "key": "headerWhitelist",
          "value": {
            "type": 2,
            "listItem": [
              { "type": 3, "mapKey": [{ "type": 1, "string": "headerName" }], "mapValue": [{ "type": 1, "string": "x-tt-click-id" }] },
              { "type": 3, "mapKey": [{ "type": 1, "string": "headerName" }], "mapValue": [{ "type": 1, "string": "x-forwarded-for" }] },
              { "type": 3, "mapKey": [{ "type": 1, "string": "headerName" }], "mapValue": [{ "type": 1, "string": "x-real-ip" }] },
              { "type": 3, "mapKey": [{ "type": 1, "string": "headerName" }], "mapValue": [{ "type": 1, "string": "user-agent" }] }
            ]
          }
        }
      ]
    },
    "isRequired": true
  },
  {
    "instance": {
      "key": { "publicId": "logging", "versionId": "1" },
      "param": [{ "key": "environments", "value": { "type": 1, "string": "debug" } }]
    },
    "isRequired": true
  }
]


___NOTES___

Generated by Tagioo Setup Assistant.`;
}

function gtmTag(id, name, type, parameters, triggerIds, folderId = "1") {
  return {
    accountId: "0",
    containerId: "0",
    tagId: String(id),
    name,
    type,
    parameter: parameters,
    fingerprint: String(Date.now()),
    firingTriggerId: triggerIds.map(String),
    parentFolderId: folderId,
    tagFiringOption: "ONCE_PER_EVENT",
    monitoringMetadata: { type: "MAP" },
    consentSettings: { consentStatus: "NOT_SET" }
  };
}

function gtmFolder(id, name) {
  return {
    accountId: "0",
    containerId: "0",
    folderId: String(id),
    name,
    fingerprint: String(Date.now())
  };
}

function gtmExport(kind, name, payload, content) {
  const tagiooSetup = {
    generatedBy: "Tagioo Setup Assistant",
    businessType: payload.businessType,
    platform: payload.platform,
    destinations: payload.destinations,
    trackingDomain: payload.trackingDomain,
    note: "Import into Google Tag Manager, preview, then publish only after testing."
  };
  if (payload.galleryTemplates) {
    tagiooSetup.galleryTemplates = payload.galleryTemplates;
  }
  if (payload.fieldMappings) {
    tagiooSetup.fieldMappings = payload.fieldMappings;
  }
  if (Array.isArray(content.variable)) {
    // GTM import rejects constant variables whose value is empty.
    content.variable = content.variable.filter(
      (variable) => variable.type !== "c" || (variable.parameter?.[0]?.value || "") !== ""
    );
  }
  return {
    exportFormatVersion: 2,
    exportTime: new Date().toISOString(),
    containerVersion: {
      path: "accounts/0/containers/0/versions/0",
      accountId: "0",
      containerId: "0",
      containerVersionId: "0",
      container: {
        path: "accounts/0/containers/0",
        accountId: "0",
        containerId: "0",
        name,
        publicId: kind === "server" ? "GTM-SERVER-TAGIOO" : "GTM-WEB-TAGIOO",
        usageContext: [kind === "server" ? "SERVER" : "WEB"],
        fingerprint: String(Date.now())
      },
      ...content,
      fingerprint: String(Date.now()),
      tagManagerUrl: "https://tagmanager.google.com/"
    },
    tagiooSetup
  };
}

function tagiooGalleryTemplateGuide(destinations) {
  const guide = [];
  if (destinations.includes("meta")) {
    guide.push({
      destination: "Meta CAPI",
      container: "Server GTM",
      gallerySearch: "Facebook Conversion API",
      installBeforeImport: true,
      manualTagName: "Tagioo Meta CAPI - All Events",
      fieldMappings: [
        { field: "Pixel ID", value: "{{Tagioo - meta_pixel_id}}" },
        { field: "Access Token", value: "{{Tagioo - meta_capi_token}}" },
        { field: "Test Event Code", value: "{{Tagioo - meta_test_event_code}}" },
        { field: "Event Name", value: "{{Event Name}}" },
        { field: "Event ID", value: "{{ed - event_id}}" },
        { field: "Action Source", value: "website" },
        { field: "Value", value: "{{ed - value}}" },
        { field: "Currency", value: "{{ed - currency}}" },
        { field: "Transaction ID", value: "{{ed - transaction_id}}" },
        { field: "Email", value: "{{ed - email_address}}" },
        { field: "Phone", value: "{{ed - phone_number}}" },
        { field: "First Name", value: "{{ed - first_name}}" },
        { field: "Last Name", value: "{{ed - last_name}}" },
        { field: "External ID", value: "{{ed - external_id}}" },
        { field: "Country / fbp / fbc / Client IP", value: "Leave on automatic — the template reads these from cookies and the incoming request." }
      ]
    });
  }
  if (destinations.includes("tiktok")) {
    guide.push({
      destination: "TikTok Events API",
      container: "Server GTM",
      gallerySearch: "TikTok Events API",
      installBeforeImport: true,
      manualTagName: "Tagioo TikTok Events API - All Events",
      fieldMappings: [
        { field: "Pixel ID", value: "{{Tagioo - tiktok_pixel_id}}" },
        { field: "Access Token", value: "{{Tagioo - tiktok_access_token}}" },
        { field: "Event Name", value: "{{Event Name}}" },
        { field: "Event ID", value: "{{ed - event_id}}" },
        { field: "Value", value: "{{ed - value}}" },
        { field: "Currency", value: "{{ed - currency}}" },
        { field: "Content / Items", value: "{{ed - items}}" },
        { field: "Email", value: "{{ed - email_address}}" },
        { field: "Phone", value: "{{ed - phone_number}}" }
      ]
    });
  }
  return guide;
}

// Resolve the dedup id + the ecommerce object for the dataLayer message that
// actually fired this tag.
//
// The id comes from {{Tagioo - event_id}}, which resolves against the dataLayer
// state at the triggering message — NOT from scanning window.dataLayer at
// runtime. The old runtime scan took the newest event_id in the whole
// dataLayer, so on storefronts that push several events per page load (the
// WooCommerce plugin pushes a queued add_to_cart in wp_footer after
// begin_checkout renders in the body) the browser pixel attached the WRONG
// event's id while the server GA4 tag sent the right one — the two never
// deduplicated.
//
// The ecommerce object is then taken from the dataLayer push carrying that same
// event_id, falling back to the newest ecommerce object when the storefront
// sends no event_id at all. The comparison re-applies the variable's sanitiser
// so a storefront id containing stripped characters still matches its own push.
// GTM substitutes variables into custom HTML raw and writes the bare token
// `undefined` when a variable errors, hence the quoted read plus the
// "undefined" string guard.
// Without a matching event_id the newest push for this same event wins over
// the newest push of any event (a storefront mirroring view_item as
// view_item_stape pushes both).
const PIXEL_CONTEXT_SCRIPT =
  "var eid='{{Tagioo - event_id}}';if(eid==='undefined')eid='';var en='{{Event}}';" +
  "function s(v){return String(v).replace(/[^A-Za-z0-9_.:@-]/g,'').substring(0,120);}" +
  "var dl=window.dataLayer||[],ec=null,fe=null,fb=null;" +
  "for(var i=dl.length-1;i>=0;i--){var e=dl[i];if(!e||!e.ecommerce)continue;" +
  "if(eid&&e.event_id&&s(e.event_id)===eid){ec=e.ecommerce;break;}if(!fe&&e.event===en)fe=e.ecommerce;if(!fb)fb=e.ecommerce;}" +
  "ec=ec||fe||fb||{};";

// Ecommerce events can already be queued when GTM loads a checkout/thank-you
// page. Make every Meta tag capable of bootstrapping the pixel so an early
// Purchase never reports "tag fired" while silently dropping its browser hit.
const META_PIXEL_BOOTSTRAP_SCRIPT =
  "!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};" +
  "if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];" +
  "t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}" +
  "(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');" +
  // Without this flag fbevents.js sends an extra PageView (no eventID, so never
  // deduplicated) on every pushState/replaceState, e.g. each Shopify variant
  // pick. It is only honored when set before fbevents.js loads.
  "window.fbq.disablePushState=!0;" +
  "var pixel='{{Tagioo - meta_pixel_id}}',init=window.__tagiooMetaInit=window.__tagiooMetaInit||{};" +
  "if(!init[pixel]){fbq('init',pixel);init[pixel]=1;}";

function metaPixelBaseScript() {
  return "<script>(function(){" + META_PIXEL_BOOTSTRAP_SCRIPT +
    "var eid='{{Tagioo - event_id}}';if(eid==='undefined')eid='';" +
    "var sent=window.__tagiooMetaSent=window.__tagiooMetaSent||{},key=pixel+'|PageView|'+(eid||location.href);" +
    "if(sent[key])return;fbq('track','PageView',{},eid?{eventID:String(eid)}:{});sent[key]=1;})();</script>";
}

// Browser-side Meta Pixel event tag. eventID is omitted entirely when no id
// exists, to avoid sending the literal string "undefined".
function metaPixelEventScript(metaEventName, saas = false) {
  const orderId = metaEventName === "Purchase" ? "if(ec.transaction_id)p.order_id=ec.transaction_id;" : "";
  return "<script>(function(){" + PIXEL_CONTEXT_SCRIPT + META_PIXEL_BOOTSTRAP_SCRIPT +
    (saas && ["CompleteRegistration", "Subscribe", "Lead"].includes(metaEventName) ? "ec={};" : "") +
    "var sent=window.__tagiooMetaSent=window.__tagiooMetaSent||{};var key=pixel+'|" + metaEventName + "|'+(eid||location.href);" +
    "if(sent[key])return;var items=ec.items||[];var ids=items.map(function(it){return String(it.item_id||it.id||'');});" +
    "var contents=items.map(function(it){return {id:String(it.item_id||it.id||''),quantity:it.quantity||1,item_price:it.price};});" +
    (saas ? "var p={};if(ec.currency)p.currency=ec.currency;" : "var p={content_type:'product',content_ids:ids,contents:contents};if(ec.currency)p.currency=ec.currency;") +
    "if(ec.value!=null&&ec.value!=='')p.value=ec.value;" + orderId +
    "fbq('track','" + metaEventName + "',p,eid?{eventID:String(eid)}:{});sent[key]=1;})();</script>";
}

// Calling code of the store's country (picked in Setup, else implied by a
// single-country currency), for local phone numbers without a country.
function phoneCallingCode(input = {}) {
  return CALLING_CODES[storeCountry(input)] || "";
}

// TikTok's official Pixel loader (events.js?sdkid=<pixel>&lib=ttq), shared by
// the Pixel Base and every TikTok event tag. Ecommerce events can be queued
// before GTM's Page View, so whichever tag runs first sets up the ttq queue and
// loads the Pixel once; ttq.track calls made before events.js arrives wait in
// that queue instead of being dropped. A ttq the site already set up (its own
// TikTok base code) is reused, and a pixel it already loaded is not loaded again.
const TIKTOK_PIXEL_BOOTSTRAP_SCRIPT =
  "var pixel='{{Tagioo - tiktok_pixel_id}}';" +
  "!function(w,d,t){if(!w[t]||!w[t].load){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];" +
  "ttq.methods=['page','track','identify','instances','debug','on','off','once','ready','alias','group','enableCookie','disableCookie','holdConsent','revokeConsent','grantConsent'];" +
  "ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};" +
  "for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);" +
  "ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};" +
  "ttq.load=function(e,n){var r='https://analytics.tiktok.com/i18n/pixel/events.js',o=n&&n.partner;ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};" +
  "n=d.createElement('script');n.type='text/javascript',n.async=!0,n.src=r+'?sdkid='+e+'&lib='+t;e=d.getElementsByTagName('script')[0];e.parentNode.insertBefore(n,e)};}" +
  "var q=w[t],init=w.__tagiooTikTokInit=w.__tagiooTikTokInit||{};" +
  "if(!init[pixel]&&!(q._i&&q._i[pixel])){q.load(pixel);}init[pixel]=1;}(window,document,'ttq');";

function tiktokPixelBaseScript() {
  return "<script>(function(){" + TIKTOK_PIXEL_BOOTSTRAP_SCRIPT +
    "var sent=window.__tagiooTikTokSent=window.__tagiooTikTokSent||{},key=pixel+'|Pageview|'+location.href;" +
    "if(sent[key])return;ttq.page();sent[key]=1;})();</script>";
}

// TikTok's pixel matches better when told who the shopper is. user_data from the
// same dataLayer push (logged-in customer, checkout, purchase) goes to
// ttq.identify; the pixel SHA-256 hashes plain values before sending them.
// Phone: a dedicated TikTok hash (phone_e164 / tiktok_sha256_phone, SHA-256 of
// the +E.164 number) is passed as it is; a plain number is put in E.164 form
// (country code added to local numbers); a phone_number that is already a hash
// is Meta's digits-only form and would never match, so it is left out.
function tiktokIdentifyScript(callingCode = "", homeCountry = "") {
  // Same rules as phoneE164Digits: the buyer's country (ud.country), else the
  // store's, gives a local number its calling code.
  return "var cc='" + String(callingCode).replace(/\D/g, "") + "',hc='" + String(homeCountry).replace(/[^A-Za-z]/g, "").toUpperCase() + "';" +
    "var CC='" + CALLING_CODES_TABLE + "',NL='" + NATIONAL_LENGTHS_TABLE + "';" +
    "function lk(t,c){var m=(' '+t+' ').match(new RegExp(' '+c+'([0-9/]+) '));return m?m[1]:'';}" +
    "function hx(v){return /^[a-f0-9]{64}$/i.test(String(v).trim());}" +
    "function e164(v,ctry){v=String(v).trim();var d=v.replace(/\\D/g,'');if(!d)return '';if(v.charAt(0)==='+')return '+'+d;if(d.indexOf('00')===0)return '+'+d.substring(2);" +
    "var c=String(ctry||'').toUpperCase(),code=/^[A-Z]{2}$/.test(c)?lk(CC,c):'';if(!code){c=hc;code=c?lk(CC,c):'';}if(!code){c='';code=cc;}if(!code)return '+'+d;" +
    "if(code==='7'){if(/^8\\d{10}$/.test(d))return '+7'+d.substring(1);if(/^7\\d{10}$/.test(d))return '+'+d;return '+7'+d;}" +
    "var rest=d.length-code.length,ls=lk(NL,code==='1'?'US':c);if(d.charAt(0)!=='0'&&d.indexOf(code)===0&&(ls?('/'+ls+'/').indexOf('/'+rest+'/')!==-1:rest>=(code.length>=3?7:8)))return '+'+d;" +
    "if(d.charAt(0)==='0'&&c!=='IT'&&c!=='SM'&&c!=='VA')d=d.replace(/^0+/,'');return '+'+code+d;}" +
    "var ud=null;for(var j=dl.length-1;j>=0;j--){var x=dl[j];if(x&&x.user_data&&typeof x.user_data==='object'&&(!eid||s(x.event_id||'')===eid)){ud=x.user_data;break;}}" +
    "if(ud){var idp={},em=ud.email_address||ud.sha256_email_address,tp=ud.phone_e164||ud.tiktok_sha256_phone;" +
    "if(em)idp.email=String(em).trim().toLowerCase();" +
    "if(tp)idp.phone_number=hx(tp)?String(tp).trim().toLowerCase():e164(tp,ud.country);" +
    "else if(ud.phone_number&&!hx(ud.phone_number))idp.phone_number=e164(ud.phone_number,ud.country);" +
    "if(!idp.phone_number)delete idp.phone_number;" +
    "if(ud.external_id)idp.external_id=String(ud.external_id);" +
    "for(var k in idp){ttq.identify(idp);break;}}";
}

// Browser-side TikTok Pixel event tag. Same message-anchored id + fallback as
// Meta, and one send per pixel, event and id (a repeated GTM event or a
// re-fired tag does not double-count).
function tiktokPixelEventScript(tiktokEventName, callingCode = "", homeCountry = "") {
  return "<script>(function(){" + PIXEL_CONTEXT_SCRIPT + TIKTOK_PIXEL_BOOTSTRAP_SCRIPT +
    "var sent=window.__tagiooTikTokSent=window.__tagiooTikTokSent||{},key=pixel+'|" + tiktokEventName + "|'+eid;" +
    "if(eid&&sent[key])return;" + tiktokIdentifyScript(callingCode, homeCountry) +
    "var items=ec.items||[];var contents=items.map(function(it){return {content_id:String(it.item_id||it.id||''),content_name:it.item_name,quantity:it.quantity||1,price:it.price};});" +
    "var p={contents:contents,content_type:'product'};if(ec.currency)p.currency=ec.currency;if(ec.value!=null&&ec.value!=='')p.value=ec.value;" +
    "ttq.track('" + tiktokEventName + "',p,eid?{event_id:String(eid)}:{});if(eid)sent[key]=1;})();</script>";
}

function cleanLaravelTrackerConfig(input) {
  const clean = (value, limit = 300) => String(value || "").trim().slice(0, limit);
  return {
    currency: clean(input.currency || "USD", 12).toUpperCase(),
    productPattern: clean(input.laravelProductPattern),
    checkoutPattern: clean(input.laravelCheckoutPattern),
    purchasePattern: clean(input.laravelPurchasePattern),
    addToCartSelector: clean(input.laravelAddToCartSelector),
    orderIdSelector: clean(input.laravelOrderIdSelector),
    orderTotalSelector: clean(input.laravelOrderTotalSelector)
  };
}

// Browser-only storefront adapter for Laravel/custom shops. Laravel has no
// standard ecommerce DOM, so this deliberately prefers structured Product/Order
// JSON-LD and lets the no-code assistant supply URL/selector overrides. Purchase
// is never fabricated: both a real order id and a positive total are required.
function laravelAutoTrackerScript(input) {
  const configJson = JSON.stringify(cleanLaravelTrackerConfig(input)).replace(/</g, "\\u003c");
  return `<script>(function(){
if(window.__tagiooLaravelTracker)return;window.__tagiooLaravelTracker=true;
var cfg=${configJson},seen={},dl=window.dataLayer=window.dataLayer||[];
function text(sel){if(!sel)return'';try{var el=document.querySelector(sel);return el?String(el.getAttribute('content')||el.getAttribute('data-value')||el.textContent||'').trim():'';}catch(e){return'';}}
function within(root,sel){if(!sel)return'';try{var el=(root||document).querySelector(sel);return el?String(el.value||el.getAttribute('content')||el.getAttribute('data-value')||el.getAttribute('data-price')||el.textContent||'').trim():'';}catch(e){return'';}}
function meta(name){var el=document.querySelector('meta[property="'+name+'"],meta[name="'+name+'"]');return el?String(el.content||'').trim():'';}
function number(v){var s=String(v==null?'':v).replace(/[^0-9,.-]/g,'');if(s.indexOf(',')>-1&&s.indexOf('.')<0)s=s.replace(',','.');else s=s.replace(/,/g,'');var n=Number(s);return isFinite(n)?n:0;}
function id(){if(window.crypto&&crypto.randomUUID)return crypto.randomUUID();return'tagioo-'+Date.now()+'-'+Math.random().toString(36).slice(2,10);}
function typeIs(node,type){var t=node&&node['@type'];return Array.isArray(t)?t.indexOf(type)>-1:String(t||'').toLowerCase()===type.toLowerCase();}
function findType(node,type){if(!node||typeof node!=='object')return null;if(typeIs(node,type))return node;if(Array.isArray(node)){for(var i=0;i<node.length;i++){var a=findType(node[i],type);if(a)return a;}}else{for(var k in node){if(Object.prototype.hasOwnProperty.call(node,k)){var b=findType(node[k],type);if(b)return b;}}}return null;}
function schema(type){var nodes=document.querySelectorAll('script[type="application/ld+json"]');for(var i=0;i<nodes.length;i++){try{var found=findType(JSON.parse(nodes[i].textContent),type);if(found)return found;}catch(e){}}return null;}
function wildcard(pattern,value){if(!pattern)return false;var raw=String(pattern),escaped='';for(var i=0;i<raw.length;i++){var ch=raw.charAt(i);if(ch==='*'){escaped+='.*';continue;}if('^$+?.()|{}[]'.indexOf(ch)>-1)escaped+='\\\\';escaped+=ch;}try{return new RegExp('^'+escaped+'$','i').test(value);}catch(e){return false;}}
function matches(pattern){return wildcard(pattern,location.pathname)||wildcard(pattern,location.pathname+location.search)||wildcard(pattern,location.href);}
function offer(product){var o=product&&(Array.isArray(product.offers)?product.offers[0]:product.offers);return o||{};}
function product(root,strict){root=root||document;var p=schema('Product'),o=offer(p);var productSignal=within(root,'input[name="product_id"],[data-product-id],form[action*="cart/add"]');var detailSignal=within(document,'.product-title,h1[itemprop="name"],form.add-to-cart-detail');if(!p&&!cfg.productPattern&&!productSignal)return null;if(strict&&!p&&!cfg.productPattern&&!detailSignal)return null;if(cfg.productPattern&&!matches(cfg.productPattern)&&!p&&strict)return null;var price=number(o.price||o.lowPrice||meta('product:price:amount')||within(root,'[itemprop="price"],[data-price],.new-price,.sale-price,.product-price,.price'));var itemId=String((p&&(p.sku||p.productID||p.mpn))||meta('product:retailer_item_id')||within(root,'input[name="product_id"],[data-product-id],input[name="id"],input[name="product"]')||'').trim();var name=String((p&&p.name)||within(root,'.product-title,.product-name,[itemprop="name"],h1,h2,h3')||meta('og:title')||document.title||'').trim();var quantity=number(within(root,'input[name="quantity"],input[name="qty"],#qtyInput'))||1;if(!itemId)itemId=location.pathname.replace(/^\\/+|\\/+$/g,'').split('/').pop()||name;return{currency:String(o.priceCurrency||meta('product:price:currency')||cfg.currency||'BDT').toUpperCase(),value:price*quantity,items:[{item_id:itemId,item_name:name,price:price,quantity:quantity}]};}
function layerHas(event,from,externalOnly){for(var i=Math.max(0,from||0);i<dl.length;i++){var row=dl[i];if(row&&row.event===event&&(!externalOnly||!row.tagioo_auto))return true;}return false;}
function push(event,ecommerce,eventId){dl.push({ecommerce:null});dl.push({event:event,event_id:eventId||id(),ecommerce:ecommerce,tagioo_auto:true});}
function cartSave(ec){try{sessionStorage.setItem('tagioo_laravel_cart',JSON.stringify(ec));}catch(e){}}
function cartLoad(){try{return JSON.parse(sessionStorage.getItem('tagioo_laravel_cart')||'null');}catch(e){return null;}}
function fireView(from){var key='view:'+location.href;if(seen[key])return;if(layerHas('view_item',from||0,true)){seen[key]=1;return;}var ec=product(document,true);if(!ec)return;seen[key]=1;push('view_item',ec);}
function fireCheckout(from){var key='checkout:'+location.href;if(seen[key])return;if(layerHas('begin_checkout',from||0,true)){seen[key]=1;return;}var ec=cartLoad()||product(document,true);if(!ec)return;seen[key]=1;push('begin_checkout',ec);}
function orderItems(order){var rows=order&&(order.orderedItem||order.acceptedOffer);if(!rows)return(cartLoad()||{}).items||[];if(!Array.isArray(rows))rows=[rows];return rows.map(function(row){var item=row.itemOffered||row.item||row;var price=number(row.price||item.price);return{item_id:String(item.sku||item.productID||item.identifier||item.name||''),item_name:String(item.name||''),price:price,quantity:number(row.orderQuantity||row.quantity)||1};});}
function firePurchase(from){if(layerHas('purchase',from||0,true))return;var order=schema('Order');if(!order&&!cfg.purchasePattern)return;if(cfg.purchasePattern&&!matches(cfg.purchasePattern)&&!order)return;var orderId=String(text(cfg.orderIdSelector)||(order&&(order.orderNumber||order.orderId||order.identifier))||'').trim().replace(/^#+\s*/,'');var total=number(text(cfg.orderTotalSelector)||(order&&(order.price||order.totalPrice||(order.priceSpecification&&order.priceSpecification.price))));if(!orderId||total<=0)return;var storageKey='tagioo_purchase_'+orderId;try{if(localStorage.getItem(storageKey))return;localStorage.setItem(storageKey,'1');}catch(e){if(seen[storageKey])return;seen[storageKey]=1;}var currency=String((order&&(order.priceCurrency||(order.priceSpecification&&order.priceSpecification.priceCurrency)))||cfg.currency||'BDT').toUpperCase();push('purchase',{transaction_id:orderId,value:total,currency:currency,items:orderItems(order)},orderId);}
function scan(from){fireView(from);if(matches(cfg.checkoutPattern))fireCheckout(from);firePurchase(from);}
document.addEventListener('click',function(ev){var el=ev.target&&ev.target.closest?ev.target.closest('a,button,input[type="submit"],[role="button"]'):null;if(!el)return;var label=String(el.textContent||el.value||el.getAttribute('aria-label')||'').trim();var href=String(el.getAttribute('href')||''),hrefLower=href.toLowerCase();var isCart=false;if(cfg.addToCartSelector){try{isCart=!!ev.target.closest(cfg.addToCartSelector);}catch(e){}}if(!isCart)isCart=/add.{0,5}(to)?.{0,5}(cart|bag)|buy now|কার্ট|অর্ডার করুন/i.test(label)||hrefLower.indexOf('cart/add')>-1||hrefLower.indexOf('add-to-cart')>-1;if(isCart){if(layerHas('add_to_cart',0,true))return;var root=el.closest('form,.product-card,[data-product],article')||document;var ec=product(root,false),start=dl.length;if(ec)setTimeout(function(){if(layerHas('add_to_cart',start,true))return;cartSave(ec);push('add_to_cart',ec);},150);return;}if(/checkout|proceed.{0,6}(order|payment)|place order|চেকআউট|অর্ডার/i.test(label+' '+href)){var start=dl.length;if(!layerHas('begin_checkout',0,true))setTimeout(function(){fireCheckout(start);},150);}},false);
var oldPush=history.pushState,oldReplace=history.replaceState;function route(fn){return function(){var start=dl.length,result=fn.apply(this,arguments);setTimeout(function(){scan(start);},150);return result;};}history.pushState=route(oldPush);history.replaceState=route(oldReplace);window.addEventListener('popstate',function(){var start=dl.length;setTimeout(function(){scan(start);},150);});
function initialScan(){setTimeout(function(){scan(0);},150);}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialScan);else initialScan();
})(window);</script>`;
}

function buildWebGtmTemplate(input) {
  if (["saas", "lead"].includes(input.businessType)) input = { ...input, platform: "custom" };
  const destinations = selectedDestinations(input);
  const payload = {
    businessType: cleanTemplateValue(input.businessType, "ecommerce"),
    platform: cleanTemplateValue(input.platform, "custom"),
    destinations,
    trackingDomain: cleanTemplateValue(input.trackingDomain, "https://track.yourdomain.com"),
    currency: cleanTemplateValue(input.currency, "USD")
  };
  const folders = [gtmFolder(1, "Tagioo - Config"), gtmFolder(2, "Tagioo - Data Layer"), gtmFolder(3, "Tagioo - GA4"), gtmFolder(4, "Tagioo - Meta"), gtmFolder(5, "Tagioo - Google Ads"), gtmFolder(6, "Tagioo - TikTok")];
  const variables = [
    gtmConstVariable(1, "Tagioo - server_container_url", payload.trackingDomain, "1"),
    gtmConstVariable(2, "Tagioo - ga4_measurement_id", cleanTemplateValue(input.ga4MeasurementId), "1"),
    gtmConstVariable(3, "Tagioo - meta_pixel_id", cleanTemplateValue(input.metaPixelId), "1"),
    gtmConstVariable(4, "Tagioo - google_ads_conversion_id", googleAdsConversionIdValue(input.googleAdsConversionId), "1"),
    gtmConstVariable(5, "Tagioo - tiktok_pixel_id", cleanTemplateValue(input.tiktokPixelId), "1"),
    gtmConstVariable(6, "Tagioo - default_currency", payload.currency, "1"),
    gtmDataLayerVariable(9, "dlv - event_id", "event_id"),
    gtmDataLayerVariable(10, "dlv - ecommerce.value", "ecommerce.value"),
    gtmDataLayerVariable(11, "dlv - ecommerce.currency", "ecommerce.currency"),
    gtmDataLayerVariable(12, "dlv - ecommerce.transaction_id", "ecommerce.transaction_id"),
    gtmDataLayerVariable(13, "dlv - ecommerce.items", "ecommerce.items"),
    gtmDataLayerVariable(23, "dlv - ecommerce.coupon", "ecommerce.coupon"),
    gtmDataLayerVariable(24, "dlv - ecommerce.shipping", "ecommerce.shipping"),
    gtmDataLayerVariable(25, "dlv - ecommerce.tax", "ecommerce.tax"),
    gtmDataLayerVariable(34, "dlv - page_location", "page_location"),
    gtmDataLayerVariable(35, "dlv - page_title", "page_title"),
    gtmDataLayerVariable(36, "dlv - search_term", "search_term"),
    gtmDataLayerVariable(33, "dlv - gtm.uniqueEventId", "gtm.uniqueEventId"),
    gtmDataLayerVariable(14, "dlv - user_data.email_address", "user_data.email_address"),
    gtmDataLayerVariable(15, "dlv - user_data.phone_number", "user_data.phone_number"),
    gtmDataLayerVariable(16, "dlv - user_data.first_name", "user_data.first_name"),
    gtmDataLayerVariable(17, "dlv - user_data.last_name", "user_data.last_name"),
    gtmDataLayerVariable(18, "dlv - user_data.external_id", "user_data.external_id"),
    gtmDataLayerVariable(19, "dlv - user_data.city", "user_data.city"),
    gtmDataLayerVariable(20, "dlv - user_data.country", "user_data.country"),
    gtmDataLayerVariable(21, "dlv - user_data.postal_code", "user_data.postal_code"),
    gtmDataLayerVariable(22, "dlv - user_data.region", "user_data.region"),
    {
      accountId: "0", containerId: "0", variableId: "30",
      name: "Tagioo - ga4 event settings", type: "gtes",
      parameter: [gtmListParam("eventSettingsTable", [
        { parameter: "server_container_url", parameterValue: "{{Tagioo - server_container_url}}" }
      ])],
      fingerprint: String(Date.now()), parentFolderId: "3"
    },
    // Explicit page context so every event (incl. AJAX add_to_cart) carries the
    // real URL + title. Without these, sGTM's GA4 client defaults page_location
    // to the request origin (homepage), corrupting GA4 page reports and the Meta
    // event_source_url forwarded downstream.
    {
      accountId: "0", containerId: "0", variableId: "31",
      name: "Tagioo - page_title", type: "jsm",
      parameter: [gtmTemplateParam("javascript", "function(){var v={{dlv - page_title}};return v||document.title;}")],
      fingerprint: String(Date.now()), parentFolderId: "2"
    },
    {
      accountId: "0", containerId: "0", variableId: "37",
      name: "Tagioo - page_location", type: "jsm",
      parameter: [gtmTemplateParam("javascript", "function(){var v={{dlv - page_location}};return v||location.href;}")],
      fingerprint: String(Date.now()), parentFolderId: "2"
    },
    // Single dedup key for every destination. Resolves, in order: the event_id
    // the storefront pushed with THIS dataLayer message, its transaction_id, then
    // an id generated for this one action. The message is found by the
    // gtm.uniqueEventId GTM stamps on it: GTM's merged data model would hand a
    // push without its own event_id the id of an earlier push. The generated id
    // is cached per gtm.uniqueEventId, so every tag fired by one push shares it,
    // and carries a timestamp + random part, so it never repeats on the next page
    // (gtm.uniqueEventId restarts at 1 on every page load). Plain page lifecycle
    // events use a generated per-URL id so the Pixel Base and DOM Ready GA4
    // PageView still share one key even though GTM fires them during different
    // lifecycle events.
    //
    // The result is inlined (quoted) into custom HTML tags, so it is restricted
    // to characters that cannot terminate the string literal or inject script.
    // Both the pixel tags and the GA4 tag read this same variable, so sanitising
    // here keeps the browser and server keys identical.
    {
      accountId: "0", containerId: "0", variableId: "32",
      name: "Tagioo - event_id", type: "jsm",
      parameter: [gtmTemplateParam("javascript", "function(){function s(v){return String(v).replace(/[^A-Za-z0-9_.:@-]/g,'').substring(0,120);}var n='{{Event}}';if(n&&n.indexOf('gtm.')===0){var k=location.href;var c=window.__tagiooPageEventId;if(!c||c.k!==k){c={k:k,v:'tagioo-pv-'+(new Date()).getTime()+'-'+Math.random().toString(36).substring(2,10)};window.__tagiooPageEventId=c;}return c.v;}var u={{dlv - gtm.uniqueEventId}},dl=window.dataLayer||[],m=null;if(u!=null){for(var i=dl.length-1;i>=0;i--){if(dl[i]&&dl[i]['gtm.uniqueEventId']===u){m=dl[i];break;}}}if(m){var me=m.event_id||(m.ecommerce&&m.ecommerce.transaction_id);if(me)return s(me);}else{var e={{dlv - event_id}};if(e)return s(e);var t={{dlv - ecommerce.transaction_id}};if(t)return s(t);}if(n&&u!=null){var g=window.__tagiooEventIds=window.__tagiooEventIds||{};if(!g[u])g[u]='tagioo-'+(new Date()).getTime()+'-'+Math.random().toString(36).substring(2,10);return g[u];}return '';}")],
      fingerprint: String(Date.now()), parentFolderId: "2"
    }
  ];
  if (payload.businessType === "lead") {
    variables.push(gtmDataLayerVariable(92, "dlv - lead_source", "lead_source"));
    variables.push(gtmDataLayerVariable(93, "dlv - value", "value"));
    variables.push(gtmDataLayerVariable(94, "dlv - currency", "currency"));
  }
  if (payload.businessType === "saas") {
    variables.push(gtmDataLayerVariable(90, "dlv - plan", "plan"));
    // Set to "1" by an app whose backend already sends this event to Meta CAPI
    // itself; the Tagioo Meta CAPI server template then skips its own copy.
    variables.push(gtmDataLayerVariable(91, "dlv - tagioo_capi_direct", "tagioo_capi_direct"));
  }
  // Storefronts built on Stape's data layer push view_item_stape,
  // purchase_stape, ... (some push the standard name too, as a mirror). Their
  // triggers listen to the _stape names only, so each action fires the tags
  // once; the GA4/Meta/TikTok events keep their standard names.
  const stapeEvents = input.dataLayerEvents === "stape" && payload.businessType === "ecommerce" && !["shopify", "woocommerce"].includes(payload.platform);
  const ecommerceTrigger = (id, eventName) => gtmTrigger(id, "Tagioo - " + eventName + (stapeEvents ? "_stape" : ""), eventName + (stapeEvents ? "_stape" : ""));
  const triggers = [
    payload.platform === "shopify"
      ? gtmTrigger(1, "Tagioo - Shopify page_view", "page_view")
      : { accountId: "0", containerId: "0", triggerId: "1", name: "Tagioo - DOM Ready PageView", type: "DOM_READY", fingerprint: String(Date.now()) },
    ecommerceTrigger(2, "view_item"),
    ecommerceTrigger(3, "add_to_cart"),
    ecommerceTrigger(4, "begin_checkout"),
    ecommerceTrigger(5, "purchase"),
    ecommerceTrigger(6, "add_payment_info"),
    ecommerceTrigger(7, "add_shipping_info"),
    ecommerceTrigger(8, "view_item_list"),
    ecommerceTrigger(9, "remove_from_cart"),
    ecommerceTrigger(10, "view_cart"),
    ecommerceTrigger(11, "search")
  ];
  if (payload.businessType === "saas") {
    triggers.splice(0, triggers.length,
      { accountId: "0", containerId: "0", triggerId: "1", name: "Tagioo - DOM Ready PageView", type: "DOM_READY", fingerprint: String(Date.now()) },
      ...[["generate_lead", 15], ["sign_up", 12], ["start_trial", 13], ["subscribe", 14], ["begin_checkout", 4], ["add_payment_info", 6], ["purchase", 5]]
        .map(([name, id]) => gtmTrigger(id, "Tagioo - " + name, name)));
  }
  if (payload.businessType === "lead") {
    triggers.splice(0, triggers.length,
      { accountId: "0", containerId: "0", triggerId: "1", name: "Tagioo - DOM Ready PageView", type: "DOM_READY", fingerprint: String(Date.now()) },
      ...[["generate_lead", 15], ["contact", 16], ["schedule", 17]].map(([name, id]) => gtmTrigger(id, "Tagioo - " + name, name)));
  }
  // Lead and SaaS events can repeat on one page (AJAX forms, single-page apps), so
  // their tags fire per data layer event instead of once per page load.
  const firesPerEvent = ["saas", "lead"].includes(payload.businessType) || ["laravel", "woocommerce", "shopify"].includes(payload.platform);
  const tags = [];
  if (payload.businessType === "ecommerce" && payload.platform === "laravel") {
    tags.push(gtmTag(900, "Tagioo - Laravel Auto Tracker", "html", [
      gtmTemplateParam("html", laravelAutoTrackerScript(input))
    ], ["2147479553"], "2"));
  }
  if (destinations.includes("ga4")) {
    tags.push(gtmTag(1, "Tagioo GA4 - Config", "googtag", [
      gtmTemplateParam("tagId", "{{Tagioo - ga4_measurement_id}}"),
      gtmListParam("configSettingsTable", [
        { parameter: "server_container_url", parameterValue: "{{Tagioo - server_container_url}}" },
        { parameter: "send_page_view", parameterValue: "false" }
      ])
    ], ["2147479573"], "3"));
    const eventMap = payload.businessType === "lead" ? [
      ["page_view", "1"], ["generate_lead", "15"], ["contact", "16"], ["schedule", "17"]
    ] : payload.businessType === "saas" ? [
      ["page_view", "1"], ["generate_lead", "15"], ["sign_up", "12"], ["start_trial", "13"], ["subscribe", "14"], ["begin_checkout", "4"], ["add_payment_info", "6"], ["purchase", "5"]
    ] : [
      ["page_view", "1"], ["view_item", "2"], ["add_to_cart", "3"],
      ["begin_checkout", "4"], ["purchase", "5"],
      ["add_payment_info", "6"], ["add_shipping_info", "7"], ["view_item_list", "8"],
      ["remove_from_cart", "9"], ["view_cart", "10"], ["search", "11"]
    ];
    for (const [eventName, triggerId] of eventMap) {
      const eventSettingsRows = [
        { parameter: "page_location", parameterValue: "{{Tagioo - page_location}}" },
        { parameter: "page_title", parameterValue: "{{Tagioo - page_title}}" },
        { parameter: "event_id", parameterValue: "{{Tagioo - event_id}}" },
        { parameter: "user_data.email_address", parameterValue: "{{dlv - user_data.email_address}}" },
        { parameter: "user_data.phone_number", parameterValue: "{{dlv - user_data.phone_number}}" },
        { parameter: "user_data.first_name", parameterValue: "{{dlv - user_data.first_name}}" },
        { parameter: "user_data.last_name", parameterValue: "{{dlv - user_data.last_name}}" },
        { parameter: "user_data.external_id", parameterValue: "{{dlv - user_data.external_id}}" },
        { parameter: "user_data.city", parameterValue: "{{dlv - user_data.city}}" },
        { parameter: "user_data.country", parameterValue: "{{dlv - user_data.country}}" },
        { parameter: "user_data.postal_code", parameterValue: "{{dlv - user_data.postal_code}}" },
        { parameter: "user_data.region", parameterValue: "{{dlv - user_data.region}}" }
      ];
      if (payload.businessType === "saas") {
        // Personal identifiers must not be forwarded as GA4 event parameters.
        for (let i = eventSettingsRows.length - 1; i >= 0; i--) {
          if (eventSettingsRows[i].parameter.startsWith("user_data.")) eventSettingsRows.splice(i, 1);
        }
        eventSettingsRows.push({ parameter: "plan", parameterValue: "{{dlv - plan}}" });
        if (eventName !== "page_view") eventSettingsRows.push({ parameter: "tagioo_capi_direct", parameterValue: "{{dlv - tagioo_capi_direct}}" });
        if (["start_trial", "subscribe"].includes(eventName)) {
          eventSettingsRows.push(
            { parameter: "currency", parameterValue: "{{dlv - ecommerce.currency}}" },
            { parameter: "value", parameterValue: "{{dlv - ecommerce.value}}" });
        }
      }
      if (payload.businessType === "lead" && eventName !== "page_view") {
        // user_data stays: Google treats it as user-provided data (enhanced conversions),
        // and the server Meta/TikTok tags hash it for matching. It is not a GA4 event parameter.
        eventSettingsRows.push(
          { parameter: "lead_source", parameterValue: "{{dlv - lead_source}}" },
          { parameter: "value", parameterValue: "{{dlv - value}}" },
          { parameter: "currency", parameterValue: "{{dlv - currency}}" });
      }
      // WooCommerce has an authoritative backend Purchase recovery hit. Mark
      // browser events so the server container can keep forwarding them to GA4
      // while suppressing only the redundant browser-origin CAPI Purchase.
      // The browser Meta Pixel Purchase still fires below with the same event ID;
      // the plugin's backend hit supplies the matching server/CAPI copy.
      if (payload.platform === "woocommerce") {
        eventSettingsRows.push({ parameter: "tagioo_transport", parameterValue: "browser" });
      }
      if (["view_item", "add_to_cart", "remove_from_cart", "view_cart", "begin_checkout", "add_payment_info", "add_shipping_info"].includes(eventName)) {
        eventSettingsRows.push(
          { parameter: "currency", parameterValue: "{{dlv - ecommerce.currency}}" },
          { parameter: "value", parameterValue: "{{dlv - ecommerce.value}}" },
          { parameter: "items", parameterValue: "{{dlv - ecommerce.items}}" }
        );
      }
      if (eventName === "view_item_list") {
        eventSettingsRows.push(
          { parameter: "items", parameterValue: "{{dlv - ecommerce.items}}" }
        );
      }
      if (eventName === "search") {
        eventSettingsRows.push({ parameter: "search_term", parameterValue: "{{dlv - search_term}}" });
      }
      if (eventName === "purchase") {
        eventSettingsRows.push(
          { parameter: "currency", parameterValue: "{{dlv - ecommerce.currency}}" },
          { parameter: "value", parameterValue: "{{dlv - ecommerce.value}}" },
          { parameter: "transaction_id", parameterValue: "{{dlv - ecommerce.transaction_id}}" },
          { parameter: "items", parameterValue: "{{dlv - ecommerce.items}}" },
          { parameter: "coupon", parameterValue: "{{dlv - ecommerce.coupon}}" },
          { parameter: "shipping", parameterValue: "{{dlv - ecommerce.shipping}}" },
          { parameter: "tax", parameterValue: "{{dlv - ecommerce.tax}}" }
        );
      }
      const tagObj = gtmTag(tags.length + 1, `Tagioo GA4 - ${eventName}`, "gaawe", [
        gtmBooleanParam("sendEcommerceData", false),
        gtmBooleanParam("enhancedUserId", false),
        gtmTemplateParam("eventName", eventName),
        gtmTemplateParam("measurementIdOverride", "{{Tagioo - ga4_measurement_id}}"),
        gtmTemplateParam("eventSettingsVariable", "{{Tagioo - ga4 event settings}}"),
        gtmListParam("eventSettingsTable", eventSettingsRows)
      ], [triggerId], "3");
      // Livewire/Inertia and WooCommerce AJAX storefronts can legitimately push
      // the same event type several times without a page load. Keep other legacy
      // templates unchanged, but let those platforms fire per dataLayer event.
      if (!firesPerEvent) tagObj.tagFiringOption = "ONCE_PER_LOAD";
      tags.push(tagObj);
    }
  }
  if (destinations.includes("meta")) {
    tags.push(gtmTag(tags.length + 1, "Tagioo Meta - Pixel Base", "html", [
      gtmTemplateParam("html", metaPixelBaseScript())
    ], [payload.platform === "shopify" ? "1" : "2147479553"], "4"));
    // Browser pixel events, deduped with server CAPI via event_id.
    const metaEventMap = payload.businessType === "lead" ? [
      ["generate_lead", "Lead", "15"], ["contact", "Contact", "16"], ["schedule", "Schedule", "17"]
    ] : payload.businessType === "saas" ? [
      ["generate_lead", "Lead", "15"], ["sign_up", "CompleteRegistration", "12"], ["start_trial", "StartTrial", "13"], ["subscribe", "Subscribe", "14"],
      ["begin_checkout", "InitiateCheckout", "4"], ["add_payment_info", "AddPaymentInfo", "6"], ["purchase", "Purchase", "5"]
    ] : [
      ["view_item", "ViewContent", "2"],
      ["add_to_cart", "AddToCart", "3"],
      ["begin_checkout", "InitiateCheckout", "4"],
      ["add_payment_info", "AddPaymentInfo", "6"],
      ["purchase", "Purchase", "5"]
    ];
    for (const [eventName, metaEventName, triggerId] of metaEventMap) {
      const metaTag = gtmTag(tags.length + 1, `Tagioo Meta - ${metaEventName}`, "html", [
        gtmTemplateParam("html", metaPixelEventScript(metaEventName, ["saas", "lead"].includes(payload.businessType)))
      ], [triggerId], "4");
      if (!firesPerEvent) metaTag.tagFiringOption = "ONCE_PER_LOAD";
      tags.push(metaTag);
    }
  }
  if (destinations.includes("tiktok")) {
    tags.push(gtmTag(tags.length + 1, "Tagioo TikTok - Pixel Base", "html", [
      gtmTemplateParam("html", tiktokPixelBaseScript())
    ], [payload.platform === "shopify" ? "1" : "2147479553"], "6"));
    // Browser pixel events, deduped with server Events API via event_id.
    const tiktokEventMap = payload.businessType === "lead" ? [
      ["generate_lead", "SubmitForm", "15"], ["contact", "Contact", "16"]
    ] : payload.businessType === "saas" ? [
      ["generate_lead", "SubmitForm", "15"], ["sign_up", "CompleteRegistration", "12"], ["subscribe", "Subscribe", "14"],
      ["begin_checkout", "InitiateCheckout", "4"], ["add_payment_info", "AddPaymentInfo", "6"], ["purchase", "CompletePayment", "5"]
    ] : [
      ["view_item", "ViewContent", "2"],
      ["add_to_cart", "AddToCart", "3"],
      ["view_cart", "ViewCart", "10"],
      ["begin_checkout", "InitiateCheckout", "4"],
      ["add_payment_info", "AddPaymentInfo", "6"],
      ["purchase", "CompletePayment", "5"]
    ];
    const callingCode = phoneCallingCode(input);
    for (const [eventName, tiktokEventName, triggerId] of tiktokEventMap) {
      const tiktokTag = gtmTag(tags.length + 1, `Tagioo TikTok - ${tiktokEventName}`, "html", [
        gtmTemplateParam("html", tiktokPixelEventScript(tiktokEventName, callingCode, storeCountry(input)))
      ], [triggerId], "6");
      if (!firesPerEvent) tiktokTag.tagFiringOption = "ONCE_PER_LOAD";
      tags.push(tiktokTag);
    }
  }
  return gtmExport("web", "Tagioo Web GTM Template", payload, {
    tag: tags,
    trigger: triggers,
    variable: variables,
    folder: folders,
    builtInVariable: [
      { accountId: "0", containerId: "0", type: "EVENT", name: "Event" },
      { accountId: "0", containerId: "0", type: "PAGE_URL", name: "Page URL" }
    ]
  });
}

function buildServerGtmTemplate(input) {
  if (["saas", "lead"].includes(input.businessType)) input = { ...input, platform: "custom" };
  const destinations = selectedDestinations(input);
  const ga4ApiSecret = String(input.ga4ApiSecret || "").trim();
  const metaTestEventCode = String(input.metaTestEventCode || "").trim();
  // Store-level fallback country for Meta and TikTok: the one picked in Setup,
  // else implied by a single-country currency (BDT -> BD, GBP -> GB); else
  // empty, and the visitor's own country (pushed value or Cloudflare header)
  // is used.
  const metaDefaultCountry = storeCountry(input);
  // Cookie life extension: drive the GA4 server client's FPID max-age. When the
  // power-up is off we keep the long-lived 730d default; when on, use the chosen days.
  const cookieMaxAgeInSec = String((input.cookieExtensionEnabled ? clampCookieDays(input.cookieExtensionDays) : COOKIE_DAYS_DEFAULT) * 86400);
  const payload = {
    businessType: cleanTemplateValue(input.businessType, "ecommerce"),
    platform: cleanTemplateValue(input.platform, "custom"),
    destinations,
    trackingDomain: cleanTemplateValue(input.trackingDomain, "https://track.yourdomain.com"),
    galleryTemplates: tagiooGalleryTemplateGuide(destinations.filter((destination) => !["meta", "tiktok"].includes(destination))),
    fieldMappings: {
      ga4: ga4ApiSecret ? "Native server-side GA4 forwarding tag is included with the provided API secret." : "Native server-side GA4 forwarding tag is included. No placeholder API secret is sent.",
      googleAds: "Native Google Ads Conversion Linker, Purchase, and Remarketing tags are included.",
      meta: destinations.includes("meta") ? "Tagioo Meta CAPI custom template and all-events server tag are included. Import server.json into Server GTM, preview, then publish." : "Not selected.",
      tiktok: destinations.includes("tiktok") ? "Tagioo TikTok Events API template and all-events server tag are included. Import server.json, preview, then publish." : "Not selected."
    }
  };
  const folders = [gtmFolder(1, "Tagioo - Config"), gtmFolder(2, "Tagioo - Event Data"), gtmFolder(3, "Tagioo - GA4"), gtmFolder(4, "Tagioo - Meta"), gtmFolder(5, "Tagioo - Google Ads"), gtmFolder(6, "Tagioo - TikTok")];
  const transformations = [];
  const variables = [
    gtmConstVariable(1, "Tagioo - ga4_api_secret", ga4ApiSecret, "1"),
    gtmConstVariable(2, "Tagioo - meta_pixel_id", cleanTemplateValue(input.metaPixelId), "1"),
    gtmConstVariable(3, "Tagioo - meta_capi_token", cleanTemplateValue(input.metaAccessToken), "1"),
    gtmConstVariable(4, "Tagioo - meta_test_event_code", metaTestEventCode, "1"),
    gtmConstVariable(5, "Tagioo - google_ads_conversion_id", googleAdsConversionIdValue(input.googleAdsConversionId), "1"),
    gtmConstVariable(6, "Tagioo - google_ads_purchase_label", cleanTemplateValue(input.googleAdsPurchaseLabel), "1"),
    gtmConstVariable(9, "Tagioo - google_ads_atc_label", cleanTemplateValue(input.googleAdsAddToCartLabel), "1"),
    gtmConstVariable(10, "Tagioo - google_ads_begin_checkout_label", cleanTemplateValue(input.googleAdsBeginCheckoutLabel), "1"),
    gtmConstVariable(7, "Tagioo - tiktok_pixel_id", cleanTemplateValue(input.tiktokPixelId), "1"),
    gtmConstVariable(8, "Tagioo - tiktok_access_token", cleanTemplateValue(input.tiktokAccessToken), "1"),
    gtmConstVariable(11, "Tagioo - tiktok_test_event_code", String(input.tiktokTestEventCode || "").trim(), "1"),
    gtmEventDataVariable(20, "ed - value", "value"),
    gtmEventDataVariable(21, "ed - currency", "currency"),
    gtmEventDataVariable(22, "ed - transaction_id", "transaction_id"),
    gtmEventDataVariable(23, "ed - event_id", "event_id"),
    gtmEventDataVariable(24, "ed - email_address", "user_data.email_address"),
    gtmEventDataVariable(25, "ed - phone_number", "user_data.phone_number"),
    gtmEventDataVariable(26, "ed - items", "items"),
    gtmEventDataVariable(27, "ed - client_id", "client_id"),
    gtmEventDataVariable(28, "ed - page_location", "page_location"),
    gtmEventDataVariable(29, "ed - user_agent", "user_agent"),
    gtmEventDataVariable(30, "ed - ip_override", "ip_override"),
    gtmEventDataVariable(33, "ed - first_name", "user_data.first_name"),
    gtmEventDataVariable(34, "ed - last_name", "user_data.last_name"),
    gtmEventDataVariable(35, "ed - external_id", "user_data.external_id"),
    gtmEventDataVariable(36, "ed - city", "user_data.city"),
    gtmEventDataVariable(37, "ed - country", "user_data.country"),
    gtmEventDataVariable(38, "ed - postal_code", "user_data.postal_code"),
    gtmEventDataVariable(39, "ed - region", "user_data.region"),
    gtmEventDataVariable(40, "ed - tagioo_transport", "tagioo_transport")
  ];
  const triggers = [
    { accountId: "0", containerId: "0", triggerId: "1", name: "Tagioo - GA4 Client", type: "ALWAYS", filter: [{ type: "CONTAINS", parameter: [gtmTemplateParam("arg0", "{{Client Name}}"), gtmTemplateParam("arg1", "GA4")] }], fingerprint: String(Date.now()) },
    gtmTrigger(2, "Tagioo - GA4 purchase", "purchase", "GA4"),
    gtmTrigger(3, "Tagioo - GA4 add_to_cart", "add_to_cart", "GA4"),
    gtmTrigger(4, "Tagioo - GA4 begin_checkout", "begin_checkout", "GA4"),
    gtmTrigger(5, "Tagioo - GA4 add_payment_info", "add_payment_info", "GA4"),
    gtmTrigger(6, "Tagioo - GA4 view_item_list", "view_item_list", "GA4")
  ];
  if (payload.businessType === "saas") {
    triggers.splice(0, triggers.length, triggers[0],
      ...[["purchase", 2], ["begin_checkout", 4], ["add_payment_info", 5], ["sign_up", 12], ["start_trial", 13], ["subscribe", 14]]
        .map(([name, id]) => gtmTrigger(id, "Tagioo - GA4 " + name, name, "GA4")));
  }
  if (payload.businessType === "lead") {
    triggers.splice(0, triggers.length, triggers[0], gtmTrigger(2, "Tagioo - GA4 generate_lead", "generate_lead", "GA4"));
  }
  if (payload.platform === "woocommerce") {
    const browserPurchase = gtmTrigger(7, "Tagioo - Woo browser Purchase", "purchase", "GA4");
    browserPurchase.filter.push({
      type: "EQUALS",
      parameter: [gtmTemplateParam("arg0", "{{ed - tagioo_transport}}"), gtmTemplateParam("arg1", "browser")]
    });
    triggers.push(browserPurchase);
  }
  const tags = [];
  const clients = [];
  const metaOnlyTrigger = {
    accountId: "0", containerId: "0", triggerId: "15", name: "Tagioo - Meta-only backend delivery", type: "ALWAYS",
    filter: [{ type: "STARTS_WITH", parameter: [gtmTemplateParam("arg0", "{{Event Name}}"), gtmTemplateParam("arg1", "tagioo_meta_")] }],
    fingerprint: String(Date.now())
  };
  triggers.push(metaOnlyTrigger);
  if (destinations.includes("ga4") || payload.businessType === "saas") {
    clients.push({
      accountId: "0",
      containerId: "0",
      clientId: "1",
      name: "Tagioo - GA4 Client",
      type: "gaaw_client",
      parameter: [
        gtmTemplateParam("cookieDomain", "auto"),
        gtmBooleanParam("activateDefaultPaths", true),
        gtmTemplateParam("cookieMaxAgeInSec", cookieMaxAgeInSec),
        gtmTemplateParam("cookiePath", "/"),
        gtmBooleanParam("migrateFromJsClientId", false),
        gtmTemplateParam("cookieManagement", "server"),
        gtmTemplateParam("cookieName", "FPID")
      ],
      fingerprint: String(Date.now())
    });
    const ga4Params = [
      gtmBooleanParam("redactVisitorIp", false),
      gtmTemplateParam("epToIncludeDropdown", "all"),
      gtmTemplateParam("upToIncludeDropdown", "all")
    ];
    if (ga4ApiSecret) {
      ga4Params.push(gtmTemplateParam("apiSecret", "{{Tagioo - ga4_api_secret}}"));
    }
    if (destinations.includes("ga4")) {
      const ga4Tag = gtmTag(1, "Tagioo GA4 - Forward Events", "sgtmgaaw", ga4Params, ["1"], "3");
      ga4Tag.blockingTriggerId = ["15"];
      tags.push(ga4Tag);
    }
  }
  if (destinations.includes("meta")) {
    const metaTag = gtmTag(tags.length + 1, "Tagioo Meta CAPI - All Events", "cvt_0_101", [
      gtmTemplateParam("pixelId", "{{Tagioo - meta_pixel_id}}"),
      gtmTemplateParam("accessToken", "{{Tagioo - meta_capi_token}}"),
      gtmTemplateParam("testEventCode", metaTestEventCode ? "{{Tagioo - meta_test_event_code}}" : ""),
      gtmTemplateParam("actionSource", "website"),
      gtmTemplateParam("defaultCountry", metaDefaultCountry),
      gtmBooleanParam("enableDebugLog", true)
    ], ["1"], "4");
    if (payload.platform === "woocommerce") metaTag.blockingTriggerId = ["7"];
    tags.push(metaTag);
  }
  if (destinations.includes("tiktok")) {
    // Backends on Stape's Data Client (/data) send confirmed orders as a
    // purchase from that client, not the GA4 one. Their own event_id
    // (order_<id>) and saved total go out as sent, so the browser Pixel copy
    // with the same id is deduplicated against it.
    const tiktokTriggers = ["1"];
    if (payload.businessType !== "lead") {
      triggers.push(gtmTrigger(16, "Tagioo - Data Client purchase", "purchase", "Data Client"));
      tiktokTriggers.push("16");
    }
    const tiktokTag = gtmTag(tags.length + 1, "Tagioo TikTok Events API - All Events", "cvt_0_102", [
      gtmTemplateParam("pixelId", "{{Tagioo - tiktok_pixel_id}}"),
      gtmTemplateParam("accessToken", "{{Tagioo - tiktok_access_token}}"),
      // GTM drops an empty constant variable on import, so reference it only
      // when there is a code (as the Meta tag does); else the tag points at a
      // variable that no longer exists.
      gtmTemplateParam("testEventCode", String(input.tiktokTestEventCode || "").trim() ? "{{Tagioo - tiktok_test_event_code}}" : ""),
      gtmTemplateParam("phoneCountryCode", phoneCallingCode(input)),
      gtmTemplateParam("defaultCountry", metaDefaultCountry),
      // web.json from the same Setup Assistant run carries the TikTok Pixel,
      // whose ttq.page() is the one Pageview sender.
      gtmBooleanParam("skipPageview", input.tiktokBrowserPageview === true),
      gtmBooleanParam("enableDebugLog", true)
    ], tiktokTriggers, "6");
    // Same as Meta: on WooCommerce the plugin's backend purchase hit is the
    // server copy, so the browser-origin purchase must not send a second one.
    if (payload.platform === "woocommerce") tiktokTag.blockingTriggerId = ["7"];
    tags.push(tiktokTag);
  }
  if (destinations.includes("googleAds")) {
    tags.push(gtmTag(tags.length + 1, "Tagioo Google Ads - Conversion Linker", "sgtmadscl", [
      gtmBooleanParam("enableLinkerParams", false),
      gtmBooleanParam("enableCookieOverrides", false)
    ], ["1"], "5"));
    const isLead = payload.businessType === "lead";
    tags.push(gtmTag(tags.length + 1, isLead ? "Tagioo Google Ads - Lead" : "Tagioo Google Ads - Purchase", "sgtmadsct", [
      gtmTemplateParam("productReportingDataSource", "EVENT"),
      gtmBooleanParam("enableConversionLinker", true),
      gtmBooleanParam("enableProductReporting", !isLead),
      gtmTemplateParam("conversionId", "{{Tagioo - google_ads_conversion_id}}"),
      gtmTemplateParam("conversionLabel", "{{Tagioo - google_ads_purchase_label}}"),
      gtmBooleanParam("rdp", false)
    ], ["2"], "5"));
    // Remarketing answers the browser with commands only a page's Google tag can
    // run. Hits without a screen size come from the Shopify checkout pixel or a
    // backend, which cannot, so the tag would show Failed on every one of them.
    variables.push(gtmEventDataVariable(41, "ed - screen_resolution", "screen_resolution"));
    triggers.push({ accountId: "0", containerId: "0", triggerId: "18", name: "Tagioo - GA4 browser page hits", type: "ALWAYS", filter: [
      { type: "CONTAINS", parameter: [gtmTemplateParam("arg0", "{{Client Name}}"), gtmTemplateParam("arg1", "GA4")] },
      { type: "MATCH_REGEX", parameter: [gtmTemplateParam("arg0", "{{ed - screen_resolution}}"), gtmTemplateParam("arg1", ".+")] }
    ], fingerprint: String(Date.now()) });
    tags.push(gtmTag(tags.length + 1, "Tagioo Google Ads - Remarketing", "sgtmadsremarket", [
      gtmBooleanParam("enableConversionLinker", true),
      gtmBooleanParam("enableDynamicRemarketing", !isLead),
      gtmTemplateParam("remarketingEventDataSource", "EVENT_DATA"),
      gtmTemplateParam("conversionId", "{{Tagioo - google_ads_conversion_id}}"),
      gtmBooleanParam("rdp", false)
    ], ["18"], "5"));
    // Optional micro-conversions — only emitted when a label is supplied (wires the
    // previously-unused add_to_cart / begin_checkout server triggers).
    if (!["saas", "lead"].includes(payload.businessType) && String(input.googleAdsAddToCartLabel || "").trim()) {
      tags.push(gtmTag(tags.length + 1, "Tagioo Google Ads - Add to Cart", "sgtmadsct", [
        gtmTemplateParam("productReportingDataSource", "EVENT"),
        gtmBooleanParam("enableConversionLinker", true),
        gtmBooleanParam("enableProductReporting", true),
        gtmTemplateParam("conversionId", "{{Tagioo - google_ads_conversion_id}}"),
        gtmTemplateParam("conversionLabel", "{{Tagioo - google_ads_atc_label}}"),
        gtmBooleanParam("rdp", false)
      ], ["3"], "5"));
    }
    if (!isLead && String(input.googleAdsBeginCheckoutLabel || "").trim()) {
      tags.push(gtmTag(tags.length + 1, "Tagioo Google Ads - Begin Checkout", "sgtmadsct", [
        gtmTemplateParam("productReportingDataSource", "EVENT"),
        gtmBooleanParam("enableConversionLinker", true),
        gtmBooleanParam("enableProductReporting", true),
        gtmTemplateParam("conversionId", "{{Tagioo - google_ads_conversion_id}}"),
        gtmTemplateParam("conversionLabel", "{{Tagioo - google_ads_begin_checkout_label}}"),
        gtmBooleanParam("rdp", false)
      ], ["4"], "5"));
    }
    // Enhanced conversions: Google matches a phone only as the SHA-256 of
    // E.164 (+4479..., +8801...), while user_data.phone_number holds Meta's
    // form or a plain number. For the Google Ads conversion tags only, swap in
    // the Tagioo phone variable's E.164 hash (phone_e164 as sent, else the plain
    // number with the buyer's or store's calling code), only when there is one.
    variables.push({
      accountId: "0", containerId: "0", variableId: "42", name: "Tagioo - Google Ads phone (E.164 hash)", type: "cvt_0_103",
      parameter: [gtmTemplateParam("defaultCountry", metaDefaultCountry), gtmTemplateParam("phoneCountryCode", phoneCallingCode(input))],
      fingerprint: String(Date.now()), parentFolderId: "5"
    });
    transformations.push({
      accountId: "0", containerId: "0", transformationId: "1",
      name: "Tagioo Google Ads - E.164 phone", type: "tf_augment_event",
      parameter: [
        { type: "BOOLEAN", key: "matchingConditionsEnabled", value: "true" },
        { type: "BOOLEAN", key: "allTagsExcept", value: "false" },
        { type: "TEMPLATE", key: "booleanExpressionString" },
        { type: "LIST", key: "augmentEventTable", list: [{ type: "MAP", map: [
          gtmTemplateParam("paramName", "user_data.phone_number"),
          gtmTemplateParam("paramValue", "{{Tagioo - Google Ads phone (E.164 hash)}}")
        ] }] },
        { type: "LIST", key: "affectedTags" },
        { type: "LIST", key: "affectedTagTypes", list: [{ type: "MAP", map: [
          gtmTemplateParam("tagType", "sgtmadsct"),
          { type: "LIST", key: "tagTypeExceptions" }
        ] }] },
        { type: "LIST", key: "matchingConditionsTable", list: [{ type: "MAP", map: [
          gtmTemplateParam("variableName", "Tagioo - Google Ads phone (E.164 hash)"),
          gtmTemplateParam("variableReference", "{{Tagioo - Google Ads phone (E.164 hash)}}"),
          gtmTemplateParam("expressionType", "REGEX"),
          gtmTemplateParam("expressionValue", "^[a-f0-9]{64}$")
        ] }] }
      ],
      fingerprint: String(Date.now())
    });
  }
  const content = {
    tag: tags,
    trigger: triggers,
    variable: variables,
    folder: folders,
    ...(transformations.length ? { transformation: transformations } : {}),
    builtInVariable: [
      { accountId: "0", containerId: "0", type: "EVENT_NAME", name: "Event Name" },
      { accountId: "0", containerId: "0", type: "CLIENT_NAME", name: "Client Name" }
    ],
    client: clients
  };
  const customTemplates = [];
  if (destinations.includes("meta")) customTemplates.push(gtmCustomTemplate(101, "Tagioo Meta CAPI", tagiooMetaCapiTemplateData()));
  if (destinations.includes("tiktok")) customTemplates.push(gtmCustomTemplate(102, "Tagioo TikTok Events API", tagiooTikTokEventsApiTemplateData()));
  if (destinations.includes("googleAds")) customTemplates.push(gtmCustomTemplate(103, "Tagioo Phone E.164 Hash", tagiooGooglePhoneTemplateData()));
  if (customTemplates.length) content.customTemplate = customTemplates;
  return gtmExport("server", "Tagioo Server GTM Template", payload, content);
}

// Shopify's supported app-free install path. This code is pasted into
// Settings > Customer events as a Custom Pixel, where it loads the merchant's
// Web GTM container inside Shopify's lax sandbox and translates Shopify's
// standard events into the GA4-style dataLayer contract used by web.json.
//
// Do not include the tracking-domain credentials here: web.json owns those, so
// the same generated pixel can never expose server-only destination secrets.
function buildShopifyCustomPixel(input) {
  const gtmId = String(input.webGtmContainerId || "").trim().toUpperCase();
  if (!/^GTM-[A-Z0-9]+$/.test(gtmId)) return "";

  return `// Tagioo Shopify Custom Pixel — generated by the Setup Assistant.
// Install in Shopify Admin > Settings > Customer events > Add custom pixel.
// Import and publish Tagioo web.json before connecting this pixel.
window.dataLayer = window.dataLayer || [];
function gtag(){window.dataLayer.push(arguments);}
gtag('consent', 'update', {
  ad_storage: 'granted',
  analytics_storage: 'granted',
  ad_user_data: 'granted',
  ad_personalization: 'granted'
});
(function(w,d,s,l,i){
  w[l]=w[l]||[];
  w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});
  var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';
  j.async=true;
  j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;
  f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer',${JSON.stringify(gtmId)});

function amount(value){
  var n=Number(value && typeof value==='object' ? value.amount : value);
  return Number.isFinite(n) ? n : 0;
}
function shopifyId(value, type){
  return String(value || '').replace(new RegExp('^gid://shopify/'+type+'/'), '');
}
function itemFromVariant(variant, quantity, cost){
  variant=variant||{};
  var product=variant.product||{};
  var price=cost||variant.price||{};
  return {
    item_id:String(variant.sku||shopifyId(variant.id,'ProductVariant')||shopifyId(product.id,'Product')),
    item_name:String(product.title||variant.title||''),
    item_variant:String(variant.title||''),
    price:amount(price),
    quantity:Number(quantity||1)
  };
}
function itemFromLine(line){
  line=line||{};
  var cost=line.cost||{};
  var total=cost.totalAmount||{};
  var quantity=Number(line.quantity||1);
  var unit=cost.amountPerQuantity||{amount:quantity?amount(total)/quantity:amount(total),currencyCode:total.currencyCode};
  return itemFromVariant(line.merchandise, quantity, unit);
}
function addressData(address){
  address=address||{};
  return {
    email_address:'',
    phone_number:String(address.phone||''),
    first_name:String(address.firstName||''),
    last_name:String(address.lastName||''),
    city:String(address.city||''),
    region:String(address.provinceCode||address.province||''),
    postal_code:String(address.zip||''),
    country:String(address.countryCode||address.country||'')
  };
}
function checkoutData(event){
  var checkout=(event.data&&event.data.checkout)||{};
  var total=checkout.totalPrice||checkout.subtotalPrice||{};
  var user=addressData(checkout.shippingAddress||checkout.billingAddress);
  user.email_address=String(checkout.email||'');
  user.phone_number=String(checkout.phone||user.phone_number||'');
  return {
    ecommerce:{
      currency:String(checkout.currencyCode||total.currencyCode||''),
      value:amount(total),
      coupon:(checkout.discountApplications||[]).map(function(row){return row&&row.title;}).filter(Boolean).join(','),
      shipping:amount(checkout.shippingLine&&checkout.shippingLine.price),
      tax:amount(checkout.totalTax),
      items:(checkout.lineItems||[]).map(itemFromLine)
    },
    user_data:user,
    checkout:checkout
  };
}
function pushEvent(name, event, details){
  details=details||{};
  var context=(event&&event.context)||{};
  var initial=(typeof init!=='undefined'&&init&&init.context)||{};
  var doc=context.document||initial.document||{};
  var payload={
    event:name,
    event_id:String(details.event_id||(event&&event.id)||''),
    shopify_client_id:String((event&&event.clientId)||''),
    page_location:String((doc.location&&doc.location.href)||''),
    page_title:String(doc.title||'')
  };
  if(details.ecommerce){window.dataLayer.push({ecommerce:null});payload.ecommerce=details.ecommerce;}
  if(details.user_data)payload.user_data=details.user_data;
  if(details.search_term)payload.search_term=String(details.search_term);
  window.dataLayer.push(payload);
}

analytics.subscribe('page_viewed', function(event){pushEvent('page_view',event);});
analytics.subscribe('product_viewed', function(event){
  var variant=event.data&&event.data.productVariant;
  var price=(variant&&variant.price)||{};
  pushEvent('view_item',event,{ecommerce:{currency:String(price.currencyCode||''),value:amount(price),items:[itemFromVariant(variant,1,price)]}});
});
analytics.subscribe('product_added_to_cart', function(event){
  var line=event.data&&event.data.cartLine;
  var total=line&&line.cost&&line.cost.totalAmount;
  pushEvent('add_to_cart',event,{ecommerce:{currency:String((total&&total.currencyCode)||''),value:amount(total),items:[itemFromLine(line)]}});
});
analytics.subscribe('product_removed_from_cart', function(event){
  var line=event.data&&event.data.cartLine;
  var total=line&&line.cost&&line.cost.totalAmount;
  pushEvent('remove_from_cart',event,{ecommerce:{currency:String((total&&total.currencyCode)||''),value:amount(total),items:[itemFromLine(line)]}});
});
analytics.subscribe('cart_viewed', function(event){
  var cart=(event.data&&event.data.cart)||{};
  var total=cart.cost&&cart.cost.totalAmount;
  pushEvent('view_cart',event,{ecommerce:{currency:String((total&&total.currencyCode)||''),value:amount(total),items:(cart.lines||[]).map(itemFromLine)}});
});
analytics.subscribe('collection_viewed', function(event){
  var collection=(event.data&&event.data.collection)||{};
  var variants=collection.productVariants||[];
  pushEvent('view_item_list',event,{ecommerce:{item_list_id:shopifyId(collection.id,'Collection'),item_list_name:String(collection.title||''),items:variants.map(function(variant){return itemFromVariant(variant,1,variant&&variant.price);})}});
});
analytics.subscribe('checkout_started', function(event){var d=checkoutData(event);pushEvent('begin_checkout',event,d);});
analytics.subscribe('checkout_address_info_submitted', function(event){var d=checkoutData(event);pushEvent('add_shipping_info',event,d);});
analytics.subscribe('payment_info_submitted', function(event){var d=checkoutData(event);pushEvent('add_payment_info',event,d);});
analytics.subscribe('search_submitted', function(event){
  pushEvent('search',event,{search_term:String((event.data&&event.data.searchResult&&event.data.searchResult.query)||(event.data&&event.data.query)||'')});
});
analytics.subscribe('checkout_completed', function(event){
  var d=checkoutData(event),checkout=d.checkout||{},order=checkout.order||{};
  var orderId=shopifyId(order.id,'Order')||String(order.name||checkout.token||event.id||'');
  d.ecommerce.transaction_id=orderId;
  d.event_id=orderId;
  pushEvent('purchase',event,d);
});`;
}

function saasSetupGuide() {
  return `SaaS / Subscription setup
In Setup Assistant choose SaaS / Subscription, select your destinations, and enter your tracking domain, GA4 measurement ID and Meta pixel/access token. For Meta testing, enter the Test Event Code here before generating the templates.
Generate and download tagioo-web-template.json and tagioo-server-template.json. Import the web file into Web GTM and the server file into Server GTM using Merge. Review the import changes, preview, then publish both containers yourself. Pause overlapping old tags to prevent duplicate sends.
The normal path is application dataLayer → Web GTM → your tracking domain /g/collect → Server GTM → Meta CAPI and GA4. Browser Meta Pixel events also come from Web GTM. Lead maps from generate_lead; CompleteRegistration maps from sign_up.
The Meta Test Event Code belongs to the server Meta tag in the generated server file. No VPS test code is needed for events delivered through that tag. Verify Lead and CompleteRegistration in Meta Test Events, then clear the code in Server GTM and publish again after testing.
Your application must push events only AFTER the action succeeds; installing GTM does not detect account creation or billing automatically.
window.dataLayer = window.dataLayer || [];
// After a valid signup/demo/contact form is SUBMITTED (not when it is viewed):
dataLayer.push({event:"generate_lead", event_id:"lead_SUBMISSION_ID"});
// After successful, verified account creation:
dataLayer.push({event:"sign_up", event_id:"signup_ACCOUNT_ID", plan:"Free"});
// After the billing provider confirms trial activation:
dataLayer.push({ecommerce:null});
dataLayer.push({event:"start_trial", event_id:"trial_SUBSCRIPTION_ID", plan:"Pro", ecommerce:{value:0,currency:"USD"}});
// When subscription checkout actually opens:
dataLayer.push({ecommerce:null});
dataLayer.push({event:"begin_checkout", event_id:"checkout_CHECKOUT_ID", plan:"Pro", ecommerce:{value:50,currency:"USD"}});
// After payment details are successfully submitted:
dataLayer.push({ecommerce:null});
dataLayer.push({event:"add_payment_info", event_id:"payment_info_CHECKOUT_ID", plan:"Pro", ecommerce:{value:50,currency:"USD"}});
// After the first successful paid subscription activation:
dataLayer.push({event:"subscribe", event_id:"subscribe_SUBSCRIPTION_ID", plan:"Pro"});
// Only after a successful charge, including renewals:
dataLayer.push({ecommerce:null});
dataLayer.push({event:"purchase", event_id:"purchase_PAYMENT_ID", plan:"Pro", ecommerce:{transaction_id:"PAYMENT_ID",value:50,currency:"USD",items:[{item_id:"pro",item_name:"Pro subscription",price:50,quantity:1}]}});
Replace example IDs, plans, currency and prices with real confirmed values. Never fire registration or trial on a button click or form view. Never treat a free signup or trial as a Purchase.
Use the SAME event_id and event name for browser and backend copies of one action. For GA4, choose one authoritative sender per conversion; GA4 does not generally deduplicate custom events by event_id. For Meta, matching event IDs allow Pixel/CAPI deduplication. If your backend ALSO sends an event straight to Meta CAPI (for example with hashed email), add tagioo_capi_direct:"1" to that push and then push {tagioo_capi_direct:undefined}; the Tagioo Meta CAPI server tag then skips its thinner copy so Meta gets one server event per event_id. Otherwise leave it out.
Keep webhooks authoritative for trial activation and paid charges; persist browser attribution for delayed events. A webhook cannot push into a closed browser.
Mark sign_up and start_trial as key events in GA4 Admin. Subscribe is a separate lifecycle event; do not sum it with Purchase as paid-customer count.
Do not put email, phone, passwords or server access tokens in these pushes. Keep server credentials in server.json only. Respect visitor consent.
Existing direct backend integrations require a separate switch: importing GTM files alone does not stop a backend from calling Meta directly. Do not set tagioo_capi_direct:"1" on ordinary SaaS events; it makes the server Meta tag skip them.
For Tagioo's own site, first import and publish the regenerated server file, including its updated Meta template and the Meta-only backend delivery exception on GA4 - Forward Events. Then set TAGIOO_META_VIA_GTM=true on the panel VPS and reload sgtm-control-panel. This is a routing switch, not a test code. Tagioo's backend sends its confirmed conversions to Server GTM as tagioo_meta_generate_lead, tagioo_meta_sign_up and the other tagioo_meta_* lifecycle events, preserving shared event IDs and hashed identity. The generated Meta template maps these to standard Meta events; the GA4 exception keeps these extra Meta deliveries and hashed fields out of GA4. The existing ordinary browser/GA4 hits keep their skip flag so there is only one server Meta copy. Do not enable this switch before the compatible server container is published. Other SaaS applications do not need this Tagioo-specific environment variable.
TikTok trial-start mapping and Google Ads signup/trial conversion labels are not included; configure those destination rules separately if needed.`;
}

function leadSetupGuide(input = {}) {
  const currency = /^[A-Za-z]{3}$/.test(String(input.currency || "").trim()) ? String(input.currency).trim().toUpperCase() : "USD";
  return `Lead generation setup
In Setup Assistant choose Lead generation, select your destinations, and enter your tracking domain, GA4 measurement ID, Meta pixel/access token and, for Google Ads, the conversion ID plus the label of your lead conversion action (use the Purchase Label field for it).
Generate and download tagioo-web-template.json and tagioo-server-template.json. Import the web file into Web GTM and the server file into Server GTM using Merge. Preview, then publish both containers yourself. Pause older lead or form tags to prevent duplicate sends.
The generated tags listen for three data layer events: generate_lead (a form was accepted), contact (a click-to-call, WhatsApp or email click) and schedule (a booking was confirmed). They map to GA4 generate_lead/contact/schedule, Meta Lead/Contact/Schedule and TikTok SubmitForm/Contact, and Google Ads counts generate_lead as the conversion.
Push generate_lead only AFTER your form or CRM confirms the submission succeeded. A button click is not a lead. Give every lead a unique event_id so the browser Pixel and the server copy are counted once:
window.dataLayer.push({ event: "generate_lead", event_id: "lead_" + submissionId, lead_source: "contact_form", value: 0, currency: "${currency}", user_data: { email_address: email, phone_number: phone } });
window.dataLayer.push({ event: "contact", event_id: "contact_" + Date.now(), lead_source: "whatsapp" });
window.dataLayer.push({ event: "schedule", event_id: "booking_" + bookingId, lead_source: "calendar" });
WordPress Contact Form 7 example (fires only after the message is sent):
document.addEventListener("wpcf7mailsent", function (e) { var f = {}; (e.detail.inputs || []).forEach(function (i) { f[i.name] = i.value; }); window.dataLayer.push({ event: "generate_lead", event_id: "lead_" + e.detail.contactFormId + "_" + Date.now(), lead_source: "cf7_" + e.detail.contactFormId, user_data: { email_address: f["your-email"] || "" } }); });
user_data is optional. Include email or phone only when your privacy notice and the visitor's consent allow it; Google hashes it as user-provided data and the server Meta/TikTok tags hash it before sending. Never push passwords or free-text message bodies.
Value is optional. If some leads are worth more, send an estimated value so Smart Bidding can tell them apart; otherwise leave it at 0.
Verify one test submission: Web GTM preview shows generate_lead once, Server GTM preview shows the GA4, Meta and Google Ads tags firing, then check Meta Test Events and the Google Ads conversion status.
For leads that close later (a call, a signed contract), upload them as offline conversions so ad platforms learn which leads became customers.`;
}

function buildSetupAssistantTemplates(input) {
  if (["saas", "lead"].includes(input.businessType)) input = { ...input, platform: "custom" };
  const destinations = selectedDestinations(input);
  const web = buildWebGtmTemplate({ ...input, destinations });
  const server = buildServerGtmTemplate({ ...input, destinations, tiktokBrowserPageview: true });
  const shopifyCustomPixel = buildShopifyCustomPixel(input);
  const warnings = [];
  if (destinations.includes("tiktok")) {
    warnings.push("TikTok Pixel and Events API tags are included in web.json and server.json.");
  }
  if (destinations.includes("meta")) {
    warnings.push("Meta CAPI is now included in server.json. Import, preview Server GTM, confirm the Meta tag returns 2xx, then publish.");
  }
  if (String(input.platform || "") === "laravel") {
    warnings.push("Laravel browser funnel tracking is included in web.json. Request Complete Managed Setup in Tagioo for reliable backend Purchase tracking, then verify one test order before publishing.");
  }
  if (String(input.platform || "") === "shopify") {
    if (shopifyCustomPixel) {
      warnings.push("Shopify Custom Pixel code is ready. Use either the manual pixel or the Tagioo Shopify app, never both at the same time.");
    } else {
      warnings.push("Enter a Web GTM container ID such as GTM-XXXXXXX to generate the manual Shopify Custom Pixel code.");
    }
  }
  return {
    fileNames: {
      web: "tagioo-web-template.json",
      server: "tagioo-server-template.json"
    },
    web,
    server,
    shopifyCustomPixel,
    saasGuide: input.businessType === "saas" ? saasSetupGuide() : input.businessType === "lead" ? leadSetupGuide(input) : "",
    warnings
  };
}

function loginPage(error = "", opts = {}) {
  const { resetSent = false, resetDone = false, shopifyShop = "" } = opts;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=brand-2" />
    <meta name="robots" content="noindex, nofollow" />
    <title>Sign in — Tagioo</title>
    <link rel="preload" href="/assets/fonts/inter-latin-var.woff2?v=1" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="/assets/home.css" />
    <link rel="stylesheet" href="/login.css" />
    ${gtmHead()}
  </head>
  <body class="login-body">
    ${gtmNoscript()}
    <!-- site-header:login -->
    <div class="login-layout">

      <!-- ── Form panel ── -->
      <main class="login-form-panel" id="main">
        <div class="login-form-wrap">

          <!-- Sign in view -->
          <div id="loginView">
            <div class="lf-header">
              <h1>Welcome back</h1>
              <p class="lf-subtitle">New to Tagioo? <a href="/signup">Create an account</a></p>
            </div>
            ${resetDone ? `<div class="lf-success">Password updated. Sign in with your new password.</div>` : ""}
            ${shopifyShop ? `<div class="lf-success">Signing in from Shopify for <strong>${escapeHtml(shopifyShop)}</strong>. This workspace's plan will be chosen and billed in your Shopify admin.</div>` : ""}
            ${error ? `<div class="lf-error" role="alert">${error}</div>` : ""}
            <form method="post" action="/login" class="lf-form">
              <div class="lf-field">
                <label for="username">Email or username</label>
                <input id="username" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="you@yourstore.com" required />
              </div>
              <div class="lf-field">
                <div class="lf-label-row">
                  <label for="password">Password</label>
                  <button type="button" id="forgotBtn" class="lf-forgot-link">Forgot password?</button>
                </div>
                <div class="lf-pw-wrap">
                  <input id="password" name="password" type="password" autocomplete="current-password" required />
                  <button type="button" class="lf-pw-toggle" id="pwToggle" aria-label="Show password">
                    <svg id="eyeShow" width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M1 9C1 9 4 3 9 3C14 3 17 9 17 9C17 9 14 15 9 15C4 15 1 9 1 9Z" stroke="currentColor" stroke-width="1.4"/><circle cx="9" cy="9" r="2.5" stroke="currentColor" stroke-width="1.4"/></svg>
                    <svg id="eyeHide" width="18" height="18" viewBox="0 0 18 18" fill="none" style="display:none"><path d="M1 1L17 17M7.5 4.2C8 4.07 8.5 4 9 4C14 4 17 9 17 9C16.4 10.1 15.5 11.3 14.4 12.3M10.6 13.8C10.1 13.93 9.6 14 9 14C4 14 1 9 1 9C1.6 7.9 2.5 6.7 3.6 5.7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
                  </button>
                </div>
              </div>
              <button type="submit" class="lf-btn-primary">Sign in</button>
            </form>
            <p class="lf-signup-prompt">Trouble signing in? Email <a href="mailto:hello@tagioo.com">hello@tagioo.com</a></p>
          </div>

          <!-- Forgot password view -->
          <div id="forgotView" class="lf-forgot-panel" ${resetSent ? "" : "hidden"}>
            <button type="button" id="backBtn" class="lf-back-btn">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M10 3L5 8L10 13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
              Back to sign in
            </button>
            ${resetSent ? `
            <div class="lf-header">
              <h1>Check your inbox</h1>
              <p class="lf-subtitle">If that email is registered, you'll receive a reset link shortly. Check your spam folder too.</p>
            </div>
            <div class="lf-reset-sent-icon">
              <svg width="48" height="48" viewBox="0 0 48 48" fill="none"><circle cx="24" cy="24" r="23" stroke="currentColor" stroke-width="2" stroke-opacity="0.15"/><path d="M8 18L24 28L40 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.4"/><rect x="8" y="14" width="32" height="22" rx="4" stroke="currentColor" stroke-width="2"/><path d="M17 32L21 28M31 32L27 28" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-opacity="0.35"/></svg>
            </div>
            ` : `
            <div class="lf-header">
              <h1>Forgot password?</h1>
              <p class="lf-subtitle">Enter your account email and we'll send you a reset link.</p>
            </div>
            <form method="post" action="/forgot-password" class="lf-form">
              <div class="lf-field">
                <label for="resetEmail">Email address</label>
                <input id="resetEmail" name="email" type="email" autocomplete="email" placeholder="you@yourstore.com" required />
              </div>
              <button type="submit" class="lf-btn-primary">Send reset link</button>
            </form>
            `}
          </div>

        </div>
      </main>
      ${authPreview()}
    </div>
    <!-- site-footer -->

    <script>
      // Toggle password visibility
      const pwInput = document.getElementById("password");
      const pwToggle = document.getElementById("pwToggle");
      const eyeShow = document.getElementById("eyeShow");
      const eyeHide = document.getElementById("eyeHide");
      pwToggle.addEventListener("click", () => {
        const isText = pwInput.type === "text";
        pwInput.type = isText ? "password" : "text";
        eyeShow.style.display = isText ? "" : "none";
        eyeHide.style.display = isText ? "none" : "";
      });

      // Forgot password toggle
      const loginView = document.getElementById("loginView");
      const forgotView = document.getElementById("forgotView");
      ${resetSent ? "loginView.hidden = true;" : ""}
      document.getElementById("forgotBtn").addEventListener("click", () => {
        loginView.hidden = true;
        forgotView.hidden = false;
        document.getElementById("resetEmail")?.focus();
      });
      document.getElementById("backBtn").addEventListener("click", () => {
        forgotView.hidden = true;
        loginView.hidden = false;
      });
    </script>
  </body>
</html>`;
}

// The picture on the sign-in, sign-up, verify and reset pages: today's numbers from
// the dashboard's Home page, drawn in HTML so it stays sharp and whole at any width.
// Same demo store as panel-dashboard.webp. The line is events per hour, 00:00 to 21:00:
// 7 7 9 6 9 1 9 9 5 14 36 21 33 22 49 40 33 27 35 25 33 70 (500 in total).
const AUTH_CHART_LINE = "M0 91.3C3.3 91.3 6.7 91.3 10 91.3C13.3 91.3 16.7 88.8 20 88.8C23.3 88.8 26.7 92.5 30 92.5C33.3 92.5 36.7 88.8 40 88.8C43.3 88.8 46.7 98.8 50 98.8C53.3 98.8 56.7 88.8 60 88.8C63.3 88.8 66.7 88.8 70 88.8C73.3 88.8 76.7 93.8 80 93.8C83.3 93.8 86.7 87.8 90 82.5C93.3 77.2 96.7 55 100 55C103.3 55 106.7 73.8 110 73.8C113.3 73.8 116.7 58.8 120 58.8C123.3 58.8 126.7 72.5 130 72.5C133.3 72.5 136.7 38.8 140 38.8C143.3 38.8 146.7 46.7 150 50C153.3 53.3 156.7 56.1 160 58.8C163.3 61.4 166.7 66.3 170 66.3C173.3 66.3 176.7 56.3 180 56.3C183.3 56.3 186.7 68.8 190 68.8C193.3 68.8 196.7 64.2 200 58.8C203.3 53.3 206.7 12.5 210 12.5";
function authShot({ chart = false } = {}) {
  const tile = (name, value, note, tone = "") => `<div class="pv-tile"><span>${name}</span><b${tone && ` class="${tone}"`}>${value}</b><small>${note}</small></div>`;
  return `<figure class="lb-shot">
          <div class="pv" role="img" aria-label="Tagioo dashboard for a demo store today: 500 events, 56 purchases, 2,564 USD in revenue and an 11.2% conversion rate">
            <div class="pv-head"><b>Home</b><span>Today</span></div>
            <div class="pv-tiles">${tile("Events", "500", "Requests")}${tile("Purchases", "56", "Orders")}${tile("Revenue", "2,564 USD", "Tracked value", "up")}${tile("Conversion", "11.2%", "56 of 500")}</div>
            ${chart ? `<div class="pv-chart"><b>Event activity</b><small>Incoming events over time</small>
              <div class="pv-plot"><i style="top:0">80</i><i style="top:50%">40</i><i style="top:100%">0</i>
                <div class="pv-line"><svg viewBox="0 0 230 100" preserveAspectRatio="none" aria-hidden="true"><path class="fill" d="${AUTH_CHART_LINE}V100H0Z"/><path class="line" d="${AUTH_CHART_LINE}"/></svg><span class="pv-now"></span></div>
              </div>
              <div class="pv-hours"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span></div></div>` : ""}
          </div>
          <figcaption>Dashboard with demo store data</figcaption>
        </figure>`;
}

// Side card on the sign-in and reset pages.
function authPreview() {
  return `<aside class="login-brand">
        <div class="lb-head"><h2>Today's events and purchases in one place</h2><p>See what your store sent, and check that every order arrived.</p></div>
        ${authShot({ chart: true })}
      </aside>`;
}

// What a visitor in Bangladesh pays for the plan they picked, once EPS is open to the
// public. Null for everyone else: they see the USD price.
const offerPeriod = (months) => months > 1 ? `first ${months} months` : "first month";
function signupTakaPrice({ plan = "", billingCycle = "" } = {}, region = "intl") {
  if (region !== "bd" || !bdOfferPublic(config.eps, config.appUrl) || !["Starter", "Pro", "Enterprise"].includes(plan)) return null;
  const cycle = Object.hasOwn(billingCycleConfig, billingCycle) ? billingCycle : "monthly";
  const money = (amount) => `৳${amount.toLocaleString("en-US")}`;
  const unit = cycle === "monthly" ? "a month" : `every ${billingCycleConfig[cycle].months} months`;
  const offer = plan !== BD_OFFER.plan ? 0 : cycle === "monthly" ? BD_OFFER.firstMonth : cycle === "bimonthly" ? BD_OFFER.twoMonths : 0;
  // firstMonth: the offer applies; period names what it pays for.
  return { firstMonth: Boolean(offer), period: offerPeriod(billingCycleConfig[cycle].months), now: money(offer || computeCycleAmount(plan, cycle)), after: `${money(computeCycleAmount(plan, offer ? "monthly" : cycle))} ${offer ? "a month" : unit}`, unit };
}

// Side card on the sign-up and verify pages. The last step has to match where
// POST /verify sends this visitor: checkout for a paid plan, the dashboard otherwise.
function signupStepsAside({ plan = "", storePlatform = "", billingCycle = "" } = {}, current = 1, region = "intl") {
  const taka = signupTakaPrice({ plan, billingCycle }, region);
  const price = Object.hasOwn(paddleUsdMonthly, plan) ? paddleUsdMonthly[plan] : 0;
  const last = storePlatform === "shopify"
    ? ["Connect your Shopify store", "With the Tagioo app, in about 10 minutes."]
    : taka
      ? [`Pay ${taka.now}${taka.firstMonth ? ` for your ${taka.period}` : ""}`, `${taka.firstMonth ? `Then ${taka.after}` : `Your ${plan} plan starts right away`}. Pay with bKash, Upay or card.`]
    : price
      ? [`Pay $${foundingBarEnabled() ? FOUNDING_FIRST_MONTH_USD : price} for your first month`, `Then $${price} a month. Cancel anytime.`]
      : ["Connect your store", "Free for 15,000 events every 30 days."];
  const steps = [["Create your account", "Your name, email and a password."], ["Confirm your email", "We send you a 6-digit code."], last];
  return `<aside class="login-brand">
        <h2>What happens next</h2>
        <ol class="su-steps">${steps.map(([title, note], index) => {
          const step = index + 1;
          const state = step < current ? " su-step--done" : step === current ? " su-step--active" : "";
          return `<li class="su-step${state}"${step === current ? ' aria-current="step"' : ""}><span class="su-step-num">${step}</span><span><b>${title}</b><small>${note}</small></span></li>`;
        }).join("")}</ol>
        <div class="lb-note"><b>Free setup call with ${taka ? "2 months or more" : "any paid plan"}</b><p>We set up tracking with you in 30 minutes and check it with a test order.</p></div>
        <p class="lb-listed">Listed on the Shopify App Store and WordPress.org</p>
        ${authShot()}
      </aside>`;
}

function resetPasswordPage(token = "", error = "") {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=brand-2" />
    <meta name="robots" content="noindex, nofollow" />
    <title>Reset password — Tagioo</title>
    <link rel="preload" href="/assets/fonts/inter-latin-var.woff2?v=1" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="/assets/home.css" />
    <link rel="stylesheet" href="/login.css" />
  </head>
  <body class="login-body">
    <!-- site-header:account -->
    <div class="login-layout">
      <main class="login-form-panel" id="main">
        <div class="login-form-wrap">
          <div class="lf-header">
            <h1>${token ? "Set new password" : "Link expired"}</h1>
            <p class="lf-subtitle">${token ? "Choose a strong password for your Tagioo account." : "This reset link has expired or already been used."}</p>
          </div>
          ${error ? `<div class="lf-error" role="alert">${error}</div>` : ""}
          ${token ? `
          <form method="post" action="/reset-password" class="lf-form">
            <input type="hidden" name="token" value="${token}" />
            <div class="lf-field">
              <label for="password">New password</label>
              <div class="lf-pw-wrap">
                <input id="password" name="password" type="password" autocomplete="new-password" placeholder="At least 8 characters" required minlength="8" />
                <button type="button" class="lf-pw-toggle" id="pwToggle" aria-label="Show password">
                  <svg id="eyeShow" width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M1 9C1 9 4 3 9 3C14 3 17 9 17 9C17 9 14 15 9 15C4 15 1 9 1 9Z" stroke="currentColor" stroke-width="1.4"/><circle cx="9" cy="9" r="2.5" stroke="currentColor" stroke-width="1.4"/></svg>
                  <svg id="eyeHide" width="18" height="18" viewBox="0 0 18 18" fill="none" style="display:none"><path d="M1 1L17 17M7.5 4.2C8 4.07 8.5 4 9 4C14 4 17 9 17 9C16.4 10.1 15.5 11.3 14.4 12.3M10.6 13.8C10.1 13.93 9.6 14 9 14C4 14 1 9 1 9C1.6 7.9 2.5 6.7 3.6 5.7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
                </button>
              </div>
            </div>
            <div class="lf-field">
              <label for="confirm">Confirm new password</label>
              <input id="confirm" name="confirm" type="password" autocomplete="new-password" placeholder="Repeat password" required minlength="8" />
            </div>
            <button type="submit" class="lf-btn-primary">Update password</button>
          </form>
          <script>
            const pwInput = document.getElementById("password");
            const pwToggle = document.getElementById("pwToggle");
            const eyeShow = document.getElementById("eyeShow");
            const eyeHide = document.getElementById("eyeHide");
            pwToggle.addEventListener("click", () => {
              const isText = pwInput.type === "text";
              pwInput.type = isText ? "password" : "text";
              eyeShow.style.display = isText ? "" : "none";
              eyeHide.style.display = isText ? "none" : "";
            });
          </script>
          ` : `
          <a href="/login" class="lf-btn-primary">Request a new link</a>
          `}
        </div>
      </main>
      ${authPreview()}
    </div>
    <!-- site-footer -->
  </body>
</html>`;
}

// Web GTM container for tagioo.com's own funnel pages. Every page a paid visitor can
// land on needs it: a page without the container is invisible to tagioo's own GA4/Meta,
// so its visitors can't be measured or retargeted. Kept in one place because the funnel
// pages are rendered from three separate template functions here plus public/*.html.
const TAGIOO_GTM_ID = "GTM-MCR3FD4W";

// `seed` is pushed to the dataLayer BEFORE gtm.js loads so a tag can read it on the very
// first container load — used by the signup page to hand the browser the same event_id
// the server already sent to Meta CAPI (see the Lead forward in GET /signup).
// Runs before GTM on every tagioo.com page (static marketing pages embed the
// same text; test/us-launch.test.js keeps them in sync):
// - ?internal=1 sets tg_internal (?internal=0 clears it); internal visitors
//   never load GTM, so no GA4/Meta pixel hits. The backend skips its own
//   GA4/CAPI sends for them too (see tagiooVisitorContext).
// - Writes _fbc from ?fbclid= and a first-party _fbp before the pixel loads,
//   so server-side Lead/CompleteRegistration see them even if the pixel is
//   blocked or slow. fbevents.js adopts existing _fbp/_fbc cookies.
// - Mints tg_vid (hashed into Meta external_id) on the first page view.
// - Appends gtm.js after the first frame (rAF + timeout; 1.5s fallback for hidden tabs), so
//   GTM and the pixels it loads don't delay the first paint (Lighthouse LCP 8.8s -> 1.6s).
const TAGIOO_BOOT_SCRIPT = `<!-- Tagioo boot + Google Tag Manager -->
    <script>(function(w,d,L,i){var q=new URLSearchParams(L.search),dm=/(^|\\.)tagioo\\.com$/.test(L.hostname)?';domain=.tagioo.com':'',sc=L.protocol=='https:'?';Secure':'';
    function ck(n){var m=d.cookie.match('(?:^|; )'+n+'=([^;]*)');return m?m[1]:'';}
    function set(n,v,s,h){d.cookie=n+'='+v+';path=/;max-age='+s+';SameSite=Lax'+(h?'':dm)+sc;}
    if(q.get('internal')=='1')set('tg_internal','1',31536000,1);if(q.get('internal')=='0')set('tg_internal','',0,1);
    if(ck('tg_internal')=='1'){w.tagiooInternal=true;return;}
    var t=Date.now(),id=q.get('fbclid');if(id&&ck('_fbc').split('.').slice(3).join('.')!=id)set('_fbc','fb.1.'+t+'.'+id,7776000);
    if(!ck('_fbp'))set('_fbp','fb.1.'+t+'.'+(1e9+Math.floor(Math.random()*9e9)),7776000);
    if(!/^[0-9a-f]{32}$/.test(ck('tg_vid'))&&w.crypto&&crypto.getRandomValues){var a=crypto.getRandomValues(new Uint8Array(16)),v='';for(var k=0;k<16;k++)v+=(a[k]<16?'0':'')+a[k].toString(16);set('tg_vid',v,7776000,1);}
    w.dataLayer=w.dataLayer||[];w.dataLayer.push({'gtm.start':t,event:'gtm.js'});var j=d.createElement('script');j.async=true;
    j.src='https://www.googletagmanager.com/gtm.js?id='+i;var g=0,go=function(){if(!g){g=1;d.head.appendChild(j);}};if(w.requestAnimationFrame)w.requestAnimationFrame(function(){w.setTimeout(go,0);});w.setTimeout(go,1500);
    })(window,document,location,'${TAGIOO_GTM_ID}');</script>
    <!-- End Google Tag Manager -->`;

function gtmHead(seed = "") {
  // Escape "<" so no value interpolated into the seed can close this inline <script>.
  // Callers already JSON-stringify their values; this is the belt-and-braces layer.
  const safeSeed = String(seed).replace(/</g, "\\u003c");
  return `${seed ? `<script>window.dataLayer=window.dataLayer||[];window.dataLayer.push(${safeSeed});</script>
    ` : ""}${withFirstPartyGtm(TAGIOO_BOOT_SCRIPT, config.gtmLoaderBase)}`;
}

function gtmNoscript() {
  return `<!-- Google Tag Manager (noscript) -->
    <noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${TAGIOO_GTM_ID}"
    height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
    <!-- End Google Tag Manager (noscript) -->`;
}

// Render only after verified account creation; refresh cannot replay the consumed signup.
function signupCompletePage(eventId, landing) {
  // tagioo_capi_direct: the server already sent the rich CompleteRegistration
  // to Meta CAPI under this event_id (see sendTagiooSignupToMetaCapi).
  const payload = JSON.stringify({ event: "sign_up", event_id: eventId, plan: "Free", ...(tagiooCapiDirect() ? { tagioo_capi_direct: "1" } : {}) }).replace(/</g, "\\u003c");
  const destination = JSON.stringify(landing).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>Registration complete — Tagioo</title>
<link rel="stylesheet" href="/assets/home.css">
<link rel="stylesheet" href="/login.css">
<script>
window.dataLayer=window.dataLayer||[];
(function(){
  var destination=${destination}, continued=false;
  function proceed(){if(!continued){continued=true;window.location.replace(destination);}}
  var signup=${payload};
  signup.eventCallback=proceed;
  signup.eventTimeout=2000;
  window.dataLayer.push(signup);
  // Clear the flag so it can't persist in GTM's data model onto later events.
  window.dataLayer.push({tagioo_capi_direct:undefined});
  setTimeout(proceed,2500);
})();
</script>
${gtmHead()}
</head><body class="login-body"><main class="login-form-panel login-solo">
<h1>Registration complete</h1><p>Your account is ready. Continuing…</p>
<a href=${JSON.stringify(landing)}>Continue to your account</a>
<noscript><meta http-equiv="refresh" content="0;url=${landing}"></noscript>
</main></body></html>`;
}

function shopifyNoticePage(message) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/svg+xml" href="/favicon.svg?v=brand-2">
<meta name="robots" content="noindex, nofollow"><title>Tagioo for Shopify</title>
<link rel="stylesheet" href="/assets/home.css">
<link rel="stylesheet" href="/login.css">
</head><body class="login-body"><!-- site-header:step --><main class="login-form-panel login-solo" id="main"><div class="login-form-wrap">
<div class="lf-header"><h1>Tagioo for Shopify</h1></div>
<div class="lf-error">${escapeHtml(message)}</div>
<p class="lf-signup-prompt"><a href="/login">Sign in with a password</a></p>
</div></main><!-- site-footer --></body></html>`;
}

// Shown to a signed-in customer who followed the "Sign in" link in the Tagioo
// Shopify app: confirms which workspace becomes Shopify-billed.
function shopifyHandoffPage({ shop = "", workspace = "", error = "" } = {}) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/svg+xml" href="/favicon.svg?v=brand-2">
<meta name="robots" content="noindex, nofollow"><title>Connect your Shopify store — Tagioo</title>
<link rel="stylesheet" href="/assets/home.css">
<link rel="stylesheet" href="/login.css">
</head><body class="login-body"><!-- site-header:step --><main class="login-form-panel login-solo" id="main"><div class="login-form-wrap">
<div class="lf-header"><h1>Connect your Shopify store</h1>
<p class="lf-subtitle">You're signed in to the Tagioo workspace <strong>${escapeHtml(workspace)}</strong>.</p></div>
${error ? `<div class="lf-error">${escapeHtml(error)}</div>` : `<p>Use this workspace with <strong>${escapeHtml(shop)}</strong>? Its plan is then chosen and billed in your Shopify admin. Tagioo won't charge you anywhere else.</p>
<form method="post" action="/shopify/start" class="lf-form"><button type="submit" class="lf-btn-primary">Use this workspace</button></form>`}
<p class="lf-signup-prompt"><a href="/logout">Use a different Tagioo account</a> · <a href="/">Go to dashboard</a></p>
</div></main><!-- site-footer --></body></html>`;
}

function verifyPage({ email = "", error = "", info = "", leadEventId = "", signup = {} } = {}) {
  const changeEmailUrl = Object.hasOwn(paddleUsdMonthly, signup.plan || "") ? `/signup?plan=${signup.plan}&amp;cycle=${encodeURIComponent(signup.billingCycle || "monthly")}${signup.storePlatform === "woocommerce" ? "&amp;platform=woocommerce" : ""}` : "/signup";
  const masked = email.replace(/^(.)(.*)(.@.*)$/, (_, a, b, c) => a + "*".repeat(Math.max(b.length, 1)) + c);
  return `<!doctype html>
<html lang="en"${signup.storePlatform === "woocommerce" ? ' data-mode="woocommerce"' : ""}>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=brand-2" />
    <meta name="robots" content="noindex, nofollow" />
    <title>Verify your email — Tagioo</title>
    <link rel="preload" href="/assets/fonts/inter-latin-var.woff2?v=1" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="/assets/home.css" />
    <link rel="stylesheet" href="/login.css" />
    ${gtmHead(leadEventId ? `{event:'generate_lead',event_id:${JSON.stringify(leadEventId)}${tagiooCapiDirect() ? ",tagioo_capi_direct:'1'" : ""}},{event_id:undefined,tagioo_capi_direct:undefined}` : "")}
  </head>
  <body class="login-body">
    ${gtmNoscript()}
    <!-- site-header:step -->
    <div class="login-layout">
      <main class="login-form-panel su-form-panel" id="main">
        <div class="login-form-wrap su-form-wrap">
          <div class="lf-header">
            <h1>Confirm your email</h1>
            <p class="lf-subtitle">Enter the 6-digit code we sent to <strong>${escapeHtml(masked)}</strong>.</p>
          </div>
          ${error ? `<div class="lf-error" role="alert">${escapeHtml(error)}</div>` : ""}
          ${info ? `<div class="lf-success" role="status">${escapeHtml(info)}</div>` : ""}

          <form method="post" action="/verify" class="lf-form" id="verifyForm">
            <div class="lf-field">
              <label for="vCode">Verification code</label>
              <input id="vCode" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="000000" class="lf-code" required autofocus />
            </div>
            <button type="submit" class="lf-btn-primary">Confirm and continue</button>
          </form>

          <form method="post" action="/verify/resend" class="lf-after">
            <p class="lf-subtitle">Didn't get it? <button type="submit" class="lf-forgot-link">Resend code</button> · <a href="${changeEmailUrl}" class="su-signin-link">Change email</a></p>
          </form>
          <div class="lf-note" role="note">
            <strong>Can't find the email?</strong> Check your Spam or Junk folder. If it's there, open it and choose <strong>Report not spam</strong> or <strong>Not junk</strong>. This helps future Tagioo emails reach your inbox.
          </div>
        </div>
      </main>
      ${signupStepsAside(signup, 2, signup.country === "BD" ? "bd" : "intl")}
    </div>
    <!-- site-footer -->
  </body>
</html>`;
}

// Standalone payment step shown after email verification for paid-plan signups.
// The customer sends money via bKash/Nagad, then submits the transaction ID here.
// A transaction ID is REQUIRED to reach the dashboard (POST /checkout gates entry);
// owner confirmation later flips the plan to active and emails the customer.
function checkoutPage({ instructions, error = "", values = {}, paddle = {} } = {}) {
  const money = (n) => `৳${Number(n || 0).toLocaleString()}`;
  const cycle = billingCycleConfig[instructions.billingCycle] || billingCycleConfig.monthly;
  const cycleLabel = cycle.months === 1 ? "per month" : `every ${cycle.months} months`;
  // Founding offer: Paddle discount pre-applied, so the first billed month is $3.
  const founding = paddle.enabled && paddle.foundingDiscountId ? Number(paddle.foundingFirstMonthUsd || 3) : 0;
  const afterTrial = founding
    ? `$${founding} for your first month, then $${paddle.usdAmount}/month`
    : `$${paddle.usdAmount}/month`;
  const numberRow = (label, num) => num
    ? `<div class="co-number"><div class="co-number-info"><span>${label}</span><strong>${escapeHtml(num)}</strong></div><button type="button" class="co-copy" data-copy="${escapeHtml(num)}">Copy</button></div>`
    : "";
  const numbers = [numberRow("bKash", instructions.bkashNumber), numberRow("Nagad", instructions.nagadNumber)].join("");
  const methodChecked = (m) => values.method === m ? " checked" : "";
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=brand-2" />
    <meta name="robots" content="noindex, nofollow" />
    <title>Complete payment — Tagioo</title>
    <link rel="preload" href="/assets/fonts/inter-latin-var.woff2?v=1" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="/assets/home.css" />
    <link rel="stylesheet" href="/login.css" />
    ${gtmHead()}
  </head>
  <body class="login-body">
    ${gtmNoscript()}
    <!-- site-header:step -->
    <div class="login-layout">
      <main class="login-form-panel su-form-panel" id="main">
        <div class="login-form-wrap su-form-wrap">
          <div class="lf-header">
            <h1>${paddle.trialDays ? "Start your free trial" : "Complete your payment"}</h1>
            <p class="lf-subtitle">${paddle.trialDays ? "Try" : "Pay to activate your"} <strong>${escapeHtml(instructions.plan)}</strong> ${paddle.trialDays ? (founding ? `free for 3 days, then $${founding} for your first month.` : "free for 3 days.") : "plan."}</p>
          </div>
          ${error ? `<div class="lf-error" role="alert">${escapeHtml(error)}</div>` : ""}

          <div class="co-summary">
            <div class="co-plan">
              <strong>${escapeHtml(instructions.plan)}</strong>
              <span class="co-amount">${founding ? `$${founding}` : paddle.enabled ? `$${paddle.usdAmount}` : money(instructions.amount)}<small>${founding ? `first month, then $${paddle.usdAmount}/mo` : paddle.enabled ? "per month" : instructions.monthlyAfter ? `${offerPeriod(instructions.offerMonths)}, then ${money(instructions.monthlyAfter)}/mo` : cycleLabel}</small></span>
            </div>
            ${founding ? `<p class="co-invoice"><strong>Founding offer applied</strong> · $${founding} first month + free setup</p>` : ""}
            ${instructions.monthlyAfter ? `<p class="co-invoice"><strong>Founding offer applied</strong> · ${money(instructions.amount)} ${offerPeriod(instructions.offerMonths)}${instructions.offerMonths > 1 ? " + free setup" : ""}</p>` : ""}
            <p class="co-invoice">Invoice ${escapeHtml(instructions.invoiceNo)}</p>
          </div>

          ${paddle.enabled ? `
          ${paddle.env === "sandbox" ? `<p class="lf-notice" role="status">Paddle sandbox test mode. No real payment will be collected. Use test card details only.</p>` : ""}
          <button type="button" id="coPayCard" class="co-card-btn">${paddle.trialDays ? "Start 3-day free trial" : founding ? `Pay $${founding} for your first month` : `Pay with card — $${paddle.usdAmount}/mo`}</button>
          <p id="coActivationStatus" role="status" aria-live="polite" hidden></p>
          <p class="co-card-note">${paddle.trialDays ? `Nothing charged today. After 3 days: ${afterTrial} plus applicable taxes, charged automatically. Cancel before the trial ends through Manage subscription in Billing to avoid charges.` : founding ? `Charged today: $${founding} plus applicable taxes. From next month: $${paddle.usdAmount}/month, renewing automatically until you cancel in Billing. Billed in USD via Paddle.` : "Visa, Mastercard, and more — billed in USD via Paddle. Applicable taxes are added at checkout."}</p>
          ` : ""}
          ${instructions.eps ? `
          ${instructions.epsTest ? `<p class="lf-notice" role="status">EPS test mode. No real payment will be collected.</p>` : ""}
          <form method="post" action="/checkout/eps" class="lf-form" id="epsCheckoutForm">
            <button type="submit" class="lf-btn-primary">Pay ${money(instructions.amount)}</button>
          </form>
          <p class="co-card-note">bKash, Upay or card, on the secure EPS page. No automatic charges: we remind you before it is time to renew.</p>
          ` : !paddle.enabled || paddle.localPaymentEnabled ? `
          ${paddle.enabled ? `<details id="coLocalPayment"${error ? " open" : ""}><summary>Or pay with bKash / Nagad — ${money(instructions.amount)} ${cycleLabel} (BDT)</summary><p class="co-card-note">Local payment requires owner confirmation. Choose one payment method only.</p>` : ""}

          ${numbers ? `<div class="co-numbers">${numbers}</div>` : ""}

          <ol class="co-steps">
            <li>Open bKash or Nagad and choose <strong>Send Money</strong>.</li>
            <li>Send <strong>${money(instructions.amount)}</strong> to the number above.</li>
            <li>Enter the <strong>Transaction ID</strong> and your sending number below.</li>
          </ol>

          <form method="post" action="/checkout" class="lf-form" id="checkoutForm">
            <div class="co-methods">
              <label><input type="radio" name="method" value="bkash"${methodChecked("bkash") || (!values.method ? " checked" : "")} /><span>bKash</span></label>
              <label><input type="radio" name="method" value="nagad"${methodChecked("nagad")} /><span>Nagad</span></label>
            </div>
            <div class="lf-field">
              <label for="coTxn">Transaction ID</label>
              <input id="coTxn" name="txnId" type="text" placeholder="e.g. 9GH4K2LM7" value="${escapeHtml(values.txnId || "")}" required${paddle.enabled ? "" : " autofocus"} />
            </div>
            <div class="lf-field">
              <label for="coSender">Your bKash / Nagad number</label>
              <input id="coSender" name="senderNumber" type="text" inputmode="numeric" placeholder="01XXXXXXXXX" value="${escapeHtml(values.senderNumber || "")}" required />
            </div>
            <button type="submit" class="lf-btn-primary">Submit payment &amp; continue</button>
          </form>
          <p class="lf-subtitle lf-after">${instructions.ownerWhatsApp ? `Trouble paying? <a class="su-signin-link" href="https://wa.me/${escapeHtml(instructions.ownerWhatsApp.replace(/[^0-9]/g, ""))}" target="_blank" rel="noopener">Message us on WhatsApp →</a>` : ""}</p>
          ${paddle.enabled ? "</details>" : ""}
          ` : ""}
          <form method="post" action="/checkout/skip" class="co-skip" id="coSkipCheckout">
            <button type="submit">Not now — continue on the Free plan</button>
            <small>Your paid plan starts only after checkout is confirmed.</small>
          </form>
        </div>
      </main>
      <aside class="login-brand co-side">
        <h2>One last step</h2>
        <p>${paddle.trialDays ? `Start your 3-day free trial with a payment method. After 3 days your subscription starts at ${afterTrial}, unless you cancel.` : founding ? `Founding offer: pay $${founding} for your first month, then $${paddle.usdAmount}/month. Cancel anytime.` : paddle.enabled ? "Pay by card — Visa, Mastercard, and more. We activate your plan after payment confirmation." : instructions.eps ? "Pay with bKash, Upay or a card. Your plan starts as soon as the payment is confirmed." : "Send the amount via bKash or Nagad, then enter your transaction ID. We verify it and activate your plan — usually within a few hours."}</p>
        <ol class="su-steps">
          <li class="su-step su-step--done"><span class="su-step-num">1</span><b>Create your account</b></li>
          <li class="su-step su-step--done"><span class="su-step-num">2</span><b>Confirm your email</b></li>
          <li class="su-step su-step--active" aria-current="step"><span class="su-step-num">3</span><b>Complete payment</b></li>
        </ol>
        <div class="lb-note"><b>Free setup call with ${instructions.eps ? "2 months or more" : "any paid plan"}</b><p>We set up tracking with you in 30 minutes and check it with a test order.</p></div>
      </aside>
    </div>
    <!-- site-footer -->
    <script>
      document.querySelectorAll("[data-copy]").forEach((btn) => {
        btn.addEventListener("click", () => {
          navigator.clipboard?.writeText(btn.dataset.copy).then(() => {
            const t = btn.textContent; btn.textContent = "Copied"; setTimeout(() => { btn.textContent = t; }, 1500);
          }).catch(() => {});
        });
      });
    </script>
    ${paddle.enabled ? `
    <script src="https://cdn.paddle.com/paddle/v2/paddle.js"></script>
    <script>
      (function () {
        var btn = document.getElementById("coPayCard");
        var status = document.getElementById("coActivationStatus");
        var receiptKey = "tagioo-paddle-paid:" + ${JSON.stringify(paddle.invoiceNo)};
        var checking = false, refused = false;
        function reportProblem(kind, event) {
          var paid = event && event.data && event.data.payment && event.data.payment.method_details;
          fetch("/api/public/founding/payment-problem", { method: "POST", credentials: "same-origin", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: kind, method: paid && paid.type || "" }) }).catch(function () {});
        }
        // Browser GTM owns GA4 for these Paddle steps; backend Meta CAPI reuses the
        // same event IDs. Purchase is never pushed here: only a paid charge,
        // confirmed by signed webhook, sends it from the backend.
        var plan = ${JSON.stringify(paddle.planName || instructions.plan || "")};
        var price = Number(${JSON.stringify(paddle.usdAmount || 0)});
        var orderRef = ${JSON.stringify(paddle.invoiceNo || paddle.tenantId || "")};
        window.dataLayer = window.dataLayer || [];
        function pushStep(name, eventId, value, done) {
          var key = "tagioo-dl:" + eventId;
          var sent = false;
          try { sent = Boolean(sessionStorage.getItem(key)); sessionStorage.setItem(key, "1"); } catch (_) {}
          if (sent) { if (done) done(); return; }
          var payload = { event: name, event_id: eventId, plan: plan, ecommerce: { currency: "USD", value: value, items: [{ item_id: plan, item_name: "Tagioo " + plan, price: value, quantity: 1 }] } };
          if (done) {
            var finished = false;
            var finish = function () { if (!finished) { finished = true; done(); } };
            payload.eventCallback = finish;
            payload.eventTimeout = 2000;
            setTimeout(finish, 2500);
          }
          // Backend Meta CAPI already sent StartTrial/InitiateCheckout under this
          // event_id; the flag lets the sGTM Meta tag skip its thinner copy.
          if (name !== "add_payment_info" && ${tagiooCapiDirect() ? "true" : "false"}) payload.tagioo_capi_direct = "1";
          window.dataLayer.push({ ecommerce: null });
          window.dataLayer.push(payload);
          window.dataLayer.push({ tagioo_capi_direct: undefined });
        }
        function awaitActivation() {
          if (checking) return;
          checking = true;
          var skipCheckout = document.getElementById("coSkipCheckout");
          if (skipCheckout) skipCheckout.hidden = true;
          btn.disabled = true;
          var localPayment = document.getElementById("coLocalPayment");
          if (localPayment) localPayment.hidden = true;
          status.hidden = false;
          status.textContent = "Checkout completed — activating your plan. Please do not pay again.";
          var started = Date.now();
          async function poll() {
            try {
              var response = await fetch("/api/customer/payment-status", { credentials: "same-origin", signal: AbortSignal.timeout(30000) });
              if (response.status === 401) { window.location.href = "/login"; return; }
              if (!response.ok) throw new Error("Status unavailable");
              var result = await response.json();
              if (result.active) {
                sessionStorage.removeItem(receiptKey);
                // Trial start is confirmed only by the signed subscription.trialing webhook.
                if (result.trial && result.trialEventId) {
                  pushStep("start_trial", result.trialEventId, 0, function () { window.location.href = "/"; });
                } else {
                  window.location.href = "/";
                }
                return;
              }
            } catch (_) {}
            // Banks can take up to 10 minutes to confirm a UPI payment, so keep looking.
            var waited = Date.now() - started;
            if (waited > 900000) {
              status.textContent = "Checkout completed. Activation is taking longer than expected. Do not pay again. Refresh to check again or contact Tagioo support.";
              return;
            }
            if (waited > 60000) status.textContent = "Checkout completed. Your bank is still confirming the payment. This can take up to 10 minutes. Do not pay again.";
            setTimeout(poll, waited > 60000 ? 10000 : 3000);
          }
          poll();
        }
        if (${JSON.stringify(paddle.env)} === "sandbox" && Paddle.Environment) Paddle.Environment.set("sandbox");
        Paddle.Initialize({
          token: ${JSON.stringify(paddle.clientToken)},
          eventCallback: function (event) {
            if (event.name === "checkout.loaded") pushStep("begin_checkout", "initiate_checkout_" + orderRef, price);
            if (event.name === "checkout.payment.initiated") pushStep("add_payment_info", "add_payment_info_" + orderRef, price);
            if (event.name === "checkout.payment.failed") { refused = true; reportProblem("failed", event); }
            if (event.name === "checkout.closed" && !checking) {
              reportProblem("closed");
              if (refused) {
                status.hidden = false;
                status.textContent = rupees ? "Your payment didn't go through, and you were not charged. Your bank refused it. Try UPI, or another card." : "Your payment didn't go through, and you were not charged. Your bank or PayPal refused it. Try a Visa or Mastercard, or another card.";
              }
            }
            if (event.name === "checkout.completed") {
              try { sessionStorage.setItem(receiptKey, "1"); } catch (_) {}
              awaitActivation();
            }
          }
        });
        try { if (sessionStorage.getItem(receiptKey)) awaitActivation(); } catch (_) {}
        if (btn) {
          btn.addEventListener("click", function () {
            Paddle.Checkout.open({
              items: [{ priceId: ${JSON.stringify(paddle.priceId)}, quantity: 1 }],
              ${paddle.foundingDiscountId ? `discountId: ${JSON.stringify(paddle.foundingDiscountId)},
              settings: { allowDiscountRemoval: false },` : ""}
              customData: {
                tenantId: ${JSON.stringify(paddle.tenantId)},
                planName: ${JSON.stringify(paddle.planName)},
                invoiceNo: ${JSON.stringify(paddle.invoiceNo)}
              }
            });
          });
        }
        // In India Paddle charges rupees, so this page says rupees too.
        var rupees = false;
        Promise.resolve().then(function () {
          var items = [{ priceId: ${JSON.stringify(paddle.priceId)}, quantity: 1 }];
          var ask = function (request) { return Paddle.PricePreview(request).then(function (result) { return result.data; }); };
          return Promise.all([ask({ items: items })${paddle.foundingDiscountId ? `, ask({ items: items, discountId: ${JSON.stringify(paddle.foundingDiscountId)} })` : ""}]).then(function (data) {
            if (data[0].currencyCode !== "INR" || (data[1] && data[1].currencyCode !== "INR")) return;
            // ₹298.99 is shown as ₹299: the percentage discount can't hit the whole rupee.
            var total = function (preview) {
              var text = preview.details.lineItems[0].formattedTotals.total, amount = Number(text.replace(/[^\\d.]/g, "")), whole = Math.ceil(amount);
              return whole - amount < 0.1 ? "₹" + whole.toLocaleString("en-IN") : text;
            };
            var prices = {};
            prices[price] = total(data[0]);
            if (data[1]) prices[${JSON.stringify(founding)}] = total(data[1]);
            rupees = true;
            var walker = document.createTreeWalker(document.querySelector(".login-layout"), NodeFilter.SHOW_TEXT), node;
            while ((node = walker.nextNode())) {
              var text = node.nodeValue.replace(/\\$(\\d+)(?!,?\\d)/g, function (all, usd) { return prices[usd] || all; })
                .replace("plus applicable taxes", "with GST").replace("billed in USD", "billed in rupees").replace("Billed in USD", "Billed in rupees")
                .replace("Applicable taxes are added at checkout.", "GST is included.");
              if (text !== node.nodeValue) node.nodeValue = text;
            }
          });
        }).catch(function () {}); // the dollar price stays, and paying still works
      })();
    </script>
    ` : ""}
  </body>
</html>`;
}

// Page behind Paddle's payment links (/checkout?_ptxn=...). Paddle.js reads the
// transaction from the address and opens the payment window by itself.
function paymentLinkPage(whatsapp) {
  const help = whatsapp
    ? `<a class="su-signin-link" href="${escapeHtml(whatsapp)}" target="_blank" rel="noopener">Message Sif on WhatsApp</a>`
    : `<a class="su-signin-link" href="mailto:hello@tagioo.com">Email hello@tagioo.com</a>`;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=brand-2" />
    <meta name="robots" content="noindex, nofollow" />
    <title>Finish your payment — Tagioo</title>
    <link rel="stylesheet" href="/assets/home.css" />
    <link rel="stylesheet" href="/login.css" />
  </head>
  <body class="login-body">
    <!-- site-header:step -->
    <div class="login-layout">
      <main class="login-form-panel su-form-panel" id="main">
        <div class="login-form-wrap su-form-wrap">
          <div class="lf-header">
            <h1 id="plTitle">Finish your payment</h1>
            <p class="lf-subtitle" id="plText" role="status" aria-live="polite">The secure payment window is opening.</p>
          </div>
          <button type="button" class="co-card-btn" id="plOpen" hidden>Open the payment window</button>
          <a class="co-card-btn" id="plSignIn" href="/login" hidden>Sign in to Tagioo</a>
          <p class="lf-subtitle lf-after">Need help? ${help}</p>
        </div>
      </main>
    </div>
    <!-- site-footer -->
    <script src="https://cdn.paddle.com/paddle/v2/paddle.js"></script>
    <script>
      (function () {
        var $ = function (id) { return document.getElementById(id); };
        var done = false, refused = false;
        function show(title, text, retry) { $("plTitle").textContent = title; $("plText").textContent = text; $("plOpen").hidden = !retry; }
        $("plOpen").addEventListener("click", function () { window.location.reload(); });
        if (!window.Paddle) { show("Finish your payment", "The payment window didn't load. An ad blocker may be stopping it. Turn it off for this page and try again.", true); return; }
        if (${JSON.stringify(config.paddleEnv)} === "sandbox" && Paddle.Environment) Paddle.Environment.set("sandbox");
        Paddle.Initialize({
          token: ${JSON.stringify(config.paddleClientToken)},
          eventCallback: function (event) {
            if (!event || done) return;
            if (event.name === "checkout.loaded") show("Finish your payment", "Pay in the secure window. Your account is already saved.", false);
            if (event.name === "checkout.payment.failed") refused = true;
            if (event.name === "checkout.completed") {
              done = true;
              show("Thank you. It's done.", "You can sign in now. A new plan can take a minute to turn on. Please don't pay again.", false);
              $("plSignIn").hidden = false;
              setTimeout(function () { try { Paddle.Checkout.close(); } catch (_) {} }, 1500);
            }
            if (event.name === "checkout.closed") {
              if (refused) show("Your payment didn't go through", "You were not charged. Your bank or PayPal refused it. Try a Visa or Mastercard, or another card.", true);
              else show("Finish your payment", "You closed the payment window. You can open it again any time.", true);
            }
            if (event.name === "checkout.error") show("This payment link doesn't work any more", "It may be paid already, or too old. Sign in to see your plan, or message us.", false), $("plSignIn").hidden = false;
          }
        });
      })();
    </script>
  </body>
</html>`;
}

// Where EPS sends the customer back. "paid" is shown only after EPS's own status
// API confirmed it; "checking" reloads itself while EPS has no final answer.
// bookingUrl is set for the Bangladesh offer: that customer came from the Bangla page.
// withSetup: two months were paid together, so the setup call is included.
function epsReturnPage(state, refreshUrl = "", bookingUrl = "", withSetup = false) {
  const page = (bookingUrl ? {
    paid: { title: "পেমেন্ট পেয়েছি। আপনাকে স্বাগতম!", text: `আপনার Starter প্ল্যান চালু হয়ে গেছে। ${withSetup ? "এবার কলের সময় বেছে নিন, আমরা সেটআপ করে দেব।" : "এবার গাইড দেখে ধাপে ধাপে সেটআপ করুন। আটকে গেলে WhatsApp-এ জানান।"}`, action: withSetup ? "নিজে সেটআপ করব" : "সেটআপ শুরু করুন", href: "/#setupAssistant" },
    checking: { title: "পেমেন্ট চেক করছি", text: "কয়েক সেকেন্ড অপেক্ষা করুন। আবার পেমেন্ট করবেন না।", action: "" },
    slow: { title: "পেমেন্ট এখনো কনফার্ম হয়নি", text: "EPS থেকে এখনো কনফার্ম আসেনি। আবার পেমেন্ট করবেন না। টাকা দিয়ে থাকলে প্ল্যান নিজে থেকেই চালু হবে, আর আপনি ইমেইল পাবেন।", action: "ড্যাশবোর্ড খুলুন" },
    review: { title: "আপনার টাকা পেয়েছি", text: "প্ল্যান চালু করার আগে আমরা একটা জিনিস চেক করছি। আবার পেমেন্ট করবেন না। হয়ে গেলে ইমেইল পাবেন।", action: "ড্যাশবোর্ড খুলুন" },
    failed: { title: "পেমেন্ট হয়নি", text: "আমরা এখনো কোনো টাকা পাইনি। আপনার টাকা কেটে থাকলে আবার পেমেন্ট করবেন না। EPS কনফার্ম করলে প্ল্যান নিজে থেকেই চালু হবে।", action: "আবার চেষ্টা করুন", href: "/foundingbd#claim-form" }
  } : {
    paid: { title: "Payment received", text: "Thank you. Your payment is confirmed and your account is updated.", action: "Open my dashboard" },
    checking: { title: "Checking your payment", text: "This usually takes a few seconds. Please do not pay again.", action: "" },
    slow: { title: "Still checking your payment", text: "EPS has not confirmed it yet. Please do not pay again. If you paid, your account updates by itself and we email you.", action: "Open my dashboard" },
    review: { title: "We received your payment", text: "We need to check one detail before we apply it. Please do not pay again. We will email you.", action: "Open my dashboard" },
    failed: { title: "Payment not completed", text: "We have no completed payment for this order. If money left your account, do not pay again: it is applied by itself when EPS confirms it.", action: "Back to payment" }
  })[state];
  return `<!doctype html>
<html lang="${bookingUrl ? "bn" : "en"}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=brand-2" />
    <meta name="robots" content="noindex, nofollow" />
    ${refreshUrl ? `<meta http-equiv="refresh" content="4;url=${escapeHtml(refreshUrl)}" />` : ""}
    <title>${page.title} — Tagioo</title>
    <link rel="preload" href="/assets/fonts/inter-latin-var.woff2?v=1" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="/assets/home.css" />
    <link rel="stylesheet" href="/login.css" />${bookingUrl ? `
    <link rel="stylesheet" href="/assets/founding-bd.css?v=14" />` : ""}
  </head>
  <body class="login-body">
    <!-- site-header:step -->
    <div class="login-layout" style="grid-template-columns:minmax(0,600px);justify-content:center;min-height:0;padding-block:40px">
      <main class="login-form-panel su-form-panel" id="main">
        <div class="login-form-wrap su-form-wrap">
          <div class="lf-header" role="status">
            <h1>${page.title}</h1>
            <p class="lf-subtitle">${page.text}</p>
          </div>
          ${withSetup && state === "paid" ? `<a class="lf-btn-primary" href="${escapeHtml(bookingUrl)}">ফ্রি সেটআপ কল বুক করুন</a>
          <p class="lf-subtitle" style="margin-top:18px;text-align:center"><a href="${page.href}">${page.action}</a></p>`
            : page.action ? `<a class="lf-btn-primary" href="${page.href || "/#billing"}">${page.action}</a>` : ""}
        </div>
      </main>
    </div>
    <!-- site-footer -->
  </body>
</html>`;
}

function signupPage(error = "", values = {}, region = "intl") {
  const storePlatform = values.shopifyShop ? "shopify" : String(values.storePlatform || "");
  const price = Object.hasOwn(paddleUsdMonthly, values.plan || "") && storePlatform !== "shopify" ? paddleUsdMonthly[values.plan] : 0;
  const founding = foundingBarEnabled();
  const taka = price ? signupTakaPrice(values, region) : null;
  const eyeSvg = (id) => `
    <svg id="${id}Show" width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M1 9C1 9 4 3 9 3C14 3 17 9 17 9C17 9 14 15 9 15C4 15 1 9 1 9Z" stroke="currentColor" stroke-width="1.4"/><circle cx="9" cy="9" r="2.5" stroke="currentColor" stroke-width="1.4"/></svg>
    <svg id="${id}Hide" width="18" height="18" viewBox="0 0 18 18" fill="none" style="display:none"><path d="M1 1L17 17M7.5 4.2C8 4.07 8.5 4 9 4C14 4 17 9 17 9C16.4 10.1 15.5 11.3 14.4 12.3M10.6 13.8C10.1 13.93 9.6 14 9 14C4 14 1 9 1 9C1.6 7.9 2.5 6.7 3.6 5.7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`;
  return `<!doctype html>
<html lang="en"${storePlatform === "woocommerce" ? ' data-mode="woocommerce"' : ""}>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=brand-2" />
    <meta name="robots" content="noindex, nofollow" />
    <title>Create account — Tagioo</title>
    <link rel="preload" href="/assets/fonts/inter-latin-var.woff2?v=1" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="/assets/home.css" />
    <link rel="stylesheet" href="/login.css" />
    ${gtmHead()}
  </head>
  <body class="login-body">
    ${gtmNoscript()}
    <!-- site-header:${price || storePlatform ? "signup-chosen" : "signup"} -->
    <div class="login-layout">

      <!-- ── Form panel ── -->
      <main class="login-form-panel su-form-panel" id="main">
        <div class="login-form-wrap su-form-wrap">

          <div class="lf-header">
            <h1>Create your account</h1>
            <p class="lf-subtitle">Already have one? <a href="/login">Sign in</a></p>
          </div>

          ${error ? `<div class="lf-error" role="alert">${escapeHtml(error)}</div>` : ""}

          <form method="post" action="/signup" class="lf-form" id="signupForm">
            <input type="hidden" name="plan" value="${escapeHtml(values.plan || "")}" />
            <input type="hidden" name="billingCycle" value="${escapeHtml(values.billingCycle || "")}" />
            ${values.shopifyShop || storePlatform === "woocommerce" ? `<input type="hidden" name="storePlatform" value="${storePlatform}" />` : ""}
            ${storePlatform === "shopify" ? `<div class="lf-plan-note">${values.shopifyShop ? `<strong>${escapeHtml(values.shopifyShop)}</strong>` : "<strong>Shopify store</strong>"}<p>You start on the Free plan, so no card is needed here. You choose and pay for a plan in your Shopify admin${founding ? `, where the $${FOUNDING_FIRST_MONTH_USD} first month also applies` : ""}.</p></div>` : ""}
            ${price ? `<div class="lf-plan-note"><strong>${escapeHtml(values.plan)} plan</strong><a href="/pricing">Change</a><p>${taka ? `${taka.firstMonth ? `${taka.now} for your ${taka.period}, then ${taka.after}` : `${taka.now} ${taka.unit}`}. You pay with bKash, Upay or card after you confirm your email.` : `${founding ? `$${FOUNDING_FIRST_MONTH_USD} for your first month, then $${price} a month` : `$${price} a month`}, plus any taxes. You pay by card after you confirm your email.`}</p>${region === "bd" && !taka ? "<p>You can also pay the monthly price in taka with bKash or Nagad.</p>" : ""}</div>` : ""}

            <div class="lf-field">
              <label for="suFullName">First name</label>
              <input id="suFullName" name="fullName" type="text" autocomplete="given-name" value="${escapeHtml(values.fullName || "")}" required />
            </div>

            <div class="lf-field">
              <label for="suEmail">Email address</label>
              <input id="suEmail" name="email" type="email" autocomplete="email" placeholder="you@yourstore.com" value="${escapeHtml(values.email || values.username || "")}" required />
            </div>

            <div class="lf-field">
              <label for="suPw">Password</label>
              <div class="lf-pw-wrap">
                <input id="suPw" name="password" type="password" autocomplete="new-password" placeholder="At least 8 characters" required minlength="8" />
                <button type="button" class="lf-pw-toggle" id="pw1Toggle" aria-label="Show password">${eyeSvg("eye1")}</button>
              </div>
            </div>

            <div class="lf-field">
              <label for="suPwConfirm">Confirm password</label>
              <div class="lf-pw-wrap">
                <input id="suPwConfirm" name="confirmPassword" type="password" autocomplete="new-password" required minlength="8" />
                <button type="button" class="lf-pw-toggle" id="pw2Toggle" aria-label="Show password">${eyeSvg("eye2")}</button>
              </div>
            </div>

            <button type="submit" class="lf-btn-primary" id="suSubmit">
              Create account
            </button>
          </form>
        </div>
      </main>
      ${signupStepsAside({ plan: values.plan, storePlatform, billingCycle: values.billingCycle }, 1, region)}
    </div>
    <!-- site-footer -->

    <script>
      function setupPwToggle(inputId, toggleId, showId, hideId) {
        const input = document.getElementById(inputId);
        const btn = document.getElementById(toggleId);
        const show = document.getElementById(showId);
        const hide = document.getElementById(hideId);
        btn.addEventListener("click", () => {
          const isText = input.type === "text";
          input.type = isText ? "password" : "text";
          show.style.display = isText ? "" : "none";
          hide.style.display = isText ? "none" : "";
        });
      }
      setupPwToggle("suPw", "pw1Toggle", "eye1Show", "eye1Hide");
      setupPwToggle("suPwConfirm", "pw2Toggle", "eye2Show", "eye2Hide");

      document.getElementById("signupForm").addEventListener("submit", () => {
        const btn = document.getElementById("suSubmit");
        btn.textContent = "Creating account…";
        btn.disabled = true;
      });
    </script>
  </body>
</html>`;
}

function command(commandName, args, options = {}) {
  return new Promise((resolve) => {
    execFile(
      commandName,
      args,
      {
        timeout: options.timeout || 5000,
        maxBuffer: options.maxBuffer || 1024 * 1024
      },
      (error, stdout, stderr) => {
        if (error) {
          resolve({
            ok: false,
            stdout: stdout.trim(),
            stderr: stderr.trim(),
            error: error.message
          });
          return;
        }

        resolve({ ok: true, stdout: stdout.trim(), stderr: stderr.trim() });
      }
    );
  });
}

function runWithInput(commandName, args, input, timeout = 5000) {
  return new Promise((resolve) => {
    const child = spawn(commandName, args, { stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const timer = setTimeout(() => {
      settled = true;
      child.kill("SIGTERM");
      resolve({ ok: false, stdout, stderr, error: "Command timed out" });
    }, timeout);

    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("close", (code) => {
      if (settled) return;
      clearTimeout(timer);
      resolve({
        ok: code === 0,
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        error: code === 0 ? "" : `${commandName} exited with code ${code}`
      });
    });

    child.stdin.end(input);
  });
}

function systemCommand(commandName, args, options = {}) {
  return config.autoLaunchUseSudo
    ? command("sudo", [commandName, ...args], options)
    : command(commandName, args, options);
}

async function dockerComposeCommand(args, options = {}) {
  const pluginCheck = await systemCommand("docker", ["compose", "version"], { timeout: 3000, maxBuffer: 20000 });
  if (pluginCheck.ok) {
    return systemCommand("docker", ["compose", ...args], options);
  }

  const classicCheck = await systemCommand("docker-compose", ["version"], { timeout: 3000, maxBuffer: 20000 });
  if (classicCheck.ok) {
    return systemCommand("docker-compose", args, options);
  }

  return {
    ok: false,
    stdout: "",
    stderr: [pluginCheck.stderr, classicCheck.stderr].filter(Boolean).join("\n"),
    error: "Neither `docker compose` nor `docker-compose` is available to the app user."
  };
}

// Only containers matching this pattern can be controlled from the panel, so a
// crafted request can never act on a non-sGTM container (e.g. the host's own db).
const SGTM_CONTAINER_RE = /^sgtm-[a-z0-9][a-z0-9-]*$/;

async function dockerContainerExists(containerName) {
  const exists = await systemCommand("docker", ["inspect", "--format", "{{.Name}}", containerName], { timeout: 8000, maxBuffer: 200000 });
  return exists.ok;
}

// Restart / stop / start an sGTM container. Owner-gated at the route; this layer
// re-validates the name and existence so it is safe regardless of caller. A
// deliberate stop also disables Docker auto-restart; start/restart restores it.
// The host watchdog uses that durable policy to distinguish billing suspension
// from a crash and must never resurrect an intentionally stopped container.
async function controlContainerLifecycle(containerName, action) {
  if (!SGTM_CONTAINER_RE.test(containerName)) {
    return { ok: false, status: 400, error: "Only sgtm-* containers can be controlled." };
  }
  if (!["restart", "stop", "start"].includes(action)) {
    return { ok: false, status: 400, error: "Unsupported action." };
  }
  if (!(await dockerContainerExists(containerName))) {
    return { ok: false, status: 404, error: `Container ${containerName} not found.` };
  }
  // Set the policy before stopping so the watchdog cannot race the stop. If the
  // stop fails, restore normal crash recovery before returning the failure.
  const restartPolicy = action === "stop" ? "no" : "unless-stopped";
  const policyResult = await systemCommand("docker", ["update", `--restart=${restartPolicy}`, containerName], { timeout: 30000, maxBuffer: 1024 * 1024 });
  if (!policyResult.ok) {
    return { ok: false, status: 500, error: policyResult.stderr || policyResult.error || `Could not set ${containerName} restart policy.` };
  }
  const result = await systemCommand("docker", [action, containerName], { timeout: 30000, maxBuffer: 1024 * 1024 });
  if (!result.ok) {
    if (action === "stop") {
      await systemCommand("docker", ["update", "--restart=unless-stopped", containerName], { timeout: 30000, maxBuffer: 1024 * 1024 });
    }
    return { ok: false, status: 500, error: result.stderr || result.error || `docker ${action} failed.` };
  }
  return { ok: true, action, container: containerName };
}

async function findProvisioningRecordByContainer(containerName) {
  const db = await readDatabase();
  if (!db.available) return { db: null, request: null };
  const request = (db.data.provisioning?.requests || []).find((item) => item.containerName === containerName);
  return { db, request };
}

// Resize an sGTM container's memory/CPU caps. Applies live via `docker update`
// (no downtime) and persists into the compose file + provisioning record so a
// later recreate keeps the new limits.
async function resizeContainer(containerName, { memoryMb, cpuLimit } = {}, { persist = true } = {}) {
  if (!SGTM_CONTAINER_RE.test(containerName)) {
    return { ok: false, status: 400, error: "Only sgtm-* containers can be resized." };
  }
  const mb = Math.round(Number(memoryMb));
  const cpu = Number(cpuLimit);
  if (!Number.isFinite(mb) || mb < 256 || mb > 8192) {
    return { ok: false, status: 400, error: "memoryMb must be between 256 and 8192." };
  }
  if (!Number.isFinite(cpu) || cpu < 0.25 || cpu > 8) {
    return { ok: false, status: 400, error: "cpuLimit must be between 0.25 and 8." };
  }
  if (!(await dockerContainerExists(containerName))) {
    return { ok: false, status: 404, error: `Container ${containerName} not found.` };
  }

  // 1. Live update — immediate, no restart.
  const update = await systemCommand("docker", [
    "update",
    "--memory", `${mb}m`,
    "--memory-swap", `${mb}m`,
    "--cpus", cpu.toFixed(2),
    containerName
  ], { timeout: 20000, maxBuffer: 1024 * 1024 });
  if (!update.ok) {
    return { ok: false, status: 500, error: update.stderr || update.error || "docker update failed." };
  }

  // 2. Persist into compose + record (best effort; live cap already applied).
  let persisted = !persist;
  if (!persist) {
    return { ok: true, container: containerName, memoryMb: mb, cpuLimit: cpu.toFixed(2), persisted };
  }
  const { db, request } = await findProvisioningRecordByContainer(containerName);
  if (db && request?.plan?.composePath) {
    try {
      let yml = await readFile(request.plan.composePath, "utf8");
      yml = yml
        .replace(/mem_limit:\s*\S+/g, `mem_limit: ${mb}m`)
        .replace(/cpus:\s*"[^"]*"/g, `cpus: "${cpu.toFixed(2)}"`);
      await writeFile(request.plan.composePath, yml, "utf8");
      request.plan.dockerCompose = yml;
      request.resourceLimits = { ...(request.resourceLimits || {}), memoryMb: mb, cpuLimit: cpu.toFixed(2) };
      await writeDatabase(db.data);
      persisted = true;
    } catch {
      // compose file missing/unwritable — live update stands, persistence skipped
    }
  }
  return { ok: true, container: containerName, memoryMb: mb, cpuLimit: cpu.toFixed(2), persisted };
}

// Owner changes a customer's plan as an authoritative administrative grant.
// Paid plans become active for 30 days immediately; Free gets a fresh rolling
// allowance. This is distinct from both a customer payment claim and lifetime
// access, and all billing fields must move together with the plan limits.
async function changeTenantPlan(tenantId, planName) {
  if (!tenantId) return { ok: false, status: 400, error: "tenantId is required." };
  if (!planResourceProfiles[planName] || planName === "Customer") {
    return { ok: false, status: 400, error: "Unknown plan." };
  }
  const saved = await withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) return { ok: false, status: 503, error: "Database unavailable." };
    const data = loaded.data;
    data.tenants ||= [];
    const index = data.tenants.findIndex((tenant) => tenant.id === tenantId);
    if (index === -1) {
      return { ok: false, status: 404, error: "Customer not found (the Default account cannot be changed here)." };
    }

    const tenant = data.tenants[index];
    const previousPlan = tenant.plan;
    // Paddle and paid Shopify plans change only through their provider. A
    // Shopify store on Free gets the plan as a free grant (isShopifyOwnerGrant).
    const blocked = ownerPlanChangeBlocker(tenant);
    if (blocked) return { ok: false, status: 409, error: blocked };

    const now = new Date();
    const nowIso = now.toISOString();
    const profile = resourceProfileForPlan(planName);
    const request = (data.provisioning?.requests || []).find((item) => item.tenantId === tenantId && item.containerName);
    const isFree = planName === "Free";
    const extraContainers = isFree ? 0 : Number(tenant.extraContainers || 0);
    const renewalDate = !isFree && !tenant.lifetimeAccess
      ? new Date(now.getTime() + 30 * 86400000).toISOString()
      : "";

    let container = null;
    let resize = null;
    let composePersisted = !request?.plan?.composePath;
    let composeYml = "";
    if (request?.containerName) {
      container = await controlContainerLifecycle(request.containerName, "start").catch(() => null);
      resize = await resizeContainer(request.containerName, {
        memoryMb: profile.memoryMb,
        cpuLimit: profile.cpuLimit
      }, { persist: false }).catch(() => null);
      if (request.plan?.composePath) {
        try {
          composeYml = (await readFile(request.plan.composePath, "utf8"))
            .replace(/mem_limit:\s*\S+/g, `mem_limit: ${profile.memoryMb}m`)
            .replace(/cpus:\s*"[^"]*"/g, `cpus: "${Number(profile.cpuLimit).toFixed(2)}"`);
          await writeFile(request.plan.composePath, composeYml, "utf8");
          composePersisted = true;
        } catch {
          composePersisted = false;
        }
      }
    }

    // Re-read after Docker/file I/O and apply the grant to the freshest snapshot.
    // This leaves one atomic database write and no nested stale resize write.
    const latest = await readDatabase();
    if (!latest.available) return { ok: false, status: 503, error: "Database unavailable." };
    const latestData = latest.data;
    latestData.tenants ||= [];
    const latestIndex = latestData.tenants.findIndex((item) => item.id === tenantId);
    if (latestIndex === -1) return { ok: false, status: 404, error: "Customer not found." };
    const latestTenant = latestData.tenants[latestIndex];
    if (ownerPlanChangeBlocker(latestTenant)) {
      return { ok: false, status: 409, error: "The customer's billing authority changed; refresh and try again." };
    }
    // A Shopify store is never invoiced by Tagioo: a paid plan here is a free
    // owner grant until renewalDate, with no amount owed.
    const shopifyGrant = !isFree && requiresShopifyBilling(latestTenant);
    const latestRequest = (latestData.provisioning?.requests || []).find((item) => item.tenantId === tenantId && item.containerName);
    if (latestRequest) {
      latestRequest.resourceLimits = {
        ...(latestRequest.resourceLimits || {}),
        memoryMb: profile.memoryMb,
        cpuLimit: Number(profile.cpuLimit).toFixed(2)
      };
      if (composePersisted && composeYml) latestRequest.plan.dockerCompose = composeYml;
    }

    latestData.tenants[latestIndex] = {
      ...latestTenant,
      plan: planName,
      billingCycle: "monthly",
      requestLimit: profile.monthlyRequestLimit,
      containerLimit: profile.containerLimit + extraContainers,
      domainLimit: profile.domainLimit,
      extraContainers,
      monthlyAmount: shopifyGrant ? 0 : monthlyAmountForPlan(planName) + extraContainers * EXTRA_CONTAINER_PRICE,
      shopifyOwnerGrant: shopifyGrant ? { plan: planName, grantedAt: nowIso, endsAt: renewalDate } : null,
      resourceLimits: { ...(latestTenant.resourceLimits || {}), memoryMb: profile.memoryMb, cpuLimit: profile.cpuLimit },
      subscriptionStatus: isFree ? "free" : "active",
      paymentStatus: isFree ? "free" : (tenant.lifetimeAccess ? tenant.paymentStatus : "paid"),
      paymentProvider: isFree ? "" : (tenant.lifetimeAccess ? (tenant.paymentProvider || "") : "manual"),
      paidAt: isFree ? "" : (tenant.lifetimeAccess ? (tenant.paidAt || "") : nowIso),
      renewalDate,
      renewalReminder: 99,
      overdueAt: "",
      expiredAt: "",
      pendingPlan: "",
      pendingAmount: 0,
      pendingBillingCycle: "",
      pendingInvoiceNo: "",
      scheduledPlan: "",
      scheduledPlanCycle: "",
      cycleStart: isFree ? nowIso : (latestTenant.cycleStart || ""),
      cycleEnd: isFree ? new Date(now.getTime() + FREE_CYCLE_DAYS * 86400000).toISOString() : (latestTenant.cycleEnd || ""),
      cycleBaseline: isFree ? tenantRequestBaselineNow(latestData, tenantId, now) : Number(latestTenant.cycleBaseline || 0),
      nudgedAt: "",
      cycleNudge: 0,
      cappedAt: "",
      suspensionEnforcedAt: latestRequest?.containerName && !container?.ok ? (latestTenant.suspensionEnforcedAt || nowIso) : "",
      resourceResizePendingAt: latestRequest?.containerName && !(resize?.ok && composePersisted)
        ? (latestTenant.resourceResizePendingAt || nowIso)
        : "",
      planUpdatedAt: nowIso,
      updatedAt: nowIso
    };

    for (const payment of (latestData.payments || [])) {
      if (payment.tenantId !== tenantId || payment.status !== "pending" || payment.type === "addon_container") continue;
      payment.status = "rejected";
      payment.note = "Superseded by an owner plan change.";
      payment.confirmedBy = "owner";
      payment.confirmedAt = nowIso;
    }
    await writeDatabase(latestData);

    if (previousPlan !== planName) {
      const account = (latestData.customerAccounts || []).find((item) => item.tenantId === tenantId);
      const toEmail = account?.email || account?.username;
      const fullName = account?.fullName || latestData.tenants[latestIndex].fullName;
      if (toEmail && shopifyGrant) emailShopifyPlanGranted(toEmail, fullName, latestData.tenants[latestIndex]).catch(() => {});
      else if (toEmail) emailPlanUpgradedByAdmin(toEmail, fullName, planName).catch(() => {});
    }

    return { ok: true, tenant: latestData.tenants[latestIndex], container, resize };
  });
  return saved;
}

// Owner-only access override for internal/partner accounts. This is deliberately
// separate from billing: no payment is recorded and no renewal email is sent.
async function setTenantLifetimeAccess(tenantId, enabled, session) {
  if (session?.role !== "owner") return { ok: false, status: 403, error: "Owner access required." };
  return withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) return { ok: false, status: 503, error: "Database unavailable." };
    const data = loaded.data;
    const index = (data.tenants || []).findIndex((tenant) => tenant.id === tenantId);
    if (index === -1) return { ok: false, status: 404, error: "Customer not found." };
    const tenant = data.tenants[index];
    if (tenant.plan === "Free") return { ok: false, status: 400, error: "Free plans already have ongoing access." };
    if (["paddle", "shopify"].includes(tenant.paymentProvider)) {
      return { ok: false, status: 409, error: "This subscription is managed by its billing provider." };
    }
    if (Boolean(tenant.lifetimeAccess) === Boolean(enabled)) {
      return { ok: true, tenant, unchanged: true, container: null };
    }

    const now = new Date();
    const previousBilling = tenant.lifetimePreviousBilling || {};
    const hasPreviousBilling = Boolean(tenant.lifetimePreviousBilling && typeof tenant.lifetimePreviousBilling === "object");
    const restoringRenewal = hasPreviousBilling ? (previousBilling.renewalDate || "") : "";
    const restoringStatus = hasPreviousBilling ? (previousBilling.subscriptionStatus || "overdue") : "overdue";
    data.tenants[index] = {
      ...tenant,
      lifetimeAccess: Boolean(enabled),
      subscriptionStatus: enabled ? "active" : restoringStatus,
      paymentStatus: enabled ? tenant.paymentStatus : (previousBilling.paymentStatus || tenant.paymentStatus),
      renewalDate: enabled ? "" : restoringRenewal,
      renewalReminder: 99,
      overdueAt: enabled ? "" : (hasPreviousBilling ? (previousBilling.overdueAt || "") : now.toISOString()),
      expiredAt: enabled ? "" : (hasPreviousBilling ? (previousBilling.expiredAt || "") : ""),
      pendingPlan: enabled ? "" : (tenant.pendingPlan || ""),
      pendingAmount: enabled ? 0 : Number(tenant.pendingAmount || 0),
      pendingBillingCycle: enabled ? "" : (tenant.pendingBillingCycle || ""),
      pendingInvoiceNo: enabled ? "" : (tenant.pendingInvoiceNo || ""),
      scheduledPlan: enabled ? "" : (tenant.scheduledPlan || ""),
      scheduledPlanCycle: enabled ? "" : (tenant.scheduledPlanCycle || ""),
      lifetimePreviousBilling: enabled && !tenant.lifetimeAccess ? {
        subscriptionStatus: tenant.subscriptionStatus || "",
        paymentStatus: tenant.paymentStatus || "",
        renewalDate: tenant.renewalDate || "",
        overdueAt: tenant.overdueAt || "",
        expiredAt: tenant.expiredAt || ""
      } : (enabled ? previousBilling : null),
      lifetimeGrantedAt: enabled ? (tenant.lifetimeGrantedAt || now.toISOString()) : "",
      lifetimeGrantedBy: enabled ? (session.username || "owner") : "",
      lifetimeRevokedAt: enabled ? "" : now.toISOString(),
      updatedAt: now.toISOString()
    };
    if (enabled) {
      for (const payment of (data.payments || [])) {
        if (payment.tenantId !== tenantId || payment.status !== "pending" || payment.type === "addon_container") continue;
        payment.status = "rejected";
        payment.note = "Cancelled when lifetime access was granted.";
        payment.confirmedBy = session.username || "owner";
        payment.confirmedAt = now.toISOString();
      }
    }
    await writeDatabase(data);

    let container = null;
    const restoredStatus = data.tenants[index].subscriptionStatus;
    const containerAction = enabled ? "start" : (["expired", "suspended", "cancelled"].includes(restoredStatus) ? "stop" : "");
    if (containerAction) {
      const request = (data.provisioning?.requests || []).find((item) => item.tenantId === tenantId && item.containerName);
      if (request?.containerName) {
        container = await controlContainerLifecycle(request.containerName, containerAction).catch(() => null);
      }
    }
    return { ok: true, tenant: data.tenants[index], container };
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Power-Ups: Cookie Keeper, Click ID Restorer, Custom Loader
// ─────────────────────────────────────────────────────────────────────────────

function generatePowerUpMapsContent() {
  return [
    "# Tagioo Power-Ups — nginx map variables",
    "# Auto-generated by Tagioo. Do not edit manually.",
    "# Required by: Cookie Keeper, Click ID Restorer, Bot Detection, User Agent Info",
    "",
    "# Cookie Keeper: renew analytics cookies via first-party tracking domain",
    "# nginx skips Set-Cookie when map value is empty string, so missing cookies are safe.",
    `map $cookie__ga $tagioo_ck_ga { default "_ga=$cookie__ga; Max-Age=34560000; SameSite=Lax; Path=/"; "" ""; }`,
    `map $cookie__fbp $tagioo_ck_fbp { default "_fbp=$cookie__fbp; Max-Age=34560000; SameSite=None; Secure; Path=/"; "" ""; }`,
    `map $cookie__gcl_aw $tagioo_ck_gcl_aw { default "_gcl_aw=$cookie__gcl_aw; Max-Age=34560000; SameSite=None; Secure; Path=/"; "" ""; }`,
    `map $cookie__ttp $tagioo_ck_ttp { default "_ttp=$cookie__ttp; Max-Age=34560000; SameSite=None; Secure; Path=/"; "" ""; }`,
    `map $cookie__gcl_gb $tagioo_ck_gcl_gb { default "_gcl_gb=$cookie__gcl_gb; Max-Age=34560000; SameSite=None; Secure; Path=/"; "" ""; }`,
    "",
    "# Click ID Restorer: capture fbclid/gclid/ttclid/msclkid from URL params into cookies",
    `map $arg_fbclid $tagioo_cid_fbclid { default "tagioo_fbclid=$arg_fbclid; Max-Age=7776000; SameSite=None; Secure; Path=/"; "" ""; }`,
    `map $arg_gclid $tagioo_cid_gclid { default "tagioo_gclid=$arg_gclid; Max-Age=7776000; SameSite=None; Secure; Path=/"; "" ""; }`,
    `map $arg_ttclid $tagioo_cid_ttclid { default "tagioo_ttclid=$arg_ttclid; Max-Age=7776000; SameSite=None; Secure; Path=/"; "" ""; }`,
    `map $arg_msclkid $tagioo_cid_msclkid { default "tagioo_msclkid=$arg_msclkid; Max-Age=7776000; SameSite=None; Secure; Path=/"; "" ""; }`,
    "",
    "# Bot Detection: flag known bots and crawlers so sGTM can skip ad tag firing",
    "map $http_user_agent $tagioo_is_bot {",
    "    default                                                                           0;",
    "    ~*(?i)(bot|crawl|spider|slurp|wget|curl|python-requests|java/|go-http-client|scrapy|phantomjs|headless) 1;",
    "    ~*(?i)(Googlebot|Googlebot-Image|bingbot|Baiduspider|YandexBot|DuckDuckBot|facebookexternalhit|AhrefsBot|SemrushBot|MJ12bot|Dotbot) 1;",
    "}",
    "",
    "# Meta IPv6: prefer visitor's IPv6 address (from Cloudflare) for higher EMQ",
    "# nginx skips proxy_set_header when map value is empty — safe for non-CF or IPv4-only visitors",
    `map $http_cf_connecting_ipv6 $tagioo_fb_client_ipv6 { default $http_cf_connecting_ipv6; "" ""; }`,
    "",
    "# User Agent Info: device type classification for sGTM segmentation",
    "map $http_user_agent $tagioo_device_type {",
    "    default                                                                      \"desktop\";",
    "    ~*(?i)(android(?!.*tablet)|iphone|ipod|blackberry|windows\\s+phone|mobile)  \"mobile\";",
    "    ~*(?i)(ipad|android.*tablet|tablet)                                          \"tablet\";",
    "}",
    ""
  ].join("\n");
}

async function initPowerUpMaps() {
  const steps = [];
  const content = generatePowerUpMapsContent();
  // Write to data dir first (we own it), then sudo-copy to nginx conf.d
  const tmpPath = join(config.dataDir, "tagioo-powerups-maps.conf.tmp");
  try {
    await mkdir(config.dataDir, { recursive: true });
    await writeFile(tmpPath, content, "utf8");
    steps.push({ label: "Write maps temp file", ok: true });
  } catch (err) {
    steps.push({ label: "Write maps temp file", ok: false, error: err.message });
    return { ok: false, steps };
  }

  const cpResult = await command("sudo", ["cp", tmpPath, powerUpMapsPath], { timeout: 5000 });
  steps.push({ label: "Copy to nginx conf.d", ok: cpResult.ok, error: cpResult.ok ? null : cpResult.stderr });
  if (!cpResult.ok) return { ok: false, steps };

  const testResult = await command("sudo", ["nginx", "-t"], { timeout: 8000, maxBuffer: 1024 * 1024 });
  steps.push({ label: "nginx -t", ok: testResult.ok, error: testResult.ok ? null : (testResult.stderr || testResult.stdout) });
  if (!testResult.ok) {
    // Revert — remove the maps file to avoid breaking nginx
    await command("sudo", ["rm", "-f", powerUpMapsPath], { timeout: 5000 });
    steps.push({ label: "Revert maps file (nginx test failed)", ok: true });
    return { ok: false, steps };
  }

  const reloadResult = await command("sudo", ["systemctl", "reload", "nginx"], { timeout: 10000 });
  steps.push({ label: "systemctl reload nginx", ok: reloadResult.ok, error: reloadResult.ok ? null : reloadResult.stderr });
  return { ok: reloadResult.ok, steps, mapsPath: powerUpMapsPath };
}

async function regenNginxForContainer(request) {
  if (!request?.plan?.nginxPath || !request?.domain) {
    return { ok: false, error: "Invalid request: missing plan.nginxPath or domain." };
  }
  // Regenerate the plan (picks up current powerUpsActive flag)
  request.plan = provisioningPlan(request);
  await writeFile(request.plan.nginxPath, request.plan.nginx, "utf8");

  const nginxTarget = join(config.nginxSitesAvailableDir, request.domain);
  const cpResult = await command("sudo", ["cp", request.plan.nginxPath, nginxTarget], { timeout: 5000 });
  if (!cpResult.ok) return { ok: false, error: `cp failed: ${cpResult.stderr}` };

  const testResult = await command("sudo", ["nginx", "-t"], { timeout: 8000, maxBuffer: 1024 * 1024 });
  if (!testResult.ok) return { ok: false, error: `nginx -t failed: ${testResult.stderr || testResult.stdout}` };

  const reloadResult = await command("sudo", ["systemctl", "reload", "nginx"], { timeout: 10000 });
  if (!reloadResult.ok) return { ok: false, error: reloadResult.stderr };

  // Re-run certbot to restore SSL after rebuilding the nginx config from template.
  // buildNginxConfig generates HTTP-only (port 80); certbot --nginx re-adds the SSL block
  // without re-issuing the certificate (idempotent when cert is still valid).
  const runCertbot = () =>
    command(
      "sudo",
      ["certbot", "--nginx", "-d", request.domain, "--non-interactive", "--agree-tos", "--redirect"],
      { timeout: 60000, maxBuffer: 1024 * 1024 }
    ).catch((err) => ({ ok: false, stdout: "", stderr: err.message }));

  let certbotResult = await runCertbot();

  // Verify certbot actually injected the SSL block. If the live config still has no
  // "listen 443", certbot silently failed (rate-limit, DNS hiccup, 60s timeout).
  // Retry once — this is the recurring cause of HTTPS events stopping.
  const nginxLivePath = join(config.nginxSitesAvailableDir, request.domain);
  const liveConfig = await readFile(nginxLivePath, "utf8").catch(() => "");
  const hasSSL = liveConfig.includes("listen 443") || liveConfig.includes("ssl_certificate");

  if (!hasSSL) {
    certbotResult = await runCertbot();
    const liveConfigRetry = await readFile(nginxLivePath, "utf8").catch(() => "");
    const hasSSLRetry = liveConfigRetry.includes("listen 443") || liveConfigRetry.includes("ssl_certificate");
    if (hasSSLRetry) {
      // Reload nginx to pick up the SSL block added on retry
      await command("sudo", ["systemctl", "reload", "nginx"], { timeout: 10000 });
    } else {
      // Certbot failed twice — return error so caller knows SSL is broken
      return {
        ok: false,
        error: `Certbot failed to add SSL for ${request.domain}. HTTPS events will not arrive until SSL is restored. Run manually: certbot --nginx -d ${request.domain} --non-interactive --agree-tos --redirect`,
        certbot: "ssl-failed",
        certbotError: certbotResult.stderr || certbotResult.stdout || null
      };
    }
  }

  return {
    ok: true,
    certbot: certbotResult.ok ? "ssl-restored" : "ssl-restored-on-retry",
    certbotError: certbotResult.ok ? null : (certbotResult.stderr || certbotResult.stdout || null)
  };
}

// ── GTM server Preview (opt-in per container) ────────────────────────────────
// GTM's server-container Preview needs a SEPARATE sGTM container started with
// RUN_AS_PREVIEW_SERVER=true, and the tagging container's PREVIEW_SERVER_URL
// pointing at it over HTTPS (Google rejects http://). Without both, the tagging
// container answers Preview/debug requests with HTTP 400. The preview container
// is published on a loopback port and reached through a reserved path on the
// tenant's own tracking domain. Recording request.preview.port makes vhost/.env
// regeneration keep that route instead of silently dropping it.
// See docs/sgtm-preview-pilot.md.
function previewServerPort(request) {
  const port = Number(request?.preview?.port);
  return Number.isInteger(port) && port >= 1024 && port <= 65535 ? port : null;
}

function previewServerUrl(request) {
  if (previewServerPort(request) && request?.domain) return `https://${request.domain}/__tagioo_preview`;
  return String(request?.previewUrl || "").trim();
}

// Auto-start fallback for the preview route, or null when off / not possible.
// Remote workers are excluded: their nginx cannot reach this panel's loopback.
function previewWakeNginx(request) {
  if (!config.previewWakeEnabled || !config.previewWakeSecret || !previewServerPort(request)) return null;
  if (!PREVIEW_WAKE_ID_RE.test(String(request?.id || ""))) return null;
  if ((request.workerId || config.localWorkerId) !== config.localWorkerId) return null;
  return {
    path: `${PREVIEW_WAKE_PATH}/${request.id}`,
    upstream: config.previewWakeUpstream || `http://127.0.0.1:${config.port}`,
    token: previewWakeToken(config.previewWakeSecret, request.id)
  };
}

function buildPreviewLocation(previewPort, wake = null) {
  if (!previewPort) return "";
  // Auto-start: a stopped preview container refuses the connection, nginx raises
  // 502 itself, and error_page hands the request to the panel, which starts the
  // container and answers it. Without proxy_intercept_errors, a 502 the preview
  // server itself returns passes through untouched.
  const fallback = wake ? `
        # Preview container stopped: the panel starts it and answers this request.
        error_page 502 = @tagioo_preview_wake;` : "";
  const wakeLocation = wake ? `
    location @tagioo_preview_wake {
        rewrite ^ ${wake.path} break;
        proxy_pass ${wake.upstream};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Tagioo-Preview-Uri $request_uri;
        proxy_set_header X-Tagioo-Preview-Key ${wake.token};
        proxy_read_timeout 60s;
        proxy_send_timeout 60s;
        proxy_buffering off;
        access_log off;
    }` : "";
  // Trailing slash on proxy_pass strips the reserved prefix. Preview sessions
  // long-poll, so timeouts stay above GTM's 20-second requirement.
  return `
    # ── GTM server Preview ──────────────────────────────────────────────────
    # PREVIEW_SERVER_URL target: separate RUN_AS_PREVIEW_SERVER=true container.
    location ^~ /__tagioo_preview/ {
        proxy_pass http://127.0.0.1:${previewPort}/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
        proxy_send_timeout 60s;
        proxy_buffering off;
        access_log off;${fallback}
    }${wakeLocation}`;
}

// Owner sets/clears the loopback port of a container's preview server. Returns
// { error } or { port } (null = clear). The port must sit outside the tagging
// allocation range and not collide with any record's tagging/preview port on
// the same worker. Recording it changes no running container or nginx file.
function validatePreviewPortChange(requests, target, rawPort, range) {
  if (rawPort === null || rawPort === "" || rawPort === undefined) return { port: null };
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) return { error: "Preview port must be an integer from 1024 to 65535." };
  if (port >= range.start && port <= range.end) return { error: `Preview port must be outside the tagging port range ${range.start}-${range.end}.` };
  const worker = target.workerId || range.localWorkerId || "";
  const clash = (requests || []).some((other) =>
    (other.workerId || range.localWorkerId || "") === worker &&
    (Number(other.port) === port || (other.id !== target.id && previewServerPort(other) === port))
  );
  if (clash) return { error: "Preview port is already used by another container on this worker." };
  return { port };
}

// First free preview port for a NEW container, or null (disabled, remote worker,
// or range exhausted). Skips every tagging and preview port on the worker.
function allocatePreviewPort(requests, workerId, range) {
  if (!range.enabled || !workerId || workerId !== range.localWorkerId) return null;
  const used = new Set();
  for (const item of requests || []) {
    if ((item.workerId || range.localWorkerId) !== workerId) continue;
    used.add(Number(item.port));
    const preview = previewServerPort(item);
    if (preview) used.add(preview);
  }
  for (let port = range.start; port <= range.end; port += 1) {
    if (port >= range.tagStart && port <= range.tagEnd) continue;
    if (!used.has(port)) return port;
  }
  return null;
}

function previewPortRange() {
  return {
    enabled: config.previewAutoEnable,
    start: config.previewPortStart,
    end: config.previewPortEnd,
    tagStart: config.provisionPortStart,
    tagEnd: config.provisionPortEnd,
    localWorkerId: config.localWorkerId
  };
}

function buildNginxConfig({ domain, port, accessLogLine, errorLog, previewPort = null, previewWake = null }) {
  const powerUpSetCookies = powerUpsActive ? `
        # ── Cookie Keeper ──────────────────────────────────────────────────
        # Renews analytics cookies via first-party domain on every response.
        # nginx skips headers with empty value (no cookie present = no header).
        add_header Set-Cookie $tagioo_ck_ga always;
        add_header Set-Cookie $tagioo_ck_fbp always;
        add_header Set-Cookie $tagioo_ck_gcl_aw always;
        add_header Set-Cookie $tagioo_ck_ttp always;
        add_header Set-Cookie $tagioo_ck_gcl_gb always;
        # ── Click ID Restorer ───────────────────────────────────────────────
        # Captures fbclid/gclid/ttclid/msclkid from URL into 90-day cookies.
        # Passes stored click IDs to sGTM via request headers.
        add_header Set-Cookie $tagioo_cid_fbclid always;
        add_header Set-Cookie $tagioo_cid_gclid always;
        add_header Set-Cookie $tagioo_cid_ttclid always;
        add_header Set-Cookie $tagioo_cid_msclkid always;
        proxy_set_header X-FB-Click-ID $cookie_tagioo_fbclid;
        proxy_set_header X-GCL-Click-ID $cookie_tagioo_gclid;
        proxy_set_header X-TT-Click-ID $cookie_tagioo_ttclid;
        # ── Bot Detection ───────────────────────────────────────────────────
        # Flags bots/crawlers so sGTM can skip firing ad conversion tags.
        # Read in sGTM via Request Header variable: X-Tagioo-Bot (1 = bot, 0 = human).
        proxy_set_header X-Tagioo-Bot $tagioo_is_bot;
        # ── User Agent Info ─────────────────────────────────────────────────
        # Device type (mobile/tablet/desktop) and raw UA for sGTM segmentation.
        # Use as sGTM Request Header variables: X-Tagioo-Device, X-Tagioo-UA.
        proxy_set_header X-Tagioo-Device $tagioo_device_type;
        proxy_set_header X-Tagioo-UA $http_user_agent;
        # ── Meta IPv6 ───────────────────────────────────────────────────────────
        # Forwards Cloudflare visitor IPv6 so Meta CAPI prefers IPv6 over IPv4 (higher EMQ).
        # Map $tagioo_fb_client_ipv6 is defined in tagioo-powerups-maps.conf.
        # nginx drops this header automatically when value is empty (IPv4-only or non-CF visitors).
        proxy_set_header X-FB-Client-IPv6 $tagioo_fb_client_ipv6;` : "";

  const customLoaderLocation = powerUpsActive ? `
    # ── Custom Loader ────────────────────────────────────────────────────────
    # Serves GTM/gtag scripts via first-party domain to bypass ad blockers.
    # Web GTM snippet: replace gtm.js URL with https://${domain}/tagioo-loader/gtm.js
    location ~* ^/tagioo-loader/(.+)$ {
        resolver 8.8.8.8 valid=60s;
        proxy_pass https://www.googletagmanager.com/$1$is_args$args;
        proxy_ssl_server_name on;
        proxy_ssl_protocols TLSv1.2 TLSv1.3;
        proxy_set_header Host www.googletagmanager.com;
        proxy_set_header Accept-Encoding "";
        proxy_set_header Referer "";
        proxy_hide_header Set-Cookie;
        # Rewrite the googletagmanager.com host *inside* the proxied gtm.js so the
        # browser also fetches gtag/js (and other Google scripts) first-party.
        # gtm.js stores the host ("www.googletagmanager.com") and the path ("/gtag/js")
        # as separate literals and concatenates them at runtime, so matching the full
        # URL fails — we rewrite the bare host instead. Result: https + the rewritten
        # host + "/gtag/js" = https://<domain>/tagioo-loader/gtag/js, which this same
        # location proxies back to Google. Without this, the proxied script keeps
        # googletagmanager.com → Brave/uBlock block gtag/js → GA4 never inits → no
        # /g/collect, no CAPI. GA4 event data is unaffected: it transports to the
        # GA4 server_container_url (this domain), not googletagmanager.com.
        sub_filter_once off;
        sub_filter_types application/javascript text/javascript;
        sub_filter 'www.googletagmanager.com' '${domain}/tagioo-loader';
        add_header Cache-Control "public, max-age=1800";
        add_header X-Tagioo-Loader "1" always;
    }` : "";

  return `server {
    listen 80;
    server_name ${domain};

${accessLogLine}
    error_log ${errorLog} warn;

    location / {
        proxy_pass http://127.0.0.1:${port};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        # ── GEO Headers ─────────────────────────────────────────────────────
        # Passes visitor country and IP to sGTM on every request.
        # X-Tagioo-Country: ISO country code from Cloudflare (CF-IPCountry header).
        # X-Tagioo-Client-IP: real visitor IP for geo lookup in sGTM if no CDN.
        proxy_set_header X-Tagioo-Country $http_cf_ipcountry;
        proxy_set_header X-Tagioo-Client-IP $remote_addr;
        # ── Meta Signal Quality ─────────────────────────────────────────────
        # Forwards _fbp and _fbc cookies as explicit headers so sGTM CAPI
        # template can read them via Request Header variables (higher EMQ).
        proxy_set_header X-FB-Browser-ID $cookie__fbp;
        proxy_set_header X-FB-Click-Cookie $cookie__fbc;${powerUpSetCookies}
    }${customLoaderLocation}${buildPreviewLocation(previewPort, previewWake)}
}
`;
}

function isDockerComposeContainerConfigError(result) {
  return /ContainerConfig/.test(`${result?.error || ""}\n${result?.stderr || ""}\n${result?.stdout || ""}`);
}

async function dnsResolves(domain) {
  const dns = await command("getent", ["ahosts", domain], { timeout: 1000, maxBuffer: 20000 });
  return Boolean(dns.ok && dns.stdout);
}

function timeoutResult(message, detail = "Collector timed out.") {
  return unavailable(message, detail);
}

function withTimeout(promise, timeout, fallback) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), timeout);
    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((error) => {
        clearTimeout(timer);
        resolve(unavailable(fallback.message || "Collector failed.", error.message));
      });
  });
}

function unavailable(message, detail = "") {
  return { available: false, message, detail };
}

function cloneJson(value) {
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

async function cachedSummary(key, producer, { allowStale = true, ttl = SUMMARY_CACHE_TTL_MS } = {}) {
  const now = Date.now();
  const cached = summaryCache.get(key);
  if (cached?.value && now - cached.updatedAt < ttl) {
    return { ...cloneJson(cached.value), cached: true };
  }
  if (cached?.promise) return cached.promise;
  if (allowStale && cached?.value) {
    const refresh = producer()
      .then((value) => {
        summaryCache.set(key, { value, updatedAt: Date.now(), promise: null });
        return value;
      })
      .catch((error) => {
        summaryCache.set(key, { ...cached, promise: null });
        return unavailable("Cached summary refresh failed.", error.message);
      });
    summaryCache.set(key, { ...cached, promise: refresh });
    return { ...cloneJson(cached.value), cached: true, refreshing: true };
  }

  const promise = producer()
    .then((value) => {
      summaryCache.set(key, { value, updatedAt: Date.now(), promise: null });
      return value;
    })
    .catch((error) => {
      summaryCache.delete(key);
      return unavailable("Summary could not be calculated.", error.message);
    });
  summaryCache.set(key, { value: cached?.value || null, updatedAt: cached?.updatedAt || 0, promise });
  return promise;
}

function buildServerAlerts({ docker, requestCount, accessLog, errorLog, ssl }) {
  const alerts = [];
  if (!docker.available) {
    alerts.push({ key: "docker-unavailable", severity: "error", title: "Docker unavailable", message: docker.detail || docker.message });
  } else if (docker.totals.unhealthy) {
    alerts.push({ key: "docker-unhealthy", severity: "error", title: "Docker unhealthy", message: `${docker.totals.unhealthy} unhealthy container(s)` });
  }
  if (!accessLog.available) {
    alerts.push({ key: "access-log-unreadable", severity: "warning", title: "Access log unreadable", message: accessLog.detail || accessLog.message });
  }
  if (!errorLog.available) {
    alerts.push({ key: "error-log-unreadable", severity: "warning", title: "Error log unreadable", message: errorLog.detail || errorLog.message });
  }
  if (ssl.available && ssl.daysRemaining <= 14) {
    alerts.push({
      key: "ssl-expiring",
      severity: ssl.daysRemaining <= 7 ? "error" : "warning",
      title: "SSL expiring soon",
      message: `${ssl.daysRemaining} day(s) remaining`
    });
  }
  if (requestCount.available && requestCount.count === 0) {
    alerts.push({
      key: "no-tracking-requests",
      severity: "warning",
      title: "No tracking requests today",
      message: "No SGTM collection requests matched the configured tracking paths."
    });
  }
  return alerts;
}

async function sendAlertHooks(alerts) {
  if (!config.alertWebhookUrl || !alerts.length) return;
  const now = Date.now();
  const interval = config.alertMinIntervalMinutes * 60 * 1000;
  const due = alerts.filter((alert) => {
    const last = alertMemory.get(alert.key) || 0;
    if (now - last < interval) return false;
    alertMemory.set(alert.key, now);
    return true;
  });
  if (!due.length) return;

  try {
    await fetch(config.alertWebhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(1000),
      body: JSON.stringify({
        source: "sgtm-control-panel",
        generatedAt: new Date().toISOString(),
        alerts: due
      })
    });
  } catch {
    // Alert hooks must never break dashboard loading.
  }
}

// Owner-facing error log: server exceptions and reported client-side JS errors
// land in the SQLite error_logs table (visible in Admin → Error Logs) and, at
// most once per distinct message per hour, trigger an email so a silent bug
// (like a crash that doesn't take the process down) doesn't go unnoticed.
const ERROR_EMAIL_INTERVAL_MS = 60 * 60 * 1000;

async function recordErrorLog(source, error, context = {}) {
  const message = error instanceof Error ? error.message : String(error?.message || error || "Unknown error");
  const stack = String(error?.stack || "");
  console.error(`[error-log:${source}] ${message}`);

  if (eventStore) {
    try {
      eventStore.insertErrorLog({ source, message, stack, context: JSON.stringify(context) });
    } catch (e) {
      console.error(`[error-log] failed to persist: ${e.message}`);
    }
  }

  const key = `error:${source}:${message}`.slice(0, 200);
  const now = Date.now();
  const last = alertMemory.get(key) || 0;
  if (now - last < ERROR_EMAIL_INTERVAL_MS) return;
  alertMemory.set(key, now);

  const to = config.customerSupportEmail;
  if (!to) return;
  sendEmail({
    to,
    internal: true,
    subject: `Tagioo error: ${message.slice(0, 80)}`,
    bodyHtml: [
      mailTitle("New error logged"),
      mailDetails([["Source", source], ["Address", context.url ? `${context.method || ""} ${context.url}`.trim() : ""]]),
      `<pre style="margin:0 0 16px;padding:14px;border-radius:10px;background:#f6f6f8;color:#0c0c0e;font-size:12px;line-height:1.5;white-space:pre-wrap;word-break:break-word">${escapeHtml(message)}</pre>`,
      mailNote("Full details are in Error logs. The same error is not emailed again for 1 hour.")
    ].join("")
  }).catch(() => {});
}

async function getDockerSummary() {
  const ps = await command("docker", [
    "ps",
    "-a",
    "--format",
    "{{json .}}"
  ], { timeout: DASHBOARD_COMMAND_TIMEOUT_MS });

  if (!ps.ok) {
    return {
      available: false,
      message: "Docker is not available to this process.",
      detail: ps.stderr || ps.error,
      containers: [],
      totals: { running: 0, stopped: 0, unhealthy: 0, total: 0 }
    };
  }

  const containers = ps.stdout
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      try {
        const item = JSON.parse(line);
        const status = item.Status || "";
        return {
          id: item.ID,
          name: item.Names,
          image: item.Image,
          status,
          state: item.State,
          ports: item.Ports || "",
          health: status.includes("(unhealthy)")
            ? "unhealthy"
            : status.includes("(healthy)")
              ? "healthy"
              : "unknown"
        };
      } catch {
        return null;
      }
    })
    .filter(Boolean);

  const inspectedContainers = await addDockerStats(await addDockerInspectState(containers));

  return {
    available: true,
    message: "Docker container data loaded.",
    containers: inspectedContainers,
    totals: {
      running: inspectedContainers.filter((container) => container.state === "running").length,
      stopped: inspectedContainers.filter((container) => container.state !== "running").length,
      unhealthy: inspectedContainers.filter((container) => container.state === "running" && container.health === "unhealthy").length,
      total: inspectedContainers.length
    }
  };
}

async function addDockerInspectState(containers) {
  if (!containers.length) return containers;

  const inspect = await command("docker", [
    "inspect",
    "--format",
    "{{json .State}}",
    ...containers.map((container) => container.id)
  ], { timeout: DOCKER_INSPECT_TIMEOUT_MS });

  if (!inspect.ok) return containers;

  const states = inspect.stdout
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    });

  return containers.map((container, index) => {
    const state = states[index];
    if (!state) return container;

    return {
      ...container,
      state: state.Status || container.state,
      health: state.Health?.Status || container.health,
      startedAt: state.StartedAt || "",
      finishedAt: state.FinishedAt || "",
      restartCount: state.RestartCount ?? null,
      exitCode: state.ExitCode ?? null
    };
  });
}

// Live per-container CPU/memory from `docker stats`. `docker stats --no-stream`
// samples for ~2s, so it never runs on the owner dashboard build path: the build
// merges the last snapshot and kicks a background refresh at most once a minute.
// Missing stats (first build, stopped container) leave the fields null → "—".
const DOCKER_STATS_REFRESH_MS = 60000;
const DOCKER_STATS_TIMEOUT_MS = 5000;
let dockerStatsSnapshot = { byName: new Map(), at: 0, refreshing: false };

function refreshDockerStatsInBackground() {
  if (dockerStatsSnapshot.refreshing || Date.now() - dockerStatsSnapshot.at < DOCKER_STATS_REFRESH_MS) return;
  dockerStatsSnapshot.refreshing = true;
  command("docker", ["stats", "--no-stream", "--format", "{{json .}}"], { timeout: DOCKER_STATS_TIMEOUT_MS })
    .then((stats) => {
      if (!stats.ok) return;
      const byName = new Map();
      for (const line of stats.stdout.split("\n").filter(Boolean)) {
        try {
          const row = JSON.parse(line);
          if (row.Name) byName.set(row.Name, row);
        } catch {
          // ignore malformed stats line
        }
      }
      dockerStatsSnapshot.byName = byName;
    })
    .catch(() => {})
    .finally(() => {
      dockerStatsSnapshot.at = Date.now();
      dockerStatsSnapshot.refreshing = false;
    });
}

async function addDockerStats(containers) {
  if (!containers.length) return containers;
  refreshDockerStatsInBackground();
  const byName = dockerStatsSnapshot.byName;

  const parsePercent = (value) => {
    const num = parseFloat(String(value || "").replace("%", ""));
    return Number.isFinite(num) ? num : null;
  };

  return containers.map((container) => {
    const row = byName.get(container.name);
    if (!row) {
      return { ...container, cpuPercent: null, memUsage: null, memLimit: null, memPercent: null };
    }
    // MemUsage looks like "123.4MiB / 512MiB"; split into usage / limit text.
    const [memUsage, memLimit] = String(row.MemUsage || "").split("/").map((part) => part.trim());
    return {
      ...container,
      cpuPercent: parsePercent(row.CPUPerc),
      memUsage: memUsage || null,
      memLimit: memLimit || null,
      memPercent: parsePercent(row.MemPerc)
    };
  });
}

function splitLines(value) {
  return String(value || "")
    .split("\n")
    .map((line) => line.trimEnd())
    .filter(Boolean);
}

async function tailFile(pathname, lineCount) {
  const result = await command("tail", ["-n", String(lineCount), pathname], { timeout: DASHBOARD_COMMAND_TIMEOUT_MS });
  if (!result.ok) {
    return {
      available: false,
      path: pathname,
      message: "Log file could not be read.",
      detail: result.stderr || result.error,
      lines: []
    };
  }

  return {
    available: true,
    path: pathname,
    message: "Log file loaded.",
    lines: splitLines(result.stdout)
  };
}

// Tagioo serves Bangladesh ecommerce, so every "day" boundary — order counts,
// daily history snapshots, the today log window — is pinned to Asia/Dhaka
// (UTC+6, no DST) by offset math. This is independent of the server OS / nginx
// timezone: absolute instants are derived from each log line's own offset, then
// shifted into Dhaka, so day buckets are correct even on a UTC host.
const DHAKA_OFFSET_MS = 6 * 3600000;

function dhakaShifted(date = new Date()) {
  const ms = date instanceof Date ? date.getTime() : new Date(date).getTime();
  return new Date(ms + DHAKA_OFFSET_MS);
}

function nginxDateToken(date = new Date()) {
  // Dhaka calendar date as an nginx-style "DD/Mon/YYYY" token (cache key only).
  const d = dhakaShifted(date);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${String(d.getUTCDate()).padStart(2, "0")}/${months[d.getUTCMonth()]}/${d.getUTCFullYear()}`;
}

function localDateKey(date = new Date()) {
  // YYYY-MM-DD in Asia/Dhaka regardless of process timezone.
  return dhakaShifted(date).toISOString().slice(0, 10);
}

// Dhaka calendar day (YYYY-MM-DD) for a raw nginx access-log line, using the
// line's own timezone offset. Returns null if the timestamp can't be parsed.
function nginxLineDhakaKey(line) {
  const m = String(line || "").match(/\[(\d{2})\/([A-Za-z]{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2}) ([+-]\d{4})\]/);
  if (!m) return null;
  const [, day, mon, year, hh, mm, ss, zone] = m;
  const months = { Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06", Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12" };
  if (!months[mon]) return null;
  const date = new Date(`${year}-${months[mon]}-${day}T${hh}:${mm}:${ss}${zone.slice(0, 3)}:${zone.slice(3)}`);
  return Number.isNaN(date.getTime()) ? null : localDateKey(date);
}

function isTrackingLogLine(line) {
  const request = String(line || "").match(/"([A-Z]+)\s+([^"]+?)\s+HTTP\/[^"]+"/);
  if (!request) return false;
  const path = request[2].toLowerCase();
  return config.trackingPaths.some((prefix) => path.startsWith(prefix.toLowerCase()));
}

function normalizeEventName(value) {
  const compact = String(value || "")
    .trim()
    .replace(/[-_\s]+/g, "")
    .toLowerCase();
  const normalized = compact.endsWith("stape") ? compact.slice(0, -"stape".length) : compact;
  const names = {
    pageview: "PageView",
    page_view: "PageView",
    viewcontent: "ViewItem",
    viewitem: "ViewItem",
    viewcart: "ViewCart",
    productview: "ViewItem",
    addtocart: "AddToCart",
    initiatecheckout: "BeginCheckout",
    begincheckout: "BeginCheckout",
    checkout: "BeginCheckout",
    purchase: "Purchase",
    ordercomplete: "Purchase",
    lead: "Lead",
    signup: "CompleteRegistration",
    completeregistration: "CompleteRegistration",
    register: "CompleteRegistration",
    starttrial: "StartTrial",
    generatelead: "Lead",
    search: "Search",
    scriptload: "ScriptLoad"
  };
  return names[normalized] || "";
}

function searchParamsForPath(pathname) {
  try {
    return new URL(pathname, "https://sgtm.local").searchParams;
  } catch {
    return null;
  }
}

function queryValueFromParams(params, keys) {
  if (!params) return "";
  for (const key of keys) {
    const value = params.get(key);
    if (value !== null && value !== "") return value;
  }
  return "";
}

function queryEventNameFromParams(params) {
  for (const key of ["event", "event_name", "en", "e", "action", "type", "name"]) {
    const eventName = normalizeEventName(params?.get(key));
    if (eventName) return eventName;
  }
  return "";
}

function queryEventName(pathname) {
  return queryEventNameFromParams(searchParamsForPath(pathname));
}

function inferEventName(pathname, method, status, params = null) {
  // Only the endpoint path may feed substring heuristics. The query string of a
  // GA4 /g/collect hit carries dl/dr (the visited *website* page URLs), so e.g.
  // dl=/shop/?orderby=price would match the "order" needle and be mislabeled a
  // Purchase. Event truth lives in the en= param, parsed separately below.
  let raw = String(pathname || "").split("?")[0].toLowerCase();
  try {
    raw = decodeURIComponent(raw);
  } catch {
    // Keep the raw URL when a bot or malformed client sends broken encoding.
  }
  const queryEvent = queryEventNameFromParams(params || searchParamsForPath(pathname));
  const blocked = Number(status) >= 400;

  if (queryEvent) return queryEvent;

  const checks = [
    ["Purchase", ["purchase", "order", "thank_you", "payment_success", "complete"]],
    ["BeginCheckout", ["checkout", "initiate_checkout", "begin_checkout"]],
    ["AddToCart", ["add_to_cart", "addtocart", "cart/add", "add-to-cart"]],
    ["ViewCart", ["view_cart", "viewcart", "cart"]],
    ["ViewItem", ["view_item", "viewitem", "product", "item"]],
    ["Lead", ["lead", "signup", "register", "subscribe"]],
    ["Search", ["search", "query="]],
    ["ScriptLoad", ["service_worker", "sw.js", "gtm.js", "loader", "script"]]
  ];

  for (const [name, needles] of checks) {
    if (needles.some((needle) => raw.includes(needle))) return name;
  }

  return blocked ? "Rejected Request" : "Tracking Request";
}

function inferClient(pathname, agent) {
  const lower = `${pathname || ""} ${agent || ""}`.toLowerCase();
  if (lower.includes("/g/collect") || lower.includes("tid=g-") || lower.includes("gtag")) return "GA4";
  if (lower.includes("/data") || lower.includes("data_client") || lower.includes("event=")) return "Data Client";
  if (lower.includes("meta") || lower.includes("fbp") || lower.includes("facebook")) return "Meta";
  if (lower.includes("tiktok") || lower.includes("ttclid")) return "TikTok";
  return "Other";
}

function queryValue(pathname, keys) {
  return queryValueFromParams(searchParamsForPath(pathname), keys);
}

function firstNonEmpty(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return "";
}

function decodeBase64Json(value) {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const normalized = raw.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
  try {
    const decoded = Buffer.from(padded, "base64").toString("utf8");
    const parsed = JSON.parse(decoded);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function payloadValue(payload, keys) {
  if (!payload || typeof payload !== "object") return "";
  for (const key of keys) {
    const value = payload[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return "";
}

function dataTagPayloadFromParams(params) {
  return decodeBase64Json(queryValueFromParams(params, ["dtdc", "data", "payload"])) || {};
}

function dataTagPayload(pathname) {
  return dataTagPayloadFromParams(searchParamsForPath(pathname));
}

function inferHost(line, pathname) {
  try {
    const parsed = new URL(pathname);
    if (parsed.hostname) return parsed.hostname;
  } catch {
    // Relative SGTM paths are normal in Nginx logs.
  }

  const explicit = String(line || "").match(/\b(?:host|server_name)=["']?([^"'\s]+)|"host"\s*:\s*"([^"]+)"/i);
  if (explicit) return explicit[1] || explicit[2] || "";

  const lower = String(line || "").toLowerCase();
  const configured = config.trackingHosts.find((host) => lower.includes(host.toLowerCase()));
  return configured || "";
}

function parseNginxLogDate(value) {
  const match = String(value || "").match(/^(\d{2})\/([A-Za-z]{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2}) ([+-]\d{4})$/);
  if (!match) return null;
  const [, day, month, year, hour, minute, second, zone] = match;
  const months = {
    Jan: "01",
    Feb: "02",
    Mar: "03",
    Apr: "04",
    May: "05",
    Jun: "06",
    Jul: "07",
    Aug: "08",
    Sep: "09",
    Oct: "10",
    Nov: "11",
    Dec: "12"
  };
  const date = new Date(`${year}-${months[month]}-${day}T${hour}:${minute}:${second}${zone.slice(0, 3)}:${zone.slice(3)}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseTrackingAccessLine(line) {
  const match = String(line || "").match(/^(\S+) \S+ \S+ \[([^\]]+)\] "(\S+) ([^"]*?) (HTTP\/[^"]+)" (\d{3}) (\S+) "([^"]*)" "([^"]*)"/);
  if (!match) return null;

  const [, ip, time, method, pathname, protocol, status, bytes, referer, agent] = match;
  if (!isTrackingLogLine(line)) return null;

  const params = searchParamsForPath(pathname);
  const date = parseNginxLogDate(time);
  const eventName = inferEventName(pathname, method, status, params);
  const client = inferClient(pathname, agent);
  const host = inferHost(line, pathname);
  const payload = dataTagPayloadFromParams(params);
  return {
    eventName,
    client,
    host,
    status,
    date,
    method,
    path: pathname,
    protocol,
    bytes: bytes === "-" ? null : Number(bytes),
    referer: referer === "-" ? "" : referer,
    agent: agent === "-" ? "" : agent,
    ip,
    value: firstNonEmpty(
      queryValueFromParams(params, ["value", "ep.value", "epn.value", "epn.ecomm_totalvalue", "price", "revenue"]),
      payloadValue(payload, ["value", "revenue", "total", "amount", "ecomm_totalvalue"])
    ),
    currency: firstNonEmpty(
      queryValueFromParams(params, ["currency", "ep.currency", "cu"]),
      payloadValue(payload, ["currency", "currencyCode"])
    ),
    eventId: firstNonEmpty(
      queryValueFromParams(params, ["event_id", "eventId", "eid", "x-fb-event-id", "ep.event_id", "ep.eventId"]),
      payloadValue(payload, ["event_id", "eventId", "fb_event_id"])
    ),
    transactionId: firstNonEmpty(
      queryValueFromParams(params, ["transaction_id", "transactionId", "ep.transaction_id", "ep.order_id", "tr", "order_id", "orderId"]),
      payloadValue(payload, ["transaction_id", "transactionId", "order_id", "orderId", "order_number"])
    ),
    pageLocation: firstNonEmpty(
      queryValueFromParams(params, ["dl", "page_location", "ep.page_location", "url"]),
      payloadValue(payload, ["page_location", "url", "source_url"])
    ),
    pagePath: firstNonEmpty(
      queryValueFromParams(params, ["dp", "page_path", "ep.page_path"]),
      payloadValue(payload, ["page_path", "path"])
    ),
    eventKey: firstNonEmpty(
      queryValueFromParams(params, ["_p", "cid", "client_id", "sid", "session_id"]),
      payloadValue(payload, ["client_id", "session_id", "fbp", "fbc"])
    )
  };
}

function purchaseTransactionIdentity(item) {
  if (item.eventName !== "Purchase") return "";
  const transactionId = String(item.transactionId || "").trim();
  if (transactionId) return `transaction:${transactionId}`;
  return "";
}

function estimatedPurchaseSignature(item) {
  const host = String(item.host || "unknown-host").trim().toLowerCase();
  return host;
}

function isTrackedBusinessEvent(name) {
  return ["PageView", "ViewItem", "ViewCart", "AddToCart", "BeginCheckout", "Purchase", "CompleteRegistration", "StartTrial", "Lead", "Search"].includes(name);
}

function eventExactIdentity(item) {
  if (!isTrackedBusinessEvent(item.eventName)) return "";
  if (item.eventName === "Purchase") return purchaseTransactionIdentity(item);
  if (item.eventId) return `event:${item.eventName}:${item.eventId}`;
  if (item.eventKey) return `key:${item.eventName}:${item.eventKey}`;
  return "";
}

function eventEstimateSignature(item) {
  const host = String(item.host || "unknown-host").trim().toLowerCase();
  const page = String(item.pageLocation || item.pagePath || "").trim().toLowerCase();
  const ip = String(item.ip || "").trim();
  return `${item.eventName}|${host}|${page || "no-page"}|${ip || "no-ip"}`;
}

function markUniqueEvent(item, state) {
  if (!isTrackedBusinessEvent(item.eventName)) return false;
  const exact = eventExactIdentity(item);
  if (exact) {
    if (state.exact.has(exact)) return false;
    state.exact.add(exact);
    return true;
  }

  if (!item.date) return true;
  const signature = eventEstimateSignature(item);
  const timestamp = item.date.getTime();
  const lastSeen = state.estimated.get(signature);
  if (lastSeen && timestamp - lastSeen <= EVENT_ESTIMATE_WINDOW_MS) {
    state.estimated.set(signature, timestamp);
    return false;
  }
  state.estimated.set(signature, timestamp);
  return true;
}

function parseMoney(value) {
  const amount = Number(String(value || "").replace(/,/g, ""));
  return Number.isFinite(amount) ? amount : null;
}

function estimatedPurchaseGroups(items) {
  const groups = [];
  const sorted = [...items]
    .filter((item) => item.date)
    .sort((a, b) => a.date - b.date);

  for (const item of sorted) {
    const signature = estimatedPurchaseSignature(item);
    const timestamp = item.date.getTime();
    const group = groups.find((candidate) => (
      candidate.signature === signature &&
      timestamp - candidate.lastSeen <= PURCHASE_ESTIMATE_WINDOW_MS
    ));
    const amount = parseMoney(item.value);
    const currency = String(item.currency || "").trim().toUpperCase();
    if (group) {
      group.lastSeen = timestamp;
      if (group.amount === null && amount !== null) group.amount = amount;
      if (!group.currency && currency) group.currency = currency;
      continue;
    }
    groups.push({ signature, firstSeen: timestamp, lastSeen: timestamp, amount, currency });
  }

  return groups;
}

function parseAccessLine(line) {
  const match = String(line || "").match(/^(\S+) \S+ \S+ \[([^\]]+)\] "(\S+) ([^"]*?) (HTTP\/[^"]+)" (\d{3}) (\S+) "([^"]*)" "([^"]*)"/);
  if (!match) return null;
  const [, ip, time, method, pathname, protocol, status, bytes, referer, agent] = match;
  return {
    ip,
    time,
    method,
    path: pathname,
    protocol,
    status,
    bytes,
    referer,
    agent,
    date: parseNginxLogDate(time)
  };
}

function classifyNoise(line, parsed) {
  const lower = `${parsed?.path || ""} ${parsed?.agent || ""} ${line || ""}`.toLowerCase();
  if (/\.(php|env|git|bak|sql|zip)(?:[?#\s]|$)/.test(lower)) return "Bot scan";
  if (lower.includes("wp-") || lower.includes("wordpress") || lower.includes("xmlrpc")) return "WordPress scan";
  if (lower.includes("service_worker") || lower.includes("sw.js") || lower.includes("gtm.js")) return "Loader/script";
  if (lower.includes("bot") || lower.includes("crawler") || lower.includes("spider")) return "Crawler";
  if (Number(parsed?.status) >= 400) return "Rejected non-tracking";
  return "Other non-tracking";
}

function classifyTrackingNoise(item) {
  const lower = `${item.path || ""} ${item.agent || ""}`.toLowerCase();
  if (lower.includes("gtm_debug") || lower.includes("gtm_preview") || lower.includes("tagassistant")) return "Preview/debug traffic";
  if (/(bot|crawler|spider|headless|phantom|python|curl|wget|httpclient|scrapy|go-http-client|uptime|monitor)/i.test(lower)) {
    return "Tracking bot";
  }
  return "";
}

function serializeSummaryMap(map) {
  return [...map.entries()]
    .map(([name, value]) => ({ name, ...value, lastSeen: value.lastSeen ? value.lastSeen.toISOString() : null }))
    .sort((a, b) => b.count - a.count);
}

function serializeEventRow(item) {
  return {
    eventName: item.eventName,
    client: item.client,
    host: item.host,
    status: item.status,
    method: item.method,
    path: item.path,
    requestUrl: item.path,
    date: item.date ? item.date.toISOString() : null,
    protocol: item.protocol,
    bytes: item.bytes,
    referer: item.referer,
    agent: item.agent,
    ip: item.ip,
    value: item.value,
    currency: item.currency,
    eventId: item.eventId,
    transactionId: item.transactionId,
    pageLocation: item.pageLocation,
    pagePath: item.pagePath,
    eventKey: item.eventKey
  };
}

async function readDatabase() {
  // A fresh read allocates another complete snapshot. Do not keep the cached
  // snapshot rooted while parsing it (especially on mutating auth/billing paths).
  dbReadCacheEntry = null;
  const defaults = {
    version: 3,
    settings: {},
    daily: {},
    tenantDailyRequests: {},
    tenantEventHistory: {},
    provisioning: { requests: [] },
    workerNodes: [],
    orders: [],
    tenants: [],
    customerAccounts: [],
    customerSetupRequests: [],
    payments: [],
    alerts: [],
    integrations: []
  };
  try {
    const content = await readFile(databasePath);
    const parsed = parseProtectedJson(content, config.dataEncryptionKey);
    return {
      available: true,
      path: databasePath,
      data: attachEventHistory({
        ...defaults,
        ...parsed,
        settings: parsed.settings || {},
        daily: parsed.daily || {},
        tenantDailyRequests: parsed.tenantDailyRequests || {},
        provisioning: parsed.provisioning || { requests: [] },
        workerNodes: parsed.workerNodes || [],
        orders: parsed.orders || [],
        tenants: parsed.tenants || [],
        customerAccounts: parsed.customerAccounts || [],
        customerSetupRequests: parsed.customerSetupRequests || [],
        payments: parsed.payments || [],
        alerts: parsed.alerts || [],
        integrations: parsed.integrations || []
      }, parsed)
    };
  } catch (error) {
    if (error.code === "ENOENT") {
      return { available: true, path: databasePath, data: defaults };
    }
    return {
      available: false,
      path: databasePath,
      message: "Summary database could not be read.",
      detail: error.message,
      data: defaults
    };
  }
}

// Short-TTL, in-flight-deduped read cache. The owner dashboard build fires ~7
// readDatabase() calls concurrently (6 collectors + catalog), each re-parsing
// the whole history.json — the dominant cost (~3.5s). This shares ONE parse
// across the burst. READ-ONLY callers only; mutating paths use readDatabase()
// directly (fresh copy) and writeDatabase() invalidates this cache.
const DB_READ_CACHE_TTL_MS = Number(process.env.DB_READ_CACHE_TTL_MS || 5000);
let dbReadCacheEntry = null;   // { at, loaded }
let dbReadInFlight = null;     // Promise<loaded>
let dbWriteGeneration = 0;

async function readDatabaseCached() {
  const now = Date.now();
  if (dbReadCacheEntry && now - dbReadCacheEntry.at < DB_READ_CACHE_TTL_MS) {
    return dbReadCacheEntry.loaded;
  }
  if (dbReadInFlight) return dbReadInFlight;
  // Release an expired snapshot before allocating its replacement. Keeping
  // both full parsed databases alive doubled peak heap during cache refreshes.
  dbReadCacheEntry = null;
  dbReadInFlight = readDatabase()
    .then((loaded) => {
      if (loaded.available) dbReadCacheEntry = { at: Date.now(), loaded };
      dbReadInFlight = null;
      return loaded;
    })
    .catch((error) => { dbReadInFlight = null; throw error; });
  return dbReadInFlight;
}

async function writeDatabase(data) {
  // Serialization/encryption also allocates full-size buffers; release the old
  // read snapshot before those allocations, not only after the rename.
  dbReadCacheEntry = null;
  await mkdir(config.dataDir, { recursive: true });
  // Random suffix, not just the timestamp: two writes landing in the same
  // millisecond would otherwise share one temp file, interleave their bytes and
  // rename a corrupted history.json into place.
  const tempPath = `${databasePath}.${Date.now()}.${randomBytes(4).toString("hex")}.tmp`;
  await writeFile(tempPath, serializeProtectedJson(await archiveEventHistory(data), config.dataEncryptionKey), { encoding: "utf8", mode: 0o600 });
  await rename(tempPath, databasePath);
  dbWriteGeneration += 1;
  dbReadCacheEntry = null;   // written data changed → drop the read cache
}

// ── Backups (history.json snapshots) ───────────────────────────────────────
// Local-VPS-only snapshots of the JSON database (tenants, payments, customer
// logins, settings). Encrypted when TAGIOO_DATA_ENCRYPTION_KEY is configured and
// newest BACKUPS_TO_KEEP. Not a substitute for offsite backup, but protects
// against a bad write, accidental delete, or owner mistake on this box.

function backupIdFor(date, random) {
  const stamp = date.toISOString().replace(/[-:.]/g, "").replace("Z", "").slice(0, 15);
  return `backup-${stamp}-${random}.json`;
}

async function pruneBackups() {
  const entries = await readdir(backupsDir).catch(() => []);
  const files = entries.filter((name) => BACKUP_ID_PATTERN.test(name)).sort().reverse();
  for (const name of files.slice(BACKUPS_TO_KEEP)) {
    await unlink(join(backupsDir, name)).catch(() => {});
  }
}

function createBackup(source = "manual") {
  return withDbLock(() => createBackupLocked(source));
}

async function createBackupLocked(source) {
  const loaded = await readDatabase();
  if (!loaded.available) throw new Error(loaded.detail || loaded.message || "Database unavailable.");
  await mkdir(backupsDir, { recursive: true });
  const now = new Date();
  const id = backupIdFor(now, randomBytes(3).toString("hex"));
  const payload = { id, createdAt: now.toISOString(), source, data: await privacySafeBackupData(loaded.data) };
  await writeFile(join(backupsDir, id), serializeProtectedJson(payload, config.dataEncryptionKey), { encoding: "utf8", mode: 0o600 });
  await pruneBackups();
  return id;
}

async function listBackups() {
  const entries = await readdir(backupsDir).catch(() => []);
  const files = entries.filter((name) => BACKUP_ID_PATTERN.test(name)).sort().reverse();
  const backups = [];
  for (const name of files) {
    const path = join(backupsDir, name);
    const info = await stat(path).catch(() => null);
    if (!info) continue;
    // Listing (including the background backup-age check) must not decrypt and
    // parse every full database snapshot. Large snapshots exhausted the heap
    // alongside signup/dashboard reads. Restore still authenticates the payload.
    backups.push({ id: name, createdAt: info.mtime.toISOString(), source: "snapshot", sizeBytes: info.size });
  }
  return backups;
}

function isValidBackupData(data) {
  return Boolean(data) && typeof data === "object" && Array.isArray(data.tenants) && Array.isArray(data.payments);
}

async function restoreBackupLocked(id) {
  if (!BACKUP_ID_PATTERN.test(id)) return { ok: false, status: 400, errors: ["Invalid backup id."] };
  const path = join(backupsDir, id);
  let payload;
  try {
    payload = parseProtectedJson(await readFile(path), config.dataEncryptionKey);
  } catch {
    return { ok: false, status: 404, errors: ["Backup not found or unreadable."] };
  }
  if (!isValidBackupData(payload.data)) return { ok: false, status: 400, errors: ["Backup file is not a valid database snapshot."] };
  await writeDatabase(payload.data);
  return { ok: true, id };
}

function restoreBackup(id) {
  return withDbLock(() => restoreBackupLocked(id));
}

async function deleteBackup(id) {
  if (!BACKUP_ID_PATTERN.test(id)) return { ok: false, status: 400, errors: ["Invalid backup id."] };
  await unlink(join(backupsDir, id)).catch(() => {});
  return { ok: true };
}

async function importBackupLocked(rawData) {
  if (!isValidBackupData(rawData)) return { ok: false, status: 400, errors: ["File is not a valid database snapshot (expected tenants/payments arrays)."] };
  await mkdir(backupsDir, { recursive: true });
  const now = new Date();
  const id = backupIdFor(now, randomBytes(3).toString("hex"));
  const payload = { id, createdAt: now.toISOString(), source: "import", data: await privacySafeBackupData(rawData) };
  await writeFile(join(backupsDir, id), serializeProtectedJson(payload, config.dataEncryptionKey), { encoding: "utf8", mode: 0o600 });
  await pruneBackups();
  return { ok: true, id };
}

function importBackup(rawData) {
  return withDbLock(() => importBackupLocked(rawData));
}

function pruneDailyHistory(daily) {
  const keys = Object.keys(daily).sort().reverse();
  const keep = new Set(keys.slice(0, config.historyRetentionDays));
  for (const key of keys) {
    if (!keep.has(key)) delete daily[key];
  }
}

function topRows(rows, limit = 12) {
  return (rows || []).slice(0, limit).map((item) => ({ ...item }));
}

function historySnapshotFromSummary(summary, date = localDateKey()) {
  return {
    date,
    token: summary.token,
    updatedAt: new Date().toISOString(),
    total: Number(summary.count || 0),
    errors: Number(summary.errors || 0),
    totalLines: Number(summary.totalLines || 0),
    noise: Number(summary.noise || 0),
    botNoise: Number(summary.botNoise || 0),
    events: topRows(summary.events),
    clients: topRows(summary.clients),
    hosts: topRows(summary.hosts),
    noiseReasons: topRows(summary.noiseReasons),
    hourly: summary.hourly || [],
    purchaseSummary: summary.purchases || {
      rawCount: 0,
      uniqueCount: 0,
      duplicateCount: 0,
      keyedCount: 0,
      estimatedKeyCount: 0,
      missingKeyCount: 0,
      uniqueRevenue: 0,
      rawRevenue: 0,
      averageOrderValue: 0,
      currency: ""
    },
    recentEvents: (summary.recentEvents || []).slice(0, config.eventLogLimit),
    // Keep purchases independently from the general event-log cap. On a busy day
    // the latest 500 events may contain only a handful of the day's orders even
    // though the aggregate purchase count correctly covers every stored line.
    purchaseEvents: (summary.purchaseEvents || (summary.recentEvents || []).filter((event) => event.eventName === "Purchase")).slice(0, 2000)
  };
}

function storeTenantEventSnapshot(data, tenantId, summary, date = localDateKey()) {
  if (!tenantId || !summary?.available) return;
  if (!data.tenantEventHistory) data.tenantEventHistory = {};
  if (!data.tenantEventHistory[tenantId]) data.tenantEventHistory[tenantId] = {};
  // After logrotate or a container restart the fresh access log undercounts the day,
  // so a tail-based summary can come back smaller than what we already recorded.
  // Never replace a stored snapshot with a smaller one for the same date.
  const existing = data.tenantEventHistory[tenantId][date];
  if (existing && Number(existing.total || 0) > Number(summary.count || 0)) return;
  data.tenantEventHistory[tenantId][date] = historySnapshotFromSummary(summary, date);
}

function pruneTenantEventHistory(history, days = 30) {
  const cutoffDate = localDateKey(addDays(new Date(), -(days - 1)));
  for (const tenantId of Object.keys(history || {})) {
    for (const dateKey of Object.keys(history[tenantId] || {})) {
      if (dateKey < cutoffDate) delete history[tenantId][dateKey];
    }
    if (!Object.keys(history[tenantId] || {}).length) delete history[tenantId];
  }
}

function mergeHistoryRows(snapshots, key) {
  const rows = new Map();
  for (const snapshot of snapshots) {
    for (const row of snapshot[key] || []) {
      const name = row.name || "Other";
      const current = rows.get(name) || { name, lastSeen: null };
      for (const [field, value] of Object.entries(row)) {
        if (field === "name" || field === "lastSeen") continue;
        if (typeof value === "number") current[field] = Number(current[field] || 0) + value;
        else if (current[field] === undefined) current[field] = value;
      }
      if (row.lastSeen && (!current.lastSeen || new Date(row.lastSeen) > new Date(current.lastSeen))) {
        current.lastSeen = row.lastSeen;
      }
      rows.set(name, current);
    }
  }
  return [...rows.values()].sort((a, b) => Number(b.count || 0) - Number(a.count || 0));
}

function mergeHistoryHourly(snapshots) {
  const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, total: 0, errors: 0, purchases: 0, pageView: 0, viewItem: 0, addToCart: 0, beginCheckout: 0 }));
  for (const snapshot of snapshots) {
    for (const row of snapshot.hourly || []) {
      const bucket = hourly[Number(row.hour)];
      if (!bucket) continue;
      for (const key of Object.keys(bucket)) {
        if (key !== "hour") bucket[key] += Number(row[key] || 0);
      }
    }
  }
  return hourly;
}

function mergeHistoryPurchases(snapshots) {
  const rows = snapshots.map((snapshot) => snapshot.purchaseSummary || {});
  const uniqueCount = rows.reduce((total, row) => total + Number(row.uniqueCount || 0), 0);
  const uniqueRevenue = rows.reduce((total, row) => total + Number(row.uniqueRevenue || 0), 0);
  const currencies = new Set(rows.map((row) => row.currency).filter(Boolean));
  return {
    rawCount: rows.reduce((total, row) => total + Number(row.rawCount || 0), 0),
    uniqueCount,
    duplicateCount: rows.reduce((total, row) => total + Number(row.duplicateCount || 0), 0),
    keyedCount: rows.reduce((total, row) => total + Number(row.keyedCount || 0), 0),
    estimatedKeyCount: rows.reduce((total, row) => total + Number(row.estimatedKeyCount || 0), 0),
    missingKeyCount: rows.reduce((total, row) => total + Number(row.missingKeyCount || 0), 0),
    uniqueRevenue,
    rawRevenue: rows.reduce((total, row) => total + Number(row.rawRevenue || 0), 0),
    averageOrderValue: uniqueCount ? uniqueRevenue / uniqueCount : 0,
    currency: currencies.size === 1 ? [...currencies][0] : ""
  };
}

function retainedSummaryFromSnapshots(snapshots, fallbackSummary = null) {
  const rows = (snapshots || [])
    .filter(Boolean)
    .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  if (!rows.length) return fallbackSummary || emptyCustomerRequestSummary();
  const recentEvents = rows
    .flatMap((snapshot) => snapshot.recentEvents || [])
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
    .slice(0, config.eventLogLimit);
  // Dedicated multi-day Purchase feed for the Purchase Inspector. The generic
  // recentEvents cap is dominated by a busy day's traffic, which starves the
  // Week/Month views; pull Purchase rows across all retained days separately.
  const purchaseEvents = rows
    .flatMap((snapshot) => snapshot.purchaseEvents || (snapshot.recentEvents || []).filter((event) => event.eventName === "Purchase"))
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
    .slice(0, 2000);
  return {
    ...(fallbackSummary || {}),
    available: true,
    count: rows.reduce((total, row) => total + Number(row.total || 0), 0),
    errors: rows.reduce((total, row) => total + Number(row.errors || 0), 0),
    totalLines: rows.reduce((total, row) => total + Number(row.totalLines || 0), 0),
    noise: rows.reduce((total, row) => total + Number(row.noise || 0), 0),
    botNoise: rows.reduce((total, row) => total + Number(row.botNoise || 0), 0),
    token: `last ${rows.length} day${rows.length === 1 ? "" : "s"}`,
    retentionDays: 30,
    dateRange: { start: rows[0].date, end: rows.at(-1).date },
    events: mergeHistoryRows(rows, "events"),
    clients: mergeHistoryRows(rows, "clients"),
    hosts: mergeHistoryRows(rows, "hosts"),
    noiseReasons: mergeHistoryRows(rows, "noiseReasons"),
    purchases: mergeHistoryPurchases(rows),
    hourly: mergeHistoryHourly(rows),
    recentEvents,
    purchaseEvents,
    eventLogLimit: config.eventLogLimit
  };
}

function firstValue(source, keys) {
  for (const key of keys) {
    const value = source?.[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return "";
}

function orderDate(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function normalizeOrderPayload(body) {
  const id = String(firstValue(body, ["order_id", "orderId", "orderNo", "order_no", "id", "transaction_id", "transactionId"])).trim();
  const amount = parseMoney(firstValue(body, ["amount", "total", "totalAmount", "total_amount", "value", "revenue"]));
  // No currency in the webhook: left empty here, and the store's saved currency
  // is used when the order is sent on (never a guessed one).
  const currency = String(firstValue(body, ["currency", "currencyCode", "currency_code"]) || "").trim().toUpperCase();
  const createdAt = orderDate(firstValue(body, ["created_at", "createdAt", "ordered_at", "orderedAt", "date", "time"]));
  const tenantId = sanitizeId(firstValue(body, ["tenant_id", "tenantId", "customer_id", "customerId"]) || config.tenantId);
  const containerId = normalizeContainerId(firstValue(body, ["container_id", "containerId"]) || "");
  const orderType = sanitizeId(firstValue(body, ["order_type", "orderType", "channel", "source_type"]) || "store");
  const items = (Array.isArray(body.items) ? body.items : []).slice(0, 100).map((item) => ({
    item_id: String(firstValue(item, ["item_id", "product_id", "id", "sku"]) || "").trim().slice(0, 200),
    item_name: String(firstValue(item, ["item_name", "product_name", "name", "title"]) || "").trim().slice(0, 500),
    price: parseMoney(firstValue(item, ["price", "unit_price", "amount"])),
    quantity: Math.max(1, Number(firstValue(item, ["quantity", "qty"]) || 1))
  })).filter((item) => item.item_id || item.item_name);

  return {
    id,
    amount,
    currency,
    createdAt: createdAt.toISOString(),
    tenantId,
    containerId,
    orderType,
    source: String(body.source || "webhook"),
    // Shopify's own order source, sent by the Shopify app (see orderRecoverySourceSkipReason).
    sourceName: String(body.source_name || "").trim().slice(0, 200),
    // Customer identifiers for purchase-recovery match quality. Captured so the
    // server-side forward can pass the real customer IP (and, later, hashed
    // email/phone) to Meta instead of the panel server's own IP.
    email: String(firstValue(body, ["email", "customer_email", "billing_email"]) || "").trim(),
    phone: String(firstValue(body, ["phone", "customer_phone", "billing_phone"]) || "").trim(),
    firstName: String(firstValue(body, ["first_name", "firstName", "billing_first_name"]) || "").trim(),
    lastName: String(firstValue(body, ["last_name", "lastName", "billing_last_name"]) || "").trim(),
    city: String(firstValue(body, ["city", "billing_city"]) || "").trim(),
    region: String(firstValue(body, ["region", "state", "billing_state"]) || "").trim(),
    postalCode: String(firstValue(body, ["postal_code", "postcode", "billing_postcode"]) || "").trim(),
    country: String(firstValue(body, ["country", "billing_country"]) || "").trim(),
    customerIp: String(firstValue(body, ["customer_ip", "customer_ip_address", "ip"]) || "").trim(),
    customerUserAgent: String(firstValue(body, ["customer_user_agent", "user_agent"]) || "").trim(),
    fbp: String(firstValue(body, ["fbp", "_fbp"]) || "").trim(),
    fbc: String(firstValue(body, ["fbc", "_fbc"]) || "").trim(),
    // TikTok click id (the Shopify app reads it off the order's landing page)
    // and _ttp browser id, when the sender has them.
    ttclid: String(firstValue(body, ["ttclid"]) || "").trim().slice(0, 500),
    ttp: String(firstValue(body, ["ttp", "_ttp"]) || "").trim().slice(0, 500),
    pageLocation: String(firstValue(body, ["page_location", "order_url", "url"]) || "").trim(),
    items,
    raw: body
  };
}

function isOrderWebhookAuthorized(req) {
  if (!config.orderWebhookSecret) return false;
  const bearer = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const secret = req.headers["x-order-webhook-secret"] || bearer;
  return safeEqual(String(secret || ""), config.orderWebhookSecret);
}

function isWooOrderWebhookAuthorized(req, rawBody, secret) {
  if (!secret) return false;
  const signature = String(req.headers["x-wc-webhook-signature"] || "");
  if (!signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("base64");
  return safeEqual(signature, expected);
}

// Laravel Bridge requests are signed over the exact raw body and a short-lived
// timestamp. This prevents payload tampering and rejects captured-request replay.
function isLaravelBridgeAuthorized(req, rawBody, secret) {
  if (!secret) return false;
  const timestamp = String(req.headers["x-tagioo-timestamp"] || "");
  const signature = String(req.headers["x-tagioo-signature"] || "");
  const seconds = Number(timestamp);
  if (!/^\d{10}$/.test(timestamp) || !Number.isFinite(seconds)) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - seconds) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody.toString("utf8")}`).digest("hex");
  return safeEqual(signature, expected);
}

function isShopifyIntegrationAuthorized(req, rawBody, secret) {
  if (!secret) return false;
  const timestamp = String(req.headers["x-tagioo-timestamp"] || "");
  const signature = String(req.headers["x-tagioo-signature"] || "");
  const seconds = Number(timestamp);
  if (!/^\d{10}$/.test(timestamp) || !Number.isFinite(seconds)) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - seconds) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody.toString("utf8")}`).digest("hex");
  return safeEqual(signature, expected);
}

function shopifyPrivacyEmailBody(shop, payload, orders) {
  const customer = payload.customer || {};
  return [
    mailTitle("Shopify customer data request"),
    mailText(`Shopify asked Tagioo for the data stored about one customer of <strong>${escapeHtml(shop)}</strong>. Please pass it on to that customer through your normal, secure support process.`),
    mailDetails([["Customer ID", customer.id], ["Email", customer.email], ["Phone", customer.phone], ["Request ID", payload.data_request?.id]]),
    orders.length ? mailText(`<strong>Stored orders (${orders.length})</strong>`) : mailText("Tagioo has no stored order data for this customer and these order IDs."),
    ...orders.map((order) => mailDetails([
      ["Order", order.id],
      ["Date", order.createdAt],
      ["Total", `${order.amount} ${order.currency}`],
      ["Stored customer data", [order.firstName, order.lastName, order.email, order.phone, order.city, order.region, order.postalCode, order.country].filter(Boolean).join(" · ")]
    ]))
  ].join("");
}

// Paddle signs "ts:body" (colon-joined) with the webhook secret, sent as
// "Paddle-Signature: ts=<unix>;h1=<hex>". https://developer.paddle.com/webhooks/signature-verification
function isPaddleWebhookAuthorized(req, rawBody) {
  return verifyPaddleSignature({
    header: req.headers["paddle-signature"],
    rawBody,
    secret: config.paddleWebhookSecret
  });
}

// WooCommerce sends date_created_gmt as "2026-06-12T08:00:00" with no timezone
// marker, so it must be pinned to UTC before Date parses it as local time.
function wooGmtDate(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  return /(Z|[+-]\d{2}:?\d{2})$/.test(text) ? text : `${text}Z`;
}

function normalizeWooOrderPayload(body, tenantId) {
  const billing = body.billing || {};
  return {
    order_id: String(body.id ?? body.order_id ?? "").trim(),
    total: body.total,
    currency: body.currency,
    created_at: wooGmtDate(body.date_created_gmt || body.date_created),
    tenant_id: tenantId || config.tenantId,
    order_type: sanitizeId(body.created_via || "") || "store",
    status: body.status,
    source: "woocommerce",
    // Flatten billing + client IP so normalizeOrderPayload picks them up for
    // purchase-recovery match quality.
    email: billing.email || "",
    phone: billing.phone || "",
    first_name: billing.first_name || "",
    last_name: billing.last_name || "",
    city: billing.city || "",
    state: billing.state || "",
    postcode: billing.postcode || "",
    country: billing.country || "",
    customer_ip: body.customer_ip_address || ""
  };
}

async function addOrderWebhook(body) {
  return withDbLock(() => addOrderWebhookLocked(body));
}

async function addOrderWebhookLocked(body) {
  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, errors: [loaded.detail || loaded.message || "Database unavailable."] };

  const acceptedAt = new Date().toISOString();
  const order = { ...normalizeOrderPayload(body), receivedAt: acceptedAt };
  if (!order.id) return { ok: false, errors: ["Order id is required."] };

  const data = loaded.data;
  data.orders = data.orders || [];
  // Order numbers are only unique inside a store. Two Laravel/Woo tenants can
  // both have order "1", so panel-level idempotency must include the tenant.
  const index = data.orders.findIndex((item) =>
    item.id === order.id && item.tenantId === order.tenantId && String(item.containerId || "") === String(order.containerId || "")
  );
  if (index === -1) data.orders.push(order);
  else data.orders[index] = { ...data.orders[index], ...order, updatedAt: acceptedAt };

  // Server-side purchase recovery: a real order arrived, so forward it to the
  // tenant's own sGTM as a GA4 Measurement Protocol purchase. GA4 dedupes by
  // transaction_id and Meta CAPI dedupes by event_id (both = order id), so this
  // recovers purchases the browser missed (ad blockers, iOS, payment redirects)
  // without double-counting the ones it caught. Fire-and-forget; never blocks
  // or fails the webhook response.
  const tenant = (data.tenants || []).find((item) => item.id === order.tenantId);
  const tracking = tenant ? trackingForContainer(tenant, data.customerSetupRequests || [], order.containerId) : null;
  if (tenant && order.source === "tagioo-cpanel-bridge" && tracking?.laravelSelfService?.active) {
    setTrackingForContainer(tenant, data.customerSetupRequests || [], order.containerId, {
      ...tracking,
      laravelSelfService: {
        ...tracking.laravelSelfService,
        status: tracking.laravelSelfService.status === "live" ? "live" : "test_received",
        lastOrder: {
          id: order.id,
          amount: order.amount,
          currency: order.currency,
          receivedAt: acceptedAt
        },
        updatedAt: acceptedAt
      }
    });
  }
  const alreadyForwarded = index !== -1 && data.orders[index].forwardedToSgtmAt;
  // Recovery forwards via the gtag /g/collect path, which needs no api_secret —
  // only the measurement id + sGTM domain. (apiSecret was required here when the
  // forward used Measurement Protocol; keeping it gated on apiSecret silently
  // disabled recovery for any tenant that never set one.)
  const forwardable =
    index === -1 &&
    !alreadyForwarded &&
    order.amount > 0 &&
    isPaidOrderStatus(order) &&
    tracking &&
    tracking.measurementId &&
    tracking.domain;
  // Decided here, not in runOrderRecovery, so it also covers the immediate sends
  // below (tenants outside ORDER_RECOVERY_DEDUP_TENANTS, or no event store).
  const sourceSkipReason = forwardable ? orderRecoverySourceSkipReason(order) : "";
  if (sourceSkipReason) {
    const stored = data.orders[index === -1 ? data.orders.length - 1 : index];
    stored.recoverySkippedAt = acceptedAt;
    stored.recoverySkipReason = sourceSkipReason;
    console.log(`[orders] purchase recovery skipped for ${order.id} (${order.tenantId}): ${sourceSkipReason}, source_name=${JSON.stringify(order.sourceName)}`);
  }
  const shouldForward = forwardable && !sourceSkipReason;
  // With the event store available, recovery waits ORDER_RECOVERY_DELAY_MS and
  // then fires only if the browser/app-pixel purchase for this transaction never
  // reached sGTM (see runOrderRecovery). Without it there is nothing to check
  // against, so recovery fires at once as before.
  const dedupRecovery = orderRecoveryDedupEnabled(order.tenantId);
  const delayRecovery = shouldForward && dedupRecovery && Boolean(eventStore) && ORDER_RECOVERY_DELAY_MS > 0;
  if (shouldForward) {
    const stored = data.orders.find((item) =>
      item.id === order.id && item.tenantId === order.tenantId && String(item.containerId || "") === String(order.containerId || "")
    );
    if (stored && delayRecovery) stored.recoveryDueAt = new Date(Date.now() + ORDER_RECOVERY_DELAY_MS).toISOString();
    else if (stored) stored.forwardedToSgtmAt = new Date().toISOString();
  }

  await writeDatabase(data);

  if (shouldForward && !delayRecovery && dedupRecovery) {
    recoverOrderPurchase({ ...tenant, tracking }, order, tracking).catch(() => {});
  } else if (shouldForward && !delayRecovery) {
    // Tenants not yet switched to the deduplicated recovery: unchanged behaviour.
    forwardOrderToSgtm(order, tracking, { legacy: true }).catch(() => {});
    sendOrderToMetaCapi({ ...tenant, tracking }, order).catch(() => {});
  }
  return { ok: true, order, created: index === -1 };
}

// Purchase recovery used to fire the moment the store webhook arrived, so every
// order the browser/app pixel had already sent reached Meta two or three times as
// a server event (pixel hit via sGTM, recovery hit via sGTM, direct CAPI), and
// Meta only documents dedup between browser and server copies. Now the webhook
// waits this long, then recovery is skipped when the pixel purchase for the same
// transaction_id is already in the event store. Ingest runs every
// INGEST_INTERVAL_MS (60s), so the delay must stay well above that.
const ORDER_RECOVERY_DELAY_MS = Math.max(0, Number(process.env.ORDER_RECOVERY_DELAY_SECONDS ?? 180) * 1000);
// Meta rejects events older than 7 days; recovery older than that is pointless.
const ORDER_RECOVERY_MAX_AGE_MS = 7 * 86400000;
// Rollout gate: comma-separated tenant ids that use the delayed, deduplicated
// recovery ("*" = every tenant). Everyone else keeps the old immediate recovery.
const ORDER_RECOVERY_DEDUP_TENANTS = String(process.env.ORDER_RECOVERY_DEDUP_TENANTS || "")
  .split(",").map((id) => id.trim()).filter(Boolean);
function orderRecoveryDedupEnabled(tenantId) {
  return ORDER_RECOVERY_DEDUP_TENANTS.includes("*") || ORDER_RECOVERY_DEDUP_TENANTS.includes(String(tenantId || ""));
}

// Shopify orders that never had a shopper in an online checkout, so a missing
// pixel purchase is expected and recovery must not report one. Returns the skip
// reason, or "" to recover as usual.
// - pos / shopify_draft_order: reserved Shopify values. A draft carries the
//   second when staff complete it in the admin; when the customer pays the
//   invoice link, it goes through the web checkout and arrives as "web".
// - subscription_contract*: renewals charged by a subscription app (the first
//   order is "web"). Shopify does not version this value and changed it once, to
//   subscription_contract_checkout_one in October 2025, hence the prefix match.
// Selling plan IDs and tags can't replace this: first orders carry them too.
// Anything else is recovered: "web", an app ID (headless storefronts and other
// sales channels), and orders from app versions that send no source_name.
function orderRecoverySourceSkipReason(order) {
  if (order.source !== "tagioo-shopify-app") return "";
  const sourceName = String(order.sourceName || "").trim().toLowerCase();
  if (sourceName === "pos") return "pos_order";
  if (sourceName === "shopify_draft_order") return "draft_marked_paid";
  if (sourceName.startsWith("subscription_contract")) return "subscription_renewal";
  return "";
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// True when a log line is a purchase hit for this transaction id. Matches the
// exact id (ep.transaction_id=12 never matches 123) and only purchase events.
function isPurchaseLineForTransaction(line, transactionId) {
  const text = String(line || "");
  if (!/[?&]en=purchase(?:[&\s"]|$)/.test(text)) return false;
  const encoded = escapeRegExp(encodeURIComponent(String(transactionId)));
  return new RegExp(`[?&]ep\\.transaction_id=${encoded}(?:[&\\s"]|$)`).test(text);
}

// Did the browser/app pixel purchase for this order already reach the tenant's
// sGTM? Looks at today's and yesterday's (Dhaka) lines for the tenant, plus
// shared-log lines carrying the tracking host. Recovery has not fired yet when
// this runs, so any match is the pixel's (or the Woo plugin's own server hit).
function browserPurchaseSeen(tenantId, tracking, transactionId) {
  if (!eventStore || !transactionId) return false;
  const host = (() => {
    try { return new URL(tracking.domain).host.toLowerCase(); } catch { return ""; }
  })();
  const dateKeys = [localDateKey(), localDateKey(addDays(new Date(), -1))];
  const lines = eventStore.linesMentioning(`transaction_id=${encodeURIComponent(String(transactionId))}`, dateKeys, tenantId);
  return lines.some((row) => {
    if (row.tenantId && row.tenantId !== tenantId) return false;
    if (!row.tenantId && (!host || !row.line.includes(`host="${host}"`))) return false;
    return isPurchaseLineForTransaction(row.line, transactionId);
  });
}

// A purchase Tagioo sent from the server for one of these orders reached the
// store's sGTM: the hit is in the event log with a 2xx answer.
function serverPurchaseLogged(tenantId, tracking, orders) {
  if (!eventStore) return false;
  const host = (() => {
    try { return new URL(tracking.domain).host.toLowerCase(); } catch { return ""; }
  })();
  const sent = orders.filter((order) => order.forwardedToSgtmAt)
    .sort((a, b) => Date.parse(b.forwardedToSgtmAt) - Date.parse(a.forwardedToSgtmAt)).slice(0, 5);
  return sent.some((order) => {
    const sentAt = new Date(order.forwardedToSgtmAt);
    const dateKeys = [localDateKey(sentAt), localDateKey(addDays(sentAt, 1))];
    return eventStore.linesMentioning(`transaction_id=${encodeURIComponent(String(order.id))}`, dateKeys, tenantId).some((row) =>
      (row.tenantId || (host && row.line.includes(`host="${host}"`)))
      && isPurchaseLineForTransaction(row.line, order.id)
      && / HTTP\/[\d.]+" 2\d\d /.test(row.line));
  });
}

// Whether a connected store has reached a point where the Tagioo app may show
// its review request (rules in shopify-review-flow.js).
function shopifyReviewActivation(data, tenant, shop) {
  const requests = data.customerSetupRequests || [];
  const entry = scopedTrackingEntries(tenant, requests).find((item) => normalizeShopDomain(item.tracking?.shopify?.shop) === shop);
  if (!entry) return "";
  const primaryId = primaryContainerId(tenant, requests);
  const orders = (data.orders || []).filter((order) => order.source === "tagioo-shopify-app" && order.tenantId === tenant.id
    && (order.raw?.shop_domain ? normalizeShopDomain(order.raw.shop_domain) === shop : (order.containerId || primaryId) === entry.containerId));
  const logShape = { customerSetup: { requests }, provisioning: data.provisioning || { requests: [] } };
  const logPath = entry.containerId ? customerAccessLogPaths(logShape, tenant.id, entry.containerId)[0] : "";
  const dayKey = (days) => localDateKey(addDays(new Date(), -days));
  return reviewActivation({
    orders,
    verifiedPurchase: serverPurchaseLogged(tenant.id, entry.tracking, orders),
    connectedAt: entry.tracking.shopify.connectedAt,
    eventDates: eventStore && logPath ? eventStore.tenantDates(tenant.id, dayKey(29), logPath, true) : [],
    weekAgoKey: dayKey(7),
    recentKey: dayKey(2)
  });
}

// Sends one recovered purchase: direct Meta CAPI first (hashed email/phone/name,
// best match quality), then the gtag hit for GA4. When the direct send worked the
// gtag hit carries tagioo_capi_direct=1 so the container's Meta tag skips its
// thinner copy: Meta gets exactly one server Purchase per order. When it did not
// (no Meta creds, no user data, Meta error) the container's Meta tag sends it.
async function recoverOrderPurchase(tenant, order, tracking) {
  const metaDirect = await sendOrderToMetaCapi(tenant, order).catch(() => false);
  await forwardOrderToSgtm(order, tracking, { metaDirect: metaDirect === true, legacy: false });
}

let orderRecoveryRunning = false;
async function runOrderRecovery(now = Date.now()) {
  if (orderRecoveryRunning) return { sent: 0, skipped: 0 };
  orderRecoveryRunning = true;
  const toSend = [];
  let skipped = 0;
  try {
    await withDbLock(async () => {
      const loaded = await readDatabase();
      if (!loaded.available) return;
      const data = loaded.data;
      const due = (data.orders || []).filter((order) =>
        order.recoveryDueAt && !order.forwardedToSgtmAt && !order.recoverySkippedAt && Date.parse(order.recoveryDueAt) <= now
      );
      if (!due.length) return;
      const stamp = new Date(now).toISOString();
      for (const order of due) {
        const tenant = (data.tenants || []).find((item) => item.id === order.tenantId);
        const tracking = tenant ? trackingForContainer(tenant, data.customerSetupRequests || [], order.containerId) : null;
        if (!tracking?.measurementId || !tracking?.domain) {
          order.recoverySkippedAt = stamp;
          order.recoverySkipReason = "no_tracking";
        } else if (now - Date.parse(order.createdAt || order.receivedAt || stamp) > ORDER_RECOVERY_MAX_AGE_MS) {
          order.recoverySkippedAt = stamp;
          order.recoverySkipReason = "too_old";
        } else {
          let seen = false;
          try {
            seen = browserPurchaseSeen(order.tenantId, tracking, order.id);
          } catch (error) {
            // Unknown is treated as missed: a possible duplicate beats a lost sale.
            console.warn(`[orders] pixel purchase lookup for ${order.id} failed: ${error.message}`);
          }
          if (seen) {
            order.recoverySkippedAt = stamp;
            order.recoverySkipReason = "pixel_purchase_seen";
            skipped += 1;
          } else {
            order.forwardedToSgtmAt = stamp;
            toSend.push({ tenant: { ...tenant, tracking }, order: { ...order, items: order.items || [] }, tracking });
          }
        }
      }
      await writeDatabase(data);
    });
  } catch (error) {
    console.error(`[orders] purchase recovery tick failed: ${error.message}`);
  } finally {
    orderRecoveryRunning = false;
  }
  for (const item of toSend) {
    await recoverOrderPurchase(item.tenant, item.order, item.tracking).catch(() => {});
  }
  return { sent: toSend.length, skipped };
}

// Woo / generic statuses that represent a paid conversion. Unpaid carts
// (pending, failed, cancelled, refunded, draft) must not be forwarded.
const UNPAID_ORDER_STATUSES = new Set([
  "pending", "failed", "cancelled", "canceled", "refunded", "trash", "checkout-draft", "draft", "on-hold"
]);
function isPaidOrderStatus(order) {
  const status = String(order.raw?.status || "").trim().toLowerCase();
  if (!status) return true; // generic webhooks without a status are assumed paid orders
  return !UNPAID_ORDER_STATUSES.has(status);
}

// URLSearchParams form-encodes spaces as "+", but sGTM's GA4 client reads gtag
// query values literally, so titles land in GA4 as "Thank+you+for+your+order".
// Real gtag uses %20; a literal "+" is already escaped as %2B, so every "+" left
// in the output is a space.
function gtagQueryString(params) {
  return params.toString().replace(/\+/g, "%20");
}

// Deterministic GA4 client_id (format "uint32.uint32") derived from the order id,
// so webhook retries reuse the same pseudo-user instead of inflating user counts.
function mpClientId(seed) {
  const digest = createHash("sha256").update(String(seed)).digest();
  return `${digest.readUInt32BE(0)}.${digest.readUInt32BE(4)}`;
}

async function forwardOrderToSgtm(order, tracking, { metaDirect = false, legacy = true } = {}) {
  // sGTM's GA4 client only claims the gtag collection paths (/g/collect); it has
  // no client that claims Measurement Protocol (/mp/collect), so MP posts return
  // 400 "unclaimed". Mirror a browser gtag purchase hit instead — the GA4 client
  // parses it and fires both the GA4 tag and the Meta CAPI tag. Both dedupe on
  // transaction_id (Meta event_id falls back to transaction_id), so this never
  // double-counts purchases the browser already caught.
  const params = new URLSearchParams({
    v: "2",
    tid: tracking.measurementId,
    cid: mpClientId(order.id),
    en: "purchase",
    _et: "1",
    cu: order.currency || tracking.currency || "",
    "ep.transaction_id": String(order.id),
    "epn.value": String(order.amount)
  });
  if (!params.get("cu")) params.delete("cu");
  // Same event_id as the app pixel / browser purchase (the order id).
  if (!legacy) params.set("ep.event_id", String(order.id));
  // Meta already got this purchase straight from sendOrderToMetaCapi: tell the
  // container's Meta tag to skip its copy so Meta sees one server event.
  if (metaDirect) params.set("ep.tagioo_capi_direct", "1");
  // event_source_url for Meta attribution, if the order carried one.
  if (order.pageLocation) params.set("dl", order.pageLocation);
  order.items.slice(0, 20).forEach((item, index) => {
    const fields = [];
    if (item.item_id) fields.push(`id${String(item.item_id).replace(/~/g, "")}`);
    if (item.item_name) fields.push(`nm${String(item.item_name).replace(/~/g, "")}`);
    if (item.price > 0) fields.push(`pr${item.price}`);
    if (item.quantity > 0) fields.push(`qt${item.quantity}`);
    if (fields.length) params.set(`pr${index + 1}`, fields.join("~"));
  });
  // Who bought, for the container's TikTok (and Meta) tags. Hashed here, like
  // the Shopify pixel does, so no plain email or phone reaches the tracking
  // domain's access log. phone_number is Meta's digits-only form, phone_e164
  // TikTok's +digits form. Click ids go as sent.
  // A local phone gets the buyer's country code (the order's country, else the
  // store's), and names and address go in Meta's match form, for every country.
  const buyerCountry = order.country;
  const homeCountry = storeCountry({ defaultCountry: tracking.defaultCountry, currency: tracking.currency || order.currency });
  const matchParams = [["email_address", "em", order.email], ["phone_number", "ph", order.phone], ["first_name", "fn", order.firstName],
    ["last_name", "ln", order.lastName], ["city", "ct", order.city], ["region", "st", order.region], ["postal_code", "zp", order.postalCode], ["country", "country", order.country]];
  for (const [param, key, value] of matchParams) {
    const hashed = sha256Match(key, value, buyerCountry, homeCountry);
    if (hashed) params.set(`ep.user_data.${param}`, hashed);
  }
  const phoneE164Hash = sha256PhoneE164(order.phone, buyerCountry, homeCountry);
  if (phoneE164Hash) params.set("ep.user_data.phone_e164", phoneE164Hash);
  if (order.ttclid) params.set("ep.ttclid", order.ttclid);
  if (order.ttp) params.set("ep.ttp", order.ttp);
  const endpoint = `${tracking.domain}/g/collect?${legacy ? params.toString() : gtagQueryString(params)}`;
  // Match quality: this fetch originates from the panel server, so without this
  // header Meta CAPI would record the panel's IP as the buyer's. Forward the real
  // customer IP via X-Forwarded-For — the Meta CAPI template reads it for
  // client_ip_address. Best-effort: if the tenant's nginx overwrites it, no harm.
  const headers = { "content-type": "text/plain;charset=UTF-8" };
  if (order.customerIp) headers["X-Forwarded-For"] = order.customerIp;
  if (order.customerUserAgent) headers["User-Agent"] = order.customerUserAgent;
  const forwardedCookies = [];
  if (order.fbp) forwardedCookies.push(`_fbp=${order.fbp}`);
  if (order.fbc) forwardedCookies.push(`_fbc=${order.fbc}`);
  if (forwardedCookies.length) headers.Cookie = forwardedCookies.join("; ");
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers
    });
    if (!response.ok) {
      console.warn(`[orders] sGTM purchase forward for ${order.id} returned ${response.status}`);
    }
  } catch (error) {
    console.warn(`[orders] sGTM purchase forward for ${order.id} failed: ${error.message}`);
  }
}

// tagioo.com's own marketing/funnel tracking — distinct from any customer
// tenant's tracking config above. Same gtag /g/collect mechanism (GA4 client
// fires GA4 + the in-container Meta CAPI tag from one hit), pointed at
// tagioo's own container so signup/upgrade conversions land on tagioo's own
// GA4 property + Meta pixel, not the customer's.
const TAGIOO_OWN_TRACKING = {
  measurementId: process.env.TAGIOO_GA4_MEASUREMENT_ID || "G-BS35TPGHR8",
  domain: process.env.TAGIOO_SGTM_DOMAIN || "https://server.tagioo.com",
  // Pixel id isn't secret (already shipped client-side in the pixel base tag),
  // safe to default. The CAPI access token IS a secret — env var only, never
  // a hardcoded fallback, since this file is committed to git.
  metaPixelId: process.env.TAGIOO_META_PIXEL_ID || "1039411801891124",
  metaCapiToken: process.env.TAGIOO_META_CAPI_TOKEN || "",
  // Activate only after publishing the Meta-only mapping and GA4 exception in sGTM.
  metaViaGtm: process.env.TAGIOO_META_VIA_GTM === "true",
  // Optional, for testing only: while set, Tagioo's direct Meta CAPI events carry
  // this test_event_code so they appear in Events Manager → Test Events. Events
  // sent with a test code are not counted as real conversions: unset it after.
  metaTestEventCode: String(process.env.TAGIOO_META_TEST_EVENT_CODE || "").trim(),
  // Office/VPN IPs whose visits must never reach tagioo's own GA4/Meta.
  // Comma-separated. Visitors can also opt out with ?internal=1 (tg_internal cookie).
  internalIps: String(process.env.TAGIOO_INTERNAL_IPS || "").split(",").map((ip) => ip.trim()).filter(Boolean)
};

// The "already sent to Meta CAPI" flag that tells the server container's Meta
// tag to skip its copy. Only set when the direct send can actually happen:
// without a CAPI token the direct copy is dropped, and skipping the container's
// copy as well would leave Meta with no server event at all.
function tagiooCapiDirect() {
  return Boolean(TAGIOO_OWN_TRACKING.metaViaGtm || (TAGIOO_OWN_TRACKING.metaPixelId && TAGIOO_OWN_TRACKING.metaCapiToken));
}

// Marks an own-funnel Meta event built from internal/test traffic. A Symbol so
// it can never be serialized into the payload sent to Meta.
const TAGIOO_INTERNAL_EVENT = Symbol("tagiooInternal");

// Snapshot the real visitor's match signals off an inbound request. Everything
// below sends to Meta server-to-server, which by default carries NONE of this —
// Meta then sees this VPS's own IP/UA on every event and match quality collapses
// (Lead sat at 3.0/10 for exactly this reason). Tagioo's own funnel only; never
// touches a customer tenant's tracking.
function tagiooVisitorContext(req) {
  if (!req || !req.headers) return null;
  const cookies = parseCookies(req.headers.cookie);
  const ip = getClientIp(req);
  // event_source_url is stripped of its query string on purpose: /signup can
  // carry ?email= prefill and that must never leave the box in a URL.
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "tagioo.com").split(",")[0].trim();
  const proto = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
  const path = String(req.url || "/").split("?")[0];
  // fbevents.js normally writes _fbc itself, but only once the pixel has loaded.
  // Rebuild it from the raw ?fbclid= when the ad click is still mid-landing.
  let fbc = cookies._fbc || "";
  if (!fbc) {
    const fbclid = new URL(req.url || "/", `${proto}://${host}`).searchParams.get("fbclid");
    if (fbclid) fbc = `fb.1.${Date.now()}.${fbclid}`;
  }
  return {
    ip: ip && ip !== "unknown" ? ip : "",
    ua: String(req.headers["user-agent"] || ""),
    fbp: cookies._fbp || "",
    fbc,
    gaClientId: /^GA\d+\.\d+\.(\d+\.\d+)$/.exec(cookies._ga || "")?.[1] || "",
    gaSessionId: (() => {
      const value = cookies["_ga_" + TAGIOO_OWN_TRACKING.measurementId.replace(/^G-/, "")] || "";
      return /^GS1\.\d+\.(\d+)\./.exec(value)?.[1] || /^GS2\.\d+\.s(\d+)/.exec(value)?.[1] || "";
    })(),
    vid: cookies.tg_vid || "",
    url: `${proto}://${host}${path}`,
    internal: cookies.tg_internal === "1" || (TAGIOO_OWN_TRACKING.internalIps || []).includes(ip)
  };
}

// Merge a visitor snapshot into a Meta CAPI event. Mutates and returns `event`.
function applyTagiooVisitorContext(event, visitor) {
  if (!visitor) return event;
  if (visitor.internal) event[TAGIOO_INTERNAL_EVENT] = true;
  const ud = (event.user_data ||= {});
  if (visitor.ip) ud.client_ip_address = visitor.ip;
  if (visitor.ua) ud.client_user_agent = visitor.ua;
  if (visitor.fbp) ud.fbp = visitor.fbp;
  if (visitor.fbc) ud.fbc = visitor.fbc;
  // tg_vid is tagioo's own stable per-visitor cookie (90d, set on the first
  // marketing or /signup view). Hashed it's a valid external_id, so every event
  // gets one for free; post-signup events also carry the hashed tenant id.
  if (visitor.vid) {
    const ext = sha256Hex(visitor.vid);
    if (ext && !(ud.external_id || []).includes(ext)) ud.external_id = [...(ud.external_id || []), ext];
  }
  if (visitor.url) event.event_source_url = visitor.url;
  return event;
}

// Meta rejects events older than 7 days and any event dated in the future. Backdate to
// `when` where that's inside the window, else fall back to now — a slightly-off event
// still lands, whereas a rejected one is lost entirely.
function capiEventTime(when) {
  const now = Date.now();
  const at = Date.parse(when || "");
  if (!Number.isFinite(at) || at > now || now - at > 7 * 86400000) return Math.floor(now / 1000);
  return Math.floor(at / 1000);
}

// Fire one tagioo-own Meta CAPI event. Centralises the pixel/token guard and the
// throwaway tenant shape sendMetaOfflineConversions expects.
// Warned at most once per process: a missing token silently drops every self-tracking
// event while GA4 (no token gate) keeps looking healthy, which reads from the outside as
// "Meta won't spend our budget" with nothing in the logs to explain it.
let warnedMissingTagiooCapiToken = false;

async function sendTagiooOwnMetaEvent(event, label) {
  if (event[TAGIOO_INTERNAL_EVENT]) return;
  if (TAGIOO_OWN_TRACKING.metaViaGtm) {
    const names = { Lead: "generate_lead", CompleteRegistration: "sign_up", InitiateCheckout: "begin_checkout", AddPaymentInfo: "add_payment_info", StartTrial: "start_trial", Subscribe: "subscribe", Purchase: "purchase", PageView: "page_view", ViewContent: "view_item", Contact: "contact", Schedule: "schedule" };
    const name = names[event.event_name];
    if (!name) return;
    const ud = event.user_data || {};
    const custom = event.custom_data || {};
    const eventParams = { "ep.tagioo_capi_direct": "0", "ep.event_id": event.event_id, "epn.event_time": String(event.event_time) };
    const fields = { em: "email_address", ph: "phone_number", fn: "first_name", ln: "last_name", country: "country", external_id: "external_id" };
    for (const [key, field] of Object.entries(fields)) {
      const value = Array.isArray(ud[key]) ? ud[key][0] : ud[key];
      if (value) eventParams[`ep.user_data.${field}`] = value;
    }
    if (custom.currency) eventParams.cu = custom.currency;
    if (custom.value !== undefined) eventParams["epn.value"] = String(custom.value);
    if (custom.order_id) eventParams["ep.transaction_id"] = custom.order_id;
    if (custom.content_name) eventParams["ep.content_name"] = custom.content_name;
    await forwardTagiooOwnEvent(`tagioo_meta_${name}`, {
      seed: event.event_id, eventParams, pageLocation: event.event_source_url,
      visitor: { ip: ud.client_ip_address, ua: ud.client_user_agent, fbp: ud.fbp, fbc: ud.fbc }
    });
    return;
  }
  if (!TAGIOO_OWN_TRACKING.metaPixelId || !TAGIOO_OWN_TRACKING.metaCapiToken) {
    if (!warnedMissingTagiooCapiToken) {
      warnedMissingTagiooCapiToken = true;
      const missing = [
        TAGIOO_OWN_TRACKING.metaPixelId ? "" : "TAGIOO_META_PIXEL_ID",
        TAGIOO_OWN_TRACKING.metaCapiToken ? "" : "TAGIOO_META_CAPI_TOKEN"
      ].filter(Boolean).join(" + ");
      console.warn(`[tagioo-self-track] ${missing} not set — dropping ALL tagioo-own Meta CAPI events (first drop: ${label}). Ad optimization is blind until this is fixed; run "pm2 restart tagioo --update-env" after setting it.`);
    }
    return;
  }
  const testEventCode = TAGIOO_OWN_TRACKING.metaTestEventCode || "";
  const tagiooOwnTenant = { tracking: { meta: { pixelId: TAGIOO_OWN_TRACKING.metaPixelId, capiToken: TAGIOO_OWN_TRACKING.metaCapiToken, testEventCode } } };
  try {
    const result = await sendMetaOfflineConversions(tagiooOwnTenant, [event], { useTestCode: Boolean(testEventCode) });
    if (!result.ok) {
      console.warn(`[tagioo-self-track] Meta CAPI ${label} send: ${(result.fbErrors || [result.reason]).join("; ")}`);
    }
  } catch (error) {
    console.warn(`[tagioo-self-track] Meta CAPI ${label} send failed: ${error.message}`);
  }
}

async function forwardTagiooOwnEvent(eventName, { seed, eventParams = {}, pageLocation, visitor } = {}) {
  if (visitor?.internal) return;
  const params = new URLSearchParams({
    v: "2",
    tid: TAGIOO_OWN_TRACKING.measurementId,
    cid: visitor?.gaClientId || mpClientId(visitor?.vid || seed),
    en: eventName,
    _et: "1",
    // Every server forward has a richer direct CAPI twin (hashed email etc.).
    // The Tagioo Meta CAPI template skips flagged hits so Meta gets one server
    // copy per event_id instead of a second, email-less one.
    ...(tagiooCapiDirect() ? { "ep.tagioo_capi_direct": "1" } : {}),
    ...eventParams
  });
  if (visitor?.gaSessionId) params.set("sid", visitor.gaSessionId);
  if (pageLocation) params.set("dl", pageLocation);
  else if (visitor?.url) params.set("dl", visitor.url);
  const endpoint = `${TAGIOO_OWN_TRACKING.domain}/g/collect?${gtagQueryString(params)}`;
  // Without these headers the hit looks like it came from the VPS itself: GA4
  // geolocates every signup to the datacentre and the in-container Meta tag has
  // no usable IP/UA/cookies. Nginx in front of sGTM appends its own hop to
  // x-forwarded-for, so the visitor stays first in the list.
  const headers = { "content-type": "text/plain;charset=UTF-8" };
  if (visitor?.ip) headers["x-forwarded-for"] = visitor.ip;
  if (visitor?.ua) headers["user-agent"] = visitor.ua;
  const forwardedCookies = [];
  if (visitor?.fbp) forwardedCookies.push(`_fbp=${visitor.fbp}`);
  if (visitor?.fbc) forwardedCookies.push(`_fbc=${visitor.fbc}`);
  if (forwardedCookies.length) headers.cookie = forwardedCookies.join("; ");
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers
    });
    if (!response.ok) {
      console.warn(`[tagioo-self-track] ${eventName} forward returned ${response.status}`);
    }
  } catch (error) {
    console.warn(`[tagioo-self-track] ${eventName} forward failed: ${error.message}`);
  }
}

// Hashed name parts from a "Firstname Lastname" string.
function tagiooNameParts(fullNameRaw) {
  const fullName = String(fullNameRaw || "").trim();
  const [firstName, ...rest] = fullName.split(/\s+/);
  return { firstName, lastName: rest.join(" ") };
}

// Direct Meta CAPI send for the Lead fired when a visitor submits a valid signup
// form (POST /signup — the verification code is emailed). It used to fire on
// every GET /signup view, which counted bots, link previews and reloads as leads
// with no fbp. Shares eventId with the browser pixel copy pushed on /verify.
async function sendTagiooLeadToMetaCapi(visitor, eventId, values = {}) {
  const { firstName, lastName } = tagiooNameParts(values.fullName);
  const userData = {};
  const em = sha256Match("em", values.email); if (em) userData.em = [em];
  const ph = sha256Match("ph", values.phone, values.country); if (ph) userData.ph = [ph];
  const fn = sha256Match("fn", firstName); if (fn) userData.fn = [fn];
  const ln = sha256Match("ln", lastName); if (ln) userData.ln = [ln];
  const country = sha256Match("country", values.country); if (country) userData.country = [country];
  const event = applyTagiooVisitorContext({
    event_name: "Lead",
    event_time: Math.floor(Date.now() / 1000),
    action_source: "website",
    event_id: eventId,
    user_data: userData
  }, visitor);
  if (!Object.keys(event.user_data).length) return;
  await sendTagiooOwnMetaEvent(event, "generate_lead");
}

// Direct Meta CAPI send for tagioo's own CompleteRegistration, mirroring
// sendOrderToMetaCapi below: the gtag forward above only reaches Meta through
// the in-container tag, so this carries the hashed email/phone/name plus the
// visitor's own IP/UA/fbp/fbc/external_id. Shares eventId with the gtag hit's
// ep.event_id so Meta dedupes to one CompleteRegistration instead of counting
// both. No-ops silently if TAGIOO_META_CAPI_TOKEN isn't set.
async function sendTagiooSignupToMetaCapi(values, eventId, visitor, tenantId = "") {
  const { firstName, lastName } = tagiooNameParts(values.fullName);

  const userData = {};
  const ext = sha256Hex(tenantId); if (ext) userData.external_id = [ext];
  const em = sha256Match("em", values.email); if (em) userData.em = [em];
  const ph = sha256Match("ph", values.phone, values.country); if (ph) userData.ph = [ph];
  const fn = sha256Match("fn", firstName); if (fn) userData.fn = [fn];
  const ln = sha256Match("ln", lastName); if (ln) userData.ln = [ln];
  const country = sha256Match("country", values.country); if (country) userData.country = [country];

  const event = applyTagiooVisitorContext({
    event_name: "CompleteRegistration",
    event_time: Math.floor(Date.now() / 1000),
    action_source: "website",
    event_id: eventId,
    user_data: userData
  }, visitor);
  if (!Object.keys(event.user_data).length) return;
  await sendTagiooOwnMetaEvent(event, "sign_up");
}

// Same idea as sendTagiooSignupToMetaCapi, for the paid-conversion side: hashed
// email/phone/name from the tenant record (set at signup). Payment confirmation
// runs in an OWNER session, so there is no visitor request to read — the buyer's
// own IP/UA/fbp/fbc snapshot is replayed from tenant.tracking.tagiooVisitor,
// stored when they signed up. Shares eventId with the gtag hit so Meta dedupes
// to one Purchase.
async function sendTagiooPurchaseToMetaCapi(tenant, payment, eventId) {
  const { firstName, lastName } = tagiooNameParts(tenant?.nameFromEmail ? "" : tenant?.fullName);

  const userData = {};
  const em = sha256Match("em", tenant?.email); if (em) userData.em = [em];
  const ph = sha256Match("ph", tenant?.phone, tenant?.country); if (ph) userData.ph = [ph];
  const fn = sha256Match("fn", firstName); if (fn) userData.fn = [fn];
  const ln = sha256Match("ln", lastName); if (ln) userData.ln = [ln];
  const country = sha256Match("country", tenant?.country); if (country) userData.country = [country];
  const ext = sha256Hex(tenant?.id); if (ext) userData.external_id = [ext];

  const value = Number(payment.amount);
  const event = applyTagiooVisitorContext({
    event_name: "Purchase",
    // The buyer paid at claim time; this runs whenever the owner gets round to
    // confirming, which can be a day later. Meta attributes on event_time, so
    // stamping "now" can push a conversion outside the click window and the ad
    // that produced it loses credit.
    event_time: capiEventTime(payment.claimedAt),
    action_source: "website",
    event_id: eventId,
    user_data: userData,
    custom_data: {
      currency: payment.currency || "BDT",
      order_id: String(payment.id),
      ...(Number.isFinite(value) ? { value } : {})
    }
  }, storedTagiooVisitor(tenant));
  if (!Object.keys(event.user_data).length) return;
  await sendTagiooOwnMetaEvent(event, "purchase");
}

// Mid-funnel pair between CompleteRegistration and the manually-confirmed Purchase.
// Without these, Meta sees free signup and then nothing until the owner confirms a bKash
// payment hours or days later — too sparse and too delayed to optimize on. Both carry the
// tenant's hashed identifiers plus the signup-time visitor snapshot, and share an event_id
// with a matching gtag forward so Meta dedupes each to a single event.
//
// InitiateCheckout: a paid plan was staged and the payment page shown.
// AddPaymentInfo:   the buyer submitted a bKash/Nagad transaction ID — the real moment of
//                   purchase intent, since owner confirmation after it is bookkeeping.
function tagiooBuyerUserData(tenant) {
  const { firstName, lastName } = tagiooNameParts(tenant?.nameFromEmail ? "" : tenant?.fullName);
  const userData = {};
  const em = sha256Match("em", tenant?.email); if (em) userData.em = [em];
  const ph = sha256Match("ph", tenant?.phone, tenant?.country); if (ph) userData.ph = [ph];
  const fn = sha256Match("fn", firstName); if (fn) userData.fn = [fn];
  const ln = sha256Match("ln", lastName); if (ln) userData.ln = [ln];
  const country = sha256Match("country", tenant?.country); if (country) userData.country = [country];
  const ext = sha256Hex(tenant?.id); if (ext) userData.external_id = [ext];
  return userData;
}

async function sendTagiooFunnelEventToMetaCapi(eventName, tenant, { eventId, plan, amount, currency = "BDT", orderId, when, visitor } = {}) {
  const value = Number(amount);
  const event = applyTagiooVisitorContext({
    event_name: eventName,
    event_time: capiEventTime(when),
    action_source: "website",
    event_id: eventId,
    user_data: tagiooBuyerUserData(tenant),
    custom_data: {
      currency,
      ...(plan ? { content_name: String(plan) } : {}),
      ...(orderId ? { order_id: String(orderId) } : {}),
      ...(Number.isFinite(value) ? { value } : {})
    }
  }, visitor || storedTagiooVisitor(tenant));
  if (!Object.keys(event.user_data).length) return;
  await sendTagiooOwnMetaEvent(event, eventName);
}

// Server copy of a /founding page event (checked by parseFunnelEvent). `tenant` is
// the signed-in visitor's workspace once the inline signup created one; it adds the
// hashed email and user ID. The browser pushed the same event_id to the dataLayer.
async function sendTagiooFoundingEventToMetaCapi(funnelEvent, visitor, tenant = null) {
  const userData = tenant ? tagiooBuyerUserData(tenant) : {};
  if (!userData.em && funnelEvent.emailHash) userData.em = [funnelEvent.emailHash];
  const event = applyTagiooVisitorContext({
    event_name: funnelEvent.name,
    event_time: Math.floor(Date.now() / 1000),
    action_source: "website",
    event_id: funnelEvent.eventId,
    user_data: userData,
    ...(funnelEvent.name === "InitiateCheckout"
      ? { custom_data: { ...(epsAvailableFor(tenant) ? { currency: "BDT", value: tenant?.pendingBillingCycle === "bimonthly" ? BD_OFFER.twoMonths : BD_OFFER.firstMonth } : { currency: "USD", value: FOUNDING_FIRST_MONTH_USD }), content_name: String(tenant?.pendingPlan || "") } }
      : funnelEvent.contentName ? { custom_data: { content_name: funnelEvent.contentName } } : {})
  }, visitor);
  if (!Object.keys(event.user_data).length) return;
  await sendTagiooOwnMetaEvent(event, funnelEvent.name);
}

// Visitor signals for a request made by a page's script: the event happened on the
// page, not on the API address.
function tagiooPageVisitorContext(req, page) {
  const visitor = tagiooVisitorContext(req);
  return visitor ? { ...visitor, url: new URL(page, visitor.url).href } : visitor;
}

// Fire one mid-funnel step to BOTH tagioo's own GA4 (via the gtag forward) and Meta CAPI,
// sharing an event_id so Meta dedupes the pair. Resolves the tenant itself so callers stay
// one line. Never throws — attribution must not fail a plan change or a payment claim.
async function trackTagiooCheckoutStep(step, { tenantId, plan, amount, orderId, when, visitor } = {}) {
  const spec = {
    initiate_checkout: { ga: "begin_checkout", meta: "InitiateCheckout" },
    add_payment_info: { ga: "add_payment_info", meta: "AddPaymentInfo" }
  }[step];
  if (!spec || !tenantId) return;
  try {
    const loaded = await readDatabase();
    if (!loaded.available) return;
    const tenant = (loaded.data.tenants || []).find((item) => item.id === tenantId);
    if (!tenant) return;
    if (visitor) await saveTagiooVisitorContext(tenantId, visitor);
    const eventId = `${step}_${orderId || tenantId}`;
    // Paddle checkout pushes GA4 begin_checkout from Paddle.js; send only the
    // deduplicating Meta event here, in the USD amount shown at checkout.
    const paddle = step === "initiate_checkout" ? paddleCheckoutConfigFor(tenant, loaded.data) : { enabled: false };
    if (paddle.enabled) {
      await sendTagiooFunnelEventToMetaCapi(spec.meta, tenant, { eventId, plan, amount: paddle.usdAmount, currency: "USD", orderId, when, visitor });
      return;
    }
    const value = Number(amount);
    await forwardTagiooOwnEvent(spec.ga, {
      seed: tenantId,
      visitor: visitor || storedTagiooVisitor(tenant),
      eventParams: {
        cu: "BDT",
        "ep.plan": String(plan || ""),
        "ep.tenant_id": tenantId,
        "ep.event_id": eventId,
        ...(Number.isFinite(value) ? { "epn.value": String(value) } : {}),
        ...(orderId ? { "ep.transaction_id": String(orderId) } : {})
      }
    });
    await sendTagiooFunnelEventToMetaCapi(spec.meta, tenant, { eventId, plan, amount, orderId, when, visitor });
  } catch {
    // Ignored on purpose — see above.
  }
}

// Leaving for the EPS page is the buyer's last step on Tagioo. Same signal the manual
// flow sends with a transaction ID; it also refreshes the match data the Purchase uses.
function trackEpsPaymentStarted(session, checkout, req) {
  if (!checkout || checkout.kind !== "plan") return;
  trackTagiooCheckoutStep("add_payment_info", {
    tenantId: session.tenantId,
    plan: checkout.plan,
    amount: checkout.amount,
    orderId: checkout.invoiceNo,
    visitor: tagiooVisitorContext(req)
  }).catch(() => {});
}

// Replay a stored signup-time visitor snapshot. IP and user agent are dropped
// once they're older than a week: Meta treats a stale IP/UA pair as a wrong
// signal rather than a missing one, while fbp/fbc/tg_vid stay valid for months.
function storedTagiooVisitor(tenant) {
  const saved = tenant?.tracking?.tagiooVisitor;
  if (!saved) return null;
  const savedAt = Date.parse(saved.at || "");
  const fresh = Number.isFinite(savedAt) && Date.now() - savedAt < 7 * 24 * 60 * 60 * 1000;
  return {
    ip: fresh ? saved.ip || "" : "",
    ua: fresh ? saved.ua || "" : "",
    fbp: saved.fbp || "",
    fbc: saved.fbc || "",
    gaClientId: saved.gaClientId || "",
    gaSessionId: Number.isFinite(savedAt) && Date.now() - savedAt < 30 * 60 * 1000 ? saved.gaSessionId || "" : "",
    vid: saved.vid || "",
    url: saved.url || "",
    internal: Boolean(saved.internal)
  };
}

// Persist the signup-time visitor snapshot on the tenant so a later owner-side
// payment confirmation can still attribute the Purchase to the real buyer.
// Additive key under `tracking` — nothing on the customer tracking read path
// looks at it.
async function saveTagiooVisitorContext(tenantId, visitor) {
  if (!tenantId || !visitor) return;
  try {
    // Read-modify-write of the whole tenant list — take the same lock the billing
    // writes use so this can't clobber a concurrent plan/payment change.
    await withDbLock(async () => {
      const loaded = await readDatabase();
      if (!loaded.available) return;
      const data = loaded.data;
      const index = (data.tenants || []).findIndex((tenant) => tenant.id === tenantId);
      if (index === -1) return;
      const tracking = { ...(data.tenants[index].tracking || {}) };
      tracking.tagiooVisitor = { at: new Date().toISOString(), ...visitor };
      data.tenants[index] = { ...data.tenants[index], tracking };
      await writeDatabase(data);
    });
  } catch {
    // Attribution bookkeeping must never fail a signup or a payment claim.
  }
}

// Direct Meta Conversions API send for a recovered order, reusing the offline
// hashing (sha256Hex) and sender (sendMetaOfflineConversions). Runs alongside the
// gtag forward: the gtag path covers GA4 and triggers the in-container Meta tag
// (IP/UA match only), while this adds hashed email/phone/name/geo for high match
// quality. Both carry event_id = order.id, so Meta dedupes to a single Purchase
// and merges the richer user data — no double counting. Fire-and-forget.
async function sendOrderToMetaCapi(tenant, order) {
  const meta = (tenant && tenant.tracking && tenant.tracking.meta) || {};
  if (!meta.pixelId || !meta.capiToken) return;

  const userData = {};
  const homeCountry = storeCountry({ defaultCountry: tenant.tracking.defaultCountry, currency: tenant.tracking.currency || order.currency });
  for (const [key, value] of [["em", order.email], ["ph", order.phone], ["fn", order.firstName], ["ln", order.lastName],
    ["ct", order.city], ["st", order.region], ["zp", order.postalCode], ["country", order.country]]) {
    const hashed = sha256Match(key, value, order.country, homeCountry);
    if (hashed) userData[key] = [hashed];
  }
  if (order.customerIp) userData.client_ip_address = order.customerIp;
  if (order.customerUserAgent) userData.client_user_agent = order.customerUserAgent;
  if (order.fbp) userData.fbp = order.fbp;
  if (order.fbc) userData.fbc = order.fbc;
  // Meta needs at least one user-data key to match the event to a person.
  if (!Object.keys(userData).length) return;

  const customData = { currency: order.currency || tenant.tracking.currency || "", order_id: String(order.id) };
  if (!customData.currency) delete customData.currency;
  const value = Number(order.amount);
  if (Number.isFinite(value)) customData.value = value;
  if (order.items.length) {
    customData.content_type = "product";
    customData.content_ids = order.items.map((item) => String(item.item_id || "")).filter(Boolean);
    customData.contents = order.items.map((item) => ({
      id: String(item.item_id || ""),
      quantity: item.quantity || 1,
      item_price: item.price || 0
    })).filter((item) => item.id);
    customData.num_items = order.items.reduce((total, item) => total + Number(item.quantity || 1), 0);
  }

  const event = {
    event_name: "Purchase",
    event_time: offlineEventTime(order.createdAt),
    action_source: "website",
    event_id: String(order.id),
    user_data: userData,
    custom_data: customData
  };
  if (order.pageLocation) event.event_source_url = order.pageLocation;

  try {
    const result = await sendMetaOfflineConversions(tenant, [event], { useTestCode: false });
    if (!result.ok) {
      console.warn(`[orders] Meta CAPI recovery for ${order.id}: ${(result.fbErrors || [result.reason]).join("; ")}`);
    }
    return Boolean(result.ok);
  } catch (error) {
    console.warn(`[orders] Meta CAPI recovery for ${order.id} failed: ${error.message}`);
    return false;
  }
}

// Live tracking self-test for the Setup Assistant. Confirms the two things a
// customer can silently get wrong: (1) the sGTM container is published and its
// GA4 client claims the gtag path, (2) the Meta pixel id + CAPI token are valid.
// A green wizard otherwise proves neither — traffic can exist while Meta is dead.
async function verifyTenantTracking(tenant) {
  const tracking = (tenant && tenant.tracking) || {};
  const checks = {};

  // 1. Container + GA4 client. A non-commerce event name keeps purchase metrics
  // clean; an unpublished container has no client to claim it and returns 4xx.
  if (tracking.domain && tracking.measurementId) {
    const params = new URLSearchParams({
      v: "2",
      tid: tracking.measurementId,
      cid: mpClientId(`verify-${tenant.id}`),
      en: "tagioo_verify",
      _et: "1"
    });
    try {
      const r = await fetch(`${tracking.domain}/g/collect?${params.toString()}`, {
        method: "POST",
        headers: { "content-type": "text/plain;charset=UTF-8" }
      });
      checks.container = r.ok
        ? { ok: true, detail: "sGTM reachable and the GA4 client is live (container published)." }
        : { ok: false, detail: `sGTM returned ${r.status}. Import server.json into Server GTM and click Publish.` };
    } catch (error) {
      checks.container = { ok: false, detail: `Could not reach ${tracking.domain}: ${error.message}. Check DNS/SSL.` };
    }
  } else {
    checks.container = { ok: false, detail: "Set your GA4 Measurement ID and tracking domain first." };
  }

  // 2. GA4 forward creds. The container check proves sGTM claims the hit, but the
  // server-side GA4 tag forwards to Google with measurementId + apiSecret — an
  // invalid/blank secret breaks GA4 silently while the container check stays green.
  // The MP debug endpoint validates the pair without recording data.
  if (tracking.measurementId && tracking.apiSecret) {
    try {
      const r = await fetch(
        `https://www.google-analytics.com/debug/mp/collect?measurement_id=${encodeURIComponent(tracking.measurementId)}&api_secret=${encodeURIComponent(tracking.apiSecret)}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            client_id: mpClientId(`verify-${tenant.id}`),
            events: [{ name: "tagioo_verify", params: { engagement_time_msec: 1 } }]
          })
        }
      );
      const body = await r.json().catch(() => ({}));
      const messages = Array.isArray(body.validationMessages) ? body.validationMessages : [];
      checks.ga4 = r.ok && messages.length === 0
        ? { ok: true, detail: "GA4 Measurement ID + API secret valid. sGTM can forward events to GA4." }
        : { ok: false, detail: `GA4 rejected the pair: ${messages.map((m) => m.description || m.code).join("; ") || `HTTP ${r.status}`}. Check Measurement ID + API secret.` };
    } catch (error) {
      checks.ga4 = { ok: false, detail: `Could not validate GA4 creds: ${error.message}.` };
    }
  } else {
    checks.ga4 = { ok: false, detail: "Add your GA4 Measurement ID and API secret to verify forwarding to GA4." };
  }

  // 3. Meta CAPI creds. test_event_code keeps this out of production reporting;
  // events_received > 0 with no error means the pixel id + token are valid.
  const meta = tracking.meta || {};
  if (meta.pixelId && meta.capiToken) {
    const verifyTenant = {
      ...tenant,
      tracking: { ...tracking, meta: { ...meta, testEventCode: meta.testEventCode || "TAGIOO_VERIFY" } }
    };
    const event = {
      event_name: "Purchase",
      event_time: Math.floor(Date.now() / 1000),
      action_source: "website",
      event_id: `tagioo-verify-${Date.now()}`,
      user_data: { external_id: [sha256Hex(`tagioo-verify-${tenant.id}`)] },
      custom_data: { currency: "BDT", value: 0 }
    };
    const result = await sendMetaOfflineConversions(verifyTenant, [event], { useTestCode: true });
    checks.meta = result.ok && result.sent > 0
      ? { ok: true, detail: "Meta pixel + CAPI token valid. Test event delivered — see Events Manager → Test Events." }
      : { ok: false, detail: `Meta rejected the test: ${(result.fbErrors || [result.reason || "unknown error"]).join("; ")}. Check pixel id + CAPI token.` };
  } else {
    checks.meta = { ok: false, detail: "Add your Meta Pixel ID and Conversions API token first." };
  }

  return { ok: Boolean(checks.container?.ok && checks.ga4?.ok && checks.meta?.ok), checks, at: new Date().toISOString() };
}

// The tracking config of the container a Shopify store is connected to (the
// Tagioo app records the shop on it), else the workspace's primary container.
function shopifyTrackingEntry(tenant, requests, shop) {
  const entries = scopedTrackingEntries(tenant, requests);
  return entries.find((entry) => entry.tracking?.shopify?.shop === shop) || entries[0] || null;
}

// Web GTM template for the Shopify app's optional web container: the Shopify
// variant (page_view custom event from the Tagioo web GTM theme app embed),
// GA4 plus Meta when the container has a pixel id. Google Ads and TikTok ids
// are not stored on the container, so those come from the Setup guide.
function shopifyWebTemplateInput(tracking = {}) {
  const pixelId = String(tracking.meta?.pixelId || "");
  return {
    platform: "shopify",
    businessType: "ecommerce",
    destinations: pixelId ? ["ga4", "meta"] : ["ga4"],
    trackingDomain: tracking.domain || "",
    ga4MeasurementId: tracking.measurementId || "",
    metaPixelId: pixelId,
    currency: tracking.currency || "USD"
  };
}

// Persist the latest verification result so the Setup Assistant can show it on load.
async function recordTenantVerify(tenantId, result, containerId = "") {
  if (!tenantId) return;
  try {
    await withDbLock(async () => {
      const loaded = await readDatabase();
      if (!loaded.available) return;
      const data = loaded.data;
      data.tenants ||= [];
      const index = data.tenants.findIndex((tenant) => tenant.id === tenantId);
      if (index === -1) return;
      const tenant = data.tenants[index];
      const tracking = { ...trackingForContainer(tenant, data.customerSetupRequests || [], containerId) };
      tracking.lastVerify = result;
      if (!setTrackingForContainer(tenant, data.customerSetupRequests || [], containerId, tracking)) return;
      await writeDatabase(data);
    });
  } catch {
    // Recording the result must never fail the verification response.
  }
}

async function saveTenantTrackingConfig(tenantId, input, containerId = "") {
  if (!tenantId) return;
  try {
    await withDbLock(async () => {
      const loaded = await readDatabase();
      if (!loaded.available) return;
      const data = loaded.data;
      data.tenants ||= [];
      const index = data.tenants.findIndex((tenant) => tenant.id === tenantId);
      if (index === -1) return;
      const measurementId = String(input.ga4MeasurementId || "").trim();
      const apiSecret = String(input.ga4ApiSecret || "").trim();
      const domain = trackingOrigin(input.trackingDomain);
      const metaPixelId = String(input.metaPixelId || "").trim();
      const metaCapiToken = String(input.metaAccessToken || input.metaCapiToken || "").trim();
      const metaTestEventCode = String(input.metaTestEventCode || "").trim();
      const platform = sanitizeId(input.platform || "");
      const tenant = data.tenants[index];
      const tracking = { ...trackingForContainer(tenant, data.customerSetupRequests || [], containerId) };
      if (measurementId) tracking.measurementId = measurementId;
      if (apiSecret) tracking.apiSecret = apiSecret;
      if (domain) tracking.domain = domain;
      if (platform) tracking.platform = input.businessType === "saas" ? "custom" : platform;
      if (["ecommerce", "lead", "general", "saas"].includes(input.businessType)) tracking.businessType = input.businessType;
      // Store currency, so the Setup guide opens with it filled in next time.
      const currency = String(input.currency || "").trim().toUpperCase();
      if (/^[A-Z]{3}$/.test(currency)) tracking.currency = currency;
      // Store country ("" = work it out from the currency).
      if (input.defaultCountry !== undefined) {
        const country = String(input.defaultCountry || "").trim().toUpperCase();
        if (!country) delete tracking.defaultCountry;
        else if (CALLING_CODES[country]) tracking.defaultCountry = country;
      }
      if (input.setupAssistantCompleted) {
        tracking.setupAssistantCompletedAt = new Date().toISOString();
        tracking.webGtmContainerId = String(input.webGtmContainerId || "").trim().toUpperCase();
      }
      // Persist Meta CAPI creds so server-side offline conversion uploads can reuse them.
      if (metaPixelId || metaCapiToken || metaTestEventCode) {
        const meta = { ...(tracking.meta || {}) };
        if (metaPixelId) meta.pixelId = metaPixelId;
        if (metaCapiToken) meta.capiToken = metaCapiToken;
        if (metaTestEventCode) meta.testEventCode = metaTestEventCode;
        tracking.meta = meta;
      }
      // Cookie life extension: drives the GA4 server client's FPID cookie max-age.
      if (input.cookieExtensionEnabled !== undefined || input.cookieExtensionDays !== undefined) {
        const prev = tracking.cookieExtension || {};
        tracking.cookieExtension = {
          enabled: input.cookieExtensionEnabled !== undefined ? Boolean(input.cookieExtensionEnabled) : Boolean(prev.enabled),
          days: clampCookieDays(input.cookieExtensionDays !== undefined ? input.cookieExtensionDays : prev.days)
        };
      }
      tracking.updatedAt = new Date().toISOString();
      if (!setTrackingForContainer(tenant, data.customerSetupRequests || [], containerId, tracking)) return;
      await writeDatabase(data);
    });
  } catch {
    // Persisting tracking config must never block template generation.
  }
}

// Cookie life extension days → clamped int. Baseline 730 (matches the GA4 server
// client default of 63072000s); Meta/Google cap first-party cookie life at ~730d.
const COOKIE_DAYS_DEFAULT = 730;
const COOKIE_DAYS_MAX = 730;
function clampCookieDays(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n <= 0) return COOKIE_DAYS_DEFAULT;
  return Math.min(Math.max(n, 1), COOKIE_DAYS_MAX);
}

// Client-safe view of a tenant's tracking config — never leaks the CAPI token.
function publicTenantTracking(tenant, scopedTracking = null) {
  const tracking = scopedTracking || (tenant && tenant.tracking) || {};
  const meta = tracking.meta || {};
  const cookieExtension = tracking.cookieExtension || {};
  const laravelManagedSetup = tracking.laravelManagedSetup || {};
  const laravelSelfService = tracking.laravelSelfService || {};
  return {
    domain: tracking.domain || "",
    measurementId: tracking.measurementId || "",
    platform: tracking.platform || "",
    businessType: tracking.businessType || "ecommerce",
    currency: tracking.currency || "",
    defaultCountry: tracking.defaultCountry || "",
    setupAssistantCompletedAt: tracking.setupAssistantCompletedAt || "",
    webGtmContainerId: tracking.webGtmContainerId || "",
    shopify: tracking.shopify?.shop ? {
      shop: String(tracking.shopify.shop),
      status: String(tracking.shopify.status || "connected"),
      connectedAt: tracking.shopify.connectedAt || ""
    } : null,
    meta: {
      pixelId: meta.pixelId || "",
      hasToken: Boolean(meta.capiToken),
      testEventCode: meta.testEventCode || ""
    },
    cookieExtension: {
      enabled: Boolean(cookieExtension.enabled),
      days: clampCookieDays(cookieExtension.days)
    },
    laravelManagedSetup: laravelManagedSetup.status ? {
      status: String(laravelManagedSetup.status),
      storeUrl: String(laravelManagedSetup.storeUrl || ""),
      currency: String(laravelManagedSetup.currency || "BDT"),
      requestedAt: laravelManagedSetup.requestedAt || "",
      updatedAt: laravelManagedSetup.updatedAt || ""
    } : null,
    laravelSelfService: publicLaravelSelfService(laravelSelfService),
    offlineUploads: Array.isArray(tracking.offlineUploads) ? tracking.offlineUploads.slice(0, 20) : [],
    lastVerify: tracking.lastVerify || null,
    updatedAt: tracking.updatedAt || ""
  };
}

function bridgeIdentifier(value) {
  const text = String(value || "").trim();
  return /^[A-Za-z0-9_]+$/.test(text) ? text : "";
}

function bridgeStringList(value, limit = 120) {
  return [...new Set((Array.isArray(value) ? value : [])
    .map((item) => bridgeIdentifier(item))
    .filter(Boolean))].slice(0, limit);
}

function sanitizeLaravelBridgeMapping(input = {}) {
  const columnsInput = input.columns && typeof input.columns === "object" ? input.columns : {};
  const itemColumnsInput = input.item_columns && typeof input.item_columns === "object" ? input.item_columns : {};
  const allowedColumns = ["id", "primary", "total", "created", "updated", "currency", "status", "email", "phone", "first_name", "last_name", "city", "state", "postcode", "country", "ip", "user_agent"];
  const allowedItemColumns = ["order_id", "item_id", "name", "price", "quantity"];
  const columns = Object.fromEntries(allowedColumns
    .map((key) => [key, bridgeIdentifier(columnsInput[key])])
    .filter(([, value]) => value));
  const itemColumns = Object.fromEntries(allowedItemColumns
    .map((key) => [key, bridgeIdentifier(itemColumnsInput[key])])
    .filter(([, value]) => value));
  const paidStatuses = [...new Set((Array.isArray(input.paid_statuses) ? input.paid_statuses : [])
    .map((item) => String(item || "").trim().toLowerCase().slice(0, 40))
    .filter((item) => /^[a-z0-9 _-]+$/.test(item)))].slice(0, 20);
  return {
    orders_table: bridgeIdentifier(input.orders_table),
    items_table: bridgeIdentifier(input.items_table),
    columns,
    item_columns: itemColumns,
    paid_statuses: paidStatuses
  };
}

function sanitizeLaravelBridgeReport(input = {}) {
  const ordersInput = input.orders && typeof input.orders === "object" ? input.orders : {};
  const itemsInput = input.items && typeof input.items === "object" ? input.items : {};
  const detectedInput = ordersInput.detected && typeof ordersInput.detected === "object" ? ordersInput.detected : {};
  const itemDetectedInput = itemsInput.detected && typeof itemsInput.detected === "object" ? itemsInput.detected : {};
  const detected = Object.fromEntries(Object.entries(detectedInput)
    .slice(0, 30)
    .map(([key, value]) => [bridgeIdentifier(key), bridgeIdentifier(value)])
    .filter(([key, value]) => key && value));
  const itemDetected = Object.fromEntries(Object.entries(itemDetectedInput)
    .slice(0, 15)
    .map(([key, value]) => [bridgeIdentifier(key), bridgeIdentifier(value)])
    .filter(([key, value]) => key && value));
  return {
    phpVersion: String(input.php_version || "").slice(0, 30),
    laravelVersion: String(input.laravel_version || "").slice(0, 30),
    databaseDriver: String(input.database_driver || "").slice(0, 30),
    tables: bridgeStringList(input.tables, 200),
    orders: {
      table: bridgeIdentifier(ordersInput.table),
      columns: bridgeStringList(ordersInput.columns, 160),
      detected,
      statusValues: (Array.isArray(ordersInput.status_values) ? ordersInput.status_values : [])
        .map((item) => String(item || "").trim().toLowerCase().slice(0, 40))
        .filter((item) => /^[a-z0-9 _-]+$/.test(item))
        .slice(0, 30),
      ready: Boolean(ordersInput.ready),
      confidence: Math.max(0, Math.min(100, Number(ordersInput.confidence || 0)))
    },
    items: {
      table: bridgeIdentifier(itemsInput.table),
      columns: bridgeStringList(itemsInput.columns, 160),
      detected: itemDetected,
      ready: Boolean(itemsInput.ready)
    },
    warnings: (Array.isArray(input.warnings) ? input.warnings : [])
      .map((item) => String(item || "").slice(0, 180))
      .filter(Boolean)
      .slice(0, 12)
  };
}

function publicLaravelSelfService(state = {}) {
  if (!state.status) return null;
  return {
    status: String(state.status),
    active: Boolean(state.active),
    storeUrl: String(state.storeUrl || ""),
    currency: String(state.currency || "BDT"),
    startedAt: state.startedAt || "",
    lastSeenAt: state.lastSeenAt || "",
    activatedAt: state.activatedAt || "",
    liveAt: state.liveAt || "",
    bridgeVersion: String(state.bridgeVersion || ""),
    report: state.report || null,
    mapping: sanitizeLaravelBridgeMapping(state.mapping || {}),
    lastOrder: state.lastOrder ? {
      id: String(state.lastOrder.id || ""),
      amount: Number(state.lastOrder.amount || 0),
      currency: String(state.lastOrder.currency || ""),
      receivedAt: state.lastOrder.receivedAt || ""
    } : null,
    verification: state.verification || null,
    updatedAt: state.updatedAt || ""
  };
}

function publicTenantForCustomer(tenant, scopedTracking = null) {
  if (!tenant) return null;
  // Secrets are exposed only through their purpose-built authenticated setup
  // endpoints. A raw tenant object must never carry them into /api/dashboard.
  const {
    webhookSecret: _webhookSecret,
    laravelBridgeSecret: _laravelBridgeSecret,
    webhookSecretUpdatedAt: _webhookSecretUpdatedAt,
    laravelBridgeSecretUpdatedAt: _laravelBridgeSecretUpdatedAt,
    tracking: _tracking,
    ...safeTenant
  } = tenant;
  return { ...safeTenant, tracking: publicTenantTracking(tenant, scopedTracking) };
}

// Reduce a tracking-domain input to a clean origin ("https://host"), no path.
function trackingOrigin(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    return new URL(withProtocol).origin;
  } catch {
    return "";
  }
}

// ===========================================================================
// Offline conversion upload (Meta CAPI offline events from a CSV)
// ===========================================================================

const OFFLINE_CSV_COLUMNS = [
  "event_name", "event_time", "value", "currency", "order_id",
  "email", "phone", "first_name", "last_name", "city", "state", "zip", "country"
];

// Minimal RFC4180-ish CSV parser (handles quoted fields, commas, CRLF). Returns
// { rows: [{...}], errors: [string] } keyed by lowercased header names.
function parseOfflineCsv(text) {
  const errors = [];
  const records = [];
  let field = "";
  let row = [];
  let inQuotes = false;
  const src = String(text || "").replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field); field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((cell) => cell.trim() !== "")) records.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); if (row.some((cell) => cell.trim() !== "")) records.push(row); }
  if (!records.length) return { rows: [], errors: ["CSV is empty."] };

  const header = records[0].map((h) => h.trim().toLowerCase());
  if (!header.includes("event_name")) errors.push("Missing required column: event_name.");
  if (!header.includes("event_time")) errors.push("Missing required column: event_time.");
  const rows = [];
  for (let r = 1; r < records.length; r++) {
    const cells = records[r];
    const obj = {};
    header.forEach((key, idx) => { obj[key] = (cells[idx] ?? "").trim(); });
    rows.push(obj);
  }
  return { rows, errors };
}

// Normalize + SHA-256 hash a PII value the way Meta expects (lowercase, trimmed).
function sha256Hex(value, { digitsOnly = false } = {}) {
  let normalized = String(value || "").trim().toLowerCase();
  if (digitsOnly) normalized = normalized.replace(/[^0-9]/g, "");
  else normalized = normalized.replace(/\s+/g, " ");
  if (!normalized) return undefined;
  return createHash("sha256").update(normalized).digest("hex");
}

// SHA-256 of a customer field in Meta's match form (normalizeMatchField):
// phone digits with the buyer's (else the store's) calling code, names and
// city without spaces or punctuation, and so on. A hash stays as it is.
function sha256Match(key, value, country = "", fallbackCountry = "") {
  const normalized = normalizeMatchField(key, value, country, fallbackCountry);
  if (!normalized) return undefined;
  return /^[a-f0-9]{64}$/.test(normalized) ? normalized : createHash("sha256").update(normalized).digest("hex");
}

// SHA-256 of a phone in E.164 form (+ and digits), the form TikTok and Google
// match on; see phoneE164Digits.
function sha256PhoneE164(value, country = "", fallbackCountry = "") {
  if (/^[a-f0-9]{64}$/i.test(String(value || "").trim())) return undefined;
  const digits = phoneE164Digits(value, country, fallbackCountry);
  return digits ? createHash("sha256").update("+" + digits).digest("hex") : undefined;
}

// Coerce a CSV event_time cell (unix seconds, unix ms, or ISO date) to unix seconds.
function offlineEventTime(value) {
  const raw = String(value || "").trim();
  if (!raw) return Math.floor(Date.now() / 1000);
  if (/^\d{13}$/.test(raw)) return Math.floor(Number(raw) / 1000);
  if (/^\d{10}$/.test(raw)) return Number(raw);
  const ms = Date.parse(raw);
  if (!Number.isNaN(ms)) return Math.floor(ms / 1000);
  return Math.floor(Date.now() / 1000);
}

// Build Meta CAPI events from parsed CSV rows. Mirrors the field/hashing map used
// by the in-container Meta template (server.js Meta CAPI block).
function buildOfflineMetaEvents(rows, homeCountry = "") {
  const events = [];
  const rowErrors = [];
  rows.forEach((row, idx) => {
    const eventName = row.event_name || "";
    if (!eventName) { rowErrors.push(`Row ${idx + 2}: missing event_name.`); return; }
    const userData = {};
    for (const [key, value] of [["em", row.email], ["ph", row.phone], ["fn", row.first_name], ["ln", row.last_name],
      ["ct", row.city], ["st", row.state], ["zp", row.zip], ["country", row.country]]) {
      const hashed = sha256Match(key, value, row.country, homeCountry);
      if (hashed) userData[key] = [hashed];
    }
    if (!Object.keys(userData).length) { rowErrors.push(`Row ${idx + 2}: no usable customer match key (email/phone/etc).`); return; }
    const customData = {};
    if (row.currency) customData.currency = String(row.currency).trim().toUpperCase();
    if (row.value !== "" && row.value !== undefined) {
      const v = Number(row.value);
      if (Number.isFinite(v)) customData.value = v;
    }
    if (row.order_id) customData.order_id = row.order_id;
    events.push({
      event_name: eventName,
      event_time: offlineEventTime(row.event_time),
      action_source: "physical_store",
      event_id: row.order_id || undefined,
      user_data: userData,
      custom_data: customData
    });
  });
  return { events, rowErrors };
}

// Send offline events to Meta's Conversions API, batched ≤1000 per request.
async function sendMetaOfflineConversions(tenant, events, { useTestCode = true } = {}) {
  const meta = (tenant && tenant.tracking && tenant.tracking.meta) || {};
  const pixelId = meta.pixelId;
  const token = meta.capiToken;
  if (!pixelId || !token) return { ok: false, reason: "no_meta_creds" };
  const url = `https://graph.facebook.com/v20.0/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(token)}`;
  let sent = 0;
  const fbErrors = [];
  for (let i = 0; i < events.length; i += 1000) {
    const batch = events.slice(i, i + 1000);
    const body = { data: batch, partner_agent: "tagioo-sgtm-1.0" };
    // Live purchase recovery passes useTestCode:false so real orders are never
    // diverted to Test Events when a tenant leaves a stale test_event_code set.
    if (useTestCode && meta.testEventCode) body.test_event_code = meta.testEventCode;
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body)
      });
      const json = await response.json().catch(() => ({}));
      if (response.ok) {
        sent += typeof json.events_received === "number" ? json.events_received : batch.length;
      } else {
        fbErrors.push(json.error ? `${json.error.message || json.error.type || "Meta error"}` : `HTTP ${response.status}`);
      }
    } catch (error) {
      fbErrors.push(error.message || "Network error reaching Meta.");
    }
  }
  return { ok: fbErrors.length === 0, sent, fbErrors };
}

// Append an offline-upload summary to the tenant's tracking log (cap last 20).
async function recordOfflineUpload(tenantId, summary, containerId = "") {
  if (!tenantId) return;
  try {
    await withDbLock(async () => {
      const loaded = await readDatabase();
      if (!loaded.available) return;
      const data = loaded.data;
      data.tenants ||= [];
      const index = data.tenants.findIndex((tenant) => tenant.id === tenantId);
      if (index === -1) return;
      const tenant = data.tenants[index];
      const tracking = { ...trackingForContainer(tenant, data.customerSetupRequests || [], containerId) };
      const log = Array.isArray(tracking.offlineUploads) ? tracking.offlineUploads.slice(0, 19) : [];
      tracking.offlineUploads = [{ at: new Date().toISOString(), ...summary }, ...log];
      if (!setTrackingForContainer(tenant, data.customerSetupRequests || [], containerId, tracking)) return;
      await writeDatabase(data);
    });
  } catch {
    // Logging the upload must never fail the upload itself.
  }
}

// Resolve the tenant record for a customer session.
async function tenantForSession(session) {
  const loaded = await readDatabase();
  if (!loaded.available) return null;
  return (loaded.data.tenants || []).find((t) => t.id === session.tenantId) || null;
}

// Handle an offline-conversion upload. validateOnly=true parses + reports without sending.
async function handleOfflineConversionUpload(session, csvText, { validateOnly = false, containerId = "" } = {}) {
  let tenant = await tenantForSession(session);
  // Sold from Pro up (see /pricing). tenant.plan is the plan the customer holds:
  // an expired plan is already back on Free and an unpaid upgrade sits in pendingPlan.
  if (tenant && planRankFor(tenant.plan) < planRankOrder.Pro) {
    return { ok: false, status: 403, errors: ["Offline conversion uploads are part of the Pro and Enterprise plans. Upgrade under Billing to use them."] };
  }
  const { rows, errors } = parseOfflineCsv(csvText);
  if (errors.length) return { ok: false, status: 400, errors };
  if (!rows.length) return { ok: false, status: 400, errors: ["No data rows found in CSV."] };
  if (tenant && containerId) {
    const loaded = await readDatabaseCached();
    tenant = { ...tenant, tracking: trackingForContainer(tenant, loaded.available ? loaded.data.customerSetupRequests || [] : [], containerId) };
  }
  // Rows without a country use the store's for local phone numbers.
  const { events, rowErrors } = buildOfflineMetaEvents(rows, storeCountry(tenant?.tracking || {}));
  if (!events.length) return { ok: false, status: 400, errors: rowErrors.length ? rowErrors : ["No valid rows to send."] };
  const meta = (tenant && tenant.tracking && tenant.tracking.meta) || {};
  if (!meta.pixelId || !meta.capiToken) {
    return { ok: false, status: 409, errors: ["Connect your Meta pixel + CAPI token in the Setup guide before uploading offline conversions."] };
  }

  if (validateOnly) {
    return { ok: true, received: rows.length, valid: events.length, rowErrors, willSend: events.length };
  }

  const result = await sendMetaOfflineConversions(tenant, events);
  const summary = {
    received: rows.length,
    sent: result.sent || 0,
    failed: rows.length - (result.sent || 0),
    status: result.ok ? "sent" : "error",
    errors: [...rowErrors, ...(result.fbErrors || [])].slice(0, 10)
  };
  await recordOfflineUpload(session.tenantId, summary, containerId);
  invalidateCustomerDashboardCache(session.tenantId);
  // summary.status is the log label ("sent"), so the HTTP status must come last.
  return { ...summary, ok: result.ok, status: result.ok ? 200 : 502 };
}

function getOrderSummaryFromData(loadedDb) {
  const today = localDateKey();
  const orders = ((loadedDb.data || loadedDb).orders || []).filter((order) => localDateKey(orderDate(order.createdAt)) === today);
  const currencies = new Set(orders.map((order) => order.currency).filter(Boolean));
  const currency = currencies.size === 1 ? [...currencies][0] : "";
  const revenue = orders.reduce((total, order) => (
    order.amount === null || order.amount === undefined ? total : total + Number(order.amount || 0)
  ), 0);
  const latest = orders
    .slice()
    .sort((a, b) => orderDate(b.createdAt) - orderDate(a.createdAt))[0] || null;
  const available = loadedDb.available ?? true;
  return {
    available,
    configured: Boolean(config.orderWebhookSecret),
    path: databasePath,
    message: loadedDb.message || "",
    detail: loadedDb.detail || "",
    rawToday: orders,
    today: {
      date: today,
      count: orders.length,
      revenue,
      currency,
      averageOrderValue: orders.length ? revenue / orders.length : 0,
      latest
    }
  };
}

async function getOrderSummary() {
  const loaded = await readDatabaseCached();
  const today = localDateKey();
  const orders = (loaded.data.orders || []).filter((order) => localDateKey(orderDate(order.createdAt)) === today);
  const currencies = new Set(orders.map((order) => order.currency).filter(Boolean));
  const currency = currencies.size === 1 ? [...currencies][0] : "";
  const revenue = orders.reduce((total, order) => (
    order.amount === null || order.amount === undefined ? total : total + Number(order.amount || 0)
  ), 0);
  const latest = orders
    .slice()
    .sort((a, b) => orderDate(b.createdAt) - orderDate(a.createdAt))[0] || null;

  return {
    available: loaded.available,
    configured: Boolean(config.orderWebhookSecret),
    path: databasePath,
    message: loaded.message || "",
    detail: loaded.detail || "",
    rawToday: orders,
    today: {
      date: today,
      count: orders.length,
      revenue,
      currency,
      averageOrderValue: orders.length ? revenue / orders.length : 0,
      latest
    }
  };
}

function publicCustomerAccount(account) {
  return {
    id: account.id,
    tenantId: account.tenantId,
    tenantName: account.tenantName || account.tenantId,
    username: account.username,
    fullName: account.fullName || account.tenantName || "",
    email: account.email || account.username || "",
    country: account.country || "",
    phone: account.phone || "",
    referral: account.referral || "",
    status: account.status || "active",
    createdAt: account.createdAt || "",
    updatedAt: account.updatedAt || "",
    lastLoginAt: account.lastLoginAt || "",
    ...(account.passwordUnset ? { passwordUnset: true } : {})
  };
}

function validateCustomerAccountInput(input) {
  const tenantId = sanitizeId(input.tenantId || input.tenant_id || "");
  const tenantName = String(input.tenantName || input.tenant_name || tenantId).trim().slice(0, 120);
  const username = String(input.username || "").trim().toLowerCase();
  const password = String(input.password || "");
  // A caller may supply an already-computed scrypt hash instead of a plaintext
  // password (self-signup hashes at POST /signup so the pending record on disk
  // never holds a credential). Only accept the format hashPassword produces.
  const passwordHash = /^scrypt:[0-9a-f]+:[0-9a-f]+$/.test(String(input.passwordHash || "")) ? String(input.passwordHash) : "";
  const plan = String(input.plan || input.planName || config.billingPlan || "Starter").trim();
  const domain = String(input.domain || "").trim().toLowerCase();
  const websiteUrl = normalizeWebsiteUrl(input.websiteUrl || input.website_url || "");
  const source = String(input.source || "customer_account").trim().toLowerCase();
  const subscriptionStatus = String(input.subscriptionStatus || input.subscription_status || "active").trim().toLowerCase();
  const paymentStatus = String(input.paymentStatus || input.payment_status || "paid").trim().toLowerCase();
  const fullName = String(input.fullName || input.full_name || tenantName).trim().slice(0, 120);
  const email = String(input.email || username).trim().toLowerCase();
  const country = String(input.country || "").trim().slice(0, 40);
  const phone = String(input.phone || "").trim().slice(0, 40);
  const referral = String(input.referral || "").trim().slice(0, 120);
  const errors = [];

  if (!tenantId) errors.push("Tenant ID is required.");
  if (!/^[a-z0-9][a-z0-9._@-]{2,127}$/i.test(username)) errors.push("Username must be at least 3 characters and use letters, numbers, dot, dash, underscore, or @.");
  if (!passwordHash && password.length < 8) errors.push("Password must be at least 8 characters.");
  if (domain && !validDomain(domain)) errors.push("Domain must be a valid hostname.");
  if ((input.websiteUrl || input.website_url) && !websiteUrl) errors.push("Website must be a valid URL.");

  return {
    errors,
    value: {
      tenantId,
      tenantName,
      username,
      password,
      passwordHash,
      plan,
      domain,
      websiteUrl,
      source,
      subscriptionStatus,
      paymentStatus,
      fullName,
      email,
      country,
      phone,
      referral,
      status: String(input.status || "active").trim().toLowerCase()
    }
  };
}

async function addCustomerAccount(input, options = {}) {
  return withDbLock(() => addCustomerAccountLocked(input, options));
}

async function addCustomerAccountLocked(input, options = {}) {
  const allowUpdate = options.allowUpdate !== false;
  const validated = validateCustomerAccountInput(input);
  if (validated.errors.length) return { ok: false, errors: validated.errors };

  const loaded = options.loaded || await readDatabase();
  if (!loaded.available) return { ok: false, errors: [loaded.detail || loaded.message || "Database unavailable."] };

  const data = loaded.data;
  data.customerAccounts ||= [];
  data.tenants ||= [];
  const duplicate = data.customerAccounts.find((account) =>
    account.username === validated.value.username && account.tenantId !== validated.value.tenantId
  );
  if (duplicate) return { ok: false, errors: ["Username is already used by another customer."] };

  const now = new Date().toISOString();
  const freeCycleEnd = new Date(Date.now() + 30 * 86400000).toISOString();
  const accountIndex = data.customerAccounts.findIndex((account) => account.tenantId === validated.value.tenantId);
  if (!allowUpdate && accountIndex !== -1) return { ok: false, errors: ["An account already exists for this customer."] };
  const account = {
    id: accountIndex === -1 ? `acct_${Date.now().toString(36)}_${randomBytes(3).toString("hex")}` : data.customerAccounts[accountIndex].id,
    tenantId: validated.value.tenantId,
    tenantName: validated.value.tenantName,
    username: validated.value.username,
    fullName: validated.value.fullName,
    email: validated.value.email,
    country: validated.value.country,
    phone: validated.value.phone,
    referral: validated.value.referral,
    passwordHash: validated.value.passwordHash || hashPassword(validated.value.password),
    status: validated.value.status === "disabled" ? "disabled" : "active",
    createdAt: accountIndex === -1 ? now : data.customerAccounts[accountIndex].createdAt,
    updatedAt: now
  };

  if (accountIndex === -1) data.customerAccounts.push(account);
  else data.customerAccounts[accountIndex] = { ...data.customerAccounts[accountIndex], ...account };

  const tenantIndex = data.tenants.findIndex((tenant) => tenant.id === validated.value.tenantId);
  const tenantProfile = resourceProfileForPlan(validated.value.plan);
  const tenant = {
    id: validated.value.tenantId,
    name: validated.value.tenantName,
    fullName: validated.value.fullName,
    email: validated.value.email,
    country: validated.value.country,
    phone: validated.value.phone,
    referral: validated.value.referral,
    domain: validated.value.domain,
    websiteUrl: validated.value.websiteUrl,
    plan: validated.value.plan,
    subscriptionStatus: validated.value.subscriptionStatus,
    paymentStatus: validated.value.paymentStatus,
    requestLimit: tenantProfile.monthlyRequestLimit,
    containerLimit: tenantProfile.containerLimit,
    domainLimit: tenantProfile.domainLimit,
    extraContainers: 0,
    monthlyAmount: monthlyAmountForPlan(validated.value.plan),
    ...(validated.value.plan === "Free" ? { cycleStart: now, cycleEnd: freeCycleEnd, nudgedAt: "", cappedAt: "", cycleNudge: 0 } : {}),
    status: "active",
    source: validated.value.source,
    updatedAt: now
  };
  if (tenantIndex === -1) data.tenants.push({ ...tenant, createdAt: now });
  else data.tenants[tenantIndex] = { ...data.tenants[tenantIndex], ...tenant };

  if (options.persist !== false) await writeDatabase(data);
  return { ok: true, account: publicCustomerAccount(account) };
}

async function resetCustomerAccountPassword(id, password) {
  const accountId = String(id || "").trim();
  const nextPassword = String(password || "");
  if (!accountId) return { ok: false, status: 400, errors: ["Customer account is required."] };
  if (nextPassword.length < 8) return { ok: false, status: 400, errors: ["Password must be at least 8 characters."] };

  const loaded = await readDatabase();
  if (!loaded.available) {
    return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  }

  const data = loaded.data;
  data.customerAccounts ||= [];
  const account = data.customerAccounts.find((item) => item.id === accountId || item.tenantId === accountId || item.username === accountId);
  if (!account) return { ok: false, status: 404, errors: ["Customer login was not found."] };

  account.passwordHash = hashPassword(nextPassword);
  delete account.passwordUnset;
  account.updatedAt = new Date().toISOString();
  await writeDatabase(data);
  return { ok: true, account: publicCustomerAccount(account) };
}

async function updateCustomerProfile(session, input) {
  const fullName = String(input.fullName || "").trim().slice(0, 120);
  const email = String(input.email || "").trim().slice(0, 254);
  const phone = String(input.phone || "").trim().slice(0, 40);
  const errors = [];
  if (!fullName) errors.push("Name is required.");
  if (!email) errors.push("Email is required.");
  if (errors.length) return { ok: false, status: 400, errors };

  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || "Database unavailable."] };
  const data = loaded.data;
  data.customerAccounts ||= [];
  const account = data.customerAccounts.find((a) => a.id === session.accountId || a.tenantId === session.tenantId);
  if (!account) return { ok: false, status: 404, errors: ["Account not found."] };

  account.fullName = fullName;
  account.email = email;
  account.phone = phone;
  account.updatedAt = new Date().toISOString();

  const tenant = (data.tenants || []).find((t) => t.id === account.tenantId);
  if (tenant) {
    tenant.fullName = fullName;
    if (tenant.nameFromEmail) tenant.nameFromEmail = false;
    tenant.email = email;
    tenant.phone = phone;
    tenant.updatedAt = account.updatedAt;
  }

  await writeDatabase(data);
  return { ok: true, account: publicCustomerAccount(account) };
}

async function changeCustomerPassword(session, input) {
  const currentPassword = String(input.currentPassword || "");
  const newPassword = String(input.newPassword || "");
  if (!currentPassword) return { ok: false, status: 400, errors: ["Current password is required."] };
  if (newPassword.length < 8) return { ok: false, status: 400, errors: ["New password must be at least 8 characters."] };

  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || "Database unavailable."] };
  const data = loaded.data;
  data.customerAccounts ||= [];
  const account = data.customerAccounts.find((a) => a.id === session.accountId || a.tenantId === session.tenantId);
  if (!account) return { ok: false, status: 404, errors: ["Account not found."] };
  if (!verifyPassword(currentPassword, account.passwordHash)) return { ok: false, status: 400, errors: ["Current password is incorrect."] };

  account.passwordHash = hashPassword(newPassword);
  delete account.passwordUnset;
  account.updatedAt = new Date().toISOString();
  await writeDatabase(data);
  return { ok: true };
}

function signupTenantBase(input) {
  const fullName = String(input.fullName || input.tenantName || "").trim();
  const usernameBase = String(input.email || input.username || "").split("@")[0];
  return sanitizeId(fullName || usernameBase || "customer") || "customer";
}

// The ID of a deleted workspace is never given out again. Payments are kept under it, and an
// old session or a late Paddle message would otherwise reach the new customer's workspace.
function uniqueTenantId(base, data) {
  const existing = new Set([
    ...(data.tenants || []).map((tenant) => tenant.id),
    ...(data.customerAccounts || []).map((account) => account.tenantId),
    ...(data.payments || []).map((payment) => payment.tenantId),
    ...(data.deletedTenantIds || [])
  ].filter(Boolean));
  if (!existing.has(base)) return base;
  for (let index = 2; index < 1000; index += 1) {
    const candidate = sanitizeId(`${base}-${index}`);
    if (!existing.has(candidate)) return candidate;
  }
  return sanitizeId(`${base}-${Date.now().toString(36)}`);
}

// Validate signup fields WITHOUT creating an account — used to gate the
// email-verification step so we only send a code for well-formed, non-duplicate
// signups. addCustomerSignup re-validates on final create (defense in depth).
async function validateSignupInput(input) {
  const fullName = String(input.fullName || "").trim();
  const email = String(input.email || input.username || "").trim().toLowerCase();
  const phone = String(input.phone || "").trim();
  const password = String(input.password || "");
  const confirmPassword = String(input.confirmPassword || input.confirm_password || "");
  const errors = [];
  // Signup asks only for first name, email and password. Country comes from the
  // visitor's location; phone, store platform and referral are optional.
  if (!fullName) errors.push("First name is required.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push("Enter a valid email address.");
  if (password.length < 8) errors.push("Password must be at least 8 characters.");
  if (password !== confirmPassword) errors.push("Passwords do not match.");
  if (input.storePlatform && !SIGNUP_STORE_PLATFORMS.includes(String(input.storePlatform))) errors.push("Choose your store platform.");
  if (errors.length) return { ok: false, errors };

  // Validation is read-only; share the dashboard's in-flight read instead of
  // allocating another complete history database during a signup burst.
  const loaded = await readDatabaseCached();
  if (!loaded.available) return { ok: false, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  if ((loaded.data.customerAccounts || []).some((a) => a.username === email)) {
    return { ok: false, errors: ["An account already exists with this email or username."] };
  }
  return { ok: true, email };
}

// 6-digit numeric verification code as a zero-padded string. Uses the CSPRNG —
// Math.random is predictable enough to matter for an auth code.
function makeVerificationCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

async function emailVerificationCode(toEmail, fullName, code) {
  const name = String(fullName || "").trim().split(" ")[0] || "there";
  // Dev fallback: with no email provider configured, print the code so local
  // signup can be completed. Never reached in production (RESEND_API_KEY set).
  if (!config.brevoApiKey && !config.resendApiKey) console.warn(`[verify] code for ${toEmail}: ${code}`);
  return sendEmail({
    to: toEmail,
    subject: `${code} is your Tagioo verification code`,
    bodyHtml: [
      mailTitle("Confirm your email"),
      mailText(`Hi ${escapeHtml(name)}, enter this code to finish creating your Tagioo account:`),
      `<p style="margin:4px 0 18px;padding:18px 0;border-radius:12px;background:#f6f6f8;color:#0c0c0e;font-size:32px;line-height:1.2;font-weight:600;letter-spacing:8px;text-align:center">${escapeHtml(code)}</p>`,
      mailNote(`The code works for ${Math.round(SIGNUP_VERIFY_TTL_MS / 60000)} minutes. Didn't ask for it? You can ignore this email.`)
    ].join("")
  });
}

// `options` comes from server code only, never from the submitted form:
// foundingCheckout  the inline /founding form. The account opens before the email is
//                   confirmed, and a Shopify store pays its first month by card here;
//                   connecting the Shopify app later moves the plan to Shopify
//                   billing (shopifyHandoverFor).
async function addCustomerSignup(input, visitor = null, options = {}) {
  return withDbLock(() => addCustomerSignupLocked(input, visitor, options));
}

async function addCustomerSignupLocked(input, visitor, options = {}) {
  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, errors: [loaded.detail || loaded.message || "Database unavailable."] };

  const data = loaded.data;
  data.customerAccounts ||= [];
  data.tenants ||= [];
  const fullName = String(input.fullName || "").trim();
  const email = String(input.email || input.username || "").trim().toLowerCase();
  const phone = String(input.phone || "").trim();
  const password = String(input.password || "");
  const confirmPassword = String(input.confirmPassword || input.confirm_password || "");
  // Self-signup arrives here after email verification carrying passwordHash instead of
  // a password: the plaintext was hashed at POST /signup so it never had to be stored
  // while the code was pending. Owner-created accounts still pass a plaintext password.
  const passwordHash = String(input.passwordHash || "");
  const errors = [];

  if (!fullName) errors.push("First name is required.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push("Enter a valid email address.");
  if (!passwordHash) {
    if (password.length < 8) errors.push("Password must be at least 8 characters.");
    if (password !== confirmPassword) errors.push("Passwords do not match.");
  }
  if (errors.length) return { ok: false, errors };

  const username = email;
  if (data.customerAccounts.some((account) => account.username === username)) {
    return { ok: false, errors: ["An account already exists with this email or username."] };
  }

  const tenantId = uniqueTenantId(signupTenantBase(input), data);
  const result = await addCustomerAccountLocked({
    tenantId,
    tenantName: fullName,
    fullName,
    email,
    username,
    password,
    passwordHash,
    phone,
    country: input.country || "BD",
    referral: input.referral || "",
    plan: "Free",
    source: "self_signup",
    subscriptionStatus: "free",
    paymentStatus: "free",
    status: "active"
  }, { allowUpdate: false, loaded, persist: false });

  if (!result.ok) return result;
  const tenant = data.tenants.find((entry) => entry.id === tenantId);
  if (visitor) {
    tenant.tracking = { ...(tenant.tracking || {}), tagiooVisitor: { at: new Date().toISOString(), ...visitor } };
  }
  const storePlatform = SIGNUP_STORE_PLATFORMS.includes(String(input.storePlatform || "")) ? input.storePlatform : "";
  if (storePlatform) tenant.signupPlatform = storePlatform;
  if (storeHost(input.storeUrl)) tenant.signupStoreUrl = storeHost(input.storeUrl);
  // Shopify stores are billed only through Shopify App Pricing (requirement 1.2.1).
  const shopifyBilled = storePlatform === "shopify" && !options.foundingCheckout;
  if (options.foundingCheckout) {
    // Until this is cleared (first payment or an emailed code) the workspace can
    // only be paid for, not used on the Free plan.
    tenant.emailUnverified = true;
    tenant.nameFromEmail = true;
  }
  if (shopifyBilled) {
    tenant.shopifyBillingRequired = true;
    tenant.shopifyShop = normalizeShopDomain(input.shopifyShop);
    if (tenant.shopifyShop) tenant.shopifyShops = [tenant.shopifyShop];
  }
  const chosenPlan = shopifyBilled ? "" : String(input.plan || "").trim();
  if (["Starter", "Pro", "Enterprise"].includes(chosenPlan)) {
    const staged = await selectCustomerPlanLocked(
      { plan: chosenPlan, billingCycle: input.billingCycle || "monthly" },
      { tenantId },
      loaded
    );
    if (!staged.ok) return staged;
    result.payment = staged.payment;
    result.checkout = true;
  } else {
    await writeDatabase(data);
  }

  // Paid signups receive their plan email only after payment activation.
  // Their temporary Free entitlement is not the plan they chose.
  if (result.ok && !result.checkout) emailWelcome(email, fullName).catch(() => {});
  return result;
}

// Read the owner's manual-payment settings (bKash/Nagad numbers, notify email),
// with safe fallbacks. Never throws.
function paymentSettings(data) {
  const p = (data?.settings?.payment) || {};
  return {
    bkashNumber: String(p.bkashNumber || "").trim(),
    nagadNumber: String(p.nagadNumber || "").trim(),
    ownerNotifyEmail: String(p.ownerNotifyEmail || config.customerSupportEmail || "").trim(),
    ownerWhatsApp: String(p.ownerWhatsApp || "").trim(),
    instructions: String(p.instructions || "Use “Send Money” to the number above, then enter the Transaction ID below.").trim()
  };
}

// Sequential invoice number per tenant, e.g. "test-user-INV001".
function nextInvoiceNo(data, tenantId) {
  const count = (data.payments || []).filter((p) => p.tenantId === tenantId).length;
  return `${tenantId}-INV${String(count + 1).padStart(3, "0")}`;
}

// Customer instructions returned to the billing UI for a pending upgrade.
function paymentInstructionsFor(tenant, data) {
  if (requiresShopifyBilling(tenant)) return null;
  const settings = paymentSettings(data);
  const offer = bdOfferFor(tenant, data);
  return {
    invoiceNo: tenant.pendingInvoiceNo || "",
    plan: tenant.pendingPlan || "",
    // What is due now. With the Bangladesh offer, monthlyAfter is the price after offerMonths.
    amount: offer || Number(tenant.pendingAmount || 0),
    monthlyAfter: offer ? BD_OFFER.monthly : 0,
    offerMonths: offer ? billingCycleConfig[tenant.pendingBillingCycle || "monthly"].months : 0,
    billingCycle: tenant.pendingBillingCycle || "monthly",
    bkashNumber: settings.bkashNumber,
    nagadNumber: settings.nagadNumber,
    ownerWhatsApp: settings.ownerWhatsApp,
    instructions: settings.instructions,
    eps: epsAvailableFor(tenant),
    epsTest: config.eps.mode === "sandbox"
  };
}

// EPS is the only way to pay for customers in Bangladesh (and accounts that already pay
// in BDT); everyone else pays through Paddle (paddleCheckoutConfigFor). Never for
// Shopify stores or a live Paddle subscription: those are billed by their provider.
function epsAvailableFor(tenant) {
  if (!config.eps?.ready || !tenant || requiresShopifyBilling(tenant)) return false;
  if (tenant.paymentProvider === "paddle" && tenant.plan !== "Free") return false;
  if (tenant.country !== "BD" && (tenant.plan === "Free" || !["manual", "eps"].includes(tenant.paymentProvider))) return false;
  return epsAllowedForTenant(config.eps, tenant.id, config.appUrl);
}

// The Bangladesh offer price, when this account can still get it for the plan and cycle.
function bdOfferFor(tenant, data, plan = tenant?.pendingPlan, billingCycle = tenant?.pendingBillingCycle || "monthly") {
  return epsAvailableFor(tenant) ? bdOfferAmount({ tenant, data, plan, billingCycle, limit: config.bdOfferLimit }) : 0;
}

// X-Tagioo-Country is Cloudflare's CF-IPCountry header, passed through by
// tagioo.com's own Nginx vhost (same pattern already used for customer sGTM
// domains). Missing/unrecognized → "" so currencyForCountry defaults safely.
// Falls back to CF-IPCountry itself, which Nginx forwards unchanged: the vhost
// doesn't always set X-Tagioo-Country, and without it every BD visitor was
// treated as international (USD, no bKash/Nagad, no WhatsApp).
function detectCountryCode(req) {
  const raw = req.headers["x-tagioo-country"] || req.headers["cf-ipcountry"] || "";
  const code = String(raw).trim().toUpperCase().slice(0, 2);
  // Cloudflare uses XX (unknown) and T1 (Tor); neither is a real country.
  return /^[A-Z]{2}$/.test(code) && code !== "XX" ? code : "";
}

// BD sees BDT/bKash-Nagad; everywhere else (including an undetected visitor,
// e.g. local dev or Cloudflare not yet wired) defaults to USD/Paddle.
function currencyForCountry(countryCode) {
  return countryCode === "BD" ? "BDT" : "USD";
}

function paddleCatalogReady() {
  return Boolean(config.paddleClientToken
    && config.paddleApiKey
    && config.paddleWebhookSecret
    && config.paddlePriceIds.Starter
    && config.paddlePriceIds.Pro
    && config.paddlePriceIds.Enterprise);
}

// USD card checkout, for everyone who doesn't pay through EPS. While EPS is off, BD
// tenants can choose between Paddle and their BDT manual invoice.
// Founding price for the first billed month (the one-time discount Paddle
// applies to the first charge: today with the founding no-trial price, or after
// the trial on the regular price). Fixed at $3 on every plan.
const FOUNDING_FIRST_MONTH_USD = 3;

function foundingDiscountIdsFor(country) {
  const india = config.paddleFoundingIndiaDiscountIds;
  return country === "IN" && Object.values(india).every(Boolean) ? india : config.paddleFoundingDiscountIds;
}

// `data` (whole DB) is needed to count founding claims; without it the
// checkout is quoted at full price.
// country: where this visitor is now; without it, where the account was made.
function paddleCheckoutConfigFor(tenant, data = null, country = "") {
  if (requiresShopifyBilling(tenant) || epsAvailableFor(tenant)) return { enabled: false };
  const planName = tenant.pendingPlan || "";
  const priceId = config.paddlePriceIds[planName] || "";
  if (!paddleCatalogReady() || !priceId) return { enabled: false };
  const foundingDiscountId = data ? foundingDiscountForCheckout({
    tenant,
    tenants: data.tenants || [],
    planName,
    discountIds: foundingDiscountIdsFor(country || tenant.country),
    limit: config.foundingOfferLimit
  }) : "";
  const foundingPriceId = foundingDiscountId ? config.paddleFoundingPriceIds[planName] || "" : "";
  return {
    foundingDiscountId,
    foundingFirstMonthUsd: foundingDiscountId ? FOUNDING_FIRST_MONTH_USD : 0,
    enabled: true,
    localPaymentEnabled: tenant.country === "BD",
    clientToken: config.paddleClientToken,
    env: config.paddleEnv,
    priceId: foundingPriceId || priceId,
    planName,
    tenantId: tenant.id,
    invoiceNo: tenant.pendingInvoiceNo || "",
    usdAmount: paddleUsdMonthly[planName] || 0
  };
}

// What the /founding page needs to open Paddle's $3 checkout in place. Null when this
// workspace can't get $3 today (offer full or already used, Paddle or the no-trial
// founding price not configured): the page then sends the visitor to /checkout,
// which states the real price, instead of opening a more expensive overlay.
function foundingCheckoutFor(tenant, data, country = "") {
  const checkout = paddleCheckoutConfigFor(tenant, data, country);
  if (!checkout.enabled || !checkout.foundingDiscountId || checkout.priceId !== config.paddleFoundingPriceIds[checkout.planName]) return null;
  return {
    env: checkout.env,
    clientToken: checkout.clientToken,
    priceId: checkout.priceId,
    discountId: checkout.foundingDiscountId,
    plan: checkout.planName,
    tenantId: checkout.tenantId,
    invoiceNo: checkout.invoiceNo,
    firstMonthUsd: FOUNDING_FIRST_MONTH_USD,
    monthlyUsd: checkout.usdAmount
  };
}

// What the /founding page needs to ask Paddle for the price with the visitor's own tax,
// before they sign up. All of it is public: the checkout shows the same IDs. Null when
// the $3 offer is closed or not configured; the page then keeps its general tax note.
function foundingPricePreview(data, country = "") {
  if (!paddleCatalogReady()) return null;
  const plans = {};
  for (const planName of FOUNDING_PLANS) {
    const priceId = config.paddleFoundingPriceIds[planName] || "";
    const discountId = foundingDiscountForCheckout({ tenant: {}, tenants: data.tenants || [], planName, discountIds: foundingDiscountIdsFor(country), limit: config.foundingOfferLimit });
    if (!priceId || !discountId) return null;
    plans[planName] = { priceId, discountId };
  }
  return { env: config.paddleEnv, clientToken: config.paddleClientToken, plans };
}

// The payment window reported a refused payment ("failed") or was closed unpaid
// ("closed"). Saved for the owner's customer list; the first refusal also emails the
// customer and the owner.
async function recordPaymentProblem(tenantId, kind, method = "") {
  const first = await withDbLock(async () => {
    const loaded = await readDatabase();
    const tenant = loaded.available ? (loaded.data.tenants || []).find((item) => item.id === tenantId) : null;
    if (!tenant || !checkoutRequired(tenant, loaded.data)) return null;
    // A refusal says more than the window being closed afterwards.
    if (kind === "closed" && tenant.paymentProblem) return null;
    const now = new Date().toISOString();
    tenant.paymentProblem = { kind, at: now, ...(method ? { method } : {}) };
    const email = kind === "failed" && !tenant.paymentRefusedEmailAt;
    if (email) { tenant.paymentRefusedEmailAt = now; tenant.unpaidAlertAt = now; }
    await writeDatabase(loaded.data);
    return email ? { tenant: { ...tenant }, ownerEmail: paymentSettings(loaded.data).ownerNotifyEmail } : null;
  });
  invalidateOwnerDashboardCache();
  if (!first) return;
  await Promise.all([
    emailPaymentRefused(first.tenant),
    notifyOwnerUnpaidSignup(first.tenant, first.ownerEmail, true)
  ]);
}

// Emails a code to a workspace opened on /founding that wants to go on without
// paying. The code is entered on /verify, like a normal signup.
function startEmailConfirmation(tenant) {
  pendingSignupStore.sweep();
  const token = randomBytes(32).toString("hex");
  const code = makeVerificationCode();
  pendingSignupStore.put(token, {
    values: { fullName: tenant.fullName, confirmTenantId: tenant.id },
    email: tenant.email,
    code,
    expires: Date.now() + SIGNUP_VERIFY_TTL_MS,
    attempts: 0,
    resendAt: Date.now() + 30 * 1000
  });
  emailVerificationCode(tenant.email, "", code).catch(() => {});
  return token;
}

// The workspace a pending code belongs to, only for that workspace's own session.
function confirmingTenantId(pending, session) {
  const tenantId = String(pending?.values?.confirmTenantId || "");
  return tenantId && session?.role === "customer" && session.tenantId === tenantId ? tenantId : "";
}

async function markEmailVerified(tenantId, email) {
  return withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) return false;
    const tenant = (loaded.data.tenants || []).find((item) => item.id === tenantId);
    if (!tenant || String(tenant.email || "").toLowerCase() !== String(email || "").toLowerCase()) return false;
    tenant.emailUnverified = false;
    tenant.updatedAt = new Date().toISOString();
    await writeDatabase(loaded.data);
    return true;
  });
}

function billingCurrencyForTenant(tenant) {
  if (requiresShopifyBilling(tenant) || ["paddle", "shopify"].includes(tenant?.paymentProvider)) return tenant?.paymentProvider === "paddle" && tenant.paddleCurrency === "INR" ? "INR" : "USD";
  if (epsAvailableFor(tenant)) return "BDT";
  if (paddleCatalogReady() && (tenant?.plan === "Free" || currencyForCountry(tenant?.country) === "USD")) return "USD";
  return "BDT";
}

async function paddleCheckoutPageConfig(tenant, data = null, country = "") {
  const checkout = paddleCheckoutConfigFor(tenant, data, country);
  if (!checkout.enabled) return checkout;
  const result = await callPaddleApi(`/prices/${checkout.priceId}`, "GET");
  const trial = result.data?.trial_period;
  checkout.trialDays = result.ok && trial?.interval === "day" && trial.frequency === 3
    && trial.requires_payment_method !== false && !trial.unit_price ? 3 : 0;
  return checkout;
}

// A paid-plan signup must submit a transaction ID before reaching the dashboard.
// True while the tenant has a staged pending paid plan and no payment record yet
// (pending or confirmed). Once they submit a claim, the gate lifts.
function checkoutRequired(tenant, data) {
  if (!tenant || requiresShopifyBilling(tenant) || !tenant.pendingPlan) return false;
  // Only gate tenants whose service is actually blocked on this payment (new
  // paid signups / Free upgrades put into pending_payment by selectCustomerPlan).
  // A tenant with a live plan staging an upgrade keeps subscriptionStatus
  // "active"/"overdue" — locking them to /checkout would cut off a paid (or
  // admin-granted) account's dashboard over an optional upgrade invoice.
  if (tenant.subscriptionStatus !== "pending_payment") return false;
  if (!["Starter", "Pro", "Enterprise", "Growth", "Agency"].includes(tenant.pendingPlan)) return false;
  // Only a claim for THIS staged invoice lifts the gate; an older paid receipt
  // (returning customer back on Free) must not skip the new checkout.
  const hasClaim = (data.payments || []).some(
    (p) => p.tenantId === tenant.id && (p.status === "pending" || p.status === "confirmed")
      && (!tenant.pendingInvoiceNo || p.invoiceNo === tenant.pendingInvoiceNo)
  );
  return !hasClaim;
}

// Someone who created an account and picked a paid plan but never paid: the owner
// dashboard lists them under "Incomplete registration" so they can be contacted.
// A submitted bKash/Nagad claim, any earlier payment, or a container (they already
// use the Free plan and only left an upgrade unpaid) takes them off the list.
function isIncompleteSignup(tenant, data) {
  return checkoutRequired(tenant, data)
    && !(data.payments || []).some((p) => p.tenantId === tenant.id && ["pending", "confirmed", "trial"].includes(p.status))
    && !getTenantContainers(tenant.id, tenant, data.customerSetupRequests || [], data.provisioning?.requests || []).length;
}

function shouldGateAppShellToCheckout(pathname, method = "GET") {
  return method === "GET" && (pathname === "/" || pathname === "/index.html");
}

// The checkout wall is a ONE-TIME prompt for the signup session, not a lock on the
// account. Someone who picked a paid plan at signup and never paid is released onto
// the Free plan (15k requests / 30-day cycle) the next time they log in — or when
// they press "continue on the Free plan" on the checkout page. The staged invoice is
// dropped, subscriptionStatus goes back to "free" (so the container paywall at
// /api/customer/setup lifts too), and upgrading later is a normal plan pick in
// Account & Billing, which stages a fresh invoice.
//
// No-op unless checkoutRequired() is still true: a submitted claim awaiting owner
// confirmation, an active/overdue paid plan, or a plain Free tenant is left alone.
async function releaseUnpaidSignupToFree(tenantId) {
  if (!tenantId) return { released: false };
  return withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) return { released: false };
    const data = loaded.data;
    const index = (data.tenants || []).findIndex((tenant) => tenant.id === tenantId);
    if (index === -1) return { released: false };
    const tenant = data.tenants[index];
    if (!unpaidSignupReleasable(tenant, data)) return { released: false };
    data.tenants[index] = unpaidSignupReleasedToFree(tenant, data, new Date());
    await writeDatabase(data);
    return { released: true, tenant: data.tenants[index] };
  });
}

function unpaidSignupReleasable(tenant, data) {
  // Defensive: a live paid plan mislabeled pending_payment is repaired by
  // enforcePaidRenewals — never downgrade it here.
  if (tenant?.emailUnverified) return false;
  return checkoutRequired(tenant, data) && !(tenant.plan !== "Free" && tenant.paymentStatus === "paid");
}

function unpaidSignupReleasedToFree(tenant, data, now) {
  const profile = resourceProfileForPlan("Free");
  // Keep any existing free cycle window: releasing must never hand out a fresh
  // 15k allowance to a tenant that already burned part of one.
  const cycleStart = tenant.cycleStart || now.toISOString();
  const cycleEnd = tenant.cycleEnd || new Date(now.getTime() + FREE_CYCLE_DAYS * 86400000).toISOString();
  return {
    ...tenant,
    plan: "Free",
    requestLimit: profile.monthlyRequestLimit,
    containerLimit: profile.containerLimit,
    domainLimit: profile.domainLimit,
    extraContainers: 0,
    monthlyAmount: 0,
    subscriptionStatus: "free",
    paymentStatus: "free",
    pendingPlan: "",
    pendingAmount: 0,
    pendingBillingCycle: "",
    pendingInvoiceNo: "",
    scheduledPlan: "",
    scheduledPlanCycle: "",
    cycleStart,
    cycleEnd,
    cycleBaseline: tenant.cycleStart && tenant.cycleEnd ? Number(tenant.cycleBaseline || 0) : tenantRequestBaselineNow(data, tenant.id, now),
    suspensionEnforcedAt: "",
    updatedAt: now.toISOString()
  };
}

// A merchant arriving from the Tagioo Shopify app is billed only through Shopify
// App Pricing (App Store requirement 1.2.1), even before a store is connected, so
// the panel never offers Paddle or bKash/Nagad to them. An unpaid staged invoice
// is dropped; nothing was charged for it.
async function adoptShopifyBilling(tenantId, shop) {
  return withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
    const data = loaded.data;
    const index = (data.tenants || []).findIndex((tenant) => tenant.id === tenantId);
    const tenant = index === -1 ? null : data.tenants[index];
    const blocker = shopifyAdoptionBlocker(tenant, data.payments || []);
    if (blocker) return { ok: false, status: tenant ? 409 : 404, errors: [blocker] };
    const now = new Date();
    const base = unpaidSignupReleasable(tenant, data) ? unpaidSignupReleasedToFree(tenant, data, now) : tenant;
    // A plan paid on tagioo.com stays active; the Shopify app starts the Shopify
    // charge after that period (trial days) and the Paddle renewal is cancelled
    // when the merchant approves it (syncShopifySubscription).
    const handover = tenant.paymentProvider === "shopify" ? null : shopifyHandoverFor(base, now.getTime());
    data.tenants[index] = {
      ...base,
      ...(handover ? { shopifyHandover: { ...handover, shop: normalizeShopDomain(shop), startedAt: now.toISOString() } } : {}),
      shopifyBillingRequired: true,
      shopifyShop: tenant.shopifyShop || normalizeShopDomain(shop),
      shopifyShops: [...new Set([...(tenant.shopifyShops || []), normalizeShopDomain(shop)].filter(Boolean))],
      pendingPlan: "",
      pendingAmount: 0,
      pendingBillingCycle: "",
      pendingInvoiceNo: "",
      updatedAt: now.toISOString()
    };
    await writeDatabase(data);
    return { ok: true, tenant: data.tenants[index] };
  });
}

// A tagioo.com-paid workspace linked to the Shopify app, waiting for the
// merchant to approve the Shopify charge that takes over after the paid period.
function shopifyHandoverPending(tenant) {
  return Boolean(tenant?.shopifyHandover && !tenant.shopifyHandover.completedAt && tenant.paymentProvider !== "shopify");
}

// What the Shopify app offers when the merchant picks a plan: the founding $3
// first month (shared limit with Paddle) and, for a plan paid on tagioo.com,
// trial days covering the time already paid for.
function shopifyBillingOffer(data, tenant, now = Date.now()) {
  const pending = shopifyHandoverPending(tenant);
  const handover = pending ? shopifyHandoverFor(tenant, now) : null;
  const founding = foundingOfferState(data.tenants || [], config.foundingOfferLimit);
  const foundingEligible = !handover && shopifyFoundingEligible(tenant, founding.open);
  // Stores in Bangladesh pay less for Starter; the Shopify app charges this (planPrices).
  const monthlyUsd = tenant.country === "BD" && bdOfferPublic(config.eps, config.appUrl) ? { [BD_OFFER.plan]: BD_OFFER.shopifyMonthlyUsd } : null;
  return {
    plan: tenant.plan || "Free",
    paymentProvider: tenant.paymentProvider || "",
    founding: foundingEligible ? { firstMonthUsd: FOUNDING_FIRST_MONTH_USD, remaining: founding.remaining, ...(monthlyUsd ? { monthlyUsd } : {}) } : null,
    monthlyUsd,
    handover: handover ? { plan: handover.plan, paidThrough: handover.paidThrough, trialDays: handover.trialDays } : null,
    // A plan the owner gave this store for free (Shopify shows the store as Free).
    grant: isShopifyOwnerGrant(tenant) ? { plan: tenant.plan, endsAt: tenant.renewalDate || "" } : null
  };
}

// Nonces of one-click Shopify sign-in links already used, kept until they expire.
const usedShopifyLoginNonces = new Map();

function claimShopifyLoginNonce(nonce, exp, now = Date.now()) {
  for (const [key, expiresAt] of usedShopifyLoginNonces) if (expiresAt < now) usedShopifyLoginNonces.delete(key);
  if (usedShopifyLoginNonces.has(nonce)) return false;
  usedShopifyLoginNonces.set(nonce, exp);
  return true;
}

// The Tagioo Shopify app creates the workspace for a store that has none, so a
// Shopify merchant never signs up (or meets a checkout) on tagioo.com. The
// password is random: they open the workspace from Shopify admin, or set a
// password with "Forgot password".
async function createShopifyAppWorkspace(input) {
  const shop = normalizeShopDomain(input.shop);
  const email = String(input.email || "").trim().toLowerCase();
  if (!shop) return { ok: false, status: 400, errors: ["Invalid Shopify store domain."] };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, status: 400, errors: ["Add a store contact email in Shopify Settings, then try again."] };
  }
  return withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
    const data = loaded.data;
    const existing = findShopifyWorkspace(data, shop);
    if (existing) return { ok: true, created: false, tenant: existing };
    if ((data.customerAccounts || []).some((account) => account.username === email)) {
      return { ok: false, status: 409, code: "account_exists", errors: [`A Tagioo account already uses ${email}. Sign in to link it to this store.`] };
    }
    const handle = shop.replace(/\.myshopify\.com$/, "");
    const shopName = String(input.shopName || "").trim().slice(0, 120) || handle;
    const fullName = String(input.ownerName || "").trim().slice(0, 120) || shopName;
    const tenantId = uniqueTenantId(sanitizeId(shopName) || sanitizeId(handle) || "shopify-store", data);
    const result = await addCustomerAccountLocked({
      tenantId,
      tenantName: shopName,
      fullName,
      email,
      username: email,
      password: randomBytes(32).toString("hex"),
      country: String(input.country || "").trim().toUpperCase().slice(0, 2),
      plan: "Free",
      source: "shopify_app",
      subscriptionStatus: "free",
      paymentStatus: "free",
      status: "active"
    }, { allowUpdate: false, loaded, persist: false });
    if (!result.ok) {
      return { ok: false, status: 400, errors: [`Tagioo could not create a login for ${email}. Create a Tagioo account, then use Sign in to link it to this store.`] };
    }
    // Nobody knows the random password: Account settings offers to set one by email.
    data.customerAccounts.find((account) => account.tenantId === tenantId).passwordUnset = true;
    const tenant = data.tenants.find((entry) => entry.id === tenantId);
    Object.assign(tenant, { shopifyBillingRequired: true, shopifyShop: shop, shopifyShops: [shop], signupPlatform: "shopify" });
    await writeDatabase(data);
    return { ok: true, created: true, tenant, email, fullName, founding: shopifyBillingOffer(data, tenant).founding };
  });
}

// Serializes read-modify-write cycles against the JSON database so two concurrent
// payment requests (e.g. owner double-clicking confirm) can't both read stale
// "pending" state and race past the status checks below.
let dbLockChain = Promise.resolve();
function withDbLock(fn) {
  const run = dbLockChain.then(fn, fn);
  dbLockChain = run.then(() => {}, () => {});
  return run;
}

async function clearTenantRuntimeMarkers(tenantId, { suspension = false, resize = false } = {}) {
  return withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) return false;
    const tenant = (loaded.data.tenants || []).find((item) => item.id === tenantId);
    if (!tenant) return false;
    let changed = false;
    if (suspension && tenant.suspensionEnforcedAt) {
      tenant.suspensionEnforcedAt = "";
      changed = true;
    }
    if (resize && tenant.resourceResizePendingAt) {
      tenant.resourceResizePendingAt = "";
      changed = true;
    }
    if (!changed) return true;
    tenant.updatedAt = new Date().toISOString();
    await writeDatabase(loaded.data);
    return true;
  });
}

// Customer chooses a plan. Free applies immediately; a PAID plan does NOT activate
// service — it moves the tenant to `pending_payment` and issues an invoice. Only an
// owner-confirmed payment (confirmPayment) flips the tenant to `active` with paid
// limits. This is the gate that closes the "active before payment" revenue leak.
const billingCycleConfig = {
  monthly:    { months: 1,  discount: 0,    label: "Monthly" },
  bimonthly:  { months: 2,  discount: 0,    label: "2-Month" }, // offered on /foundingbd only
  quarterly:  { months: 3,  discount: 0.10, label: "3-Month" },
  semiannual: { months: 6,  discount: 0.20, label: "6-Month" },
  yearly:     { months: 12, discount: 0.25, label: "Yearly" }
};

function computeCycleAmount(planName, cycleId) {
  const monthly = monthlyAmountForPlan(planName);
  const cycle = billingCycleConfig[cycleId] || billingCycleConfig.monthly;
  return Math.round(monthly * cycle.months * (1 - cycle.discount));
}

async function selectCustomerPlan(input, session) {
  return withDbLock(() => selectCustomerPlanLocked(input, session));
}

async function selectCustomerPlanLocked(input, session, existingDatabase = null) {
  if (!session?.tenantId) return { ok: false, status: 401, errors: ["Customer session required."] };
  const planName = String(input.plan || input.planName || "").trim();
  const cycleId = billingCycleConfig[String(input.billingCycle || "").trim()] ? String(input.billingCycle).trim() : "monthly";
  if (!planResourceProfiles[planName] || planName === "Customer") {
    return { ok: false, status: 400, errors: ["Choose a valid plan."] };
  }

  const loaded = existingDatabase || await readDatabase();
  if (!loaded.available) {
    return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  }

  const data = loaded.data;
  data.tenants ||= [];
  const tenantIndex = data.tenants.findIndex((tenant) => tenant.id === session.tenantId);
  if (tenantIndex === -1) return { ok: false, status: 404, errors: ["Customer account was not found."] };

  const now = new Date();
  const current = data.tenants[tenantIndex];
  if (current.lifetimeAccess) {
    return { ok: false, status: 409, errors: ["This account has owner-managed lifetime access. Contact support to change its plan."] };
  }
  if (requiresShopifyBilling(current)) {
    return { ok: false, status: 409, errors: ["Manage this subscription from the Tagioo app in Shopify Admin."] };
  }
  // A tenant "holds a paid plan" whenever they have paid for a non-Free plan.
  // Include legacy overdue records until the renewal sweep migrates them to Free.
  // Upgrade/downgrade must be decided against the plan they actually hold, NOT
  // gated on subscriptionStatus === "active" — otherwise an overdue Pro
  // customer selecting Starter reads as currentRank 0 and gets mislabeled an
  // "upgrade" that demands payment for a cheaper plan.
  const holdsPaidPlan = current.plan !== "Free" && current.paymentStatus === "paid"
    && ["active", "overdue"].includes(current.subscriptionStatus);
  const currentRank = holdsPaidPlan ? planRankFor(current.plan) : 0;
  const newRank = planRankFor(planName);

  // Re-selecting the current plan while a downgrade is scheduled = cancel the
  // scheduled downgrade (customer decided to stay).
  if (holdsPaidPlan && planName === current.plan && current.scheduledPlan) {
    data.tenants[tenantIndex] = { ...current, scheduledPlan: "", scheduledPlanCycle: "", updatedAt: now.toISOString() };
    await writeDatabase(data);
    return { ok: true, scheduledCancelled: true, tenant: data.tenants[tenantIndex] };
  }

  // Downgrade from a held paid plan (incl. to Free): do NOT charge now and do NOT
  // pause the current plan. Schedule the change for the end of the paid cycle; the
  // customer keeps their current plan + benefits until then, and pays the lower
  // plan's price on renewal. Applied by enforcePaidRenewals when the cycle ends.
  if (holdsPaidPlan && newRank < currentRank) {
    data.tenants[tenantIndex] = {
      ...current,
      scheduledPlan: planName,
      scheduledPlanCycle: cycleId,
      updatedAt: now.toISOString()
    };
    await writeDatabase(data);
    return {
      ok: true,
      scheduled: true,
      scheduledPlan: planName,
      effectiveDate: current.renewalDate || "",
      tenant: data.tenants[tenantIndex]
    };
  }

  // Free plan chosen while not on a paid plan: apply right away, no payment needed.
  if (planName === "Free") {
    if (current.emailUnverified) {
      return { ok: false, status: 403, errors: ["Confirm your email address to use the Free plan."] };
    }
    const profile = resourceProfileForPlan("Free");
    const preserveCycle = current.plan === "Free" && current.cycleStart && current.cycleEnd;
    const cycleStart = preserveCycle ? current.cycleStart : now.toISOString();
    const cycleEnd = preserveCycle ? current.cycleEnd : new Date(now.getTime() + FREE_CYCLE_DAYS * 86400000).toISOString();
    const remainsCapped = preserveCycle && current.subscriptionStatus === "free_capped";
    data.tenants[tenantIndex] = {
      ...current,
      plan: "Free",
      requestLimit: profile.monthlyRequestLimit,
      containerLimit: profile.containerLimit,
      domainLimit: profile.domainLimit,
      extraContainers: 0,
      monthlyAmount: 0,
      subscriptionStatus: remainsCapped ? "free_capped" : "free",
      paymentStatus: "free",
      pendingPlan: "",
      pendingAmount: 0,
      pendingInvoiceNo: "",
      scheduledPlan: "",
      scheduledPlanCycle: "",
      cycleStart,
      cycleEnd,
      cycleBaseline: preserveCycle ? Number(current.cycleBaseline || 0) : tenantRequestBaselineNow(data, current.id, now),
      nudgedAt: preserveCycle ? (current.nudgedAt || "") : "",
      cappedAt: remainsCapped ? (current.cappedAt || "") : "",
      cycleNudge: preserveCycle ? Number(current.cycleNudge || 0) : 0,
      suspensionEnforcedAt: preserveCycle ? (current.suspensionEnforcedAt || "") : "",
      updatedAt: now.toISOString()
    };
    await writeDatabase(data);
    return { ok: true, tenant: data.tenants[tenantIndex] };
  }

  // Paid plan upgrade / renewal: stage awaiting manual payment. Keep effective limits
  // where they are until the owner confirms payment.
  const cycle = billingCycleConfig[cycleId] || billingCycleConfig.monthly;
  // Paid extra containers stay on the account at renewal, so they are charged with it.
  const extraContainers = holdsPaidPlan ? Number(current.extraContainers || 0) : 0;
  const amount = computeCycleAmount(planName, cycleId) + extraContainers * EXTRA_CONTAINER_PRICE * cycle.months;
  const invoiceNo = current.pendingInvoiceNo || nextInvoiceNo(data, current.id);
  const staged = {
    ...current,
    pendingPlan: planName,
    pendingAmount: amount,
    pendingBillingCycle: cycleId,
    pendingInvoiceNo: invoiceNo,
    updatedAt: now.toISOString()
  };
  // Only a tenant with NO live paid plan (Free / new signup) is moved into
  // pending_payment — that gates their dashboard + container until they pay. A tenant
  // who already holds a paid plan (active or overdue) is UPGRADING/renewing: keep
  // their current subscriptionStatus/paymentStatus intact so the paid plan stays live
  // and tracking keeps running until the owner confirms the new payment. Demoting a
  // paid plan to "pending" before the upgrade is paid is the bug that made a paid Pro
  // account read "pending" across both dashboards.
  if (!holdsPaidPlan) {
    staged.subscriptionStatus = "pending_payment";
    staged.paymentStatus = "pending";
  }
  data.tenants[tenantIndex] = staged;

  await writeDatabase(data);
  return {
    ok: true,
    tenant: data.tenants[tenantIndex],
    payment: paymentInstructionsFor(data.tenants[tenantIndex], data)
  };
}

// Customer reports they paid: records a pending payment claim with the transaction
// ID and emails the owner to verify. Does NOT activate anything on its own.
async function submitPaymentClaim(input, session) {
  return withDbLock(() => submitPaymentClaimLocked(input, session));
}

async function submitPaymentClaimLocked(input, session) {
  if (!session?.tenantId) return { ok: false, status: 401, errors: ["Customer session required."] };
  const method = String(input.method || "").trim().toLowerCase();
  const txnId = String(input.txnId || input.transactionId || "").trim().slice(0, 64);
  const senderNumber = String(input.senderNumber || input.sender || "").trim().slice(0, 32);
  const errors = [];
  if (!["bkash", "nagad"].includes(method)) errors.push("Choose bKash or Nagad.");
  if (!txnId) errors.push("Transaction ID is required.");
  if (!senderNumber) errors.push("Sender number is required.");
  if (errors.length) return { ok: false, status: 400, errors };

  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  const data = loaded.data;
  data.payments ||= [];
  const tenant = (data.tenants || []).find((t) => t.id === session.tenantId);
  if (!tenant) return { ok: false, status: 404, errors: ["Customer account was not found."] };
  if (requiresShopifyBilling(tenant)) return { ok: false, status: 409, errors: ["All Shopify workspace charges must be approved in Shopify Admin. Choose a Shopify plan with the containers you need."] };
  if (!tenant.pendingPlan) return { ok: false, status: 400, errors: ["Choose a plan to upgrade before submitting a payment."] };

  // Block duplicate transaction IDs across all payments.
  if (data.payments.some((p) => p.txnId && p.txnId.toLowerCase() === txnId.toLowerCase())) {
    return { ok: false, status: 409, errors: ["This transaction ID was already submitted."] };
  }

  const now = new Date().toISOString();
  const payment = {
    id: `pay_${Date.now().toString(36)}_${randomBytes(3).toString("hex")}`,
    invoiceNo: tenant.pendingInvoiceNo || nextInvoiceNo(data, tenant.id),
    tenantId: tenant.id,
    plan: tenant.pendingPlan,
    amount: Number(tenant.pendingAmount || monthlyAmountForPlan(tenant.pendingPlan)),
    method,
    txnId,
    senderNumber,
    status: "pending",
    claimedAt: now,
    confirmedBy: "",
    confirmedAt: "",
    note: ""
  };
  data.payments.push(payment);
  await writeDatabase(data);

  // Best-effort notifications (do not block the response).
  notifyOwnerPaymentClaim(payment, paymentSettings(data).ownerNotifyEmail).catch(() => {});
  const account = (data.customerAccounts || []).find((a) => a.tenantId === tenant.id);
  emailCustomerClaimReceived(account?.email || account?.username, payment).catch(() => {});
  return { ok: true, payment };
}

// Customer buys one extra sGTM container (recurring +৳1200/mo). Records a payment
// claim of type "addon_container"; owner confirmation bumps the tenant's container
// limit and monthly amount. Only paid/active tenants can add extras.
async function submitExtraContainerClaim(input, session) {
  return withDbLock(() => submitExtraContainerClaimLocked(input, session));
}

async function submitExtraContainerClaimLocked(input, session) {
  if (!session?.tenantId) return { ok: false, status: 401, errors: ["Customer session required."] };
  const method = String(input.method || "").trim().toLowerCase();
  const txnId = String(input.txnId || input.transactionId || "").trim().slice(0, 64);
  const senderNumber = String(input.senderNumber || input.sender || "").trim().slice(0, 32);
  const errors = [];
  if (!["bkash", "nagad"].includes(method)) errors.push("Choose bKash or Nagad.");
  if (!txnId) errors.push("Transaction ID is required.");
  if (!senderNumber) errors.push("Sender number is required.");
  if (errors.length) return { ok: false, status: 400, errors };

  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  const data = loaded.data;
  data.payments ||= [];
  const tenant = (data.tenants || []).find((t) => t.id === session.tenantId);
  if (!tenant) return { ok: false, status: 404, errors: ["Customer account was not found."] };
  if (requiresShopifyBilling(tenant)) return { ok: false, status: 409, errors: ["All Shopify workspace charges must be approved in Shopify Admin. Choose a Shopify plan with the containers you need."] };
  if (!(tenant.lifetimeAccess || (tenant.subscriptionStatus === "active" && tenant.paymentStatus === "paid"))) {
    return { ok: false, status: 400, errors: ["Activate a paid plan before buying extra containers."] };
  }
  if (data.payments.some((p) => p.txnId && p.txnId.toLowerCase() === txnId.toLowerCase())) {
    return { ok: false, status: 409, errors: ["This transaction ID was already submitted."] };
  }

  const now = new Date().toISOString();
  const payment = {
    id: `pay_${Date.now().toString(36)}_${randomBytes(3).toString("hex")}`,
    type: "addon_container",
    invoiceNo: nextInvoiceNo(data, tenant.id),
    tenantId: tenant.id,
    plan: tenant.plan,
    amount: EXTRA_CONTAINER_PRICE,
    method,
    txnId,
    senderNumber,
    status: "pending",
    claimedAt: now,
    confirmedBy: "",
    confirmedAt: "",
    note: "Extra container add-on"
  };
  data.payments.push(payment);
  await writeDatabase(data);

  notifyOwnerPaymentClaim(payment, paymentSettings(data).ownerNotifyEmail).catch(() => {});
  const account = (data.customerAccounts || []).find((a) => a.tenantId === tenant.id);
  emailCustomerClaimReceived(account?.email || account?.username, payment).catch(() => {});
  return { ok: true, payment };
}

// Owner confirms a pending payment: applies the paid plan, sets a 30-day window,
// starts the tenant's container if one exists, and emails the customer.
async function confirmPayment(paymentId, session) {
  return withDbLock(() => confirmPaymentLocked(paymentId, session));
}

async function confirmPaymentLocked(paymentId, session) {
  if (session?.role !== "owner") return { ok: false, status: 403, errors: ["Owner access required."] };
  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  const data = loaded.data;
  data.payments ||= [];
  const payment = data.payments.find((p) => p.id === paymentId);
  if (!payment) return { ok: false, status: 404, errors: ["Payment not found."] };
  if (payment.status !== "pending") {
    return { ok: false, status: 409, errors: [payment.status === "confirmed" ? "Payment already confirmed." : "Payment is no longer pending."] };
  }

  const tenantIndex = (data.tenants || []).findIndex((t) => t.id === payment.tenantId);
  if (tenantIndex === -1) return { ok: false, status: 404, errors: ["Customer account was not found."] };
  if (requiresShopifyBilling(data.tenants[tenantIndex])) return { ok: false, status: 409, errors: ["Shopify workspace payments must use Shopify billing."] };
  if (payment.type !== "addon_container" && data.tenants[tenantIndex].lifetimeAccess) {
    return { ok: false, status: 409, errors: ["Disable lifetime access before confirming a plan payment."] };
  }

  // Extra-container add-on: bump the tenant's container limit + monthly amount by
  // one unit, don't touch the plan/subscription window. Then start/resize handled
  // below via the shared tail of this function.
  if (payment.type === "addon_container") {
    const addTenant = data.tenants[tenantIndex];
    const nowIso = new Date().toISOString();
    const nextExtra = Number(addTenant.extraContainers || 0) + 1;
    const baseProfile = resourceProfileForPlan(addTenant.plan || "Free");
    data.tenants[tenantIndex] = {
      ...addTenant,
      extraContainers: nextExtra,
      containerLimit: baseProfile.containerLimit + nextExtra,
      monthlyAmount: monthlyAmountForPlan(addTenant.plan) + nextExtra * EXTRA_CONTAINER_PRICE,
      updatedAt: nowIso
    };
    payment.status = "confirmed";
    payment.confirmedBy = session.username || "owner";
    payment.confirmedAt = nowIso;
    await writeDatabase(data);
    const acct = (data.customerAccounts || []).find((a) => a.tenantId === payment.tenantId);
    emailExtraContainerConfirmed(acct?.email || acct?.username, acct?.fullName, data.tenants[tenantIndex].containerLimit).catch(() => {});
    return { ok: true, payment, tenant: data.tenants[tenantIndex] };
  }

  const now = new Date();
  const tenant = data.tenants[tenantIndex];
  // An EPS payment carries the cycle that was paid for; the plan staged on the
  // account may have changed since that checkout was opened.
  const cycleId = payment.billingCycle || tenant.pendingBillingCycle || "monthly";
  const cycleDays = (billingCycleConfig[cycleId] || billingCycleConfig.monthly).months * 30;
  // Renewing the same plan early through EPS adds to the days already paid for.
  const paidThrough = Date.parse(tenant.renewalDate || "");
  const extendsCurrent = payment.provider === "eps" && tenant.plan === payment.plan
    && tenant.subscriptionStatus === "active" && tenant.paymentStatus === "paid" && paidThrough > now.getTime();
  const renewalDate = new Date((extendsCurrent ? paidThrough : now.getTime()) + cycleDays * 24 * 60 * 60 * 1000).toISOString();
  const profile = resourceProfileForPlan(payment.plan);
  const request = (data.provisioning?.requests || []).find((item) => item.tenantId === payment.tenantId && item.containerName);
  data.tenants[tenantIndex] = {
    ...tenant,
    plan: payment.plan,
    billingCycle: cycleId,
    requestLimit: profile.monthlyRequestLimit,
    containerLimit: profile.containerLimit + Number(tenant.extraContainers || 0),
    domainLimit: profile.domainLimit,
    monthlyAmount: monthlyAmountForPlan(payment.plan) + Number(tenant.extraContainers || 0) * EXTRA_CONTAINER_PRICE,
    resourceLimits: { ...(tenant.resourceLimits || {}), memoryMb: profile.memoryMb, cpuLimit: profile.cpuLimit },
    subscriptionStatus: "active",
    paymentStatus: "paid",
    ...(payment.provider === "eps" ? { paymentProvider: "eps", ...(tenant.emailUnverified ? { emailUnverified: false } : {}) } : {}),
    paidAt: now.toISOString(),
    renewalDate,
    renewalReminder: 99,
    // Counts toward the Bangladesh offer limit and can't be used twice.
    ...(payment.foundingOffer && !tenant.foundingOffer ? { foundingOffer: { source: "eps", plan: payment.plan, amount: payment.amount, months: billingCycleConfig[cycleId]?.months || 1, claimedAt: now.toISOString() } } : {}),
    overdueAt: "",
    expiredAt: "",
    // Keep a durable resume marker until Docker confirms the container is
    // running again. The periodic billing sweep retries it after host outages.
    suspensionEnforcedAt: request?.containerName ? (tenant.suspensionEnforcedAt || now.toISOString()) : "",
    pendingPlan: "",
    pendingAmount: 0,
    pendingBillingCycle: "",
    pendingInvoiceNo: "",
    // Paying for a plan clears any scheduled downgrade UNLESS this payment IS the
    // scheduled downgrade being applied at renewal (then it's already the new plan).
    scheduledPlan: tenant.scheduledPlan === payment.plan ? "" : (tenant.scheduledPlan || ""),
    scheduledPlanCycle: tenant.scheduledPlan === payment.plan ? "" : (tenant.scheduledPlanCycle || ""),
    updatedAt: now.toISOString()
  };

  payment.status = "confirmed";
  payment.confirmedBy = session.username || "owner";
  payment.confirmedAt = now.toISOString();
  await writeDatabase(data);

  // Every confirmed payment is a real paid conversion for tagioo's own
  // acquisition funnel (regardless of which customer) — forwarded to tagioo's
  // own GA4/Meta (TAGIOO_OWN_TRACKING) for ad optimization/attribution, same
  // gtag /g/collect mechanism as the per-tenant purchase forward above.
  const purchaseEventId = `purchase_${payment.id}`;
  // This runs in the OWNER's session, so req here belongs to the owner, not the
  // buyer — never snapshot it. Replay the buyer's signup-time context instead,
  // so GA4 geo and Meta match land on the customer.
  const purchaseVisitor = storedTagiooVisitor(tenant);
  forwardTagiooOwnEvent("purchase", {
    seed: payment.id,
    visitor: purchaseVisitor,
    eventParams: {
      cu: "BDT",
      "ep.transaction_id": String(payment.id),
      "epn.value": String(payment.amount),
      "ep.plan": payment.plan,
      "ep.tenant_id": payment.tenantId,
      "ep.event_id": purchaseEventId
    }
  }).catch(() => {});
  // Same event_id as above so Meta dedupes into one Purchase and merges in the
  // hashed email/phone/name for real match quality.
  sendTagiooPurchaseToMetaCapi(tenant, payment, purchaseEventId).catch(() => {});

  // Start/resume the tenant's container if one is provisioned, and resize to plan.
  let container = null;
  if (request?.containerName) {
    const resumed = await controlContainerLifecycle(request.containerName, "start").catch(() => null);
    if (resumed?.ok) {
      data.tenants[tenantIndex].suspensionEnforcedAt = "";
      await writeDatabase(data);
    }
    container = await resizeContainer(request.containerName, { memoryMb: profile.memoryMb, cpuLimit: profile.cpuLimit }).catch(() => null);
  }

  const account = (data.customerAccounts || []).find((a) => a.tenantId === payment.tenantId);
  emailCustomerActivated(account?.email || account?.username, payment, renewalDate).catch(() => {});
  return { ok: true, payment, tenant: data.tenants[tenantIndex], container };
}

// ── EPS checkout ───────────────────────────────────────────────────────────
let epsClient;
let epsCheckouts;
function getEpsClient() {
  return (epsClient ||= createEpsClient(config.eps));
}
function getEpsCheckouts() {
  return (epsCheckouts ||= openEpsCheckouts(config.dataDir));
}

// Opens an EPS payment for the staged plan (or one extra container) and returns the
// EPS page to send the customer to. Activates nothing: settleEpsCheckout does.
async function startEpsCheckout(kind, session, req) {
  if (!session?.tenantId) return { ok: false, status: 401, errors: ["Customer session required."] };
  const loaded = await readDatabaseCached();
  if (!loaded.available) return { ok: false, status: 503, errors: ["Billing is temporarily unavailable. Try again shortly."] };
  const data = loaded.data;
  const tenant = (data.tenants || []).find((item) => item.id === session.tenantId);
  if (!tenant) return { ok: false, status: 404, errors: ["Customer account was not found."] };
  if (!epsAvailableFor(tenant)) return { ok: false, status: 409, errors: ["This payment method is not available for your account."] };

  const addon = kind === "addon_container";
  if (addon && !(tenant.lifetimeAccess || (tenant.subscriptionStatus === "active" && tenant.paymentStatus === "paid"))) {
    return { ok: false, status: 400, errors: ["Activate a paid plan before buying extra containers."] };
  }
  if (!addon && tenant.lifetimeAccess) return { ok: false, status: 409, errors: ["This account has lifetime access. There is nothing to pay."] };
  if (!addon && !tenant.pendingPlan) return { ok: false, status: 400, errors: ["Choose a plan before paying."] };

  // Someone who paid and came back without the return page must not pay twice.
  const store = getEpsCheckouts();
  for (const earlier of store.openFor(tenant.id, addon ? "addon_container" : "plan")) {
    const settled = await settleEpsCheckout(earlier.id);
    if (["paid", "review"].includes(settled.state)) return { ok: true, redirectUrl: `/payments/eps/return/${earlier.id}/success` };
  }

  const offerPrice = addon ? 0 : bdOfferFor(tenant, data);
  const checkout = {
    id: epsTransactionId(),
    tenantId: tenant.id,
    kind: addon ? "addon_container" : "plan",
    invoiceNo: addon ? nextInvoiceNo(data, tenant.id) : (tenant.pendingInvoiceNo || nextInvoiceNo(data, tenant.id)),
    plan: addon ? (tenant.plan || "Free") : tenant.pendingPlan,
    billingCycle: addon ? "monthly" : (tenant.pendingBillingCycle || "monthly"),
    offer: Boolean(offerPrice),
    amount: addon ? EXTRA_CONTAINER_PRICE : offerPrice || Number(tenant.pendingAmount || computeCycleAmount(tenant.pendingPlan, tenant.pendingBillingCycle))
  };
  if (!(checkout.amount > 0)) return { ok: false, status: 400, errors: ["Choose a plan before paying."] };
  const account = (data.customerAccounts || []).find((item) => item.tenantId === tenant.id);
  store.create(checkout);
  try {
    const payment = await getEpsClient().createPayment({
      id: checkout.id,
      invoiceNo: checkout.invoiceNo,
      amount: checkout.amount,
      productName: addon ? "Tagioo extra container" : `Tagioo ${checkout.plan} plan${offerPrice ? `, ${offerPeriod(billingCycleConfig[checkout.billingCycle].months)}` : ""}`,
      returnUrl: `${config.appUrl.replace(/\/$/, "")}/payments/eps/return/${checkout.id}`,
      customer: { name: tenant.fullName || tenant.name, email: tenant.email || account?.email || account?.username, phone: tenant.phone },
      ip: getClientIp(req)
    });
    return { ok: true, redirectUrl: payment.redirectUrl, checkout };
  } catch (error) {
    store.remove(checkout.id);
    console.error(`[eps] could not start a payment for ${tenant.id}: ${error.message}`);
    return { ok: false, status: 502, errors: ["The payment page could not be opened. Nothing was charged. Please try again in a minute."] };
  }
}

// Asks EPS about one checkout and applies it when paid. Safe to call any number of
// times: the return page, a new checkout and the background check all use it.
async function settleEpsCheckout(id) {
  const store = getEpsCheckouts();
  const checkout = store.get(id);
  if (!checkout) return { state: "unknown" };
  if (["paid", "review"].includes(checkout.status)) return { state: checkout.status };
  let result;
  try {
    result = await getEpsClient().checkPayment(id);
  } catch (error) {
    return { state: "open", error: error.message };
  }
  if (!result.paid) return { state: "open" };
  const applied = await withDbLock(() => applyEpsPaymentLocked(checkout, result));
  if (!applied.ok) return { state: "open", error: (applied.errors || []).join(" ") };
  const state = applied.review ? "review" : "paid";
  store.finish(id, state);
  invalidateOwnerDashboardCache();
  invalidateCustomerDashboardCache(checkout.tenantId);
  return { state };
}

// Records a payment EPS confirmed, then applies it the same way an owner
// confirmation does. If it can't be applied (wrong amount, account changed) it stays
// "pending" in Admin → Payments with a note: money received is never dropped.
async function applyEpsPaymentLocked(checkout, result) {
  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, errors: ["Database unavailable."] };
  const data = loaded.data;
  data.payments ||= [];
  let payment = data.payments.find((item) => item.epsCheckoutId === checkout.id);
  if (payment?.status === "confirmed") return { ok: true };
  if (payment?.status === "rejected") return { ok: true, review: true };

  const now = new Date().toISOString();
  if (!payment) {
    const invoiceUsed = data.payments.some((item) => item.tenantId === checkout.tenantId && item.invoiceNo === checkout.invoiceNo);
    payment = {
      id: `pay_${Date.now().toString(36)}_${randomBytes(3).toString("hex")}`,
      ...(checkout.kind === "addon_container" ? { type: "addon_container" } : { billingCycle: checkout.billingCycle }),
      invoiceNo: invoiceUsed ? nextInvoiceNo(data, checkout.tenantId) : checkout.invoiceNo,
      tenantId: checkout.tenantId,
      plan: checkout.plan,
      amount: checkout.amount,
      ...(checkout.offer ? { foundingOffer: true } : {}),
      currency: "BDT",
      provider: "eps",
      method: result.method ? `EPS (${result.method})` : "EPS",
      txnId: result.epsTransactionId || checkout.id,
      epsCheckoutId: checkout.id,
      senderNumber: "",
      status: "pending",
      claimedAt: now,
      confirmedBy: "",
      confirmedAt: "",
      note: ""
    };
    data.payments.push(payment);
  }
  const ownerEmail = paymentSettings(data).ownerNotifyEmail;
  if (result.amount === null || result.amount + 0.01 < checkout.amount) {
    payment.note = `EPS reports ৳${result.amount ?? "?"} instead of ৳${checkout.amount}.`;
    await writeDatabase(data);
    notifyOwnerEpsPayment(payment, ownerEmail, true).catch(() => {});
    return { ok: true, review: true };
  }
  await writeDatabase(data);

  const confirmed = await confirmPaymentLocked(payment.id, { role: "owner", username: "eps" });
  if (confirmed.ok) {
    notifyOwnerEpsPayment(confirmed.payment, ownerEmail, false).catch(() => {});
    return { ok: true };
  }
  payment.note = (confirmed.errors || ["Could not be applied."]).join(" ").slice(0, 240);
  await writeDatabase(data);
  notifyOwnerEpsPayment(payment, ownerEmail, true).catch(() => {});
  return { ok: true, review: true };
}

// Catches customers who paid but closed the browser before returning.
let epsSweepRunning = false;
async function sweepEpsCheckouts() {
  if (!config.eps.ready || epsSweepRunning) return;
  epsSweepRunning = true;
  try {
    const store = getEpsCheckouts();
    for (const checkout of store.due()) {
      const settled = await settleEpsCheckout(checkout.id);
      if (settled.state === "open") store.postpone(checkout);
    }
  } catch (error) {
    console.error(`[eps] payment check failed: ${error.message}`);
  } finally {
    epsSweepRunning = false;
  }
}

// Paddle webhook activation. Mirrors confirmPaymentLocked's tail, but the
// webhook itself is the authority — no owner click, no pending-claim record.
// Idempotent on paddleTransactionId: Paddle retries webhook delivery on any
// non-2xx response, and this must not double-activate or double-fire tracking.
async function activatePaddleTenant(paddleEvent) {
  const result = await withDbLock(() => activatePaddleTenantLocked(paddleEvent));
  if (result.payment) invalidateCustomerDashboardCache(result.payment.tenantId);
  return result;
}

async function activatePaddleTenantLocked({ tenantId, planName, amount, currency, paddleTransactionId, paddleSubscriptionId, paddleCustomerId, paddleNextBilledAt, paddleInvoiceNo, occurredAt, trialEndsAt = "", discountId = "", paymentMethod = "" }) {
  if (!tenantId && !paddleSubscriptionId && !paddleCustomerId) {
    return { ok: false, status: 400, errors: ["Paddle transaction is not linked to a Tagioo customer."] };
  }
  if (!planResourceProfiles[planName] || planName === "Customer" || planName === "Free") {
    return { ok: false, status: 400, errors: [`Unknown plan "${planName}" in Paddle price mapping.`] };
  }
  if (!paddleTransactionId) return { ok: false, status: 400, errors: ["Missing Paddle transaction id."] };

  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  const data = loaded.data;
  data.payments ||= [];

  // Already processed this exact transaction (webhook retry) — no-op, not an error.
  const existing = data.payments.find((p) => p.paddleTransactionId === paddleTransactionId);
  if (existing) return { ok: true, payment: existing, duplicate: true };

  const tenantIndex = findPaddleTenantIndex(data.tenants, { tenantId, subscriptionId: paddleSubscriptionId, customerId: paddleCustomerId });
  if (tenantIndex === -1) return { ok: false, status: 404, errors: ["Customer account was not found."] };

  const now = new Date();
  const tenant = data.tenants[tenantIndex];
  if (tenant.paymentProvider === "shopify" && tenant.shopifyHandover?.completedAt
    && paddleSubscriptionId && paddleSubscriptionId === tenant.shopifyHandover.paddleSubscriptionId) {
    // Paddle renewed after the move to Shopify (its cancel failed): refund it in Paddle.
    console.error(`[shopify-handover] Paddle charged ${tenant.id} after the move to Shopify (${paddleTransactionId}); refund it in Paddle.`);
    tenant.shopifyHandover = { ...tenant.shopifyHandover, paddleChargedAfterHandover: paddleTransactionId };
    await writeDatabase(data);
    return { ok: true, ignored: "shopify_handover" };
  }
  if (requiresShopifyBilling(tenant) && !shopifyHandoverPending(tenant)) return { ok: false, status: 409, errors: ["Shopify workspace payments must use Shopify billing."] };
  const checkoutMatch = paddleCheckoutMatchesTenant(tenant, {
    subscriptionId: paddleSubscriptionId,
    invoiceNo: paddleInvoiceNo,
    planName
  });
  if (!checkoutMatch.ok && !paddleEventIsStale(tenant, paddleSubscriptionId, occurredAt)) return { ok: false, status: 409, errors: [checkoutMatch.error] };
  const isTrial = Boolean(trialEndsAt);
  if (isTrial && (!Number.isFinite(Date.parse(trialEndsAt)) || Number(amount) !== 0)) {
    return { ok: false, status: 400, errors: ["Invalid free trial transaction."] };
  }
  const renewalDate = isTrial ? new Date(trialEndsAt).toISOString() : paddleRenewalDate(paddleNextBilledAt, now.getTime());
  const profile = resourceProfileForPlan(planName);
  const request = (data.provisioning?.requests || []).find((item) => item.tenantId === tenant.id && item.containerName);

  const payment = {
    id: `pay_${Date.now().toString(36)}_${randomBytes(3).toString("hex")}`,
    invoiceNo: tenant.pendingInvoiceNo || nextInvoiceNo(data, tenant.id),
    tenantId: tenant.id,
    plan: planName,
    amount: Number(amount ?? paddleUsdMonthly[planName] ?? 0),
    currency: currency || "USD",
    provider: "paddle",
    method: "paddle",
    paddleTransactionId,
    paddleSubscriptionId: paddleSubscriptionId || "",
    status: isTrial ? "trial" : "confirmed",
    claimedAt: now.toISOString(),
    confirmedBy: "paddle-webhook",
    confirmedAt: now.toISOString(),
    note: ""
  };
  data.payments.push(payment);

  // Preserve the charge receipt, but never let an old payment resurrect a
  // canceled subscription or undo a more recent plan/status update.
  if (paddleEventIsStale(tenant, paddleSubscriptionId, occurredAt)) {
    await writeDatabase(data);
    return { ok: true, payment, stale: true };
  }

  data.tenants[tenantIndex] = {
    ...tenant,
    plan: planName,
    billingCycle: "monthly",
    requestLimit: profile.monthlyRequestLimit,
    containerLimit: profile.containerLimit + Number(tenant.extraContainers || 0),
    domainLimit: profile.domainLimit,
    monthlyAmount: paddleUsdMonthly[planName] || 0,
    resourceLimits: { ...(tenant.resourceLimits || {}), memoryMb: profile.memoryMb, cpuLimit: profile.cpuLimit },
    subscriptionStatus: isTrial ? "trial" : "active",
    paymentStatus: isTrial ? "trial" : "paid",
    paymentProvider: "paddle",
    lifetimeAccess: false,
    lifetimePreviousBilling: null,
    lifetimeGrantedAt: "",
    lifetimeGrantedBy: "",
    lifetimeRevokedAt: tenant.lifetimeAccess ? now.toISOString() : (tenant.lifetimeRevokedAt || ""),
    paddleSubscriptionId: paddleSubscriptionId || tenant.paddleSubscriptionId || "",
    paddleCustomerId: paddleCustomerId || tenant.paddleCustomerId || "",
    paddleSubscriptionStatus: isTrial ? "trialing" : "active",
    paddleCurrency: payment.currency,
    paddlePaymentMethod: paymentMethod || tenant.paddlePaymentMethod || "",
    paddleStateOccurredAt: occurredAt || tenant.paddleStateOccurredAt || "",
    paddleScheduledChange: null,
    paidAt: isTrial ? (tenant.paidAt || "") : now.toISOString(),
    trialEndsAt: isTrial ? renewalDate : "",
    // A card payment is enough to use a workspace opened on /founding.
    ...(tenant.emailUnverified ? { emailUnverified: false } : {}),
    renewalDate,
    renewalReminder: 99,
    overdueAt: "",
    expiredAt: "",
    suspensionEnforcedAt: request?.containerName ? (tenant.suspensionEnforcedAt || now.toISOString()) : "",
    pendingPlan: "",
    pendingAmount: 0,
    pendingBillingCycle: "",
    pendingInvoiceNo: "",
    scheduledPlan: tenant.scheduledPlan === planName ? "" : (tenant.scheduledPlan || ""),
    scheduledPlanCycle: tenant.scheduledPlan === planName ? "" : (tenant.scheduledPlanCycle || ""),
    // First founding redemption wins; it counts toward the founding limit.
    foundingOffer: tenant.foundingOffer
      || (discountId && isFoundingDiscountId(discountId, [config.paddleFoundingDiscountIds, config.paddleFoundingIndiaDiscountIds, config.paddleFoundingOldDiscountIds].flatMap(Object.values))
        ? { discountId, plan: planName, claimedAt: now.toISOString() }
        : null),
    updatedAt: now.toISOString()
  };

  await writeDatabase(data);

  if (isTrial) {
    const eventId = `trial_${paddleSubscriptionId}`;
    const visitor = storedTagiooVisitor(tenant);
    // Checkout browser GTM sends GA4 start_trial after polling this activation;
    // Meta CAPI shares its event ID for deduplication.
    sendTagiooFunnelEventToMetaCapi("StartTrial", tenant, {
      eventId, plan: planName, amount: 0, currency: payment.currency,
      orderId: paddleSubscriptionId, when: occurredAt, visitor
    }).catch(() => {});
  } else {
    // Paddle's transaction ID is the event ID and order ID everywhere: the /founding
    // page pushes the same purchase from Paddle.js under it, so Meta and GA4 count
    // one. The founding first month is reported as the $3 price, without the tax or
    // currency conversion that the receipt (payment.amount) includes.
    const purchaseEventId = paddleTransactionId;
    const foundingFirstMonth = !tenant.foundingOffer && Boolean(data.tenants[tenantIndex].foundingOffer);
    const purchase = {
      ...payment,
      id: paddleTransactionId,
      ...(foundingFirstMonth ? { amount: FOUNDING_FIRST_MONTH_USD, currency: "USD" } : {})
    };
    const purchaseVisitor = storedTagiooVisitor(tenant);
    forwardTagiooOwnEvent("purchase", {
      seed: purchase.id,
      visitor: purchaseVisitor,
      eventParams: {
        cu: purchase.currency,
        "ep.transaction_id": String(purchase.id),
        "epn.value": String(purchase.amount),
        "ep.plan": purchase.plan,
        "ep.tenant_id": purchase.tenantId,
        "ep.event_id": purchaseEventId
      }
    }).catch(() => {});
    sendTagiooPurchaseToMetaCapi(tenant, purchase, purchaseEventId).catch(() => {});
  }

  let container = null;
  if (request?.containerName) {
    const resumed = await controlContainerLifecycle(request.containerName, "start").catch(() => null);
    if (resumed?.ok) {
      data.tenants[tenantIndex].suspensionEnforcedAt = "";
      await writeDatabase(data);
    }
    container = await resizeContainer(request.containerName, { memoryMb: profile.memoryMb, cpuLimit: profile.cpuLimit }).catch(() => null);
  }

  const account = (data.customerAccounts || []).find((a) => a.tenantId === tenant.id);
  if (!isTrial) emailCustomerActivated(account?.email || account?.username, payment, renewalDate).catch(() => {});
  return { ok: true, payment, tenant: data.tenants[tenantIndex], container };
}

// Paddle subscription canceled or a renewal payment failed: release the tenant
// the same way an unpaid manual signup is released — back to a fresh Free
// window. Paddle owns dunning/retries
// on its side; by the time this fires, Paddle has given up on collecting.
async function deactivatePaddleTenant(paddleSubscriptionId, occurredAt, status = "canceled") {
  return withDbLock(() => deactivatePaddleTenantLocked(paddleSubscriptionId, occurredAt, status));
}

async function deactivatePaddleTenantLocked(paddleSubscriptionId, occurredAt, status = "canceled") {
  if (!paddleSubscriptionId) return { ok: false, status: 400, errors: ["Missing Paddle subscription id."] };
  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  const data = loaded.data;
  const tenantIndex = (data.tenants || []).findIndex((t) => t.paddleSubscriptionId === paddleSubscriptionId || t.lastPaddleSubscriptionId === paddleSubscriptionId);
  if (tenantIndex === -1) return { ok: false, status: 404, errors: ["Subscription is not linked yet."] };

  const tenant = data.tenants[tenantIndex];
  if (paddleEventIsStale(tenant, paddleSubscriptionId, occurredAt)) return { ok: true, stale: true };
  if (tenant.paymentProvider !== "paddle" || tenant.plan === "Free") {
    if (occurredAt) {
      tenant.paddleStateOccurredAt = occurredAt;
      await writeDatabase(data);
    }
    return { ok: true, unchanged: true };
  }
  const now = new Date();
  const profile = resourceProfileForPlan("Free");
  data.tenants[tenantIndex] = {
    ...tenant,
    plan: "Free",
    requestLimit: profile.monthlyRequestLimit,
    containerLimit: profile.containerLimit,
    domainLimit: profile.domainLimit,
    monthlyAmount: 0,
    subscriptionStatus: "free",
    paymentStatus: "free",
    paymentProvider: "",
    paddleSubscriptionStatus: status,
    paddleStateOccurredAt: occurredAt || tenant.paddleStateOccurredAt || "",
    lastPaddleSubscriptionId: paddleSubscriptionId,
    paddleSubscriptionId: "",
    cycleStart: now.toISOString(),
    cycleEnd: new Date(now.getTime() + FREE_CYCLE_DAYS * 86400000).toISOString(),
    cycleBaseline: tenantRequestBaselineNow(data, tenant.id, now),
    suspensionEnforcedAt: tenant.suspensionEnforcedAt || "",
    updatedAt: now.toISOString()
  };
  await writeDatabase(data);
  return { ok: true, tenant: data.tenants[tenantIndex] };
}

// Reverse of config.paddlePriceIds — maps a Paddle price id back to our plan
// name. Used to interpret subscription.updated webhook payloads.
function planNameForPaddlePriceId(priceId) {
  return paddlePlanNameFromItems([{ price: { id: priceId } }], paddleAllPriceIds());
}

// Every Tagioo price per plan: regular (trial) + founding (no trial).
function paddleAllPriceIds() {
  return Object.fromEntries(Object.entries(config.paddlePriceIds)
    .map(([plan, id]) => [plan, [id, config.paddleFoundingPriceIds[plan]].filter(Boolean)]));
}

// Bearer-authed call to Paddle's REST API (subscription updates/cancels —
// distinct from the client-side Checkout used at signup). Never throws;
// callers check `ok`.
async function callPaddleApi(path, method, body) {
  if (!config.paddleApiKey) return { ok: false, status: 500, errors: ["PADDLE_SANDBOX_API_KEY/PADDLE_LIVE_API_KEY is not configured."] };
  try {
    const res = await fetch(`${config.paddleApiBase}${path}`, {
      method,
      signal: AbortSignal.timeout(30_000),
      headers: {
        authorization: `Bearer ${config.paddleApiKey}`,
        "content-type": "application/json"
      },
      body: body ? JSON.stringify(body) : undefined
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, status: res.status, errors: [json?.error?.detail || `Paddle API ${res.status}`] };
    return { ok: true, data: json.data };
  } catch (error) {
    return { ok: false, status: 502, errors: [error.message] };
  }
}

// The customer changed how they pay for a running subscription (UPI and cards are
// billed differently, see paddleChangeBilling).
async function savePaddlePaymentMethod(subscriptionId, method) {
  if (!subscriptionId || !method) return;
  await withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) throw new Error("Database unavailable.");
    const tenant = (loaded.data.tenants || []).find((item) => item.paddleSubscriptionId === subscriptionId);
    if (!tenant || tenant.paddlePaymentMethod === method) return;
    tenant.paddlePaymentMethod = method;
    await writeDatabase(loaded.data);
  });
}

// Customer-initiated plan change for a Paddle tenant. Mirrors the BDT
// flow's policy: upgrade charges the prorated difference immediately and
// applies now; downgrade applies now with prorated credit on the next bill.
// UPI is the exception, see paddleChangeBilling. The
// tenant's plan/limits in our DB are NOT updated here — the subscription.updated
// webhook is the source of truth, same pattern as activatePaddleTenant.
async function updatePaddleSubscriptionPlan(tenant, newPlanName) {
  if (requiresShopifyBilling(tenant)) return { ok: false, status: 409, errors: ["Manage Shopify workspace charges in Shopify Admin."] };
  const priceId = config.paddlePriceIds[newPlanName];
  if (!priceId) return { ok: false, status: 400, errors: [`No Paddle price configured for "${newPlanName}".`] };
  if (!tenant.paddleSubscriptionId) return { ok: false, status: 400, errors: ["No active Paddle subscription on this account."] };

  const isUpgrade = planRankFor(newPlanName) > planRankFor(tenant.plan);
  const result = await callPaddleApi(`/subscriptions/${tenant.paddleSubscriptionId}`, "PATCH", {
    items: [{ price_id: priceId, quantity: 1 }],
    proration_billing_mode: paddleChangeBilling(tenant, isUpgrade),
    on_payment_failure: "prevent_change"
  });
  if (!result.ok || !isUpgrade || tenant.paddlePaymentMethod !== "upi") return result;

  // The next renewal is above the amount approved in the UPI app, so the bank would
  // refuse it. Send the customer to approve the new amount.
  await withDbLock(async () => {
    const loaded = await readDatabase();
    const saved = loaded.available && (loaded.data.tenants || []).find((item) => item.id === tenant.id);
    if (!saved) return;
    saved.upiUpgradeUntil = tenant.renewalDate || paddleRenewalDate("");
    await writeDatabase(loaded.data);
  });
  const portal = await createPaddlePortalSession(tenant, true);
  return { ok: true, upi: true, approveUrl: portal.ok ? portal.portalUrl : "" };
}

// Downgrade-to-Free for a Paddle tenant is a cancellation, not a price swap.
// Scheduled at next renewal to match the BDT rail's downgrade policy — no
// immediate loss of service, no partial-period refund to reason about.
async function cancelPaddleSubscription(tenant) {
  if (!tenant.paddleSubscriptionId) return { ok: false, status: 400, errors: ["No active Paddle subscription on this account."] };
  return callPaddleApi(`/subscriptions/${tenant.paddleSubscriptionId}/cancel`, "POST", {
    effective_from: "next_billing_period"
  });
}

// Before a customer is deleted: ok only when Paddle will not charge this subscription again.
async function stopPaddleCharges(subscriptionId) {
  const cancelled = await cancelPaddleSubscription({ paddleSubscriptionId: subscriptionId });
  if (cancelled.ok) return cancelled;
  // Paddle refuses to cancel twice. Already ended, ending, or unknown to Paddle is fine too.
  const current = await callPaddleApi(`/subscriptions/${subscriptionId}`, "GET");
  const over = current.ok ? current.data?.status === "canceled" || current.data?.scheduled_change?.action === "cancel" : current.status === 404;
  return over ? { ok: true } : cancelled;
}

// payment: open the customer portal on the "update payment method" form.
async function createPaddlePortalSession(tenant, payment = false) {
  if (requiresShopifyBilling(tenant) && !shopifyHandoverPending(tenant)) return { ok: false, status: 409, errors: ["Manage Shopify workspace charges in Shopify Admin."] };
  if (!tenant.paddleCustomerId) return { ok: false, status: 400, errors: ["No Paddle customer is linked to this account."] };
  const body = tenant.paddleSubscriptionId ? { subscription_ids: [tenant.paddleSubscriptionId] } : {};
  const result = await callPaddleApi(`/customers/${tenant.paddleCustomerId}/portal-sessions`, "POST", body);
  if (!result.ok) return result;
  const overview = result.data?.urls?.general?.overview;
  const portalUrl = String(payment && result.data?.urls?.subscriptions?.[0]?.update_subscription_payment_method || overview || "");
  try {
    const parsed = new URL(portalUrl);
    if (parsed.protocol !== "https:" || !/(^|\.)paddle\.com$/i.test(parsed.hostname)) throw new Error("Unexpected Paddle portal URL.");
  } catch {
    return { ok: false, status: 502, errors: ["Paddle did not return a valid customer portal link."] };
  }
  return { ok: true, portalUrl };
}

// subscription.updated webhook: sync our plan/limits to whatever Paddle
// reports as the CURRENT active price on the subscription. Deliberately
// naive about scheduled-vs-applied — Paddle fires this again when a
// next_billing_period change actually takes effect, and re-reading "current
// items" each time is simpler and more robust than trying to interpret
// Paddle's scheduled_change payload shape.
async function syncPaddleSubscriptionPlan(paddleSubscription, occurredAt) {
  const result = await withDbLock(() => syncPaddleSubscriptionPlanLocked(paddleSubscription, occurredAt));
  if (result.tenant) invalidateCustomerDashboardCache(result.tenant.id); // show the new plan at once
  return result;
}

async function syncPaddleSubscriptionPlanLocked(paddleSubscription = {}, occurredAt) {
  const paddleSubscriptionId = String(paddleSubscription.id || "");
  const items = paddleSubscription.items || [];
  if (!paddleSubscriptionId) return { ok: false, status: 400, errors: ["Missing Paddle subscription id."] };
  const activePriceId = (items || []).find((item) => item.status !== "inactive")?.price?.id || items?.[0]?.price?.id;
  const planName = planNameForPaddlePriceId(activePriceId);
  if (!planName) return { ok: true, skipped: true };

  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  const data = loaded.data;
  const tenantIndex = (data.tenants || []).findIndex((t) => t.paddleSubscriptionId === paddleSubscriptionId || t.lastPaddleSubscriptionId === paddleSubscriptionId);
  if (tenantIndex === -1) return { ok: false, status: 404, errors: ["Subscription is not linked yet."] };

  const tenant = data.tenants[tenantIndex];
  if (paddleEventIsStale(tenant, paddleSubscriptionId, occurredAt)) return { ok: true, stale: true };
  // After a move to Shopify billing, Paddle's scheduled cancel still sends updates.
  if (tenant.paymentProvider === "shopify") return { ok: true, skipped: true };
  const now = new Date();
  const profile = resourceProfileForPlan(planName);
  const nextBilledAt = String(paddleSubscription.next_billed_at || "");
  const nextBilledTime = Date.parse(nextBilledAt);
  const scheduledChange = paddleSubscription.scheduled_change || null;
  const nextScheduledChange = scheduledChange ? {
    action: String(scheduledChange.action || ""),
    effectiveAt: String(scheduledChange.effective_at || "")
  } : null;
  const unchanged = tenant.plan === planName
    && tenant.paddleSubscriptionStatus === String(paddleSubscription.status || "active")
    && (!Number.isFinite(nextBilledTime) || tenant.renewalDate === new Date(nextBilledTime).toISOString())
    && JSON.stringify(tenant.paddleScheduledChange || null) === JSON.stringify(nextScheduledChange);
  if (unchanged && !occurredAt) return { ok: true, unchanged: true };
  data.tenants[tenantIndex] = {
    ...tenant,
    plan: planName,
    requestLimit: profile.monthlyRequestLimit,
    containerLimit: profile.containerLimit + Number(tenant.extraContainers || 0),
    domainLimit: profile.domainLimit,
    monthlyAmount: paddleUsdMonthly[planName] || 0,
    resourceLimits: { ...(tenant.resourceLimits || {}), memoryMb: profile.memoryMb, cpuLimit: profile.cpuLimit },
    paddleSubscriptionStatus: String(paddleSubscription.status || "active"),
    ...(paddleSubscription.status === "trialing" ? {
      subscriptionStatus: "trial", paymentStatus: "trial", trialEndsAt: nextBilledAt
    } : {}),
    ...(paddleSubscription.status === "active" ? {
      paddleSubscriptionId, paymentProvider: "paddle", subscriptionStatus: "active", paymentStatus: "paid", trialEndsAt: ""
    } : {}),
    paddleStateOccurredAt: occurredAt || tenant.paddleStateOccurredAt || "",
    renewalDate: Number.isFinite(nextBilledTime) && nextBilledTime > now.getTime()
      ? new Date(nextBilledTime).toISOString()
      : tenant.renewalDate,
    paddleScheduledChange: nextScheduledChange,
    updatedAt: now.toISOString()
  };
  await writeDatabase(data);

  const request = (data.provisioning?.requests || []).find((item) => item.tenantId === tenant.id && item.containerName);
  if (request?.containerName) {
    await resizeContainer(request.containerName, { memoryMb: profile.memoryMb, cpuLimit: profile.cpuLimit }).catch(() => null);
  }

  return { ok: true, tenant: data.tenants[tenantIndex] };
}

// Owner rejects a pending payment (wrong / duplicate / unverifiable transaction).
async function rejectPayment(paymentId, reason, session) {
  return withDbLock(() => rejectPaymentLocked(paymentId, reason, session));
}

async function rejectPaymentLocked(paymentId, reason, session) {
  if (session?.role !== "owner") return { ok: false, status: 403, errors: ["Owner access required."] };
  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  const data = loaded.data;
  data.payments ||= [];
  const payment = data.payments.find((p) => p.id === paymentId);
  if (!payment) return { ok: false, status: 404, errors: ["Payment not found."] };
  if (payment.status === "confirmed") return { ok: false, status: 409, errors: ["Cannot reject a confirmed payment."] };

  payment.status = "rejected";
  payment.note = String(reason || "").slice(0, 240);
  payment.confirmedBy = session.username || "owner";
  payment.confirmedAt = new Date().toISOString();
  await writeDatabase(data);

  const account = (data.customerAccounts || []).find((a) => a.tenantId === payment.tenantId);
  emailCustomerPaymentRejected(account?.email || account?.username, payment, payment.note).catch(() => {});
  return { ok: true, payment };
}

// Customer-facing billing snapshot for the dashboard billing view.
async function getCustomerBilling(session) {
  if (!session?.tenantId) return { ok: false, status: 401, errors: ["Customer session required."] };
  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  const data = loaded.data;
  const tenant = (data.tenants || []).find((t) => t.id === session.tenantId);
  if (!tenant) return { ok: false, status: 404, errors: ["Customer account was not found."] };
  // Shopify bills these workspaces and lists the charges in Shopify admin, so
  // Tagioo's own manual-payment records (e.g. an old rejected claim) stay hidden.
  const claims = requiresShopifyBilling(tenant) ? [] : (data.payments || [])
    .filter((p) => p.tenantId === tenant.id)
    .sort((a, b) => String(b.claimedAt).localeCompare(String(a.claimedAt)));
  const latestPending = claims.find((p) => p.status === "pending") || null;
  return {
    ok: true,
    billing: {
      accountName: tenant.fullName || tenant.name || tenant.id,
      plan: tenant.plan || "Free",
      subscriptionStatus: tenant.subscriptionStatus || "free",
      paymentStatus: tenant.paymentStatus || "free",
      monthlyAmount: Number(tenant.monthlyAmount || 0),
      renewalDate: tenant.renewalDate || "",
      lifetimeAccess: Boolean(tenant.lifetimeAccess),
      requestLimit: Number(tenant.requestLimit || 0),
      containerLimit: Number(tenant.containerLimit || resourceProfileForPlan(tenant.plan || "Free").containerLimit),
      containersUsed: getTenantContainers(tenant.id, tenant, data.customerSetupRequests || [], data.provisioning?.requests || []).length,
      domainLimit: Number(tenant.domainLimit || resourceProfileForPlan(tenant.plan || "Free").domainLimit),
      extraContainers: Number(tenant.extraContainers || 0),
      extraContainerPrice: EXTRA_CONTAINER_PRICE,
      pendingPlan: tenant.pendingPlan || "",
      pendingAmount: Number(tenant.pendingAmount || 0),
      pendingInvoiceNo: tenant.pendingInvoiceNo || "",
      scheduledPlan: tenant.scheduledPlan || "",
      scheduledPlanCycle: tenant.scheduledPlanCycle || "",
      scheduledEffectiveDate: tenant.scheduledPlan ? (tenant.renewalDate || "") : "",
      payment: tenant.pendingPlan ? paymentInstructionsFor(tenant, data) : null,
      eps: epsAvailableFor(tenant),
      epsTest: config.eps?.mode === "sandbox",
      renewSoon: epsAvailableFor(tenant) && !tenant.lifetimeAccess && !tenant.scheduledPlan && tenant.plan !== "Free"
        && tenant.subscriptionStatus === "active" && Date.parse(tenant.renewalDate || "") - Date.now() <= 7 * 86400000,
      paymentProvider: requiresShopifyBilling(tenant) ? "shopify" : (tenant.paymentProvider || ""),
      paymentNumbers: requiresShopifyBilling(tenant) ? null : (() => { const s = paymentSettings(data); return { bkashNumber: s.bkashNumber, nagadNumber: s.nagadNumber, ownerWhatsApp: s.ownerWhatsApp, instructions: s.instructions }; })(),
      latestPending,
      claims: claims.slice(0, 10)
    }
  };
}

// Owner: list payment claims (newest first), optionally filtered by status.
async function listPayments(statusFilter) {
  const loaded = await readDatabaseCached();
  if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  let payments = (loaded.data.payments || []).slice();
  if (statusFilter) payments = payments.filter((p) => p.status === statusFilter);
  payments.sort((a, b) => String(b.claimedAt).localeCompare(String(a.claimedAt)));
  return { ok: true, payments };
}

// Owner: read manual-payment settings.
async function getPaymentSettings() {
  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  return { ok: true, settings: paymentSettings(loaded.data) };
}

// Owner: update manual-payment settings (bKash/Nagad numbers, notify email, etc.).
async function updatePaymentSettings(input) {
  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  const data = loaded.data;
  data.settings ||= {};
  const current = paymentSettings(data);
  data.settings.payment = {
    bkashNumber: String(input.bkashNumber ?? current.bkashNumber).trim().slice(0, 32),
    nagadNumber: String(input.nagadNumber ?? current.nagadNumber).trim().slice(0, 32),
    ownerNotifyEmail: String(input.ownerNotifyEmail ?? current.ownerNotifyEmail).trim().slice(0, 160),
    ownerWhatsApp: String(input.ownerWhatsApp ?? current.ownerWhatsApp).trim().slice(0, 32),
    instructions: String(input.instructions ?? current.instructions).trim().slice(0, 500)
  };
  await writeDatabase(data);
  return { ok: true, settings: paymentSettings(data) };
}

async function rotateCustomerWebhookSecret(session) {
  if (!session?.tenantId) return { ok: false, status: 401, errors: ["Customer session required."] };
  const loaded = await readDatabase();
  if (!loaded.available) {
    return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  }
  const data = loaded.data;
  data.tenants ||= [];
  const tenantIndex = data.tenants.findIndex((tenant) => tenant.id === session.tenantId);
  if (tenantIndex === -1) return { ok: false, status: 404, errors: ["Customer account was not found."] };

  const webhookSecret = randomBytes(24).toString("hex");
  data.tenants[tenantIndex] = {
    ...data.tenants[tenantIndex],
    webhookSecret,
    webhookSecretUpdatedAt: new Date().toISOString()
  };
  await writeDatabase(data);
  return { ok: true, webhookSecret };
}

async function createShopifyConnectionCode(session, containerId = "") {
  if (!session?.tenantId) return { ok: false, status: 401, errors: ["Customer session required."] };
  return withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
    const data = loaded.data;
    const index = (data.tenants || []).findIndex((tenant) => tenant.id === session.tenantId);
    if (index === -1) return { ok: false, status: 404, errors: ["Customer account was not found."] };
    const tenant = data.tenants[index];
    const requests = data.customerSetupRequests || [];
    if (containerId && !customerContainerRequests(requests, tenant.id).some((request) => request.id === containerId)) {
      return { ok: false, status: 404, errors: ["The selected container does not belong to this account."] };
    }
    const tracking = { ...trackingForContainer(tenant, requests, containerId) };
    if (!tracking.domain || !tracking.measurementId) {
      return { ok: false, status: 400, errors: ["Generate your GTM templates first so Tagioo has the tracking domain and GA4 Measurement ID."] };
    }
    const code = randomBytes(18).toString("base64url");
    const now = new Date();
    tracking.shopify = {
      ...(tracking.shopify || {}),
      connectCodeHash: createHash("sha256").update(code).digest("hex"),
      connectCodeExpiresAt: new Date(now.getTime() + 30 * 60 * 1000).toISOString(),
      codeCreatedAt: now.toISOString(),
      status: tracking.shopify?.shop ? "connected" : "waiting"
    };
    setTrackingForContainer(tenant, requests, containerId, tracking);
    tenant.updatedAt = now.toISOString();
    await writeDatabase(data);
    // A connected container can only be reconnected by the same store; the UI
    // tells the merchant to add a container for any other store.
    return { ok: true, code, expiresAt: tracking.shopify.connectCodeExpiresAt, connectedShop: normalizeShopDomain(tracking.shopify.shop) };
  });
}

async function redeemShopifyConnectionCode(input) {
  const code = String(input.code || "").trim();
  const shop = String(input.shop || "").trim().toLowerCase();
  if (!code || !/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(shop)) {
    return { ok: false, status: 400, errors: ["Enter a valid Tagioo connection code and Shopify store domain."] };
  }
  return withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
    const data = loaded.data;
    const codeHash = createHash("sha256").update(code).digest("hex");
    let tenant = null;
    let matchedContainerId = "";
    let matchedTracking = null;
    for (const candidate of data.tenants || []) {
      const entry = scopedTrackingEntries(candidate, data.customerSetupRequests || [])
        .find((item) => safeEqual(String(item.tracking?.shopify?.connectCodeHash || ""), codeHash));
      if (!entry) continue;
      tenant = candidate;
      matchedContainerId = entry.containerId || "";
      matchedTracking = entry.tracking;
      break;
    }
    const setup = matchedTracking?.shopify || {};
    if (!tenant || !setup.connectCodeExpiresAt || new Date(setup.connectCodeExpiresAt) < new Date()) {
      return { ok: false, status: 401, errors: ["This connection code is invalid or expired. Generate a new code in Tagioo."] };
    }
    // One store per container. Connecting a second store would silently take
    // the container over, cut the first store off and drop its Shopify plan.
    const connectedShop = normalizeShopDomain(setup.shop);
    if (connectedShop && connectedShop !== shop && setup.status !== "disconnected") {
      return { ok: false, status: 409, code: "container_in_use", errors: [`This code is for a Tagioo container already connected to ${connectedShop}. Each store needs its own container: in your Tagioo dashboard open Containers, add a container for this store, then generate a connection code for it.`] };
    }
    const adoptionBlocker = shopifyAdoptionBlocker(tenant, []);
    if (adoptionBlocker) return { ok: false, status: 409, errors: [adoptionBlocker] };
    // A plan paid on tagioo.com is carried into Shopify billing (see adoptShopifyBilling).
    if (tenant.paymentProvider !== "shopify" && !shopifyHandoverPending(tenant)) {
      const handover = shopifyHandoverFor(tenant);
      if (handover) tenant.shopifyHandover = { ...handover, shop, startedAt: new Date().toISOString() };
    }
    retainShopifyPrivacyRoute(data, tenant, matchedContainerId, matchedTracking,
      matchedContainerId === primaryContainerId(tenant, data.customerSetupRequests || []) ? "" : matchedContainerId);
    const integrationToken = randomBytes(32).toString("hex");
    const updatedTracking = {
      ...matchedTracking,
      shopify: {
        shop,
        status: "connected",
        integrationToken,
        connectedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    };
    setTrackingForContainer(tenant, data.customerSetupRequests || [], matchedContainerId, updatedTracking);
    if (!matchedContainerId || matchedContainerId === primaryContainerId(tenant, data.customerSetupRequests || [])) tenant.platform = "shopify";
    tenant.shopifyBillingRequired = true;
    tenant.shopifyShop ||= shop;
    tenant.shopifyShops = [...new Set([...(tenant.shopifyShops || []), shop])];
    tenant.updatedAt = new Date().toISOString();
    await writeDatabase(data);
    return {
      ok: true,
      tenantId: tenant.id,
      tenantName: tenant.name || tenant.id,
      containerId: matchedContainerId,
      trackingDomain: updatedTracking.domain,
      measurementId: updatedTracking.measurementId,
      integrationToken
    };
  });
}

// containerId null: the store chose a plan in the Shopify app before connecting a
// container. Its charge is kept on the workspace (shopifyStoreBilling) until the
// store connects, when the connected container's own billing takes over.
async function syncShopifySubscription(tenantId, containerId, billingState) {
  const beforeConnect = containerId === null;
  const result = await withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
    const data = loaded.data;
    const tenantIndex = (data.tenants || []).findIndex((item) => item.id === tenantId);
    if (tenantIndex === -1) return { ok: false, status: 404, errors: ["Customer account was not found."] };
    const tenant = data.tenants[tenantIndex];
    const currentTracking = beforeConnect ? null : trackingForContainer(tenant, data.customerSetupRequests || [], containerId);
    if (!beforeConnect && String(currentTracking?.shopify?.shop || "").toLowerCase() !== billingState.shop) {
      return { ok: false, status: 409, errors: ["The Shopify subscription does not match this connected store."] };
    }
    // A plan picked in Shopify replaces an owner grant (isShopifyOwnerGrant);
    // only a plan the store pays for elsewhere is refused.
    if (billingState.plan !== "Free"
      && tenant.plan !== "Free"
      && tenant.paymentProvider
      && tenant.paymentProvider !== "shopify"
      && !shopifyHandoverPending(tenant)
      && !isShopifyOwnerGrant(tenant)) {
      return { ok: false, status: 409, errors: ["This Tagioo account already has a paid subscription through another billing provider."] };
    }

    const now = new Date();
    const previousPlan = tenant.plan;
    const otherStores = (tenant.shopifyStoreBilling || []).filter((billing) => billing.shop !== billingState.shop);
    tenant.shopifyStoreBilling = beforeConnect && billingState.status === "active"
      ? [...otherStores, { ...billingState, syncedAt: now.toISOString() }]
      : otherStores;
    const nextTracking = { ...currentTracking };
    if (beforeConnect) {
      // No container to record it on yet.
    } else if (billingState.status === "disconnected") {
      retainShopifyPrivacyRoute(data, tenant, containerId, currentTracking,
        containerId === primaryContainerId(tenant, data.customerSetupRequests || []) ? "" : containerId);
      delete nextTracking.shopify;
    } else {
      nextTracking.shopify = {
        ...currentTracking.shopify,
        billing: { ...billingState, syncedAt: now.toISOString() },
        updatedAt: now.toISOString()
      };
    }
    if (!beforeConnect && !setTrackingForContainer(tenant, data.customerSetupRequests || [], containerId, nextTracking)) {
      return { ok: false, status: 404, errors: ["The connected Shopify container was not found."] };
    }

    const activeShopifyPlans = scopedTrackingEntries(tenant, data.customerSetupRequests || [])
      .map((entry) => entry.tracking?.shopify?.billing)
      .concat(tenant.shopifyStoreBilling)
      .filter(Boolean);
    const effective = highestActiveShopifyPlan(activeShopifyPlans, planRankFor);
    const hasConnectedShopify = scopedTrackingEntries(tenant, data.customerSetupRequests || [])
      .some((entry) => entry.tracking?.shopify?.shop);
    const managedContainerName = tenantContainerName(data, tenantId);
    let lifecycleAction = "";
    let profile = null;

    if (effective) {
      profile = resourceProfileForPlan(effective.plan);
      const activateContainer = tenant.plan !== effective.plan
        || tenant.paymentProvider !== "shopify"
        || tenant.subscriptionStatus !== "active"
        || Boolean(tenant.suspensionEnforcedAt);
      data.tenants[tenantIndex] = {
        ...tenant,
        plan: effective.plan,
        billingCycle: "monthly",
        requestLimit: profile.monthlyRequestLimit,
        containerLimit: profile.containerLimit + Number(tenant.extraContainers || 0),
        domainLimit: profile.domainLimit,
        monthlyAmount: Number(effective.amount || 0),
        resourceLimits: { ...(tenant.resourceLimits || {}), memoryMb: profile.memoryMb, cpuLimit: profile.cpuLimit },
        subscriptionStatus: "active",
        paymentStatus: "paid",
        paymentProvider: "shopify",
        shopifyOwnerGrant: null,
        lifetimeAccess: false,
        lifetimePreviousBilling: null,
        lifetimeGrantedAt: "",
        lifetimeGrantedBy: "",
        lifetimeRevokedAt: tenant.lifetimeAccess ? now.toISOString() : (tenant.lifetimeRevokedAt || ""),
        paidAt: effective.cycleStart || tenant.paidAt || now.toISOString(),
        renewalDate: effective.cycleEnd,
        renewalReminder: 99,
        overdueAt: "",
        expiredAt: "",
        suspensionEnforcedAt: managedContainerName && activateContainer
          ? (tenant.suspensionEnforcedAt || now.toISOString())
          : "",
        pendingPlan: "",
        pendingAmount: 0,
        pendingBillingCycle: "",
        pendingInvoiceNo: "",
        scheduledPlan: "",
        scheduledPlanCycle: "",
        // First founding redemption wins; Shopify and Paddle share the limit.
        foundingOffer: tenant.foundingOffer
          || (billingState.founding && effective.shop === billingState.shop
            ? { discountId: `shopify:${billingState.shop}`, source: "shopify", plan: effective.plan, claimedAt: now.toISOString() }
            : null),
        ...(shopifyHandoverPending(tenant) ? {
          shopifyHandover: { ...tenant.shopifyHandover, completedAt: now.toISOString(), shopifyPlan: effective.plan },
          paddleSubscriptionId: "",
          lastPaddleSubscriptionId: tenant.paddleSubscriptionId || tenant.lastPaddleSubscriptionId || ""
        } : {}),
        updatedAt: now.toISOString()
      };
      lifecycleAction = activateContainer ? "activate" : "";
    } else if (tenant.paymentProvider === "shopify" || (tenant.plan === "Free" && !tenant.paymentProvider)) {
      profile = resourceProfileForPlan("Free");
      const resetFreeCycle = tenant.paymentProvider === "shopify" && tenant.plan !== "Free";
      const resizeForFree = tenant.plan !== "Free" || Number(tenant.requestLimit || 0) !== profile.monthlyRequestLimit;
      data.tenants[tenantIndex] = {
        ...tenant,
        plan: "Free",
        billingCycle: "monthly",
        requestLimit: profile.monthlyRequestLimit,
        containerLimit: profile.containerLimit,
        domainLimit: profile.domainLimit,
        monthlyAmount: 0,
        resourceLimits: { ...(tenant.resourceLimits || {}), memoryMb: profile.memoryMb, cpuLimit: profile.cpuLimit },
        subscriptionStatus: "free",
        paymentStatus: "free",
        paymentProvider: hasConnectedShopify ? "shopify" : "",
        lifetimeAccess: false,
        lifetimePreviousBilling: null,
        lifetimeGrantedAt: "",
        lifetimeGrantedBy: "",
        lifetimeRevokedAt: tenant.lifetimeAccess ? now.toISOString() : (tenant.lifetimeRevokedAt || ""),
        paidAt: "",
        renewalDate: "",
        renewalReminder: 99,
        overdueAt: "",
        expiredAt: "",
        cycleStart: resetFreeCycle ? now.toISOString() : (tenant.cycleStart || now.toISOString()),
        cycleEnd: resetFreeCycle
          ? new Date(now.getTime() + FREE_CYCLE_DAYS * 86400000).toISOString()
          : (tenant.cycleEnd || new Date(now.getTime() + FREE_CYCLE_DAYS * 86400000).toISOString()),
        cycleBaseline: resetFreeCycle
          ? tenantRequestBaselineNow(data, tenant.id, now)
          : Number(tenant.cycleBaseline || 0),
        nudgedAt: resetFreeCycle ? "" : (tenant.nudgedAt || ""),
        cycleNudge: resetFreeCycle ? 0 : Number(tenant.cycleNudge || 0),
        cappedAt: resetFreeCycle ? "" : (tenant.cappedAt || ""),
        suspensionEnforcedAt: tenant.suspensionEnforcedAt || "",
        updatedAt: now.toISOString()
      };
      lifecycleAction = resizeForFree ? "free" : "";
    } else {
      tenant.updatedAt = now.toISOString();
    }

    const handoverCompleted = shopifyHandoverPending(tenant) && data.tenants[tenantIndex].shopifyHandover?.completedAt
      ? data.tenants[tenantIndex].shopifyHandover
      : null;
    await writeDatabase(data);
    return {
      ok: true,
      tenant: data.tenants[tenantIndex],
      lifecycleAction,
      profile,
      containerName: managedContainerName,
      handoverCompleted,
      // First Shopify charge for this workspace: the owner offers the free setup.
      ownerAlert: previousPlan === "Free" && effective
        ? { amount: effective.amount, founding: Boolean(billingState.founding), connected: !beforeConnect, to: paymentSettings(data).ownerNotifyEmail }
        : null
    };
  });

  if (!result.ok) return result;
  if (result.ownerAlert) notifyOwnerShopifyPlan(result.tenant, billingState.shop, result.ownerAlert).catch(() => {});
  if (result.handoverCompleted?.paddleSubscriptionId) {
    await finishPaddleHandover(result.tenant.id, result.handoverCompleted.paddleSubscriptionId);
  }
  const containerName = result.containerName;
  if (containerName && result.lifecycleAction === "activate") {
    const resumed = await controlContainerLifecycle(containerName, "start").catch(() => null);
    if (resumed?.ok) await clearTenantRuntimeMarkers(result.tenant.id, { suspension: true }).catch(() => false);
    await resizeContainer(containerName, { memoryMb: result.profile.memoryMb, cpuLimit: result.profile.cpuLimit }).catch(() => null);
  } else if (containerName && result.lifecycleAction === "free") {
    await resizeContainer(containerName, { memoryMb: result.profile.memoryMb, cpuLimit: result.profile.cpuLimit }).catch(() => null);
  }
  return { ok: true, tenant: result.tenant };
}

// The Shopify charge now covers the workspace: stop the Paddle renewal at the
// end of the period already paid. A failure is kept on the tenant for the owner
// to cancel by hand in Paddle; access is unaffected either way.
async function finishPaddleHandover(tenantId, paddleSubscriptionId) {
  const cancel = await cancelPaddleSubscription({ paddleSubscriptionId });
  if (!cancel.ok) console.error(`[shopify-handover] Paddle cancel failed for ${tenantId} (${paddleSubscriptionId}): ${(cancel.errors || []).join(" ")}`);
  await withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) return;
    const tenant = (loaded.data.tenants || []).find((item) => item.id === tenantId);
    if (!tenant?.shopifyHandover) return;
    tenant.shopifyHandover = {
      ...tenant.shopifyHandover,
      paddleCanceledAt: cancel.ok ? new Date().toISOString() : "",
      paddleCancelError: cancel.ok ? "" : (cancel.errors || []).join(" ").slice(0, 300)
    };
    await writeDatabase(loaded.data);
  }).catch((error) => console.error(`[shopify-handover] could not record Paddle cancel for ${tenantId}: ${error.message}`));
}

async function requestLaravelManagedSetup(input, session) {
  if (!session?.tenantId) return { ok: false, status: 401, errors: ["Customer session required."] };
  const storeUrl = normalizeWebsiteUrl(input.storeUrl);
  const containerId = normalizeContainerId(input.containerId || "");
  if (!storeUrl) return { ok: false, status: 400, errors: ["Enter a valid Laravel store website URL."] };
  const currency = String(input.currency || "BDT").trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) return { ok: false, status: 400, errors: ["Currency must be a 3-letter code such as BDT or USD."] };

  let savedSetup = null;
  let savedTenant = null;
  try {
    await withDbLock(async () => {
      const loaded = await readDatabase();
      if (!loaded.available) throw new Error(loaded.detail || loaded.message || "Database unavailable.");
      const data = loaded.data;
      const index = (data.tenants || []).findIndex((tenant) => tenant.id === session.tenantId);
      if (index === -1) throw new Error("Customer account was not found.");
      const tenant = data.tenants[index];
      const requests = data.customerSetupRequests || [];
      if (containerId && !customerContainerRequests(requests, tenant.id).some((request) => request.id === containerId)) {
        throw new Error("The selected container does not belong to this account.");
      }
      const tracking = { ...trackingForContainer(tenant, requests, containerId) };
      const previous = tracking.laravelManagedSetup || {};
      const now = new Date().toISOString();
      savedSetup = {
        status: previous.status === "live" ? "live" : "requested",
        storeUrl,
        currency,
        requestedAt: previous.requestedAt || now,
        updatedAt: now
      };
      tracking.laravelManagedSetup = savedSetup;
      setTrackingForContainer(tenant, requests, containerId, tracking);
      data.tenants[index] = {
        ...tenant,
        // Created silently for the tenant-scoped bridge package. It is never
        // returned by the managed-setup API or exposed in dashboard payloads.
        laravelBridgeSecret: tenant.laravelBridgeSecret || randomBytes(24).toString("hex"),
        laravelBridgeSecretUpdatedAt: tenant.laravelBridgeSecretUpdatedAt || now
      };
      savedTenant = data.tenants[index];
      await writeDatabase(data);
    });
  } catch (error) {
    return { ok: false, status: 500, errors: [error.message || "Could not save the setup request."] };
  }

  notifyOwnerLaravelManagedSetup(savedTenant, savedSetup).catch(() => {});
  return { ok: true, setup: savedSetup };
}

async function startLaravelSelfService(input, session) {
  if (!session?.tenantId) return { ok: false, status: 401, errors: ["Customer session required."] };
  if (!cpanelBridgeAvailableFor(session.tenantId)) return { ok: false, status: 404, errors: ["Laravel self-service is not enabled for this account."] };
  const storeUrl = normalizeWebsiteUrl(input.storeUrl);
  const currency = String(input.currency || "BDT").trim().toUpperCase();
  const containerId = normalizeContainerId(input.containerId || "");
  if (!storeUrl) return { ok: false, status: 400, errors: ["Enter a valid Laravel store website URL."] };
  if (!/^[A-Z]{3}$/.test(currency)) return { ok: false, status: 400, errors: ["Currency must be a 3-letter code such as BDT or USD."] };
  return withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
    const tenant = (loaded.data.tenants || []).find((item) => item.id === session.tenantId);
    if (!tenant) return { ok: false, status: 404, errors: ["Customer account was not found."] };
    const now = new Date().toISOString();
    const requests = loaded.data.customerSetupRequests || [];
    if (containerId && !customerContainerRequests(requests, tenant.id).some((request) => request.id === containerId)) {
      return { ok: false, status: 404, errors: ["The selected tracking container was not found."] };
    }
    const tracking = { ...trackingForContainer(tenant, requests, containerId) };
    const previous = tracking.laravelSelfService || {};
    const sameStore = previous.storeUrl === storeUrl && previous.currency === currency;
    tracking.laravelSelfService = {
      ...(sameStore ? previous : {}),
      status: sameStore && previous.status === "live" ? "live" : "package_ready",
      active: sameStore ? Boolean(previous.active) : false,
      storeUrl,
      currency,
      startedAt: sameStore ? previous.startedAt || now : now,
      updatedAt: now
    };
    setTrackingForContainer(tenant, requests, containerId, tracking);
    if (!tenant.laravelBridgeSecret) {
      tenant.laravelBridgeSecret = randomBytes(24).toString("hex");
      tenant.laravelBridgeSecretUpdatedAt = now;
    }
    await writeDatabase(loaded.data);
    return { ok: true, setup: publicLaravelSelfService(tracking.laravelSelfService) };
  });
}

async function recordLaravelBridgeHeartbeat(input, tenantId, snapshotTenant, requests = []) {
  const containerId = normalizeContainerId(input.container_id || input.containerId || "");
  const previous = trackingForContainer(snapshotTenant, requests, containerId)?.laravelSelfService || {};
  if (!previous.status) return { ok: false, status: 409, errors: ["Start Laravel self-service from the Tagioo dashboard first."] };
  const report = sanitizeLaravelBridgeReport(input.report || {});
  const version = String(input.bridge_version || "").slice(0, 20);
  const ready = Boolean(report.orders.ready);
  const status = previous.status === "live"
    ? "live"
    : previous.status === "paused" && !previous.active
      ? "paused"
    : previous.active
      ? (previous.lastOrder ? "test_received" : "waiting_test")
      : ready ? "detected" : "needs_mapping";
  const lastSeenMs = Date.parse(previous.lastSeenAt || "");
  const unchanged = status === previous.status && version === String(previous.bridgeVersion || "") &&
    JSON.stringify(report) === JSON.stringify(previous.report || null);
  const shouldPersist = !unchanged || !Number.isFinite(lastSeenMs) || Date.now() - lastSeenMs >= 5 * 60 * 1000;
  let current = previous;
  if (shouldPersist) {
    const persisted = await withDbLock(async () => {
      const loaded = await readDatabase();
      if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
      const tenant = (loaded.data.tenants || []).find((item) => item.id === tenantId);
      const tracking = trackingForContainer(tenant, loaded.data.customerSetupRequests || [], containerId);
      if (!tracking?.laravelSelfService) return { ok: false, status: 409, errors: ["Start Laravel self-service first."] };
      const now = new Date().toISOString();
      const freshState = tracking.laravelSelfService;
      const freshStatus = freshState.status === "live"
        ? "live"
        : freshState.status === "paused" && !freshState.active
          ? "paused"
        : freshState.active
          ? (freshState.lastOrder ? "test_received" : "waiting_test")
          : ready ? "detected" : "needs_mapping";
      const nextState = {
        ...freshState,
        status: freshStatus,
        report,
        bridgeVersion: version,
        lastSeenAt: now,
        updatedAt: now
      };
      setTrackingForContainer(tenant, loaded.data.customerSetupRequests || [], containerId, {
        ...tracking,
        laravelSelfService: nextState
      });
      await writeDatabase(loaded.data);
      return { ok: true, state: nextState };
    });
    if (!persisted.ok) return persisted;
    current = persisted.state;
  }
  return {
    ok: true,
    active: Boolean(current.active),
    status: current.status || status,
    mapping: sanitizeLaravelBridgeMapping(current.mapping || {}),
    heartbeatInterval: 300
  };
}

async function saveLaravelSelfServiceMapping(input, session) {
  if (!session?.tenantId) return { ok: false, status: 401, errors: ["Customer session required."] };
  if (!cpanelBridgeAvailableFor(session.tenantId)) return { ok: false, status: 404, errors: ["Laravel self-service is not enabled for this account."] };
  const mapping = sanitizeLaravelBridgeMapping(input || {});
  const containerId = normalizeContainerId(input.containerId || "");
  if (!mapping.orders_table) return { ok: false, status: 400, errors: ["Choose the Laravel orders table."] };
  return withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
    const tenant = (loaded.data.tenants || []).find((item) => item.id === session.tenantId);
    const tracking = trackingForContainer(tenant, loaded.data.customerSetupRequests || [], containerId);
    const setup = tracking?.laravelSelfService;
    if (!tenant || !setup) return { ok: false, status: 409, errors: ["Start Laravel self-service first."] };
    if (setup.active || setup.status === "live") return { ok: false, status: 409, errors: ["Mapping cannot be changed while Laravel tracking is active."] };
    const report = setup.report || {};
    if (!(report.tables || []).includes(mapping.orders_table)) {
      return { ok: false, status: 400, errors: ["Choose an orders table reported by your connected Laravel Bridge."] };
    }
    if (mapping.items_table && !(report.tables || []).includes(mapping.items_table)) {
      return { ok: false, status: 400, errors: ["Choose an items table reported by your connected Laravel Bridge."] };
    }
    const validateReportedColumns = (values, selectedTable, reportedSection, label) => {
      const selected = Object.values(values || {});
      if (!selected.length) return "";
      if (reportedSection?.table !== selectedTable) return `Save the ${label} table first, wait for the next Cron check, then select its fields.`;
      const allowed = new Set(reportedSection.columns || []);
      return selected.find((value) => !allowed.has(value)) ? `Choose ${label} fields reported by your connected Laravel Bridge.` : "";
    };
    const columnError = validateReportedColumns(mapping.columns, mapping.orders_table, report.orders, "order");
    const itemColumnError = mapping.items_table
      ? validateReportedColumns(mapping.item_columns, mapping.items_table, report.items, "item")
      : "";
    if (columnError || itemColumnError) return { ok: false, status: 400, errors: [columnError || itemColumnError] };
    const now = new Date().toISOString();
    const nextTracking = {
      ...tracking,
      laravelSelfService: {
        ...setup,
        mapping,
        active: false,
        status: "mapping_pending",
        updatedAt: now
      }
    };
    setTrackingForContainer(tenant, loaded.data.customerSetupRequests || [], containerId, nextTracking);
    await writeDatabase(loaded.data);
    return { ok: true, setup: publicLaravelSelfService(nextTracking.laravelSelfService) };
  });
}

async function activateLaravelSelfService(session, containerId = "") {
  if (!session?.tenantId) return { ok: false, status: 401, errors: ["Customer session required."] };
  if (!cpanelBridgeAvailableFor(session.tenantId)) return { ok: false, status: 404, errors: ["Laravel self-service is not enabled for this account."] };
  return withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
    const tenant = (loaded.data.tenants || []).find((item) => item.id === session.tenantId);
    const tracking = trackingForContainer(tenant, loaded.data.customerSetupRequests || [], containerId);
    const setup = tracking?.laravelSelfService;
    if (!tenant || !setup) return { ok: false, status: 409, errors: ["Start Laravel self-service first."] };
    const lastSeen = Date.parse(setup.lastSeenAt || "");
    if (!Number.isFinite(lastSeen) || Date.now() - lastSeen > 10 * 60 * 1000) {
      return { ok: false, status: 409, errors: ["The cPanel Bridge is not connected. Check the Cron Job and try again."] };
    }
    if (!setup.report?.orders?.ready) {
      return { ok: false, status: 409, errors: ["Required order fields have not been detected yet. Complete the advanced mapping first."] };
    }
    const now = new Date().toISOString();
    const nextTracking = {
      ...tracking,
      laravelSelfService: {
        ...setup,
        active: true,
        status: "waiting_test",
        activatedAt: now,
        lastOrder: null,
        verification: null,
        updatedAt: now
      }
    };
    setTrackingForContainer(tenant, loaded.data.customerSetupRequests || [], containerId, nextTracking);
    await writeDatabase(loaded.data);
    return { ok: true, setup: publicLaravelSelfService(nextTracking.laravelSelfService) };
  });
}

async function deactivateLaravelSelfService(session, containerId = "") {
  if (!session?.tenantId) return { ok: false, status: 401, errors: ["Customer session required."] };
  return withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
    const tenant = (loaded.data.tenants || []).find((item) => item.id === session.tenantId);
    const tracking = trackingForContainer(tenant, loaded.data.customerSetupRequests || [], containerId);
    const setup = tracking?.laravelSelfService;
    if (!tenant || !setup) return { ok: false, status: 409, errors: ["Laravel self-service has not been started."] };
    const now = new Date().toISOString();
    const nextSetup = { ...setup, active: false, status: "paused", updatedAt: now };
    setTrackingForContainer(tenant, loaded.data.customerSetupRequests || [], containerId, {
      ...tracking,
      laravelSelfService: nextSetup
    });
    await writeDatabase(loaded.data);
    return { ok: true, setup: publicLaravelSelfService(nextSetup) };
  });
}

async function verifyLaravelSelfService(session, containerId = "") {
  if (!session?.tenantId) return { ok: false, status: 401, errors: ["Customer session required."] };
  if (!cpanelBridgeAvailableFor(session.tenantId)) return { ok: false, status: 404, errors: ["Laravel self-service is not enabled for this account."] };
  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  const tenant = (loaded.data.tenants || []).find((item) => item.id === session.tenantId);
  const requests = loaded.data.customerSetupRequests || [];
  const tracking = trackingForContainer(tenant, requests, containerId);
  const setup = tracking?.laravelSelfService;
  if (!tenant || !setup?.active) return { ok: false, status: 409, errors: ["Activate the cPanel Bridge before testing an order."] };
  // Older Bridge purchases could be accepted into data.orders while a
  // simultaneous heartbeat overwrote only the tenant verification marker.
  // Recover from that state using the newest accepted cPanel order. New writes
  // are serialized under withDbLock, so this is also a safe migration path for
  // customers already piloting the bridge.
  const storedContainerId = containerId === primaryContainerId(tenant, requests) ? "" : containerId;
  const fallbackOrder = (loaded.data.orders || []).slice().reverse().find((order) =>
    order.tenantId === session.tenantId && order.source === "tagioo-cpanel-bridge"
      && String(order.containerId || "") === storedContainerId
  );
  const lastOrder = setup.lastOrder || (fallbackOrder ? {
    id: fallbackOrder.id,
    amount: fallbackOrder.amount,
    currency: fallbackOrder.currency,
    receivedAt: fallbackOrder.receivedAt || fallbackOrder.updatedAt || fallbackOrder.createdAt
  } : null);
  const activatedAt = Date.parse(setup.activatedAt || "");
  const receivedAt = Date.parse(lastOrder?.receivedAt || "");
  if (!lastOrder || !Number.isFinite(receivedAt) || receivedAt < activatedAt) {
    return { ok: false, status: 409, errors: ["No new paid test order has reached Tagioo yet. Place one order after activation and try again."] };
  }
  const trackingResult = await verifyTenantTracking({ ...tenant, tracking });
  const bridgeOk = true;
  const containerOk = Boolean(trackingResult.checks?.container?.ok);
  const now = new Date().toISOString();
  const verification = {
    ok: bridgeOk && containerOk,
    at: now,
    checks: {
      bridge: { ok: true, detail: `Order ${lastOrder.id} reached Tagioo with value ${lastOrder.amount} ${lastOrder.currency}.` },
      ...trackingResult.checks
    }
  };
  await withDbLock(async () => {
    const fresh = await readDatabase();
    if (!fresh.available) return;
    const freshTenant = (fresh.data.tenants || []).find((item) => item.id === session.tenantId);
    const freshTracking = trackingForContainer(freshTenant, fresh.data.customerSetupRequests || [], containerId);
    if (!freshTracking?.laravelSelfService) return;
    const freshSetup = freshTracking.laravelSelfService;
    setTrackingForContainer(freshTenant, fresh.data.customerSetupRequests || [], containerId, {
      ...freshTracking,
      laravelSelfService: {
        ...freshSetup,
        status: verification.ok ? "live" : "verification_failed",
        lastOrder,
        liveAt: verification.ok ? now : freshSetup.liveAt || "",
        verification,
        updatedAt: now
      },
      lastVerify: trackingResult
    });
    await writeDatabase(fresh.data);
  });
  return { ok: true, verified: verification.ok, verification };
}

function tenantWebhookSecret(data, tenantId) {
  if (!tenantId) return "";
  return (data.tenants || []).find((tenant) => tenant.id === tenantId)?.webhookSecret || "";
}

function tenantLaravelBridgeSecret(data, tenantId) {
  if (!tenantId) return "";
  return (data.tenants || []).find((tenant) => tenant.id === tenantId)?.laravelBridgeSecret || "";
}

async function ensureCustomerLaravelBridgeSecret(session) {
  if (!session?.tenantId) return { ok: false, status: 401, errors: ["Customer session required."] };
  return withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
    const tenant = (loaded.data.tenants || []).find((item) => item.id === session.tenantId);
    if (!tenant) return { ok: false, status: 404, errors: ["Customer account was not found."] };
    if (!tenant.laravelBridgeSecret) {
      tenant.laravelBridgeSecret = randomBytes(24).toString("hex");
      tenant.laravelBridgeSecretUpdatedAt = new Date().toISOString();
      await writeDatabase(loaded.data);
    }
    return { ok: true, secret: tenant.laravelBridgeSecret };
  });
}

function phpSingleQuoted(value) {
  return `'${String(value ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
}

function buildCpanelBridgeConfig({ endpoint, heartbeatEndpoint, tenantId, containerId = "", webhookSecret, storeUrl, currency }) {
  return `<?php

return [
    'enabled' => true,
    'endpoint' => ${phpSingleQuoted(endpoint)},
    'heartbeat_endpoint' => ${phpSingleQuoted(heartbeatEndpoint)},
    'tenant' => ${phpSingleQuoted(tenantId)},
    'container_id' => ${phpSingleQuoted(containerId)},
    'secret' => ${phpSingleQuoted(webhookSecret)},
    'store_url' => ${phpSingleQuoted(storeUrl)},
    'laravel_root' => '',
    'orders_table' => 'orders',
    'items_table' => '',
    'currency' => ${phpSingleQuoted(currency || "BDT")},
    'paid_statuses' => ['processing', 'completed', 'paid', 'success', 'confirmed', 'delivered'],
    'assume_new_orders_paid' => false,
    'batch_size' => 25,
    'timeout' => 5,
    'columns' => [],
    'item_columns' => [],
];
`;
}

function cpanelBridgeAvailableFor(tenantId) {
  if (!config.cpanelBridgeEnabled || !tenantId) return false;
  return config.cpanelBridgeTenants.includes("*") || config.cpanelBridgeTenants.includes(String(tenantId));
}

async function getCustomerAccountsSummary() {
  const loaded = await readDatabaseCached();
  return {
    available: loaded.available,
    path: databasePath,
    message: loaded.message || "",
    detail: loaded.detail || "",
    accounts: (loaded.data.customerAccounts || []).map(publicCustomerAccount)
  };
}

function normalizeWebsiteUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const parsed = new URL(withProtocol);
    return parsed.href.replace(/\/$/, "");
  } catch {
    return "";
  }
}

function publicSetupRequest(request) {
  const normalizedConfig = normalizeContainerConfig(request.containerConfig || "");
  const gtmMatch = normalizedConfig.decoded.match(/(?:^|&)id=(GTM-[A-Z0-9]+)(?:&|$)/i);
  const previewMatch = normalizedConfig.decoded.match(/(?:^|&)preview=([^&]+)(?:&|$)/i);
  return {
    id: request.id,
    tenantId: request.tenantId,
    tenantName: request.tenantName,
    containerName: request.containerName || request.tenantName || request.tenantId,
    containerType: request.containerType || "sGTM",
    websiteUrl: request.websiteUrl,
    trackingDomain: request.trackingDomain,
    platform: request.platform,
    containerConfig: request.containerConfig ? "configured" : "",
    sgtmContainerId: gtmMatch ? gtmMatch[1].toUpperCase() : "",
    previewEnvironment: previewMatch ? decodeURIComponent(previewMatch[1]) : "",
    serverLocation: request.serverLocation || "Bangladesh BDIX",
    provisioningRequestId: request.provisioningRequestId || "",
    workerId: request.workerId || "",
    workerName: request.workerName || "",
    resourceLimits: request.resourceLimits || null,
    status: request.status,
    statusDetail: request.statusDetail || "",
    notes: request.notes || "",
    createdAt: request.createdAt,
    updatedAt: request.updatedAt
  };
}

function validateCustomerSetupInput(input, session) {
  const tenantId = sanitizeId(session.role === "owner" ? input.tenantId || input.tenant_id || session.tenantId : session.tenantId);
  const tenantName = String(input.tenantName || input.tenant_name || tenantId).trim().slice(0, 120);
  const containerName = String(input.containerName || input.container_name || input.name || tenantName || tenantId).trim().slice(0, 120);
  const containerType = String(input.containerType || input.container_type || "sGTM").trim().slice(0, 40);
  const websiteUrl = normalizeWebsiteUrl(input.websiteUrl || input.website_url || input.siteUrl || input.site_url);
  const trackingDomain = String(input.trackingDomain || input.tracking_domain || input.serverDomain || input.server_domain || "").trim().toLowerCase();
  const platform = String(input.platform || "custom").trim().slice(0, 40);
  const normalizedContainerConfig = normalizeContainerConfig(input.containerConfig || input.container_config || "");
  const containerConfig = normalizedContainerConfig.value;
  const serverLocation = String(input.serverLocation || input.server_location || "Bangladesh BDIX").trim().slice(0, 80);
  const notes = String(input.notes || "").trim().slice(0, 1000);
  const errors = [];

  if (!tenantId) errors.push("Tenant ID is missing.");
  if (!containerName) errors.push("Container name is required.");
  if (!websiteUrl) errors.push("Enter a valid website URL.");
  if (!validDomain(trackingDomain)) errors.push("Enter a valid tracking subdomain, such as server.example.com.");
  if (!containerConfig) errors.push("Container Config is required. Copy it from Google Tag Manager server container settings.");
  if (containerConfig && !validContainerConfig(containerConfig, normalizedContainerConfig.decoded)) {
    errors.push("Container Config is not valid. Copy the full value from Google Tag Manager > Admin > Container Settings > Manually provision tagging server.");
  }

  return {
    errors,
    value: { tenantId, tenantName, containerName, containerType, websiteUrl, trackingDomain, platform, containerConfig, serverLocation, notes }
  };
}

async function addCustomerSetupRequest(input, session) {
  return withDbLock(() => addCustomerSetupRequestLocked(input, session));
}

async function addCustomerSetupRequestLocked(input, session) {
  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  const data = loaded.data;

  // Paywall (checked before input validation so an unpaid customer always gets
  // the payment prompt, not a form error): a customer who picked a PAID plan but
  // hasn't paid (pending_payment) cannot provision a container until the owner
  // confirms payment. Free tier includes a container, so "free"/"active" pass.
  const gateTenant = (data.tenants || []).find((tenant) => tenant.id === session?.tenantId);
  if (gateTenant && gateTenant.subscriptionStatus === "pending_payment") {
    return {
      ok: false,
      status: 402,
      errors: ["Complete your plan payment before creating a container. Open Account & Billing to pay — we activate within hours of confirming your transaction."]
    };
  }

  // Hard container-limit gate: block creating more containers than the plan (plus
  // any paid extra-container add-ons) allows. containerLimit on the tenant already
  // includes confirmed add-ons; fall back to the plan profile if unset.
  if (gateTenant) {
    const effectiveLimit = Number(gateTenant.containerLimit) > 0
      ? Number(gateTenant.containerLimit)
      : resourceProfileForPlan(gateTenant.plan || "Free").containerLimit;
    const currentCount = getTenantContainers(
      session.tenantId, gateTenant, data.customerSetupRequests || [], data.provisioning?.requests || []
    ).length;
    if (currentCount >= effectiveLimit) {
      return {
        ok: false,
        status: 402,
        errors: [`You've reached your plan's container limit (${effectiveLimit}). Buy an extra container for ৳${EXTRA_CONTAINER_PRICE.toLocaleString()}/month from Account & Billing, or upgrade your plan.`]
      };
    }
  }

  const validated = validateCustomerSetupInput(input, session);
  if (validated.errors.length) return { ok: false, errors: validated.errors };

  data.customerSetupRequests ||= [];
  data.tenants ||= [];
  data.provisioning ||= { requests: [] };
  ensureWorkerNodes(data);
  const now = new Date().toISOString();
  const tenantIndex = data.tenants.findIndex((tenant) => tenant.id === validated.value.tenantId);
  const existingTenant = tenantIndex === -1 ? null : data.tenants[tenantIndex];
  const hadExistingContainer = customerContainerRequests(
    data.customerSetupRequests,
    validated.value.tenantId
  ).length > 0;
  const planName = existingTenant?.plan || config.billingPlan || "Starter";
  const resourceLimits = resourceProfileForPlan(planName);
  if (existingTenant?.name && validated.value.tenantName === validated.value.tenantId) {
    validated.value.tenantName = existingTenant.name;
  }
  const request = {
    id: `setup_${Date.now().toString(36)}_${randomBytes(3).toString("hex")}`,
    status: "queued",
    createdAt: now,
    updatedAt: now,
    ...validated.value
  };

  const existingProvision = data.provisioning.requests.find((item) => item.sourceRequestId === request.id);
  if (!existingProvision) {
    const worker = selectWorkerNode(data, request.serverLocation);
    if (!worker) return { ok: false, errors: ["No healthy worker node has available capacity. Add a worker or increase worker capacity from Admin."] };
    const port = allocateProvisionPort(data.provisioning.requests, worker.id);
    if (!port) return { ok: false, errors: [`No available provisioning ports in ${config.provisionPortStart}-${config.provisionPortEnd}.`] };
    const previewPort = allocatePreviewPort(data.provisioning.requests, worker.id, previewPortRange());
    request.workerId = worker.id;
    request.workerName = worker.name;
    request.resourceLimits = resourceLimits;
    const provisionRequest = {
      id: `req_${Date.now().toString(36)}_${randomBytes(3).toString("hex")}`,
      source: "customer_container",
      sourceRequestId: request.id,
      tenantId: request.tenantId,
      websiteUrl: request.websiteUrl,
      serverLocation: request.serverLocation,
      status: "pending_launch",
      createdAt: now,
      updatedAt: now,
      workerId: worker.id,
      workerName: worker.name,
      workerRegion: worker.region,
      workerHost: worker.publicHost || worker.ip || "",
      port,
      autoAssignedPort: true,
      instanceName: sanitizeId(request.containerName || request.tenantName || request.tenantId),
      domain: request.trackingDomain,
      containerName: sanitizeId(`sgtm-${request.containerName || request.tenantId}`),
      ownerEmail: "",
      planName,
      requestLimit: resourceLimits.monthlyRequestLimit,
      resourceLimits,
      previewUrl: "",
      ...(previewPort ? { preview: { port: previewPort, autoAssigned: true } } : {}),
      containerConfig: request.containerConfig,
      notes: `Customer-created container for ${request.websiteUrl}${request.notes ? `\n${request.notes}` : ""}`
    };
    provisionRequest.plan = provisioningPlan(provisionRequest);
    data.provisioning.requests.unshift(provisionRequest);
    data.provisioning.requests = data.provisioning.requests.slice(0, config.maxProvisioningRecords);
    request.provisioningRequestId = provisionRequest.id;
    await autoLaunchProvisioningRequest(data, provisionRequest);
    request.status = provisionRequest.status;
    request.updatedAt = provisionRequest.updatedAt;
  }
  data.customerSetupRequests.unshift(request);
  data.customerSetupRequests = data.customerSetupRequests.slice(0, config.maxCustomerSetupRecords);

  const tenantUpdate = {
    id: request.tenantId,
    name: request.tenantName,
    containerName: request.containerName,
    websiteUrl: request.websiteUrl,
    domain: request.trackingDomain,
    platform: request.platform,
    containerType: request.containerType,
    serverLocation: request.serverLocation,
    setupStatus: "requested",
    workerId: request.workerId,
    workerName: request.workerName,
    resourceLimits: request.resourceLimits,
    updatedAt: now
  };
  if (tenantIndex === -1) {
    data.tenants.push({
      ...tenantUpdate,
      plan: config.billingPlan,
      subscriptionStatus: "active",
      paymentStatus: "paid",
      requestLimit: resourceLimits.monthlyRequestLimit,
      containerLimit: resourceLimits.containerLimit,
      status: "setup_requested",
      source: "customer_setup",
      createdAt: now
    });
  } else {
    // The tenant row predates multi-container accounts and still represents the
    // account's primary/oldest container in several legacy read paths. Creating
    // container #2 must not replace those production-facing fields with the new
    // container. Each additional container lives in customerSetupRequests and
    // keeps its own tracking configuration in tenant.tracking.containerConfigs.
    data.tenants[tenantIndex] = hadExistingContainer
      ? { ...data.tenants[tenantIndex], updatedAt: now }
      : { ...data.tenants[tenantIndex], ...tenantUpdate };
  }

  await writeDatabase(data);
  return { ok: true, request: publicSetupRequest(request) };
}

async function getCustomerSetupSummary() {
  const loaded = await readDatabaseCached();
  return {
    available: loaded.available,
    path: databasePath,
    message: loaded.message || "",
    detail: loaded.detail || "",
    requests: (loaded.data.customerSetupRequests || []).map(publicSetupRequest)
  };
}

function activeProvisioningRequests(requests = []) {
  return requests.filter((request) => !["deleted", "delete_requested"].includes(String(request.status || "")));
}

function isDeletedStatus(status) {
  return ["deleted", "delete_requested"].includes(String(status || "").toLowerCase());
}

function defaultWorkerNode() {
  return {
    id: sanitizeId(config.localWorkerId) || "local-bdix-1",
    name: config.localWorkerName,
    region: config.localWorkerRegion,
    ip: config.localWorkerIp,
    publicHost: config.localWorkerPublicHost,
    role: "local",
    status: "active",
    maxContainers: config.localWorkerMaxContainers,
    cpuCores: config.localWorkerCpuCores,
    memoryGb: config.localWorkerMemoryGb,
    diskGb: config.localWorkerDiskGb,
    notes: "Default worker for the current VPS. Add more workers from Admin as you scale.",
    createdAt: "",
    updatedAt: ""
  };
}

function ensureWorkerNodes(data) {
  data.workerNodes ||= [];
  if (!data.workerNodes.length) data.workerNodes.push(defaultWorkerNode());
  return data.workerNodes;
}

function publicWorkerNode(node, requests = []) {
  const activeRequests = activeProvisioningRequests(requests);
  const assigned = activeRequests.filter((request) => (request.workerId || config.localWorkerId) === node.id);
  const failed = assigned.filter((request) => String(request.status || "").includes("failed")).length;
  const dnsPending = assigned.filter((request) => request.status === "dns_pending").length;
  const live = assigned.filter((request) => ["live", "http_live"].includes(request.status)).length;
  const memoryReservedMb = assigned.reduce((total, request) => total + Number(request.resourceLimits?.memoryMb || 0), 0);
  const cpuReserved = assigned.reduce((total, request) => total + Number(request.resourceLimits?.cpuLimit || 0), 0);
  const maxContainers = Math.max(0, Number(node.maxContainers || 0));
  const capacityPercent = maxContainers ? Math.round((assigned.length / maxContainers) * 100) : 0;
  const health = node.status === "active" && (!maxContainers || assigned.length < maxContainers) ? "healthy" : node.status === "active" ? "full" : "offline";

  return {
    id: node.id,
    name: node.name || node.id,
    region: node.region || "Bangladesh BDIX",
    ip: node.ip || "",
    publicHost: node.publicHost || "",
    role: node.role || "remote",
    status: node.status || "active",
    maxContainers,
    cpuCores: Number(node.cpuCores || 0),
    memoryGb: Number(node.memoryGb || 0),
    diskGb: Number(node.diskGb || 0),
    notes: node.notes || "",
    currentContainers: assigned.length,
    liveContainers: live,
    failedContainers: failed,
    dnsPendingContainers: dnsPending,
    memoryReservedMb,
    cpuReserved,
    capacityPercent,
    health,
    createdAt: node.createdAt || "",
    updatedAt: node.updatedAt || ""
  };
}

function getWorkerSummaryFromData(data) {
  const nodes = ensureWorkerNodes(data);
  const requests = data.provisioning?.requests || [];
  const publicNodes = nodes.map((node) => publicWorkerNode(node, requests));
  const activeNodes = publicNodes.filter((node) => node.status === "active");
  return {
    available: true,
    nodes: publicNodes,
    metrics: {
      totalWorkers: publicNodes.length,
      activeWorkers: activeNodes.length,
      totalCapacity: publicNodes.reduce((total, node) => total + Number(node.maxContainers || 0), 0),
      currentContainers: publicNodes.reduce((total, node) => total + Number(node.currentContainers || 0), 0),
      failedContainers: publicNodes.reduce((total, node) => total + Number(node.failedContainers || 0), 0),
      dnsPendingContainers: publicNodes.reduce((total, node) => total + Number(node.dnsPendingContainers || 0), 0)
    }
  };
}

async function getWorkerSummary() {
  const loaded = await readDatabaseCached();
  return {
    available: loaded.available,
    path: databasePath,
    message: loaded.message || "",
    detail: loaded.detail || "",
    ...getWorkerSummaryFromData(loaded.data)
  };
}

function selectWorkerNode(data, preferredRegion = "") {
  const requests = data.provisioning?.requests || [];
  const nodes = getWorkerSummaryFromData(data).nodes.filter((node) => node.status === "active" && node.health !== "full");
  if (!nodes.length) return null;
  const preferred = preferredRegion
    ? nodes.filter((node) => node.region.toLowerCase() === String(preferredRegion).toLowerCase())
    : [];
  return (preferred.length ? preferred : nodes)
    .sort((a, b) => a.capacityPercent - b.capacityPercent || a.currentContainers - b.currentContainers || a.name.localeCompare(b.name))[0] || null;
}

function findWorkerNode(data, id) {
  return ensureWorkerNodes(data).find((node) => node.id === id) || ensureWorkerNodes(data)[0] || defaultWorkerNode();
}

function validateWorkerNodeInput(input) {
  const id = sanitizeId(input.id || input.workerId || input.name || "");
  const name = String(input.name || id).trim().slice(0, 120);
  const region = String(input.region || "Bangladesh BDIX").trim().slice(0, 80);
  const ip = String(input.ip || "").trim();
  const publicHost = String(input.publicHost || input.public_host || "").trim().toLowerCase();
  const role = String(input.role || "remote").trim().toLowerCase() === "local" ? "local" : "remote";
  const status = String(input.status || "active").trim().toLowerCase() === "maintenance" ? "maintenance" : "active";
  const maxContainers = Number(input.maxContainers || input.max_containers || 200);
  const cpuCores = Number(input.cpuCores || input.cpu_cores || 16);
  const memoryGb = Number(input.memoryGb || input.memory_gb || 32);
  const diskGb = Number(input.diskGb || input.disk_gb || 400);
  const notes = String(input.notes || "").trim().slice(0, 1000);
  const errors = [];

  if (!id) errors.push("Worker ID is required.");
  if (!name) errors.push("Worker name is required.");
  if (publicHost && !validDomain(publicHost)) errors.push("Public host must be a valid hostname.");
  if (!Number.isFinite(maxContainers) || maxContainers <= 0) errors.push("Max containers must be a positive number.");
  if (!Number.isFinite(cpuCores) || cpuCores <= 0) errors.push("CPU cores must be a positive number.");
  if (!Number.isFinite(memoryGb) || memoryGb <= 0) errors.push("Memory GB must be a positive number.");
  if (!Number.isFinite(diskGb) || diskGb <= 0) errors.push("Disk GB must be a positive number.");

  return {
    errors,
    value: { id, name, region, ip, publicHost, role, status, maxContainers, cpuCores, memoryGb, diskGb, notes }
  };
}

async function addWorkerNode(input) {
  const validated = validateWorkerNodeInput(input);
  if (validated.errors.length) return { ok: false, errors: validated.errors };
  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, errors: [loaded.detail || loaded.message || "Database unavailable."] };

  const data = loaded.data;
  ensureWorkerNodes(data);
  const now = new Date().toISOString();
  const index = data.workerNodes.findIndex((node) => node.id === validated.value.id);
  const node = {
    ...(index === -1 ? {} : data.workerNodes[index]),
    ...validated.value,
    createdAt: index === -1 ? now : data.workerNodes[index].createdAt || now,
    updatedAt: now
  };
  if (index === -1) data.workerNodes.push(node);
  else data.workerNodes[index] = node;
  await writeDatabase(data);
  return { ok: true, worker: publicWorkerNode(node, data.provisioning?.requests || []) };
}

function monthKey(date = new Date()) {
  return localDateKey(date).slice(0, 7);
}

function orderBreakdown(orders, key) {
  const counts = new Map();
  for (const order of orders) {
    const label = String(order[key] || "unknown");
    const current = counts.get(label) || { name: label, count: 0, revenue: 0 };
    current.count += 1;
    current.revenue += Number(order.amount || 0);
    counts.set(label, current);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count);
}

const planMonthlyAmounts = {
  Free: 0,
  Starter: 1200,
  Growth: 2500,
  Pro: 2900,
  Enterprise: 5900,
  Agency: 7500
};

// Canonical plan limits (single source of truth for containers + domains). Keep
// the subscription cards (app.js), customer dashboard, and homepage in sync with
// these numbers: Free/Starter 1 container · 1 domain, Pro 3 · 2, Enterprise 5 · 3.
const planResourceProfiles = {
  // Free is sized for its 15K events/30d cap (~500/day, near-zero concurrency).
  // 320MB keeps headroom for GTM Preview/Debug sessions (the memory-heavy thing
  // trial users actually do); 256 risks OOM-kill mid-setup. Applies to NEW
  // provisions and plan-change resizes only — running containers keep their limits.
  Free:       { memoryMb: 320,  cpuLimit: "0.25", monthlyRequestLimit: 15000,    containerLimit: 1,  domainLimit: 1 },
  Starter:    { memoryMb: 768,  cpuLimit: "0.50", monthlyRequestLimit: 500000,   containerLimit: 1,  domainLimit: 1 },
  Growth:     { memoryMb: 1024, cpuLimit: "0.75", monthlyRequestLimit: 1500000,  containerLimit: 2,  domainLimit: 1 },
  Pro:        { memoryMb: 1024, cpuLimit: "0.75", monthlyRequestLimit: 2000000,  containerLimit: 3,  domainLimit: 2 },
  Agency:     { memoryMb: 1536, cpuLimit: "1.50", monthlyRequestLimit: 8000000,  containerLimit: 10, domainLimit: 5 },
  Enterprise: { memoryMb: 2048, cpuLimit: "2.00", monthlyRequestLimit: 5000000,  containerLimit: 5,  domainLimit: 3 },
  Customer:   { memoryMb: 768,  cpuLimit: "0.50", monthlyRequestLimit: 500000,   containerLimit: 1,  domainLimit: 1 }
};

// Recurring add-on: each extra sGTM container beyond the plan's included count.
const EXTRA_CONTAINER_PRICE = 1200;

// Plan ordering for upgrade vs downgrade decisions.
const planRankOrder = { Free: 0, Starter: 1, Growth: 2, Pro: 3, Agency: 4, Enterprise: 4 };
const planRankFor = (name) => Number(planRankOrder[String(name || "").trim()] ?? 0);

function monthlyAmountForPlan(planName) {
  return planMonthlyAmounts[String(planName || "").trim()] || 0;
}

function resourceProfileForPlan(planName, overrides = {}) {
  const profile = planResourceProfiles[String(planName || "").trim()] || planResourceProfiles.Customer;
  const memoryMb = Number(overrides.memoryMb || overrides.memory_mb || profile.memoryMb || config.defaultContainerMemoryMb);
  const monthlyRequestLimit = Number(overrides.requestLimit || overrides.request_limit || overrides.monthlyRequestLimit || profile.monthlyRequestLimit || config.monthlyRequestLimit);
  const containerLimit = Number(overrides.containerLimit || overrides.container_limit || profile.containerLimit || config.monthlyContainerLimit);
  const domainLimit = Number(overrides.domainLimit || overrides.domain_limit || profile.domainLimit || 1);
  return {
    memoryMb: Number.isFinite(memoryMb) && memoryMb > 0 ? memoryMb : config.defaultContainerMemoryMb,
    cpuLimit: String(overrides.cpuLimit || overrides.cpu_limit || profile.cpuLimit || config.defaultContainerCpuLimit),
    monthlyRequestLimit: Number.isFinite(monthlyRequestLimit) && monthlyRequestLimit > 0 ? monthlyRequestLimit : config.monthlyRequestLimit,
    containerLimit: Number.isFinite(containerLimit) && containerLimit > 0 ? containerLimit : config.monthlyContainerLimit,
    domainLimit: Number.isFinite(domainLimit) && domainLimit > 0 ? domainLimit : 1
  };
}

function normalizeLifecycleStatus(status) {
  const value = String(status || "").toLowerCase();
  if (["trial", "active", "cancelled", "canceled", "overdue", "expired"].includes(value)) {
    return value === "canceled" ? "cancelled" : value;
  }
  if (value.includes("pending") || value.includes("prepared")) return "pending";
  if (value.includes("active") || value.includes("healthy")) return "active";
  if (value.includes("attention") || value.includes("warning")) return "attention";
  return value || "unknown";
}

function normalizeHost(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .replace(/:\d+$/, "");
}

function customerRequestCount(customer, requestSummary, { soleCustomer = false } = {}) {
  const hostRows = requestSummary?.hosts || [];
  const domain = normalizeHost(customer.domain);
  // No host data in log (default combined format) → cannot separate tenants. Treat the
  // environment tenant, or the only customer on a single-VPS setup, as owner of all requests.
  const hasHostInfo = hostRows.some((host) => {
    const name = normalizeHost(host.name);
    return name && name !== "unknown host";
  });
  const sharedFallback = (customer.source === "environment" || soleCustomer) ? Number(requestSummary?.count || 0) : 0;
  if (!domain || !hasHostInfo) return sharedFallback;

  const count = hostRows
    .filter((host) => {
      const name = normalizeHost(host.name);
      return name === domain || name.endsWith(`.${domain}`) || domain.endsWith(`.${name}`);
    })
    .reduce((total, host) => total + Number(host.count || 0), 0);

  return count || sharedFallback;
}

function customerContainerHealth(customer, docker) {
  if (!docker?.available) return { total: 0, running: 0, unhealthy: 0 };
  const terms = [
    customer.id,
    customer.name,
    customer.domain,
    normalizeHost(customer.domain).split(".")[0]
  ]
    .map((item) => sanitizeId(item))
    .filter(Boolean);

  const matched = (docker.containers || []).filter((container) => {
    const haystack = sanitizeId(`${container.name || ""}-${container.image || ""}`);
    return terms.some((term) => term && haystack.includes(term));
  });
  const containers = matched.length ? matched : customer.source === "environment" ? (docker.containers || []) : [];
  return {
    total: containers.length,
    running: containers.filter((container) => container.state === "running").length,
    unhealthy: containers.filter((container) => container.state === "running" && container.health === "unhealthy").length
  };
}

// Join each Docker container to its owning customer so the admin panel can show
// per-container plan + request usage next to the live CPU/mem stats. Uses the
// same name-matching as customerContainerHealth. Mutates the container objects.
function attachContainerOwnership(docker, ownerCustomers = []) {
  if (!docker?.available || !Array.isArray(docker.containers)) return docker;

  const customerTerms = ownerCustomers.map((customer) => ({
    customer,
    terms: [customer.id, customer.name, customer.domain, normalizeHost(customer.domain).split(".")[0]]
      .map((item) => sanitizeId(item))
      .filter(Boolean)
  }));
  const envCustomer = ownerCustomers.find((customer) => customer.source === "environment") || null;

  for (const container of docker.containers) {
    const haystack = sanitizeId(`${container.name || ""}-${container.image || ""}`);
    const match = customerTerms.find(({ terms }) => terms.some((term) => term && haystack.includes(term)));
    const owner = match?.customer || envCustomer;
    container.owner = owner
      ? {
          customerId: owner.id,
          customerName: owner.name,
          plan: owner.plan,
          requestsMonth: Number(owner.requestsMonth || 0),
          requestsToday: Number(owner.requestsToday || 0),
          requestLimit: Number(owner.requestLimit || 0),
          usagePercent: Number(owner.usagePercent || 0)
        }
      : null;
  }
  return docker;
}

function isPastDate(value) {
  if (!value) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date < new Date();
}

function validDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function addDays(date, days) {
  return new Date(date.getTime() + days * 86400000);
}

function billingPeriodForTenant(tenant, setupRequests = []) {
  const now = new Date();
  const cycleStart = validDate(tenant?.cycleStart);
  const cycleEnd = validDate(tenant?.cycleEnd);
  const isFreeCycle = tenant?.plan === "Free" || ["free", "free_capped", "pending_payment"].includes(String(tenant?.subscriptionStatus || ""));
  if (isFreeCycle && cycleStart && cycleEnd) {
    return {
      start: cycleStart,
      end: cycleEnd > now ? now : cycleEnd,
      renewal: cycleEnd,
      label: `${localDateKey(cycleStart)} to ${localDateKey(cycleEnd)}`
    };
  }

  const renewal = validDate(tenant?.renewalDate);
  if (renewal) {
    const start = addDays(renewal, -30);
    return {
      start,
      end: renewal > now ? now : renewal,
      renewal,
      label: `${localDateKey(start)} to ${localDateKey(renewal)}`
    };
  }

  const createdCandidates = [
    tenant?.createdAt,
    tenant?.signupAt,
    ...(setupRequests || []).map((request) => request.createdAt)
  ]
    .map(validDate)
    .filter(Boolean)
    .sort((a, b) => a - b);
  const start = createdCandidates[0] || addDays(now, -30);
  const end = addDays(start, 30);
  return {
    start,
    end: end > now ? now : end,
    renewal: end,
    label: `${localDateKey(start)} to ${localDateKey(end)}`
  };
}

function hasNumericValue(value) {
  return value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
}

function getTenantContainers(tenantId, tenant = null, setupRequests = [], provisioningRequests = []) {
  const requests = setupRequests || [];
  const provisioning = provisioningRequests || [];
  const provisioningBySource = new Map(provisioning.filter((request) => request.sourceRequestId).map((request) => [request.sourceRequestId, request]));
  const setupContainers = requests
    .filter((request) => request.tenantId === tenantId && !isDeletedStatus(request.status))
    .map((request) => {
      const provision = provisioningBySource.get(request.id);
      return {
        id: request.id,
        provisioningRequestId: provision?.id || request.provisioningRequestId || "",
        name: request.containerName || tenant?.containerName || tenant?.name || tenantId,
        type: request.containerType || "sGTM",
        websiteUrl: request.websiteUrl || tenant?.websiteUrl || "",
        domain: request.trackingDomain || tenant?.domain || "",
        status: provision?.status || request.status || "requested",
        serverLocation: request.serverLocation || "Bangladesh BDIX",
        workerName: provision?.workerName || request.workerName || "",
        resourceLimits: provision?.resourceLimits || request.resourceLimits || null,
        createdAt: request.createdAt || "",
        source: "customer"
      };
    });
  const provisioningContainers = provisioning
    .filter((request) => !request.sourceRequestId && request.tenantId === tenantId)
    .map((request) => ({
      id: request.id,
      name: request.instanceName,
      type: "sGTM",
      websiteUrl: request.websiteUrl || "",
      domain: request.domain,
      status: request.status,
      serverLocation: request.serverLocation || "Bangladesh BDIX",
      workerName: request.workerName || "",
      resourceLimits: request.resourceLimits || null,
      createdAt: request.createdAt || "",
      source: "provisioning"
    }));
  const merged = [...setupContainers, ...provisioningContainers];
  return merged.filter((container, index, all) =>
    all.findIndex((item) => item.domain === container.domain && item.name === container.name) === index
  );
}

function buildOwnerDashboard({ customers, docker, ssl, orders, requestSummary, usage, reconciliation, customerSetup, provisioning, workers, tenantUsage = {}, customerAccounts }) {
  const soleCustomer = (customers.tenants || []).length === 1;
  // Join account contact details (email/phone) onto each tenant for the owner's
  // Customers view — these live on customerAccounts, not the tenant record.
  const accountByTenant = new Map(
    ((customerAccounts && customerAccounts.accounts) || []).map((a) => [a.tenantId, a])
  );
  const enrichedCustomers = (customers.tenants || []).map((customer) => {
    const account = accountByTenant.get(customer.id) || null;
    const customerContainers = getTenantContainers(customer.id, customer, customerSetup?.requests || [], provisioning?.requests || []);
    const plan = customer.plan || config.billingPlan;
    // Derive the limit from the current plan profile so existing customers
    // reflect pricing changes instead of a stale value stored at provision time.
    const requestLimit = Number(
      resourceProfileForPlan(plan).monthlyRequestLimit || customer.requestLimit || config.monthlyRequestLimit || 0
    );
    const requestsToday = customerRequestCount(customer, requestSummary, { soleCustomer });
    const periodUsage = tenantUsage[customer.id] || null;
    const requestsMonth = Number(
      customer.requestsMonth ??
      periodUsage?.requestsMonth ??
      (customer.source === "environment" ? usage.requestsMonth : requestsToday)
    );
    const usagePercent = requestLimit ? Math.min(100, Math.round((requestsMonth / requestLimit) * 1000) / 10) : 0;
    const containers = customerContainerHealth(customer, docker);
    const subscriptionStatus = normalizeLifecycleStatus(customer.subscriptionStatus || customer.status || "active");
    const paymentStatus = normalizeLifecycleStatus(customer.paymentStatus || "paid");
    const renewalDate = customer.renewalDate || "";
    const lifetimeAccess = Boolean(customer.lifetimeAccess);
    const expired = !lifetimeAccess && isPastDate(renewalDate) && ["active", "trial"].includes(subscriptionStatus);
    const unpaid = !lifetimeAccess && (["unpaid", "overdue", "expired"].includes(paymentStatus) || ["overdue", "expired"].includes(subscriptionStatus) || expired);
    const isDefaultCustomer = customer.source === "environment";
    const brokenPurchaseTracking = isDefaultCustomer && ["undertracked", "overtracked", "waiting"].includes(reconciliation.status);
    const noTrackingToday = ["active", "trial"].includes(subscriptionStatus) && requestsToday === 0;

    // Offline-conversion + cookie-extension summary for the admin panel.
    const safeTracking = publicTenantTracking(customer);
    const thirtyDaysAgo = Date.now() - 30 * 86400000;
    const recentUploads = (safeTracking.offlineUploads || []).filter((u) => u.at && Date.parse(u.at) >= thirtyDaysAgo);
    const offlineUploads30d = recentUploads.length;
    const offlineEventsSent30d = recentUploads.reduce((sum, u) => sum + Number(u.sent || 0), 0);
    const offlineLastStatus = safeTracking.offlineUploads[0]?.status || "";

    return {
      ...customer,
      accountId: account?.id || "",
      username: account?.username || "",
      email: account?.email || "",
      phone: account?.phone || "",
      fullName: account?.fullName || customer.name || "",
      tracking: safeTracking,
      offlineUploads30d,
      offlineEventsSent30d,
      offlineLastStatus,
      cookieExtensionEnabled: safeTracking.cookieExtension.enabled,
      cookieExtensionDays: safeTracking.cookieExtension.days,
      customerSince: customer.createdAt || account?.createdAt || customerContainers.map((container) => container.createdAt).filter(Boolean).sort()[0] || "",
      lastLoginAt: account?.lastLoginAt || "",
      lifetimeAccess,
      plan,
      subscriptionStatus,
      paymentStatus,
      renewalDate,
      monthlyAmount: Number(customer.monthlyAmount || (["paddle", "shopify"].includes(customer.paymentProvider) ? paddleUsdMonthly[plan] || 0 : monthlyAmountForPlan(plan))),
      customerContainers,
      requestedContainers: customerContainers.filter((container) => container.status === "requested").length,
      requestsToday,
      requestsMonth,
      usagePeriod: periodUsage?.period || usage.period || "",
      lastEventDate: periodUsage?.lastEventDate || (requestsToday > 0 ? localDateKey() : ""),
      events7d: Number(periodUsage?.events7d || 0),
      requestLimit,
      usagePercent,
      usageStatus: requestLimit && usagePercent >= 100 ? "over_limit" : requestLimit && usagePercent >= 80 ? "warning" : "healthy",
      containers,
      sslDaysRemaining: isDefaultCustomer ? customer.sslDaysRemaining : customer.sslDaysRemaining ?? null,
      trackingStatus: brokenPurchaseTracking ? "purchase_attention" : noTrackingToday ? "no_tracking" : "healthy",
      brokenPurchaseTracking,
      noTrackingToday,
      unpaid,
      expired,
      ordersToday: isDefaultCustomer ? Number(orders.today?.count || 0) : Number(customer.ordersToday || 0),
      purchaseCoverage: isDefaultCustomer ? Number(reconciliation.coverage || 0) : null
    };
  });

  const lifecycleCounts = enrichedCustomers.reduce((counts, customer) => {
    const key = customer.subscriptionStatus || "unknown";
    counts[key] = (counts[key] || 0) + 1;
    return counts;
  }, {});
  // Count active + trial subscriptions toward MRR, but exclude the environment
  // (Default) account and owner-granted lifetime access — neither pays monthly.
  const payingCustomers = enrichedCustomers.filter((customer) =>
    customer.source !== "environment" &&
    !customer.lifetimeAccess &&
    ["active", "trial"].includes(customer.subscriptionStatus) &&
    !customer.unpaid
  );
  const lifetimeCustomers = enrichedCustomers.filter((customer) => customer.lifetimeAccess);
  const mrr = payingCustomers.reduce((total, customer) => total + Number(customer.monthlyAmount || 0), 0);
  const unpaidCustomers = enrichedCustomers.filter((customer) => customer.unpaid);
  const noTrackingCustomers = enrichedCustomers.filter((customer) => customer.noTrackingToday);
  const brokenPurchaseCustomers = enrichedCustomers.filter((customer) => customer.brokenPurchaseTracking);
  const unhealthyCustomers = enrichedCustomers.filter((customer) => customer.containers.unhealthy > 0);
  const sslAttention = enrichedCustomers.filter((customer) => hasNumericValue(customer.sslDaysRemaining) && Number(customer.sslDaysRemaining) <= 14);
  const totalCustomerContainers = enrichedCustomers.reduce((total, customer) => total + Number(customer.customerContainers?.length || 0), 0);
  const pendingCustomerContainers = enrichedCustomers.reduce((total, customer) =>
    total + (customer.customerContainers || []).filter((container) => ["requested", "queued", "pending_launch", "worker_assigned"].includes(container.status)).length, 0
  );
  const workerCapacityPercent = workers?.metrics?.totalCapacity
    ? Math.round((Number(workers.metrics.currentContainers || 0) / Number(workers.metrics.totalCapacity || 1)) * 100)
    : 0;

  const issues = [
    {
      label: "Unpaid or expired subscriptions",
      value: unpaidCustomers.length ? unpaidCustomers.map((customer) => customer.name).join(", ") : "None",
      status: unpaidCustomers.length ? "warning" : "healthy"
    },
    {
      label: "Customers with no tracking today",
      value: noTrackingCustomers.length ? noTrackingCustomers.map((customer) => customer.name).join(", ") : "None",
      status: noTrackingCustomers.length ? "warning" : "healthy"
    },
    {
      label: "Broken purchase tracking",
      value: brokenPurchaseCustomers.length ? brokenPurchaseCustomers.map((customer) => customer.name).join(", ") : "None",
      status: brokenPurchaseCustomers.length ? "warning" : "healthy"
    },
    {
      label: "Unhealthy containers",
      value: unhealthyCustomers.length ? unhealthyCustomers.map((customer) => customer.name).join(", ") : "None",
      status: unhealthyCustomers.length ? "error" : "healthy"
    },
    {
      label: "SSL expiring in 14 days",
      value: sslAttention.length ? sslAttention.map((customer) => `${customer.name}: ${customer.sslDaysRemaining}d`).join(", ") : "None",
      status: sslAttention.length ? "warning" : "healthy"
    }
  ];

  return {
    currency: "BDT",
    metrics: {
      totalCustomers: enrichedCustomers.length,
      activeCustomers: lifecycleCounts.active || 0,
      trialCustomers: lifecycleCounts.trial || 0,
      pendingCustomers: (lifecycleCounts.pending || 0) + (customers.queued || 0),
      cancelledCustomers: lifecycleCounts.cancelled || 0,
      overdueCustomers: unpaidCustomers.length,
      healthySubscriptions: payingCustomers.length,
      lifetimeCustomers: lifetimeCustomers.length,
      mrr,
      totalCustomerContainers,
      pendingCustomerContainers,
      requestsToday: enrichedCustomers.reduce((total, customer) => total + Number(customer.requestsToday || 0), 0),
      requestsMonth: enrichedCustomers.reduce((total, customer) => total + Number(customer.requestsMonth || 0), 0),
      unhealthyCustomers: unhealthyCustomers.length,
      sslAttention: sslAttention.length,
      noTrackingToday: noTrackingCustomers.length,
      brokenPurchaseTracking: brokenPurchaseCustomers.length,
      activeWorkers: workers?.metrics?.activeWorkers || 0,
      workerCapacityPercent: workers?.metrics?.currentContainers && workerCapacityPercent === 0 ? 1 : workerCapacityPercent,
      failedLaunches: workers?.metrics?.failedContainers || 0,
      dnsPendingContainers: workers?.metrics?.dnsPendingContainers || 0
    },
    lifecycleCounts,
    issues,
    customers: enrichedCustomers,
    infrastructure: {
      dockerAvailable: Boolean(docker.available),
      totalContainers: docker.totals?.total || 0,
      runningContainers: docker.totals?.running || 0,
      unhealthyContainers: docker.totals?.unhealthy || 0,
      sslAvailable: Boolean(ssl.available),
      sslDaysRemaining: ssl.available ? ssl.daysRemaining : null,
      workers: workers?.nodes || [],
      workerMetrics: workers?.metrics || {}
    }
  };
}

async function getCustomerCatalog({ docker, ssl, orders }) {
  const loaded = await readDatabaseCached();
  return getCustomerCatalogFromData(loaded.data, { docker, ssl, orders, available: loaded.available });
}

function getCustomerCatalogFromData(data, { docker, ssl, orders, available = true }) {
  const provisioned = data.provisioning?.requests || [];
  const storedTenants = data.tenants || [];
  const defaultDomain = config.tenantDomain || config.trackingHosts[0] || config.sslDomain || inferHostFromCertPath(config.sslCertPath) || "";
  const defaultTenant = {
    id: config.tenantId,
    name: config.tenantName,
    domain: defaultDomain,
    plan: config.billingPlan,
    subscriptionStatus: config.subscriptionStatus,
    paymentStatus: config.paymentStatus,
    renewalDate: config.renewalDate,
    monthlyAmount: config.monthlyAmount || monthlyAmountForPlan(config.billingPlan),
    status: docker.available && (!docker.totals?.unhealthy) ? "active" : "attention",
    requestLimit: config.monthlyRequestLimit,
    containerLimit: config.monthlyContainerLimit,
    containers: docker.totals?.total || 0,
    ordersToday: orders.today?.count || 0,
    sslDaysRemaining: ssl.available ? ssl.daysRemaining : null,
    source: "environment"
  };

  const queuedTenants = provisioned.filter((request) => request.source !== "customer_container").map((request) => ({
    id: request.id,
    name: request.instanceName,
    domain: request.domain,
    plan: request.planName || "Pending",
    subscriptionStatus: "pending",
    paymentStatus: "pending",
    renewalDate: "",
    monthlyAmount: monthlyAmountForPlan(request.planName),
    status: request.status,
    requestLimit: request.requestLimit || config.monthlyRequestLimit,
    containerLimit: 1,
    containers: 0,
    ordersToday: 0,
    sslDaysRemaining: null,
    source: "provisioning"
  }));

  const tenants = [
    defaultTenant,
    ...storedTenants.map((tenant) => (isIncompleteSignup(tenant, data) ? { ...tenant, incompleteSignup: true } : tenant)),
    ...queuedTenants
  ].filter((tenant, index, all) => all.findIndex((item) => item.id === tenant.id) === index);

  return {
    available,
    tenants,
    active: tenants.filter((tenant) => tenant.status === "active").length,
    queued: tenants.filter((tenant) => String(tenant.status || "").includes("pending") || String(tenant.status || "").includes("prepared")).length
  };
}

function getUsageSummary({ requestSummary, history }) {
  const currentMonth = monthKey();
  const dailyRows = history?.daily || [];
  const persistedMonthly = dailyRows
    .filter((row) => String(row.date || "").startsWith(currentMonth))
    .reduce((total, row) => total + Number(row.total || 0), 0);
  const todayPersisted = dailyRows.find((row) => row.date === localDateKey());
  const todayRequests = Number(requestSummary?.count || 0);
  const monthlyRequests = persistedMonthly + (todayPersisted ? 0 : todayRequests);
  const limit = Math.max(0, Number(config.monthlyRequestLimit || 0));
  const percent = limit ? Math.round((monthlyRequests / limit) * 100) : 0;
  return {
    plan: config.billingPlan,
    period: currentMonth,
    requestLimit: limit,
    requestsToday: todayRequests,
    requestsMonth: monthlyRequests,
    usagePercent: percent,
    status: !limit ? "unmetered" : percent >= 100 ? "over_limit" : percent >= 80 ? "warning" : "healthy",
    containerLimit: config.monthlyContainerLimit
  };
}

function baseCustomerUsageSummary() {
  const profile = resourceProfileForPlan(config.billingPlan);
  const limit = Number(config.monthlyRequestLimit || profile.monthlyRequestLimit || 0);
  return {
    plan: config.billingPlan,
    period: "Current billing period",
    requestLimit: limit,
    requestsToday: 0,
    requestsMonth: 0,
    usagePercent: 0,
    status: limit ? "healthy" : "unmetered",
    containerLimit: Number(config.monthlyContainerLimit || profile.containerLimit || 1),
    subscriptionStatus: config.subscriptionStatus,
    paymentStatus: config.paymentStatus,
    renewalDate: config.renewalDate,
    monthlyAmount: config.monthlyAmount || monthlyAmountForPlan(config.billingPlan)
  };
}

function getReconciliationSummary({ requestSummary, orders }) {
  const storeOrders = Number(orders.today?.count || 0);
  const tracked = requestSummary?.purchases || {};
  const trackedUnique = Number(tracked.uniqueCount || 0);
  const trackedHits = Number(tracked.rawCount || 0);
  const coverage = storeOrders ? Math.round((trackedUnique / storeOrders) * 100) : (trackedUnique ? 100 : 0);
  const missing = Math.max(0, storeOrders - trackedUnique);
  const extraTracked = Math.max(0, trackedUnique - storeOrders);
  return {
    available: Boolean(requestSummary?.available || orders.available),
    storeOrders,
    trackedUnique,
    trackedHits,
    missing,
    extraTracked,
    coverage,
    duplicateHits: Math.max(0, trackedHits - trackedUnique),
    status: !storeOrders && !trackedUnique ? "waiting" : missing ? "undertracked" : extraTracked ? "overtracked" : "healthy",
    explanation: storeOrders
      ? "Store orders come from the ecommerce webhook. Tracked purchases come from SGTM logs."
      : "Waiting for store order webhook data."
  };
}

function getIntegrationSummary({ orders, requestSummary }) {
  const purchaseRows = requestSummary?.recentEvents?.filter((item) => item.eventName === "Purchase") || [];
  const hasValue = purchaseRows.some((item) => item.value && item.currency);
  const hasId = purchaseRows.some((item) => item.transactionId || item.eventId);
  return {
    orderWebhook: {
      enabled: Boolean(config.orderWebhookSecret),
      status: orders.today?.count ? "healthy" : config.orderWebhookSecret ? "waiting" : "missing",
      lastOrder: orders.today?.latest || null,
      endpoint: "/api/orders/webhook"
    },
    shopify: {
      status: "planned",
      endpoint: "/api/orders/webhook",
      fields: ["order_id", "total_price", "currency", "created_at", "order_type"]
    },
    woocommerce: {
      status: config.orderWebhookSecret ? "ready" : "missing",
      endpoint: "/api/orders/woocommerce",
      fields: ["id", "total", "currency", "date_created_gmt", "created_via", "status"]
    },
    metaCapi: {
      status: purchaseRows.length ? "detected" : "waiting",
      checks: [
        { label: "Purchase event", status: purchaseRows.length ? "healthy" : "warning" },
        { label: "Value and currency", status: !purchaseRows.length || hasValue ? "healthy" : "warning" },
        { label: "Event or transaction ID", status: !purchaseRows.length || hasId ? "healthy" : "warning" }
      ]
    }
  };
}

function getSetupWizard({ customers, provisioning, integrations, ssl, requestSummary }) {
  const hasCustomer = customers.tenants.length > 0;
  const hasProvisioning = (provisioning.requests || []).length > 0;
  const hasDns = Boolean(config.provisionDnsTarget || config.publicBaseUrl || config.trackingHosts.length);
  const hasSsl = Boolean(ssl.available);
  const hasTraffic = Boolean(requestSummary.available && requestSummary.count);
  const hasOrders = integrations.orderWebhook.status === "healthy";
  const steps = [
    { key: "account", title: "Create customer workspace", status: hasCustomer ? "complete" : "todo", detail: "Customer and tenant record exists." },
    { key: "provision", title: "Provision SGTM instance", status: hasProvisioning ? "complete" : "todo", detail: "Generate Docker, Nginx, log, and SSL plan." },
    { key: "dns", title: "Verify DNS", status: hasDns ? "complete" : "todo", detail: config.provisionDnsTarget || "Set PROVISION_DNS_TARGET." },
    { key: "ssl", title: "Verify SSL", status: hasSsl ? "complete" : "todo", detail: hasSsl ? `${ssl.daysRemaining} days remaining` : "Configure SSL_CERT_PATH or SSL_DOMAIN." },
    { key: "gtm", title: "Validate GTM/SGTM traffic", status: hasTraffic ? "complete" : "todo", detail: hasTraffic ? `${requestSummary.count} tracking requests today` : "Waiting for SGTM events." },
    { key: "orders", title: "Connect order webhook", status: hasOrders ? "complete" : "todo", detail: hasOrders ? "Store orders received." : "Send real ecommerce orders to /api/orders/webhook." }
  ];
  return {
    complete: steps.filter((step) => step.status === "complete").length,
    total: steps.length,
    steps
  };
}

function sanitizeId(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

// Container IDs are persisted opaque keys (for example setup_m..._abc123), not
// slugs. Preserve them for exact ownership checks instead of rewriting them.
function normalizeContainerId(value) {
  return String(value || "").trim();
}

function validDomain(value) {
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(String(value || ""));
}

function normalizeContainerConfig(value) {
  const compact = String(value || "").replace(/\s+/g, "").trim();
  if (!compact) return { value: "", decoded: "" };
  const padding = "=".repeat((4 - (compact.length % 4)) % 4);
  const padded = `${compact}${padding}`;
  let decoded = "";
  try {
    decoded = Buffer.from(padded.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
  } catch {
    decoded = "";
  }
  return { value: padded, decoded };
}

function validContainerConfig(value, decoded = "") {
  return (
    /^[A-Za-z0-9+/_-]+={0,2}$/.test(String(value || "")) &&
    /(?:^|&)id=GTM-[A-Z0-9]+(?:&|$)/i.test(decoded) &&
    /(?:^|&)auth=[^&]+/i.test(decoded)
  );
}

function validateProvisioningRequest(input) {
  const errors = [];
  const domain = String(input.domain || "").trim().toLowerCase();
  const instanceName = sanitizeId(input.instanceName || domain.split(".")[0] || "sgtm");
  const normalizedContainerConfig = normalizeContainerConfig(input.containerConfig || "");
  const containerConfig = normalizedContainerConfig.value;
  const previewUrl = String(input.previewUrl || "").trim();
  const ownerEmail = String(input.ownerEmail || "").trim();
  const planName = String(input.planName || config.billingPlan || "Starter").trim();
  const requestLimit = Number(input.requestLimit || config.monthlyRequestLimit);
  const resourceLimits = resourceProfileForPlan(planName, {
    requestLimit,
    memoryMb: input.memoryMb || input.memory_mb,
    cpuLimit: input.cpuLimit || input.cpu_limit,
    containerLimit: input.containerLimit || input.container_limit
  });

  if (!validDomain(domain)) errors.push("Enter a valid tracking subdomain.");
  if (!instanceName) errors.push("Enter an instance name.");
  if (!containerConfig) errors.push("Container config is required before launch.");
  if (containerConfig && !validContainerConfig(containerConfig, normalizedContainerConfig.decoded)) {
    errors.push("Container Config is not valid. Copy the full value from Google Tag Manager > Admin > Container Settings > Manually provision tagging server.");
  }
  // GTM rejects a plain-HTTP PREVIEW_SERVER_URL (seen in the Oct 2026 pilot).
  if (previewUrl && !/^https:\/\//i.test(previewUrl)) errors.push("Preview URL must start with https:// (GTM rejects http preview servers).");
  if (ownerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) errors.push("Owner email is not valid.");
  if (!Number.isFinite(requestLimit) || requestLimit <= 0) errors.push("Monthly request limit must be a positive number.");

  return {
    errors,
    value: {
      instanceName,
      domain,
      containerName: sanitizeId(`sgtm-${instanceName}`),
      ownerEmail,
      planName,
      requestLimit: resourceLimits.monthlyRequestLimit,
      resourceLimits,
      previewUrl,
      containerConfig,
      notes: String(input.notes || "").trim().slice(0, 1000)
    }
  };
}

function allocateProvisionPort(requests, workerId = "") {
  const used = new Set(
    (requests || [])
      .filter((request) => !workerId || (request.workerId || config.localWorkerId) === workerId)
      .map((request) => Number(request.port))
      .filter((port) => Number.isInteger(port))
  );
  for (let port = config.provisionPortStart; port <= config.provisionPortEnd; port += 1) {
    if (!used.has(port)) return port;
  }
  return null;
}

function provisioningPlan(request) {
  const instanceDir = join(config.provisionOutputDir, request.instanceName);
  const safeEnvPath = join(instanceDir, ".env");
  const composePath = join(instanceDir, "docker-compose.yml");
  const nginxPath = join(instanceDir, `${request.domain}.conf`);
  const accessLog = `/var/log/nginx/${request.instanceName}-sgtm-access.log`;
  const errorLog = `/var/log/nginx/${request.instanceName}-sgtm-error.log`;
  const previewUrl = previewServerUrl(request);
  const previewLine = previewUrl ? `PREVIEW_SERVER_URL=${previewUrl}\n` : "";
  const memoryMb = Number(request.resourceLimits?.memoryMb || config.defaultContainerMemoryMb);
  const cpuLimit = String(request.resourceLimits?.cpuLimit || config.defaultContainerCpuLimit);
  const accessLogLine = config.nginxLogFormat
    ? `    access_log ${accessLog} ${config.nginxLogFormat};`
    : `    access_log ${accessLog};`;
  const workerSummary = request.workerName
    ? `Assigned to ${request.workerName}${request.workerRegion ? ` (${request.workerRegion})` : ""}`
    : "Assigned to the local worker";

  return {
    summary: [
      `Auto-assigned ${request.containerName} to 127.0.0.1:${request.port}`,
      workerSummary,
      `Resource limit ${memoryMb}MB RAM / ${cpuLimit} CPU`,
      `Proxy ${request.domain} to the container through Nginx`,
      `Issue SSL with certbot after DNS points to the VPS`,
      "Launch runner is not enabled yet, so this plan is queued for admin execution"
    ],
    instanceDir,
    composePath,
    nginxPath,
    accessLog,
    errorLog,
    envPath: safeEnvPath,
    env: `CONTAINER_CONFIG=${request.containerConfig}\n${previewLine}RUN_AS_PREVIEW_SERVER=false\nPORT=8080\n`,
    dockerCompose: `services:\n  ${request.containerName}:\n    image: gcr.io/cloud-tagging-10302018/gtm-cloud-image:stable\n    container_name: ${request.containerName}\n    restart: unless-stopped\n    mem_limit: ${memoryMb}m\n    cpus: "${cpuLimit}"\n    env_file:\n      - ${safeEnvPath}\n    ports:\n      - "127.0.0.1:${request.port}:8080"\n`,
    nginx: buildNginxConfig({ domain: request.domain, port: request.port, accessLogLine, errorLog, previewPort: previewServerPort(request), previewWake: previewWakeNginx(request) }),
    commands: [
      `sudo cp ${nginxPath} /etc/nginx/sites-available/${request.domain}`,
      `sudo ln -s /etc/nginx/sites-available/${request.domain} /etc/nginx/sites-enabled/${request.domain}`,
      "sudo nginx -t",
      "sudo systemctl reload nginx",
      `sudo certbot --nginx -d ${request.domain}`,
      `docker compose -f ${composePath} up -d`,
      `docker-compose -f ${composePath} up -d`,
      `curl -I https://${request.domain}/healthy`
    ],
    checks: [
      { label: "DNS", value: config.provisionDnsTarget ? `${request.domain} CNAME/A to ${config.provisionDnsTarget}` : `${request.domain} must point to the target VPS`, status: "pending" },
      { label: "Worker", value: workerSummary, status: request.workerId ? "prepared" : "pending" },
      { label: "Resources", value: `${memoryMb}MB RAM / ${cpuLimit} CPU / ${Number(request.requestLimit || 0).toLocaleString()} requests`, status: "prepared" },
      { label: "Port", value: `Auto-assigned 127.0.0.1:${request.port}`, status: "pending" },
      { label: "SSL", value: `certbot --nginx -d ${request.domain}`, status: "pending" },
      { label: "Health", value: `https://${request.domain}/healthy`, status: "pending" }
    ]
  };
}

async function addProvisioningRequest(input) {
  const validated = validateProvisioningRequest(input);
  if (validated.errors.length) {
    return { ok: false, errors: validated.errors };
  }

  const loaded = await readDatabase();
  if (!loaded.available) {
    return { ok: false, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  }

  const data = loaded.data;
  data.provisioning ||= { requests: [] };
  ensureWorkerNodes(data);
  const worker = selectWorkerNode(data, validated.value.serverLocation || "");
  if (!worker) return { ok: false, errors: ["No healthy worker node has available capacity. Add a worker or increase worker capacity from Admin."] };
  const port = allocateProvisionPort(data.provisioning.requests, worker.id);
  if (!port) {
    return { ok: false, errors: [`No available provisioning ports in ${config.provisionPortStart}-${config.provisionPortEnd}.`] };
  }
  const request = {
    id: `req_${Date.now().toString(36)}_${randomBytes(3).toString("hex")}`,
    status: "pending_launch",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    workerId: worker.id,
    workerName: worker.name,
    workerRegion: worker.region,
    workerHost: worker.publicHost || worker.ip || "",
    port,
    autoAssignedPort: true,
    ...validated.value
  };
  const previewPort = allocatePreviewPort(data.provisioning.requests, worker.id, previewPortRange());
  if (previewPort) request.preview = { port: previewPort, autoAssigned: true };
  request.plan = provisioningPlan(request);
  data.provisioning.requests.unshift(request);
  data.provisioning.requests = data.provisioning.requests.slice(0, config.maxProvisioningRecords);
  await autoLaunchProvisioningRequest(data, request);
  await writeDatabase(data);
  return { ok: true, request };
}

async function writeProvisioningFiles(request) {
  request.plan = provisioningPlan(request);
  const plan = request.plan;
  await mkdir(plan.instanceDir, { recursive: true });
  await writeFile(plan.envPath, plan.env, { encoding: "utf8", mode: 0o600 });
  await writeFile(plan.composePath, plan.dockerCompose, "utf8");
  await writeFile(plan.nginxPath, plan.nginx, "utf8");
  request.preparedAt = new Date().toISOString();
  request.preparedFiles = {
    envPath: plan.envPath,
    composePath: plan.composePath,
    nginxPath: plan.nginxPath
  };
  request.plan.checks = request.plan.checks.map((check) =>
    check.label === "Port"
      ? { ...check, status: "prepared" }
      : check
  );
  return request;
}

async function prepareProvisioningFiles(id) {
  const loaded = await readDatabase();
  if (!loaded.available) {
    return { ok: false, errors: [loaded.detail || loaded.message || "Database unavailable."] };
  }

  const data = loaded.data;
  const requests = data.provisioning?.requests || [];
  const request = requests.find((item) => item.id === id);
  if (!request) return { ok: false, errors: ["Provisioning request was not found."] };

  await writeProvisioningFiles(request);
  request.status = "files_prepared";
  request.updatedAt = new Date().toISOString();
  await writeDatabase(data);
  return { ok: true, request };
}

function recordLaunchStep(request, label, result) {
  request.launchLog ||= [];
  request.launchLog.push({
    label,
    ok: Boolean(result.ok),
    stdout: result.stdout || "",
    stderr: result.stderr || "",
    error: result.error || "",
    at: new Date().toISOString()
  });
}

function certbotArgs(domain) {
  const args = ["--nginx", "-d", domain, "--non-interactive", "--agree-tos", "--redirect"];
  if (config.autoLaunchCertbotEmail) args.push("-m", config.autoLaunchCertbotEmail);
  else args.push("--register-unsafely-without-email");
  return args;
}

async function launchProvisioningRequest(request) {
  await writeProvisioningFiles(request);
  request.status = "launching";
  request.updatedAt = new Date().toISOString();

  if (config.autoLaunchRequireDns && !(await dnsResolves(request.domain))) {
    request.status = "dns_pending";
    request.updatedAt = new Date().toISOString();
    request.launchLog ||= [];
    request.launchLog.push({
      label: "DNS check",
      ok: false,
      error: `${request.domain} does not resolve yet.`,
      at: request.updatedAt
    });
    return request;
  }

  let dockerUp = await dockerComposeCommand(["-f", request.plan.composePath, "up", "-d"], { timeout: 15000, maxBuffer: 2 * 1024 * 1024 });
  recordLaunchStep(request, "Docker compose up", dockerUp);
  if (!dockerUp.ok && isDockerComposeContainerConfigError(dockerUp)) {
    const removeStale = await systemCommand("docker", ["rm", "-f", request.containerName], { timeout: 10000, maxBuffer: 1024 * 1024 });
    recordLaunchStep(request, "Remove stale Docker container", removeStale);
    if (removeStale.ok) {
      dockerUp = await dockerComposeCommand(["-f", request.plan.composePath, "up", "-d"], { timeout: 15000, maxBuffer: 2 * 1024 * 1024 });
      recordLaunchStep(request, "Docker compose up retry", dockerUp);
    }
  }
  if (!dockerUp.ok) {
    request.status = "docker_failed";
    request.updatedAt = new Date().toISOString();
    return request;
  }

  const nginxTarget = join(config.nginxSitesAvailableDir, request.domain);
  const nginxEnabled = join(config.nginxSitesEnabledDir, request.domain);
  const makeAvailableDir = await systemCommand("mkdir", ["-p", config.nginxSitesAvailableDir], { timeout: 5000 });
  recordLaunchStep(request, "Ensure Nginx sites-available directory", makeAvailableDir);
  if (!makeAvailableDir.ok) {
    request.status = "nginx_failed";
    request.updatedAt = new Date().toISOString();
    return request;
  }

  const makeEnabledDir = await systemCommand("mkdir", ["-p", config.nginxSitesEnabledDir], { timeout: 5000 });
  recordLaunchStep(request, "Ensure Nginx sites-enabled directory", makeEnabledDir);
  if (!makeEnabledDir.ok) {
    request.status = "nginx_failed";
    request.updatedAt = new Date().toISOString();
    return request;
  }

  const copyNginx = await systemCommand("cp", [request.plan.nginxPath, nginxTarget], { timeout: 5000 });
  recordLaunchStep(request, "Install Nginx site", copyNginx);
  if (!copyNginx.ok) {
    request.status = "nginx_failed";
    request.updatedAt = new Date().toISOString();
    return request;
  }

  const linkNginx = await systemCommand("ln", ["-sf", nginxTarget, nginxEnabled], { timeout: 5000 });
  recordLaunchStep(request, "Enable Nginx site", linkNginx);
  if (!linkNginx.ok) {
    request.status = "nginx_failed";
    request.updatedAt = new Date().toISOString();
    return request;
  }

  const nginxTest = await systemCommand("nginx", ["-t"], { timeout: 5000, maxBuffer: 1024 * 1024 });
  recordLaunchStep(request, "Nginx config test", nginxTest);
  if (!nginxTest.ok) {
    request.status = "nginx_failed";
    request.updatedAt = new Date().toISOString();
    return request;
  }

  const nginxReload = await systemCommand("systemctl", ["reload", "nginx"], { timeout: 7000 });
  recordLaunchStep(request, "Reload Nginx", nginxReload);
  if (!nginxReload.ok) {
    request.status = "nginx_reload_failed";
    request.updatedAt = new Date().toISOString();
    return request;
  }

  if (config.autoLaunchCertbot) {
    const certbot = await systemCommand("certbot", certbotArgs(request.domain), {
      timeout: 60000,
      maxBuffer: 2 * 1024 * 1024
    });
    recordLaunchStep(request, "Issue SSL", certbot);
    if (!certbot.ok) {
      request.status = "ssl_failed";
      request.updatedAt = new Date().toISOString();
      return request;
    }
  }

  request.status = config.autoLaunchCertbot ? "live" : "http_live";
  request.launchedAt = new Date().toISOString();
  request.updatedAt = request.launchedAt;
  request.plan.checks = request.plan.checks.map((check) => {
    if (check.label === "Port") return { ...check, status: "prepared" };
    if (check.label === "DNS") return { ...check, status: "healthy" };
    if (check.label === "SSL") return { ...check, status: config.autoLaunchCertbot ? "healthy" : "pending" };
    if (check.label === "Health") return { ...check, status: "pending" };
    return check;
  });
  return request;
}

async function autoLaunchProvisioningRequest(data, request) {
  if (!config.autoLaunchEnabled) return request;
  const worker = findWorkerNode(data, request.workerId || config.localWorkerId);
  if (worker.role !== "local") {
    request.status = "worker_assigned";
    request.updatedAt = new Date().toISOString();
    request.launchLog ||= [];
    request.launchLog.push({
      label: "Worker assignment",
      ok: true,
      stdout: `${worker.name || worker.id} is remote. Container is assigned and waiting for worker-side launch automation.`,
      at: request.updatedAt
    });
    if (request.sourceRequestId) {
      const setup = (data.customerSetupRequests || []).find((item) => item.id === request.sourceRequestId);
      if (setup) {
        setup.status = request.status;
        setup.updatedAt = request.updatedAt;
        setup.provisioningRequestId = request.id;
      }
    }
    return request;
  }
  const launched = await launchProvisioningRequest(request);
  if (request.sourceRequestId) {
    const setup = (data.customerSetupRequests || []).find((item) => item.id === request.sourceRequestId);
    if (setup) {
      setup.status = launched.status;
      setup.updatedAt = launched.updatedAt;
      setup.provisioningRequestId = launched.id;
    }
  }
  return launched;
}

async function launchExistingProvisioningRequest(id) {
  if (!config.autoLaunchEnabled) {
    return { ok: false, errors: ["AUTO_LAUNCH_ENABLED is not true for the running app process."] };
  }

  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, errors: [loaded.detail || loaded.message || "Database unavailable."] };

  const data = loaded.data;
  const request = (data.provisioning?.requests || []).find((item) => item.id === id);
  if (!request) return { ok: false, errors: ["Provisioning request was not found."] };

  await autoLaunchProvisioningRequest(data, request);
  await writeDatabase(data);
  return { ok: true, request };
}

async function removePath(pathname) {
  if (!pathname) return { ok: true, stdout: "", stderr: "" };
  return systemCommand("rm", ["-rf", pathname], { timeout: 5000, maxBuffer: 1024 * 1024 });
}

function commandMissingTarget(result, patterns = []) {
  const output = `${result.stdout || ""}\n${result.stderr || ""}\n${result.error || ""}`.toLowerCase();
  return patterns.some((pattern) => output.includes(pattern));
}

async function deleteProvisionedContainer(request) {
  request.plan = request.plan || provisioningPlan(request);
  request.deleteLog ||= [];
  const logStep = (label, result) => {
    request.deleteLog.push({
      label,
      ok: Boolean(result.ok),
      stdout: result.stdout || "",
      stderr: result.stderr || "",
      error: result.error || "",
      at: new Date().toISOString()
    });
  };

  const dockerDown = await dockerComposeCommand(["-f", request.plan.composePath, "down", "--remove-orphans"], {
    timeout: 15000,
    maxBuffer: 2 * 1024 * 1024
  });
  logStep("Docker compose down", dockerDown);

  const removeContainer = await systemCommand("docker", ["rm", "-f", request.containerName], {
    timeout: 10000,
    maxBuffer: 1024 * 1024
  });
  logStep("Force remove Docker container", removeContainer);

  const nginxTarget = join(config.nginxSitesAvailableDir, request.domain);
  const nginxEnabled = join(config.nginxSitesEnabledDir, request.domain);
  const removeEnabled = await removePath(nginxEnabled);
  logStep("Disable Nginx site", removeEnabled);
  const removeAvailable = await removePath(nginxTarget);
  logStep("Remove Nginx site", removeAvailable);

  const nginxTest = await systemCommand("nginx", ["-t"], { timeout: 5000, maxBuffer: 1024 * 1024 });
  logStep("Nginx config test", nginxTest);
  if (nginxTest.ok) {
    const nginxReload = await systemCommand("systemctl", ["reload", "nginx"], { timeout: 7000 });
    logStep("Reload Nginx", nginxReload);
  }

  if (config.autoLaunchCertbot) {
    const removeCert = await systemCommand("certbot", ["delete", "--cert-name", request.domain, "--non-interactive"], {
      timeout: 30000,
      maxBuffer: 1024 * 1024
    });
    logStep("Remove SSL certificate", removeCert);
  }

  const removeFiles = await removePath(request.plan.instanceDir);
  logStep("Remove generated files", removeFiles);

  const dockerRemoved = dockerDown.ok || removeContainer.ok || commandMissingTarget(removeContainer, ["no such container", "no such object"]);
  const nginxRemoved = removeEnabled.ok && removeAvailable.ok && nginxTest.ok;
  const filesRemoved = removeFiles.ok;
  request.updatedAt = new Date().toISOString();
  if (dockerRemoved && nginxRemoved && filesRemoved) {
    request.status = "deleted";
    request.statusDetail = "";
    request.deletedAt = request.updatedAt;
  } else {
    const failed = request.deleteLog.filter((entry) => !entry.ok).map((entry) => entry.label).join(", ");
    request.status = "delete_failed";
    request.statusDetail = failed ? `Delete needs attention: ${failed}` : "Delete needs attention.";
  }
  return request;
}

async function deleteCustomerContainer(id, session) {
  const loaded = await readDatabase();
  if (!loaded.available) return { ok: false, errors: [loaded.detail || loaded.message || "Database unavailable."] };

  const data = loaded.data;
  data.customerSetupRequests ||= [];
  data.provisioning ||= { requests: [] };
  const request = data.customerSetupRequests.find((item) => item.id === id);
  if (!request) return { ok: false, errors: ["Container was not found."] };
  if (session.role !== "owner" && request.tenantId !== session.tenantId) {
    return { ok: false, status: 403, errors: ["You can only delete your own containers."] };
  }

  const provision = data.provisioning.requests.find((item) => item.id === request.provisioningRequestId || item.sourceRequestId === request.id);
  request.status = "delete_requested";
  request.updatedAt = new Date().toISOString();

  if (provision && config.autoLaunchEnabled) {
    await deleteProvisionedContainer(provision);
    request.status = provision.status;
    request.statusDetail = provision.statusDetail || "";
    request.deletedAt = provision.deletedAt;
    request.updatedAt = provision.updatedAt;
    if (provision.status !== "deleted") {
      await writeDatabase(data);
      return {
        ok: false,
        status: 500,
        errors: [provision.statusDetail || "Container deletion did not complete. Check the provisioning delete log."],
        request: publicSetupRequest(request),
        provisioning: provision
      };
    }
  } else if (provision) {
    provision.status = "delete_requested";
    provision.updatedAt = request.updatedAt;
  } else {
    request.status = "deleted";
    request.deletedAt = request.updatedAt;
  }

  await writeDatabase(data);
  return { ok: true, request: publicSetupRequest(request), provisioning: provision || null };
}

// Owner-only: fully remove a customer — tear down their containers (best-effort),
// then purge account, tenant, setup requests, and provisioning records. Payment
// records are kept for financial history. Destructive; the UI confirms first.
async function deleteCustomerCompletely(tenantId, session) {
  if (session?.role !== "owner") return { ok: false, status: 403, errors: ["Owner access required."] };
  const id = String(tenantId || "").trim();
  if (!id) return { ok: false, status: 400, errors: ["Missing customer id."] };

  const pre = await readDatabase();
  if (!pre.available) return { ok: false, status: 500, errors: [pre.detail || pre.message || "Database unavailable."] };
  const exists = (pre.data.tenants || []).some((t) => t.id === id) ||
    (pre.data.customerAccounts || []).some((a) => a.tenantId === id);
  if (!exists) return { ok: false, status: 404, errors: ["Customer was not found."] };
  if (id === "default" || (pre.data.tenants || []).find((t) => t.id === id)?.source === "environment") {
    return { ok: false, status: 400, errors: ["The environment/default customer cannot be deleted."] };
  }

  // A deleted customer must never be charged again, so the card subscription ends first.
  const subscriptionId = (pre.data.tenants || []).find((t) => t.id === id)?.paddleSubscriptionId;
  if (subscriptionId) {
    const stopped = await stopPaddleCharges(subscriptionId);
    if (!stopped.ok) {
      return { ok: false, status: 502, errors: [`Nothing was deleted: the Paddle subscription of this customer could not be cancelled (${(stopped.errors || []).join(" ")}). Cancel it in Paddle, then delete again.`] };
    }
  }

  // Best-effort container teardown so a Docker/Nginx hiccup never blocks the
  // record purge. Each call re-reads the DB, so run sequentially.
  const containerIds = (pre.data.customerSetupRequests || [])
    .filter((r) => r.tenantId === id && !["deleted"].includes(String(r.status || "").toLowerCase()))
    .map((r) => r.id);
  const teardownErrors = [];
  for (const cid of containerIds) {
    try {
      const r = await deleteCustomerContainer(cid, session);
      if (!r.ok) teardownErrors.push(...(r.errors || []));
    } catch (e) {
      teardownErrors.push(e.message || String(e));
    }
  }

  // Reload after teardown writes, then purge all records for this tenant. Locked: another
  // write at the same moment would bring the account back.
  return withDbLock(async () => {
    const loaded = await readDatabase();
    if (!loaded.available) return { ok: false, status: 500, errors: [loaded.detail || loaded.message || "Database unavailable."] };
    const data = loaded.data;
    data.customerAccounts = (data.customerAccounts || []).filter((a) => a.tenantId !== id);
    data.tenants = (data.tenants || []).filter((t) => t.id !== id);
    data.customerSetupRequests = (data.customerSetupRequests || []).filter((r) => r.tenantId !== id);
    if (data.provisioning?.requests) {
      data.provisioning.requests = data.provisioning.requests.filter((r) => r.tenantId !== id);
    }
    data.deletedTenantIds = [...new Set([...(data.deletedTenantIds || []), id])];
    await writeDatabase(data);
    return { ok: true, tenantId: id, teardownErrors };
  });
}

async function getProvisioningSummary() {
  const loaded = await readDatabaseCached();
  const requests = loaded.data.provisioning?.requests || [];
  // Skip live DNS lookups on the dashboard hot path. Each enrichProvisioningRequest
  // ran a `getent ahosts` per record (800ms timeout each), which dominated reload time
  // once many provisioning records existed. Static plan.checks still render; the live
  // DNS status is available on demand via GET /api/provisioning/checks.
  return {
    available: loaded.available,
    path: databasePath,
    message: loaded.message || "",
    detail: loaded.detail || "",
    requests: requests.map((request) => ({ ...request, plan: request.plan || provisioningPlan(request) }))
  };
}

async function getEnrichedProvisioningSummary() {
  const loaded = await readDatabase();
  const requests = loaded.data.provisioning?.requests || [];
  const enriched = await Promise.all(requests.map(enrichProvisioningRequest));
  return {
    available: loaded.available,
    path: databasePath,
    message: loaded.message || "",
    detail: loaded.detail || "",
    requests: enriched
  };
}

async function enrichProvisioningRequest(request) {
  const plan = request.plan || provisioningPlan(request);
  const checks = [...(plan.checks || [])];
  const dns = await command("getent", ["ahosts", request.domain], { timeout: 800, maxBuffer: 20000 });
  checks.push({
    label: "DNS live check",
    value: dns.ok && dns.stdout ? dns.stdout.split("\n")[0].trim() : "No server-side DNS answer yet",
    status: dns.ok && dns.stdout ? "healthy" : "warning"
  });
  return { ...request, plan: { ...plan, checks } };
}

// ── Phase 2: Free-tier rolling-cycle usage enforcement ─────────────────────
const FREE_NUDGE_THRESHOLD = 12000;
const FREE_HARD_CAP = 15000;
const FREE_CYCLE_DAYS = 30;
// A Shopify app can't upgrade a merchant itself: Shopify needs their approval.
// Shopify-billed workspaces therefore keep tracking for a short grace after the
// Free cap, ending early at twice the cap, so no conversions are lost while
// they approve a plan in Shopify admin.
const FREE_GRACE_MS = 48 * 60 * 60 * 1000;
const FREE_GRACE_EVENT_CEILING = FREE_HARD_CAP * 2;

// Free-plan usage the Tagioo Shopify app shows next to its plan button.
function shopifyWorkspaceUsage(data, tenant, now = new Date()) {
  if (tenant.plan !== "Free") return { plan: tenant.plan || "" };
  return {
    plan: "Free",
    used: tenantUsageInCycle(data, tenant.id, tenant.cycleStart, tenant.cycleEnd, tenant.cycleBaseline),
    limit: FREE_HARD_CAP,
    paused: tenant.subscriptionStatus === "free_capped",
    graceUntil: activeFreeGraceUntil(tenant, now)
  };
}

// The grace end for this cycle while tracking still runs, otherwise "".
function activeFreeGraceUntil(tenant, now = new Date()) {
  if (!tenant?.freeGraceUntil || tenant.subscriptionStatus === "free_capped") return "";
  if (tenant.freeGraceCycleStart !== tenant.cycleStart) return "";
  return now < new Date(tenant.freeGraceUntil) ? tenant.freeGraceUntil : "";
}

// Sum a tenant's stored daily request counts inside the active rolling cycle.
// Counts are persisted by Dhaka calendar day, so compare with Dhaka date keys.
function tenantUsageInCycle(data, tenantId, cycleStart, cycleEnd, cycleBaseline = 0) {
  const days = data.tenantDailyRequests?.[tenantId] || {};
  const start = validDate(cycleStart);
  const end = validDate(cycleEnd);
  if (!start || !end) return 0;
  const startKey = localDateKey(start);
  const endKey = localDateKey(end);
  let total = 0;
  for (const [dateKey, count] of Object.entries(days)) {
    if (dateKey >= startKey && dateKey <= endKey) total += Number(count || 0);
  }
  return Math.max(0, total - Number(cycleBaseline || 0));
}

function tenantRequestBaselineNow(data, tenantId, now = new Date()) {
  return Number(data.tenantDailyRequests?.[tenantId]?.[localDateKey(now)] || 0);
}

// Sum a tenant's tracked purchases + revenue within the current cycle window.
function cyclePurchaseStats(data, tenantId, startKey, endKey) {
  const hist = data.tenantEventHistory?.[tenantId] || {};
  let purchases = 0, revenue = 0, currency = "";
  for (const [dateKey, snap] of Object.entries(hist)) {
    if (dateKey < startKey || dateKey > endKey) continue;
    const ps = snap.purchaseSummary || {};
    purchases += Number(ps.uniqueCount || 0);
    revenue += Number(ps.uniqueRevenue || 0);
    if (!currency && ps.currency) currency = ps.currency;
  }
  return { purchases, revenue, currency };
}

// Resolve a tenant's running sGTM container name from provisioning records.
function tenantContainerName(data, tenantId) {
  const req = (data.provisioning?.requests || []).find((item) => item.tenantId === tenantId && item.containerName);
  return req?.containerName || "";
}

// Evaluate every Free-tier tenant against its rolling 30-day cycle: roll the
// window when it expires (resuming a capped container), send one upgrade nudge
// at 12K per cycle, and hard-cap (stop the container) at 15K. Mutates `data`;
// the caller persists it. Side-effects (emails, docker start/stop) are
// best-effort and never throw.
async function enforceFreeTierUsage(data) {
  const now = new Date();
  const todayKey = localDateKey(now);
  const cycleMs = FREE_CYCLE_DAYS * 24 * 60 * 60 * 1000;

  for (const tenant of (data.tenants || [])) {
    if (!tenant?.id) continue;
    const status = tenant.subscriptionStatus;
    const isFreeTier = tenant.plan === "Free" || status === "free" || status === "free_capped";
    if (!isFreeTier) continue;

    // Initialise the cycle window for tenants that don't have one yet.
    if (!tenant.cycleStart || !tenant.cycleEnd) {
      tenant.cycleStart = now.toISOString();
      tenant.cycleEnd = new Date(now.getTime() + cycleMs).toISOString();
      tenant.cycleBaseline = tenantRequestBaselineNow(data, tenant.id, now);
      tenant.nudgedAt = "";
      tenant.cycleNudge = 0;
    }

    // Cycle rollover: reset usage baseline + nudge state, resume if capped.
    if (now >= new Date(tenant.cycleEnd)) {
      tenant.cycleStart = now.toISOString();
      tenant.cycleEnd = new Date(now.getTime() + cycleMs).toISOString();
      tenant.cycleBaseline = tenantRequestBaselineNow(data, tenant.id, now);
      tenant.nudgedAt = "";
      tenant.cycleNudge = 0;
      if (status === "free_capped") {
        tenant.subscriptionStatus = "free";
        tenant.cappedAt = "";
        const name = tenantContainerName(data, tenant.id);
        const resumed = name ? await controlContainerLifecycle(name, "start").catch(() => null) : { ok: true };
        if (resumed?.ok) tenant.suspensionEnforcedAt = "";
      }
      continue;
    }

    const startKey = localDateKey(new Date(tenant.cycleStart));
    const used = tenantUsageInCycle(data, tenant.id, tenant.cycleStart, tenant.cycleEnd, tenant.cycleBaseline);
    const account = (data.customerAccounts || []).find((a) => a.tenantId === tenant.id);
    const toEmail = account?.email || account?.username || "";

    // A previous resume attempt may have happened while Docker was unavailable.
    // Keep retrying until the restart policy and start action both succeed.
    if (tenant.suspensionEnforcedAt && status !== "free_capped") {
      const name = tenantContainerName(data, tenant.id);
      const resumed = name ? await controlContainerLifecycle(name, "start").catch(() => null) : { ok: true };
      if (resumed?.ok) tenant.suspensionEnforcedAt = "";
    }

    // Hard cap: stop the container once, on the transition to capped.
    if (used >= FREE_HARD_CAP) {
      if (status !== "free_capped" && requiresShopifyBilling(tenant)) {
        if (tenant.freeGraceCycleStart !== tenant.cycleStart) {
          tenant.freeGraceCycleStart = tenant.cycleStart;
          tenant.freeGraceUntil = new Date(now.getTime() + FREE_GRACE_MS).toISOString();
          emailFreeTierGrace(toEmail, tenant, tenant.freeGraceUntil, cyclePurchaseStats(data, tenant.id, startKey, todayKey), shopifyEmailFounding(data, tenant)).catch(() => {});
        }
        if (now < new Date(tenant.freeGraceUntil) && used < FREE_GRACE_EVENT_CEILING) continue;
      }
      if (status !== "free_capped" || !tenant.suspensionEnforcedAt) {
        const name = tenantContainerName(data, tenant.id);
        const stopped = name ? await controlContainerLifecycle(name, "stop").catch(() => null) : { ok: true };
        if (!stopped?.ok) {
          console.error(`[free-tier] could not suspend ${tenant.id}; will retry next tick`);
          continue;
        }
        tenant.subscriptionStatus = "free_capped";
        tenant.cappedAt = now.toISOString();
        tenant.suspensionEnforcedAt = now.toISOString();
        emailFreeTierCapped(toEmail, tenant, cyclePurchaseStats(data, tenant.id, startKey, todayKey), shopifyEmailFounding(data, tenant)).catch(() => {});
      }
      continue;
    }

    // 12K nudge: fire once per cycle. Respect the legacy cycleNudge marker so
    // customers who already received the 12K+ nudge are not emailed again.
    if (used >= FREE_NUDGE_THRESHOLD && !tenant.nudgedAt && Number(tenant.cycleNudge || 0) < FREE_NUDGE_THRESHOLD) {
      tenant.nudgedAt = now.toISOString();
      tenant.cycleNudge = FREE_NUDGE_THRESHOLD;
      emailFreeTierNudge(toEmail, tenant, FREE_NUDGE_THRESHOLD, used, FREE_HARD_CAP, cyclePurchaseStats(data, tenant.id, startKey, todayKey), shopifyEmailFounding(data, tenant)).catch(() => {});
    }
  }
}

const RENEWAL_REMINDER_DAYS = [7, 3, 1];
// An owner grant on a Shopify store gets one heads-up this many days before it ends.
const SHOPIFY_GRANT_REMINDER_DAYS = 3;

// Evaluate manual paid plans against their paid-through date. Send T-7/T-3/T-1
// reminders, then move an unpaid tenant onto a fresh Free allowance as soon as
// the paid window ends. Legacy overdue/expired rows are migrated on the next
// sweep. Paddle/Shopify keep their provider-owned renewal behavior.
async function enforcePaidRenewals(data) {
  const now = new Date();
  const renewalActions = [];
  for (const tenant of (data.tenants || [])) {
    if (!tenant?.id) continue;
    let repairedOwnerGrant = false;
    if (tenant.resourceResizePendingAt && planResourceProfiles[tenant.plan]) {
      const name = tenantContainerName(data, tenant.id);
      if (name) renewalActions.push({
        type: "resize",
        tenantId: tenant.id,
        containerName: name,
        profile: resourceProfileForPlan(tenant.plan)
      });
      else tenant.resourceResizePendingAt = "";
    }
    // Any paid activation can race with a temporary Docker outage. Retry its
    // durable resume marker even for lifetime and provider-managed tenants.
    if (tenant.plan !== "Free" && ["active", "trial"].includes(tenant.subscriptionStatus) && tenant.suspensionEnforcedAt
      && (tenant.lifetimeAccess || ["paddle", "shopify"].includes(tenant.paymentProvider))) {
      const name = tenantContainerName(data, tenant.id);
      if (name) renewalActions.push({ type: "resume", tenantId: tenant.id, containerName: name });
      else tenant.suspensionEnforcedAt = "";
    }
    if (tenant.lifetimeAccess) {
      tenant.subscriptionStatus = "active";
      tenant.renewalDate = "";
      tenant.overdueAt = "";
      tenant.expiredAt = "";
      continue;
    }
    // Repair rows created by the former owner plan-change path, which updated
    // the plan/limits but retained an older Free, pending, or paid lifecycle.
    const changedAt = validDate(tenant.planUpdatedAt);
    const paidAt = validDate(tenant.paidAt);
    const renewalAt = validDate(tenant.renewalDate);
    const expectedRenewal = changedAt ? new Date(changedAt.getTime() + 30 * 86400000) : null;
    const incompleteOwnerGrant = tenant.plan !== "Free" && changedAt
      && !["paddle", "shopify"].includes(tenant.paymentProvider)
      && (tenant.subscriptionStatus !== "active"
        || tenant.paymentStatus !== "paid"
        || !paidAt
        || paidAt.getTime() < changedAt.getTime() - 60000
        || !renewalAt
        || renewalAt.getTime() < expectedRenewal.getTime() - 60000);
    if (incompleteOwnerGrant) {
      const name = tenantContainerName(data, tenant.id);
      tenant.subscriptionStatus = "active";
      tenant.paymentStatus = "paid";
      tenant.paymentProvider = "manual";
      tenant.paidAt = changedAt.toISOString();
      tenant.renewalDate = expectedRenewal.toISOString();
      tenant.renewalReminder = 99;
      tenant.overdueAt = "";
      tenant.expiredAt = "";
      tenant.pendingPlan = "";
      tenant.pendingAmount = 0;
      tenant.pendingBillingCycle = "";
      tenant.pendingInvoiceNo = "";
      tenant.scheduledPlan = "";
      tenant.scheduledPlanCycle = "";
      tenant.cappedAt = "";
      tenant.suspensionEnforcedAt = name ? (tenant.suspensionEnforcedAt || now.toISOString()) : "";
      tenant.resourceResizePendingAt = name ? (tenant.resourceResizePendingAt || now.toISOString()) : "";
      tenant.updatedAt = now.toISOString();
      for (const payment of (data.payments || [])) {
        if (payment.tenantId !== tenant.id || payment.status !== "pending" || payment.type === "addon_container") continue;
        payment.status = "rejected";
        payment.note = "Superseded by an owner plan change.";
        payment.confirmedBy = "owner";
        payment.confirmedAt = now.toISOString();
      }
      repairedOwnerGrant = true;
    }
    // Paddle and Shopify own renewal billing, dunning, and cancellation on
    // their side —
    // this sweep is the manual bKash/Nagad flow's overdue/expire enforcement
    // and must not touch an externally managed subscription's status.
    if (["paddle", "shopify"].includes(tenant.paymentProvider)) continue;

    // Self-heal legacy corruption from the old plan-change flow, which demoted a
    // paid plan to "pending_payment" and could stage a downgrade as a pending
    // "upgrade" (see selectCustomerPlan). A tenant that has paid for a non-Free plan
    // but sits in pending_payment is a live paid subscription mislabeled unpaid:
    // restore it to active/overdue by its renewal date so both dashboards show the
    // real state, and reclassify any pending plan that is actually a downgrade into
    // a scheduled change instead of a payment demand.
    if (tenant.plan !== "Free" && tenant.paymentStatus === "paid" && tenant.subscriptionStatus === "pending_payment") {
      const stillValid = tenant.renewalDate && !Number.isNaN(new Date(tenant.renewalDate).getTime()) && new Date(tenant.renewalDate) > now;
      tenant.subscriptionStatus = stillValid ? "active" : "overdue";
      if (tenant.pendingPlan && planResourceProfiles[tenant.pendingPlan] && planRankFor(tenant.pendingPlan) < planRankFor(tenant.plan)) {
        tenant.scheduledPlan = tenant.pendingPlan;
        tenant.scheduledPlanCycle = tenant.pendingBillingCycle || "monthly";
        tenant.pendingPlan = "";
        tenant.pendingAmount = 0;
        tenant.pendingBillingCycle = "";
        tenant.pendingInvoiceNo = "";
      }
      tenant.updatedAt = now.toISOString();
    }

    const status = tenant.subscriptionStatus;
    if (!["active", "overdue", "expired"].includes(status)) continue;
    if (tenant.plan === "Free" || !tenant.renewalDate) continue;

    const renewal = new Date(tenant.renewalDate);
    if (Number.isNaN(renewal.getTime())) continue;
    const account = (data.customerAccounts || []).find((a) => a.tenantId === tenant.id);
    const toEmail = account?.email || account?.username || "";

    // Pre-expiry reminders.
    if (now < renewal) {
      if (tenant.suspensionEnforcedAt) {
        const name = tenantContainerName(data, tenant.id);
        if (name) renewalActions.push({
          type: "resume",
          tenantId: tenant.id,
          containerName: name,
          profile: repairedOwnerGrant ? resourceProfileForPlan(tenant.plan) : null
        });
        else tenant.suspensionEnforcedAt = "";
      }
      const daysLeft = Math.ceil((renewal.getTime() - now.getTime()) / 86400000);
      // Shopify stores are never invoiced by Tagioo or shown bKash/Nagad
      // numbers: an owner grant gets one Shopify heads-up 3 days out instead.
      if (requiresShopifyBilling(tenant)) {
        if (isShopifyOwnerGrant(tenant) && daysLeft <= SHOPIFY_GRANT_REMINDER_DAYS
          && Number(tenant.renewalReminder ?? 99) > SHOPIFY_GRANT_REMINDER_DAYS) {
          tenant.renewalReminder = SHOPIFY_GRANT_REMINDER_DAYS;
          emailShopifyPlanEnding(toEmail, tenant, daysLeft, shopifyEmailFounding(data, tenant)).catch(() => {});
        }
        continue;
      }
      let toSend = null;
      for (const mark of RENEWAL_REMINDER_DAYS) {
        if (daysLeft <= mark && mark < Number(tenant.renewalReminder ?? 99)) toSend = mark;
      }
      if (toSend != null) {
        tenant.renewalReminder = toSend;
        emailRenewalReminder(toEmail, tenant, daysLeft, data).catch(() => {});
      }
      continue;
    }

    // Paid window ended without a confirmed renewal. A scheduled downgrade is
    // still staged for payment, but service immediately continues on Free.
    // A Shopify store is never invoiced by Tagioo, so nothing is staged for it.
    const shopifyBilled = requiresShopifyBilling(tenant);
    if (shopifyBilled) {
      tenant.scheduledPlan = "";
      tenant.pendingPlan = "";
      tenant.pendingBillingCycle = "";
      tenant.pendingAmount = 0;
      tenant.pendingInvoiceNo = "";
      // Back on Free with no provider: the next Shopify sync records "shopify".
      tenant.paymentProvider = "";
      tenant.shopifyOwnerGrant = null;
    } else if (tenant.scheduledPlan && tenant.scheduledPlan !== "Free" && planResourceProfiles[tenant.scheduledPlan]) {
      const cyc = billingCycleConfig[tenant.scheduledPlanCycle] ? tenant.scheduledPlanCycle : "monthly";
      tenant.pendingPlan = tenant.scheduledPlan;
      tenant.pendingBillingCycle = cyc;
      tenant.pendingAmount = computeCycleAmount(tenant.scheduledPlan, cyc);
      tenant.pendingInvoiceNo = tenant.pendingInvoiceNo || nextInvoiceNo(data, tenant.id);
    } else if (tenant.scheduledPlan === "Free") {
      tenant.pendingPlan = "";
      tenant.pendingBillingCycle = "";
      tenant.pendingAmount = 0;
      tenant.pendingInvoiceNo = "";
    }
    const previousPlan = tenant.plan;
    const profile = resourceProfileForPlan("Free");
    tenant.plan = "Free";
    tenant.requestLimit = profile.monthlyRequestLimit;
    tenant.containerLimit = profile.containerLimit;
    tenant.domainLimit = profile.domainLimit;
    tenant.extraContainers = 0;
    tenant.monthlyAmount = 0;
    tenant.resourceLimits = { ...(tenant.resourceLimits || {}), memoryMb: profile.memoryMb, cpuLimit: profile.cpuLimit };
    tenant.subscriptionStatus = "free";
    tenant.paymentStatus = "free";
    tenant.renewalDate = "";
    tenant.renewalReminder = 99;
    tenant.overdueAt = "";
    tenant.expiredAt = "";
    tenant.scheduledPlan = "";
    tenant.scheduledPlanCycle = "";
    tenant.cycleStart = now.toISOString();
    tenant.cycleEnd = new Date(now.getTime() + FREE_CYCLE_DAYS * 86400000).toISOString();
    tenant.cycleBaseline = tenantRequestBaselineNow(data, tenant.id, now);
    tenant.nudgedAt = "";
    tenant.cycleNudge = 0;
    tenant.cappedAt = "";
    const name = tenantContainerName(data, tenant.id);
    tenant.suspensionEnforcedAt = name ? (tenant.suspensionEnforcedAt || now.toISOString()) : "";
    tenant.updatedAt = now.toISOString();
    if (name) {
      renewalActions.push({ type: "fallback", tenantId: tenant.id, containerName: name, profile, toEmail, previousPlan, shopify: shopifyBilled });
    } else {
      renewalActions.push({ type: "email", tenantId: tenant.id, toEmail, previousPlan, shopify: shopifyBilled });
    }
  }
  return renewalActions;
}

// The whole tick is one read→mutate→write cycle holding data across slow awaits
// (docker lifecycle, emails via enforceFreeTierUsage/enforcePaidRenewals). Without
// the lock, a payment confirmed mid-tick gets clobbered by the tick's stale write.
async function persistDailySummary(summary) {
  return withDbLock(() => persistDailySummaryLocked(summary));
}

async function persistDailySummaryLocked(summary) {
  const loaded = await readDatabase();
  // Only a DB read failure blocks persistence. An unavailable shared-log summary must
  // NOT skip the per-tenant section below — tenants with dedicated per-container logs
  // would otherwise never get daily snapshots stored, and their event history would
  // reset after every nightly logrotate or watchdog container restart.
  if (!loaded.available) {
    return {
      available: loaded.available,
      path: databasePath,
      message: loaded.message || "Summary database is available.",
      detail: loaded.detail || "",
      daily: Object.values(loaded.data.daily || {}).sort((a, b) => b.date.localeCompare(a.date))
    };
  }

  const data = loaded.data;
  const today = localDateKey();
  if (summary.available) {
    // Same guard as storeTenantEventSnapshot: a freshly rotated log undercounts the
    // day, so never replace today's stored snapshot with a smaller one.
    const existingToday = data.daily[today];
    if (!existingToday || Number(existingToday.total || 0) <= Number(summary.count || 0)) {
      data.daily[today] = historySnapshotFromSummary(summary, today);
      data.daily[today].purchases = (summary.recentEvents || []).filter((item) => item.eventName === "Purchase").slice(0, 50);
    }
    pruneDailyHistory(data.daily);
  }

  // Persist per-tenant daily request counts so billing-period totals survive log rotation.
  // After nightly logrotate the per-container access log starts fresh; without this,
  // tail-based period summaries reset to 0. We store each tenant's count for today.
  //
  // TWO sources:
  //  1. Shared log (summary.hosts) — covers tenants whose traffic appears in the global log.
  //  2. Dedicated per-container logs — covers tenants with their own sgtm-access.log.
  //     These tenants never appear in summary.hosts so source-1 always stored 0 for them,
  //     causing requestsMonth to reset to today-only after every nightly log rotation.
  const allTenants = [...(data.tenants || []), ...(data.owner?.customers || []), ...(data.customers?.tenants || [])];
  if (!data.tenantDailyRequests) data.tenantDailyRequests = {};
  if (!data.tenantEventHistory) data.tenantEventHistory = {};

  // Source 1: shared log host counts (multi-tenant setups where one log covers all)
  if (allTenants.length && Array.isArray(summary.hosts) && summary.hosts.length) {
    const summaryHasHostInfo = (summary.recentEvents || []).some((event) => {
      const host = normalizeHost(event.host);
      return host && host !== "unknown host";
    });
    for (const tenant of allTenants) {
      if (!tenant?.id) continue;
      const tenantHostCount = sharedLogCountForTenant(summary, tenant, summaryHasHostInfo);
      if (!data.tenantDailyRequests[tenant.id]) data.tenantDailyRequests[tenant.id] = {};
      if (tenantHostCount > 0) {
        // Only overwrite if the shared log actually has data for this tenant,
        // and never lower today's stored count (rotated log undercounts the day).
        const existingCount = Number(data.tenantDailyRequests[tenant.id][today] || 0);
        data.tenantDailyRequests[tenant.id][today] = Math.max(existingCount, tenantHostCount);
        storeTenantEventSnapshot(data, tenant.id, filterRequestSummaryForTenant(summary, tenant), today);
      }
    }
  }

  // Source 2: dedicated per-container access logs.
  // Build a lightweight data shape that customerAccessLogPaths can use from the DB content.
  if (allTenants.length) {
    const dbShape = {
      customerSetup: { requests: (data.customerSetupRequests || []) },
      provisioning: data.provisioning || { requests: [] }
    };
    await Promise.all(allTenants.map(async (tenant) => {
      if (!tenant?.id) return;
      const paths = customerAccessLogPaths(dbShape, tenant.id);
      if (!paths.length) return;
      const todaySummary = await summarizeRequestsTodayForPaths(paths).catch(() => null);
      const liveCount = todaySummary?.available ? Number(todaySummary.count || 0) : 0;
      if (liveCount > 0) {
        if (!data.tenantDailyRequests[tenant.id]) data.tenantDailyRequests[tenant.id] = {};
        // Take the max: dedicated log count wins over the shared-log count (which would be 0)
        const existing = Number(data.tenantDailyRequests[tenant.id][today] || 0);
        data.tenantDailyRequests[tenant.id][today] = Math.max(existing, liveCount);
        storeTenantEventSnapshot(data, tenant.id, todaySummary, today);
      }
    }));
  }

  // Prune entries older than 35 days (billing period is 30 days + 5-day buffer)
  if (Object.keys(data.tenantDailyRequests).length) {
    const cutoffDate = localDateKey(addDays(new Date(), -35));
    for (const tenantId of Object.keys(data.tenantDailyRequests)) {
      for (const dateKey of Object.keys(data.tenantDailyRequests[tenantId])) {
        if (dateKey < cutoffDate) delete data.tenantDailyRequests[tenantId][dateKey];
      }
    }
  }
  pruneTenantEventHistory(data.tenantEventHistory, 30);

  // Repair/expire paid rows before Free enforcement so a legacy owner-granted
  // paid plan cannot be capped as Free during the same tick.
  const renewalActions = await enforcePaidRenewals(data).catch((e) => {
    console.error("[renewal] enforcement error:", e.message);
    return [];
  });
  await enforceFreeTierUsage(data).catch((e) => console.error("[free-tier] enforcement error:", e.message));

  try {
    await writeDatabase(data);
    let lifecycleStateChanged = false;
    for (const action of renewalActions) {
      let resumed = null;
      if (action.containerName && action.type !== "resize") {
        resumed = await controlContainerLifecycle(action.containerName, "start").catch(() => null);
        if (resumed?.ok) {
          const tenant = (data.tenants || []).find((item) => item.id === action.tenantId);
          if (tenant?.suspensionEnforcedAt) {
            tenant.suspensionEnforcedAt = "";
            lifecycleStateChanged = true;
          }
        }
      }
      if (action.profile) {
        const resized = await resizeContainer(action.containerName, { memoryMb: action.profile.memoryMb, cpuLimit: action.profile.cpuLimit }).catch(() => null);
        if (resized?.ok) {
          const tenant = (data.tenants || []).find((item) => item.id === action.tenantId);
          if (tenant?.resourceResizePendingAt) {
            tenant.resourceResizePendingAt = "";
            lifecycleStateChanged = true;
          }
        }
      }
      if (action.type === "fallback" || action.type === "email") {
        const tenant = (data.tenants || []).find((item) => item.id === action.tenantId);
        if (action.shopify) emailShopifyPlanEnded(action.toEmail, tenant, action.previousPlan, shopifyEmailFounding(data, tenant)).catch(() => {});
        else emailRenewalMovedToFree(action.toEmail, tenant, action.previousPlan).catch(() => {});
      }
    }
    if (lifecycleStateChanged) await writeDatabase(data);
    return {
      available: true,
      path: databasePath,
      retentionDays: config.historyRetentionDays,
      tenantDailyRequests: data.tenantDailyRequests || {},
      tenantEventHistory: data.tenantEventHistory || {},
      daily: Object.values(data.daily).sort((a, b) => b.date.localeCompare(a.date))
    };
  } catch (error) {
    return {
      available: false,
      path: databasePath,
      message: "Summary database could not be written.",
      detail: error.message,
      tenantDailyRequests: data.tenantDailyRequests || {},
      tenantEventHistory: data.tenantEventHistory || {},
      daily: Object.values(data.daily).sort((a, b) => b.date.localeCompare(a.date))
    };
  }
}

// Read-only history for the dashboard hot path: returns stored daily snapshots
// and per-tenant counts WITHOUT the expensive persistence work (per-tenant log
// scans, free-tier/renewal enforcement, and the full DB write). Persistence is
// done on a background timer instead (runPersistenceCycle), so dashboard loads
// only read.
async function getHistorySummary() {
  const loaded = await readDatabaseCached();
  const data = loaded.data;
  return {
    available: loaded.available,
    path: databasePath,
    retentionDays: config.historyRetentionDays,
    tenantDailyRequests: data.tenantDailyRequests || {},
    tenantEventHistory: data.tenantEventHistory || {},
    daily: Object.values(data.daily || {}).sort((a, b) => b.date.localeCompare(a.date))
  };
}

// Background persistence: compute today's shared-log summary and fold it into
// stored history (daily snapshots + per-tenant counts), then run usage/renewal
// enforcement and write once. Runs on a timer, decoupled from dashboard reads.
let persistenceCycleRunning = false;
async function runPersistenceCycle() {
  if (persistenceCycleRunning) return;
  persistenceCycleRunning = true;
  try {
    const summary = await summarizeRequestsToday(config.accessLog);
    await persistDailySummary(summary);
  } catch (error) {
    console.error("[persistence] cycle error:", error.message);
  } finally {
    persistenceCycleRunning = false;
  }
}

async function summarizeRequestsTodayUncached(pathname, lineLimit = config.summaryTailLines) {
  const token = nginxDateToken();
  const emptyPurchases = {
    rawCount: 0,
    uniqueCount: 0,
    duplicateCount: 0,
    keyedCount: 0,
    estimatedKeyCount: 0,
    missingKeyCount: 0,
    uniqueRevenue: 0,
    rawRevenue: 0,
    averageOrderValue: 0,
    currency: ""
  };
  const tail = await command("tail", ["-n", String(lineLimit), pathname], {
    timeout: DASHBOARD_COMMAND_TIMEOUT_MS,
    maxBuffer: Math.max(5 * 1024 * 1024, lineLimit * 1024)
  });
  if (!tail.ok) {
    return {
      available: false,
      count: 0,
      errors: 0,
      totalLines: 0,
      noise: 0,
      botNoise: 0,
      token,
      path: pathname,
      message: "Request count could not be calculated.",
      detail: tail.stderr || tail.error,
      events: [],
      clients: [],
      hosts: [],
      hourly: [],
      noiseReasons: [],
      recentEvents: [],
      purchaseEvents: [],
      purchases: emptyPurchases,
      eventLogLimit: config.eventLogLimit,
      summaryTailLines: lineLimit
    };
  }

  return aggregateTrackingLines(splitLines(tail.stdout), { token, dayKey: localDateKey(), path: pathname, lineLimit });
}

// Shared aggregation over raw access-log lines. Used by both the live tail path and
// the SQLite event store, so dashboard numbers are identical regardless of source.
// `dayKey` (Asia/Dhaka "YYYY-MM-DD") filters lines to a single Dhaka calendar day
// using each line's own offset; pass an empty dayKey when the lines are already
// scoped to one day. `token` is retained only for the response/cache metadata.
function aggregateTrackingLines(lines, { token = "", dayKey = "", path: pathname = "", lineLimit = config.summaryTailLines } = {}) {
  let count = 0;
  let errors = 0;
  let totalLines = 0;
  let noise = 0;
  let botNoise = 0;
  let rawPurchaseRevenue = 0;
  let purchaseMissingKeys = 0;
  const events = new Map();
  const clients = new Map();
  const hosts = new Map();
  const noiseReasons = new Map();
  const purchaseKeys = new Set();
  const purchaseOrders = new Map();
  const estimatedPurchases = [];
  const eventDedupe = { exact: new Set(), estimated: new Map() };
  const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, total: 0, errors: 0, purchases: 0, pageView: 0, viewItem: 0, addToCart: 0, beginCheckout: 0 }));
  const recentEvents = [];
  const purchaseEvents = [];

  for (const line of lines) {
    if (dayKey) {
      // Keep only lines whose Dhaka calendar day matches today. Unparseable
      // timestamps fall through (kept) rather than being silently dropped.
      const lineKey = nginxLineDhakaKey(line);
      if (lineKey && lineKey !== dayKey) continue;
    }
    totalLines += 1;
    const parsed = parseTrackingAccessLine(line);
    if (!parsed) {
      const generic = parseAccessLine(line);
      const reason = classifyNoise(line, generic);
      noise += 1;
      if (reason.includes("scan") || reason === "Crawler") botNoise += 1;
      const current = noiseReasons.get(reason) || { count: 0 };
      current.count += 1;
      noiseReasons.set(reason, current);
      continue;
    }

    const trackingNoise = classifyTrackingNoise(parsed);
    if (trackingNoise) {
      noise += 1;
      if (trackingNoise.includes("bot")) botNoise += 1;
      const current = noiseReasons.get(trackingNoise) || { count: 0 };
      current.count += 1;
      noiseReasons.set(trackingNoise, current);
      continue;
    }

    count += 1;
    if (Number(parsed.status) >= 400) errors += 1;
    if (parsed.date) {
      const bucket = hourly[dhakaShifted(parsed.date).getUTCHours()];
      bucket.total += 1;
      if (Number(parsed.status) >= 400) bucket.errors += 1;
      if (parsed.eventName === "Purchase") bucket.purchases += 1;
      else if (parsed.eventName === "PageView") bucket.pageView += 1;
      else if (parsed.eventName === "ViewItem") bucket.viewItem += 1;
      else if (parsed.eventName === "AddToCart") bucket.addToCart += 1;
      else if (parsed.eventName === "BeginCheckout") bucket.beginCheckout += 1;
    }

    if (parsed.eventName === "Purchase") {
      purchaseEvents.push(serializeEventRow(parsed));
      const key = purchaseTransactionIdentity(parsed);
      const amount = parseMoney(parsed.value);
      const currency = String(parsed.currency || "").trim().toUpperCase();
      if (amount !== null) rawPurchaseRevenue += amount;
      if (key) {
        purchaseKeys.add(key);
        if (!purchaseOrders.has(key)) purchaseOrders.set(key, { amount, currency });
      } else if (parsed.date) {
        estimatedPurchases.push(parsed);
      } else {
        purchaseMissingKeys += 1;
        purchaseOrders.set(`missing:${purchaseMissingKeys}`, { amount, currency });
      }
    }

    const uniqueBusinessEvent = isTrackedBusinessEvent(parsed.eventName)
      ? markUniqueEvent(parsed, eventDedupe)
      : true;
    const event = events.get(parsed.eventName) || { count: 0, rawCount: 0, duplicateCount: 0, errors: 0, lastSeen: null };
    event.rawCount += 1;
    if (uniqueBusinessEvent) event.count += 1;
    event.duplicateCount = Math.max(0, event.rawCount - event.count);
    if (Number(parsed.status) >= 400) event.errors += 1;
    if (parsed.date && (!event.lastSeen || parsed.date > event.lastSeen)) event.lastSeen = parsed.date;
    events.set(parsed.eventName, event);

    const client = clients.get(parsed.client) || { count: 0, errors: 0, lastSeen: null };
    client.count += 1;
    if (Number(parsed.status) >= 400) client.errors += 1;
    if (parsed.date && (!client.lastSeen || parsed.date > client.lastSeen)) client.lastSeen = parsed.date;
    clients.set(parsed.client, client);

    const hostName = parsed.host || "Unknown host";
    const host = hosts.get(hostName) || { count: 0, errors: 0, lastSeen: null };
    host.count += 1;
    if (Number(parsed.status) >= 400) host.errors += 1;
    if (parsed.date && (!host.lastSeen || parsed.date > host.lastSeen)) host.lastSeen = parsed.date;
    hosts.set(hostName, host);

    recentEvents.push(serializeEventRow(parsed));
    if (recentEvents.length > config.eventLogLimit) recentEvents.shift();
  }

  const purchaseEvent = events.get("Purchase");
  const estimatedGroups = estimatedPurchaseGroups(estimatedPurchases);
  for (const [index, group] of estimatedGroups.entries()) {
    purchaseOrders.set(`estimated:${index}:${group.signature}:${group.firstSeen}`, {
      amount: group.amount,
      currency: group.currency
    });
  }
  const purchaseCurrencies = new Set([...purchaseOrders.values()].map((item) => item.currency).filter(Boolean));
  const revenueCurrency = purchaseCurrencies.size === 1 ? [...purchaseCurrencies][0] : "";
  const uniquePurchaseRevenue = [...purchaseOrders.values()].reduce((total, item) => (
    item.amount === null ? total : total + item.amount
  ), 0);
  const uniquePurchaseCount = purchaseOrders.size;
  const rawPurchaseCount = Number(purchaseEvent?.rawCount || purchaseEvent?.count || 0);
  const duplicatePurchaseCount = Math.max(0, rawPurchaseCount - uniquePurchaseCount);
  const averageOrderValue = uniquePurchaseCount ? uniquePurchaseRevenue / uniquePurchaseCount : 0;
  const purchases = {
    rawCount: rawPurchaseCount,
    uniqueCount: uniquePurchaseCount,
    duplicateCount: duplicatePurchaseCount,
    keyedCount: purchaseKeys.size,
    estimatedKeyCount: estimatedGroups.length,
    missingKeyCount: purchaseMissingKeys,
    uniqueRevenue: uniquePurchaseRevenue,
    rawRevenue: rawPurchaseRevenue,
    averageOrderValue,
    currency: revenueCurrency
  };
  if (purchaseEvent) {
    Object.assign(purchaseEvent, {
      uniqueCount: uniquePurchaseCount,
      rawCount: rawPurchaseCount,
      duplicateCount: duplicatePurchaseCount,
      keyedCount: purchaseKeys.size,
      estimatedKeyCount: estimatedGroups.length,
      missingKeyCount: purchaseMissingKeys,
      uniqueRevenue: uniquePurchaseRevenue,
      rawRevenue: rawPurchaseRevenue,
      averageOrderValue,
      currency: revenueCurrency
    });
    events.set("Purchase", purchaseEvent);
  }

  return {
    available: true,
    count,
    errors,
    totalLines,
    noise,
    botNoise,
    token,
    path: pathname,
    filter: "tracking-only",
    trackingPaths: config.trackingPaths,
    sampledLines: lines.length,
    summaryTailLines: lineLimit,
    events: serializeSummaryMap(events),
    clients: serializeSummaryMap(clients),
    hosts: serializeSummaryMap(hosts),
    purchases,
    hourly,
    noiseReasons: serializeSummaryMap(noiseReasons),
    recentEvents: recentEvents.reverse(),
    purchaseEvents: purchaseEvents.reverse(),
    eventLogLimit: config.eventLogLimit
  };
}

async function summarizeRequestsToday(pathname, { lineLimit = config.summaryTailLines, ttl = SUMMARY_CACHE_TTL_MS } = {}) {
  const key = `today:${pathname}:${lineLimit}:${config.eventLogLimit}:${nginxDateToken()}`;
  return cachedSummary(key, () => summarizeRequestsTodayUncached(pathname, lineLimit), { ttl });
}

async function summarizeRequestsForPeriodUncached(pathname, period, lineLimit = config.summaryTailLines) {
  const tail = await command("tail", ["-n", String(lineLimit), pathname], {
    timeout: DASHBOARD_COMMAND_TIMEOUT_MS,
    maxBuffer: Math.max(5 * 1024 * 1024, lineLimit * 1024)
  });
  if (!tail.ok) {
    return {
      available: false,
      count: 0,
      path: pathname,
      message: "Billing-period request count could not be calculated.",
      detail: tail.stderr || tail.error,
      sampledLines: 0
    };
  }

  let count = 0;
  let sampledLines = 0;
  for (const line of splitLines(tail.stdout)) {
    sampledLines += 1;
    const parsed = parseTrackingAccessLine(line);
    if (!parsed || !parsed.date) continue;
    if (parsed.date < period.start || parsed.date > period.end) continue;
    if (classifyTrackingNoise(parsed)) continue;
    count += 1;
  }

  return {
    available: true,
    count,
    path: pathname,
    period: {
      start: period.start.toISOString(),
      end: period.end.toISOString(),
      label: period.label
    },
    sampledLines
  };
}

async function summarizeRequestsForPeriod(pathname, period, { lineLimit = config.summaryTailLines, ttl = SUMMARY_CACHE_TTL_MS } = {}) {
  const key = [
    "period",
    pathname,
    lineLimit,
    period.start.toISOString(),
    period.end.toISOString()
  ].join(":");
  return cachedSummary(key, () => summarizeRequestsForPeriodUncached(pathname, period, lineLimit), { ttl });
}

function mergeSummaryRows(summaries, key) {
  const rows = new Map();
  for (const summary of summaries) {
    for (const row of summary[key] || []) {
      const name = row.name || "Other";
      const current = rows.get(name) || { name, lastSeen: null };
      for (const [field, value] of Object.entries(row)) {
        if (field === "name" || field === "lastSeen") continue;
        if (typeof value === "number") current[field] = Number(current[field] || 0) + value;
        else if (current[field] === undefined) current[field] = value;
      }
      if (row.lastSeen && (!current.lastSeen || new Date(row.lastSeen) > new Date(current.lastSeen))) {
        current.lastSeen = row.lastSeen;
      }
      rows.set(name, current);
    }
  }
  return [...rows.values()].sort((a, b) => Number(b.count || 0) - Number(a.count || 0));
}

function mergePurchaseSummaries(summaries) {
  const purchaseRows = summaries.map((summary) => summary.purchases || {});
  const currencies = new Set(purchaseRows.map((row) => row.currency).filter(Boolean));
  const uniqueCount = purchaseRows.reduce((total, row) => total + Number(row.uniqueCount || 0), 0);
  const uniqueRevenue = purchaseRows.reduce((total, row) => total + Number(row.uniqueRevenue || 0), 0);
  return {
    rawCount: purchaseRows.reduce((total, row) => total + Number(row.rawCount || 0), 0),
    uniqueCount,
    duplicateCount: purchaseRows.reduce((total, row) => total + Number(row.duplicateCount || 0), 0),
    keyedCount: purchaseRows.reduce((total, row) => total + Number(row.keyedCount || 0), 0),
    estimatedKeyCount: purchaseRows.reduce((total, row) => total + Number(row.estimatedKeyCount || 0), 0),
    missingKeyCount: purchaseRows.reduce((total, row) => total + Number(row.missingKeyCount || 0), 0),
    uniqueRevenue,
    rawRevenue: purchaseRows.reduce((total, row) => total + Number(row.rawRevenue || 0), 0),
    averageOrderValue: uniqueCount ? uniqueRevenue / uniqueCount : 0,
    currency: currencies.size === 1 ? [...currencies][0] : ""
  };
}

async function summarizeRequestsTodayForPaths(paths, options = {}) {
  const uniquePaths = [...new Set((paths || []).filter(Boolean))];
  if (!uniquePaths.length) return unavailable("No container access log is available yet.", "Create a live container first.");
  const summaries = await Promise.all(uniquePaths.map((pathname) => summarizeRequestsToday(pathname, options)));
  const readable = summaries.filter((summary) => summary.available);
  if (!readable.length) {
    return {
      ...summaries[0],
      path: uniquePaths.join(", "),
      message: "Container request count could not be calculated.",
      detail: summaries.map((summary) => `${summary.path}: ${summary.detail || summary.message}`).join(" | ")
    };
  }
  const recentEvents = readable
    .flatMap((summary) => summary.recentEvents || [])
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
    .slice(0, config.eventLogLimit);
  const purchaseEvents = readable
    .flatMap((summary) => summary.purchaseEvents || (summary.recentEvents || []).filter((event) => event.eventName === "Purchase"))
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
    .slice(0, 2000);
  return {
    ...readable[0],
    path: uniquePaths.join(", "),
    count: readable.reduce((total, summary) => total + Number(summary.count || 0), 0),
    errors: readable.reduce((total, summary) => total + Number(summary.errors || 0), 0),
    totalLines: readable.reduce((total, summary) => total + Number(summary.totalLines || 0), 0),
    noise: readable.reduce((total, summary) => total + Number(summary.noise || 0), 0),
    botNoise: readable.reduce((total, summary) => total + Number(summary.botNoise || 0), 0),
    sampledLines: readable.reduce((total, summary) => total + Number(summary.sampledLines || 0), 0),
    events: mergeSummaryRows(readable, "events"),
    clients: mergeSummaryRows(readable, "clients"),
    hosts: mergeSummaryRows(readable, "hosts"),
    noiseReasons: mergeSummaryRows(readable, "noiseReasons"),
    purchases: mergePurchaseSummaries(readable),
    recentEvents,
    purchaseEvents,
    message: "Customer container request summary loaded."
  };
}

async function summarizeRequestsForPeriodForPaths(paths, period, options = {}) {
  const uniquePaths = [...new Set((paths || []).filter(Boolean))];
  if (!uniquePaths.length) {
    return unavailable("No container access log is available yet.", "Create a live container first.");
  }

  const summaries = await Promise.all(uniquePaths.map((pathname) => summarizeRequestsForPeriod(pathname, period, options)));
  const readable = summaries.filter((summary) => summary.available);
  if (!readable.length) {
    return {
      ...summaries[0],
      path: uniquePaths.join(", "),
      message: "Billing-period request count could not be calculated.",
      detail: summaries.map((summary) => `${summary.path}: ${summary.detail || summary.message}`).join(" | ")
    };
  }

  return {
    available: true,
    count: readable.reduce((total, summary) => total + Number(summary.count || 0), 0),
    path: uniquePaths.join(", "),
    period: {
      start: period.start.toISOString(),
      end: period.end.toISOString(),
      label: period.label
    },
    sampledLines: readable.reduce((total, summary) => total + Number(summary.sampledLines || 0), 0)
  };
}

function parseOpenSslDate(value) {
  const raw = value.replace("notAfter=", "").trim();
  const expiresAt = new Date(raw);
  if (Number.isNaN(expiresAt.getTime())) return null;

  const now = new Date();
  const daysRemaining = Math.ceil((expiresAt.getTime() - now.getTime()) / 86400000);
  return {
    expiresAt: expiresAt.toISOString(),
    daysRemaining,
    status: daysRemaining <= 7 ? "critical" : daysRemaining <= 30 ? "warning" : "healthy"
  };
}

async function getSslFromCertFile(pathname) {
  const result = await command("openssl", ["x509", "-enddate", "-noout", "-in", pathname], {
    timeout: DASHBOARD_COMMAND_TIMEOUT_MS
  });
  if (!result.ok) {
    return unavailable("SSL certificate file could not be inspected.", result.stderr || result.error);
  }

  const parsed = parseOpenSslDate(result.stdout);
  return parsed
    ? { available: true, source: pathname, ...parsed }
    : unavailable("SSL expiry date could not be parsed.", result.stdout);
}

async function getSslFromDomain(domain, port) {
  const sClient = await command("openssl", [
    "s_client",
    "-servername",
    domain,
    "-connect",
    `${domain}:${port}`,
    "-showcerts"
  ], { timeout: SSL_NETWORK_TIMEOUT_MS });

  if (!sClient.ok && !sClient.stdout) {
    return unavailable("SSL domain could not be reached.", sClient.stderr || sClient.error);
  }

  const x509 = await runWithInput("openssl", ["x509", "-enddate", "-noout"], sClient.stdout, DASHBOARD_COMMAND_TIMEOUT_MS);
  if (!x509.ok) {
    return unavailable("SSL expiry date could not be inspected.", x509.stderr || x509.error);
  }

  const parsed = parseOpenSslDate(x509.stdout);
  return parsed
    ? { available: true, source: `${domain}:${port}`, ...parsed }
    : unavailable("SSL expiry date could not be parsed.", x509.stdout);
}

async function getSslSummaryUncached() {
  if (config.sslCertPath) return getSslFromCertFile(config.sslCertPath);
  if (config.sslDomain) return getSslFromDomain(config.sslDomain, config.sslPort);
  return unavailable("Set SSL_CERT_PATH or SSL_DOMAIN to enable SSL expiry checks.");
}

// Certificate expiry moves once a day at most, but the domain probe is an
// `openssl s_client` network round-trip (up to SSL_NETWORK_TIMEOUT_MS). Cache it
// for 30 min (stale copy served while refreshing) so it never gates a build.
const SSL_SUMMARY_TTL_MS = 30 * 60 * 1000;
async function getSslSummary() {
  return cachedSummary(`ssl:${config.sslCertPath}:${config.sslDomain}:${config.sslPort}`, getSslSummaryUncached, { ttl: SSL_SUMMARY_TTL_MS });
}

function buildDeploymentChecks({ docker, requestSummary, accessLog, errorLog, ssl, database }) {
  return [
    {
      label: "Panel bind",
      value: config.host === "127.0.0.1" ? `${config.host}:${config.port}` : `Public bind ${config.host}:${config.port}`,
      status: config.host === "127.0.0.1" ? "healthy" : "warning"
    },
    {
      label: "Authentication",
      value: config.authEnabled && config.authPassword ? "Enabled" : "Missing",
      status: config.authEnabled && config.authPassword ? "healthy" : "error"
    },
    {
      label: "Dedicated SGTM logs",
      value: config.usingDedicatedLogs ? "Enabled" : "Use SGTM_ACCESS_LOG",
      status: config.usingDedicatedLogs ? "healthy" : "warning"
    },
    {
      label: "Access log",
      value: accessLog.available ? "Readable" : "Unreadable",
      status: accessLog.available ? "healthy" : "error"
    },
    {
      label: "Error log",
      value: errorLog.available ? "Readable" : "Unreadable",
      status: errorLog.available ? "healthy" : "error"
    },
    {
      label: "Docker socket",
      value: docker.available ? "Available" : "Unavailable",
      status: docker.available ? "healthy" : "warning"
    },
    {
      label: "SSL",
      value: ssl.available ? `${ssl.daysRemaining} days remaining` : "Not configured",
      status: ssl.available ? ssl.status : "warning"
    },
    {
      label: "Tracking traffic",
      value: requestSummary.available ? `${requestSummary.count.toLocaleString()} requests today` : "Unavailable",
      status: requestSummary.available && requestSummary.count > 0 ? "healthy" : "warning"
    },
    {
      label: "Summary database",
      value: database.available ? "Persisting history" : "Write failed",
      status: database.available ? "healthy" : "error"
    },
    {
      label: "Host field",
      value: requestSummary.hosts?.some((host) => host.name !== "Unknown host") ? "Detected" : "Missing from logs",
      status: !requestSummary.count || requestSummary.hosts?.some((host) => host.name !== "Unknown host") ? "healthy" : "warning"
    }
  ];
}

function publicRuntimeConfig() {
  return {
    serviceName: config.serviceName,
    publicBaseUrl: config.publicBaseUrl,
    tenantId: config.tenantId,
    tenantName: config.tenantName,
    tenantDomain: config.tenantDomain,
    billingPlan: config.billingPlan,
    subscriptionStatus: config.subscriptionStatus,
    paymentStatus: config.paymentStatus,
    renewalDate: config.renewalDate,
    monthlyAmount: config.monthlyAmount,
    monthlyRequestLimit: config.monthlyRequestLimit,
    monthlyContainerLimit: config.monthlyContainerLimit,
    customerSupportEmail: config.customerSupportEmail,
    cpanelBridgeEnabled: config.cpanelBridgeEnabled,
    host: config.host,
    port: config.port,
    accessLog: config.accessLog,
    errorLog: config.errorLog,
    usingDedicatedLogs: config.usingDedicatedLogs,
    logTailLines: config.logTailLines,
    summaryTailLines: config.summaryTailLines,
    customerSummaryTailLines: config.customerSummaryTailLines,
    eventLogLimit: config.eventLogLimit,
    dataDir: config.dataDir,
    historyRetentionDays: config.historyRetentionDays,
    provisionPortStart: config.provisionPortStart,
    provisionPortEnd: config.provisionPortEnd,
    provisionDnsTarget: config.provisionDnsTarget,
    provisionOutputDir: config.provisionOutputDir,
    maxProvisioningRecords: config.maxProvisioningRecords,
    maxCustomerSetupRecords: config.maxCustomerSetupRecords,
    localWorkerId: config.localWorkerId,
    localWorkerName: config.localWorkerName,
    localWorkerRegion: config.localWorkerRegion,
    localWorkerMaxContainers: config.localWorkerMaxContainers,
    defaultContainerMemoryMb: config.defaultContainerMemoryMb,
    defaultContainerCpuLimit: config.defaultContainerCpuLimit,
    autoLaunchEnabled: config.autoLaunchEnabled,
    autoLaunchRequireDns: config.autoLaunchRequireDns,
    autoLaunchCertbot: config.autoLaunchCertbot,
    autoLaunchCertbotEmail: config.autoLaunchCertbotEmail,
    autoLaunchUseSudo: config.autoLaunchUseSudo,
    nginxSitesAvailableDir: config.nginxSitesAvailableDir,
    nginxSitesEnabledDir: config.nginxSitesEnabledDir,
    nginxLogFormat: config.nginxLogFormat,
    trackingPaths: config.trackingPaths,
    trackingHosts: config.trackingHosts,
    orderWebhookEnabled: Boolean(config.orderWebhookSecret),
    alertWebhookEnabled: Boolean(config.alertWebhookUrl),
    sslDomain: config.sslDomain,
    sslPort: config.sslPort
  };
}

async function getSystemMetrics() {
  try {
    const [loadavgRaw, meminfoRaw, uptimeRaw, dfResult] = await Promise.all([
      readFile("/proc/loadavg", "utf8").catch(() => null),
      readFile("/proc/meminfo", "utf8").catch(() => null),
      readFile("/proc/uptime", "utf8").catch(() => null),
      command("df", ["-BM", "/"], { timeout: 2000, maxBuffer: 16384 }).catch(() => null)
    ]);

    const load1 = loadavgRaw ? parseFloat(loadavgRaw.split(" ")[0]) : null;
    const load5 = loadavgRaw ? parseFloat(loadavgRaw.split(" ")[1]) : null;

    let memTotalMb = null, memAvailableMb = null;
    if (meminfoRaw) {
      const totalMatch = meminfoRaw.match(/MemTotal:\s+(\d+)/);
      const availableMatch = meminfoRaw.match(/MemAvailable:\s+(\d+)/);
      if (totalMatch) memTotalMb = Math.round(Number(totalMatch[1]) / 1024);
      if (availableMatch) memAvailableMb = Math.round(Number(availableMatch[1]) / 1024);
    }
    const memUsedMb = memTotalMb && memAvailableMb !== null ? memTotalMb - memAvailableMb : null;
    const memPercent = memTotalMb && memUsedMb !== null ? Math.round((memUsedMb / memTotalMb) * 100) : null;

    const uptimeSeconds = uptimeRaw ? parseFloat(uptimeRaw.split(" ")[0]) : null;
    let uptimeLabel = null;
    if (uptimeSeconds !== null) {
      const days = Math.floor(uptimeSeconds / 86400);
      const hours = Math.floor((uptimeSeconds % 86400) / 3600);
      uptimeLabel = days ? `${days}d ${hours}h` : `${hours}h`;
    }

    let diskTotalMb = null, diskUsedMb = null, diskPercent = null;
    if (dfResult?.ok) {
      const lines = dfResult.stdout.trim().split("\n");
      if (lines[1]) {
        const parts = lines[1].trim().split(/\s+/);
        diskTotalMb = parts[1] ? parseInt(parts[1], 10) : null;
        diskUsedMb = parts[2] ? parseInt(parts[2], 10) : null;
        diskPercent = parts[4] ? parseInt(parts[4], 10) : null;
      }
    }

    return { available: true, load1, load5, memTotalMb, memUsedMb, memAvailableMb, memPercent, diskTotalMb, diskUsedMb, diskPercent, uptimeLabel };
  } catch {
    return { available: false };
  }
}

// Cheap readability probe for the owner build. The old build tailed both Nginx
// logs on every rebuild only to feed the owner Event Logs view (now removed);
// the remaining consumers (Deployment checks) only need "is it readable".
async function logFileStatus(pathname) {
  try {
    await access(pathname, fsConstants.R_OK);
    return { available: true, path: pathname, message: "Log file readable.", lines: [] };
  } catch (error) {
    return { available: false, path: pathname, message: "Log file could not be read.", detail: error.message, lines: [] };
  }
}

async function getDashboardData() {
  const __t0 = Date.now();
  const __stage = {};
  let __mark = __t0;
  const __lap = (name) => { __stage[name] = Date.now() - __mark; __mark = Date.now(); };
  // Owner build only. Docker stats and SSL are served from their own background
  // caches; Docker logs / raw log tails / retained event lists fed only the
  // removed owner Event Logs view and are no longer collected here.
  const [docker, requestSummary, accessLog, errorLog, ssl, system] = await Promise.all([
    getDockerSummary(),
    summarizeRequestsToday(config.accessLog),
    logFileStatus(config.accessLog),
    logFileStatus(config.errorLog),
    getSslSummary(),
    getSystemMetrics()
  ]);
  __lap("io");

  // Run independent DB-backed collectors in parallel. All of them share one
  // cached history.json parse (readDatabaseCached).
  const [history, provisioning, workers, orders, customerAccounts, customerSetup] = await Promise.all([
    getHistorySummary(),
    getProvisioningSummary(),
    getWorkerSummary(),
    getOrderSummary(),
    getCustomerAccountsSummary(),
    getCustomerSetupSummary()
  ]);
  __lap("db");
  const customers = await getCustomerCatalog({ docker, ssl, orders });
  const usage = getUsageSummary({ requestSummary, history });
  const tenantUsage = tenantBillingUsageMap({ customerSetup, provisioning, tenantDailyRequests: history.tenantDailyRequests || {} }, customers.tenants || []);
  __lap("catalog");
  const reconciliation = getReconciliationSummary({ requestSummary, orders });
  const integrations = getIntegrationSummary({ orders, requestSummary });
  const setupWizard = getSetupWizard({ customers, provisioning, integrations, ssl, requestSummary });
  const owner = buildOwnerDashboard({ customers, docker, ssl, orders, requestSummary, usage, reconciliation, customerSetup, provisioning, workers, tenantUsage, customerAccounts });
  attachContainerOwnership(docker, owner.customers || []);
  const alerts = buildServerAlerts({ docker, requestCount: requestSummary, accessLog, errorLog, ssl });
  const deploymentChecks = buildDeploymentChecks({ docker, requestSummary, accessLog, errorLog, ssl, database: history });
  __lap("assemble");
  const __total = Date.now() - __t0;
  if (__total > 2000) {
    console.warn(`[dashboard] owner build ${__total}ms — stages(ms): io=${__stage.io} db=${__stage.db} catalog=${__stage.catalog} assemble=${__stage.assemble}`);
  }
  void sendAlertHooks(alerts);

  // Aggregates only: the per-request event lists were for the owner Event Logs
  // view. Analytics reads events/clients/hourly, which stay.
  const todayEvents = { ...requestSummary, recentEvents: [], purchaseEvents: [] };
  const { tenants: _catalogTenants, ...customersMeta } = customers;
  return {
    generatedAt: new Date().toISOString(),
    readOnly: true,
    timing: { buildMs: __total, stages: __stage },
    docker,
    nginx: {
      requestCountToday: todayEvents,
      todayEvents,
      retainedEvents: { available: false, recentEvents: [], purchaseEvents: [] },
      accessLog,
      errorLog
    },
    dockerLogs: unavailable("Docker logs are not part of the owner dashboard."),
    alerts,
    deploymentChecks,
    history: {
      available: history.available,
      path: history.path,
      retentionDays: history.retentionDays,
      daily: (history.daily || []).map(({ recentEvents, purchaseEvents, ...day }) => day)
    },
    orders,
    // owner.customers is the enriched superset of the catalog rows; sending the
    // catalog tenants too doubled the largest part of the payload.
    customers: customersMeta,
    customerAccounts,
    customerSetup,
    owner,
    usage,
    reconciliation,
    integrations,
    setupWizard,
    provisioning,
    workers,
    ssl,
    system,
    config: publicRuntimeConfig()
  };
}

function publicCustomerConfig(data) {
  return {
    serviceName: data.config.serviceName,
    publicBaseUrl: data.config.publicBaseUrl,
    tenantId: data.config.tenantId,
    tenantName: data.config.tenantName,
    tenantDomain: data.config.tenantDomain,
    billingPlan: data.config.billingPlan,
    subscriptionStatus: data.config.subscriptionStatus,
    paymentStatus: data.config.paymentStatus,
    renewalDate: data.config.renewalDate,
    monthlyAmount: data.config.monthlyAmount,
    monthlyRequestLimit: data.config.monthlyRequestLimit,
    monthlyContainerLimit: data.config.monthlyContainerLimit,
    customerSupportEmail: data.config.customerSupportEmail,
    cpanelBridgeEnabled: data.config.cpanelBridgeEnabled,
    provisionDnsTarget: data.config.provisionDnsTarget,
    trackingPaths: data.config.trackingPaths,
    trackingHosts: data.config.trackingHosts,
    orderWebhookEnabled: data.config.orderWebhookEnabled,
    sslDomain: data.config.sslDomain,
    sslPort: data.config.sslPort
  };
}

function customerDockerPlaceholder() {
  return {
    available: true,
    message: "Customer infrastructure status is loaded from your live containers.",
    detail: "",
    containers: [],
    totals: {
      running: 0,
      stopped: 0,
      unhealthy: 0,
      total: 0
    }
  };
}

function emptyCustomerRequestSummary() {
  return {
    available: true,
    count: 0,
    errors: 0,
    totalLines: 0,
    noise: 0,
    botNoise: 0,
    path: "",
    filter: "tracking-only",
    trackingPaths: config.trackingPaths,
    sampledLines: 0,
    summaryTailLines: config.summaryTailLines,
    events: [],
    clients: [],
    hosts: [],
    purchases: {
      rawCount: 0,
      uniqueCount: 0,
      duplicateCount: 0,
      keyedCount: 0,
      estimatedKeyCount: 0,
      missingKeyCount: 0,
      uniqueRevenue: 0,
      rawRevenue: 0,
      averageOrderValue: 0,
      currency: ""
    },
    hourly: Array.from({ length: 24 }, (_, hour) => ({ hour, total: 0, errors: 0, purchases: 0 })),
    noiseReasons: [],
    recentEvents: [],
    eventLogLimit: config.eventLogLimit
  };
}

async function getCustomerDashboardData(session, requestedContainerId = "") {
  const loaded = await readDatabaseCached();
  const raw = loaded.data;
  const docker = customerDockerPlaceholder();
  // Reuse already-loaded DB data instead of calling readDatabase() again inside getOrderSummary
  const orders = getOrderSummaryFromData(loaded);
  const customerSetup = {
    available: loaded.available,
    path: databasePath,
    message: loaded.message || "",
    detail: loaded.detail || "",
    requests: (raw.customerSetupRequests || []).map(publicSetupRequest)
  };
  const provisioning = {
    available: loaded.available,
    path: databasePath,
    message: loaded.message || "",
    detail: loaded.detail || "",
    requests: raw.provisioning?.requests || []
  };
  const customers = getCustomerCatalogFromData(raw, {
    docker,
    ssl: unavailable("SSL is checked by the owner dashboard."),
    orders,
    available: loaded.available
  });
  const requestSummary = emptyCustomerRequestSummary();
  const data = {
    generatedAt: new Date().toISOString(),
    readOnly: true,
    docker,
    nginx: {
      requestCountToday: requestSummary,
      todayEvents: requestSummary,
      retainedEvents: requestSummary,
      accessLog: unavailable("Container access log is loaded after a live container is found."),
      errorLog: unavailable("Nginx error logs are owner-only.")
    },
    dockerLogs: unavailable("Docker logs are owner-only."),
    alerts: loaded.available ? [] : [{
      key: "database-unavailable",
      severity: "error",
      title: "Customer data unavailable",
      message: loaded.detail || loaded.message || "Could not read customer records."
    }],
    deploymentChecks: [],
    history: { available: loaded.available, daily: [], tenantDailyRequests: raw.tenantDailyRequests || {}, tenantEventHistory: raw.tenantEventHistory || {} },
    orders,
    customers,
    customerAccounts: { available: true, path: "", accounts: [] },
    customerSetup,
    owner: null,
    usage: baseCustomerUsageSummary(),
    reconciliation: getReconciliationSummary({ requestSummary, orders }),
    integrations: getIntegrationSummary({ orders, requestSummary }),
    setupWizard: {},
    provisioning,
    workers: { available: true, nodes: [], metrics: {} },
    ssl: unavailable("SSL is checked by the owner dashboard."),
    config: publicRuntimeConfig(),
    webhookSecret: tenantWebhookSecret(raw, session.tenantId)
  };

  return customerDashboardData(data, session, requestedContainerId);
}

// Stale-while-revalidate cache for the customer dashboard payload, keyed by tenant.
// Data is tenant-scoped (no per-user secrets), so two sessions of the same tenant can
// safely share it. A fresh hit (< FRESH_MS) returns instantly; a stale hit returns the
// last payload immediately and refreshes in the background, so a hard refresh or a
// logout→login round-trip paints real numbers right away instead of waiting on log parsing.
const CUSTOMER_DASHBOARD_FRESH_MS = Number(process.env.CUSTOMER_DASHBOARD_FRESH_MS || 8000);
const CUSTOMER_DASHBOARD_STALE_MS = Number(process.env.CUSTOMER_DASHBOARD_STALE_MS || 3600000);
const customerDashboardCache = new Map();
const customerDashboardBuilds = new Map();

function refreshCustomerDashboardCache(session, containerId, key) {
  if (customerDashboardBuilds.has(key)) return customerDashboardBuilds.get(key);
  const startedAt = Date.now();
  const build = getCustomerDashboardData(session, containerId)
    .then((payload) => {
      payload.timing = { dashboardMs: Date.now() - startedAt, role: "customer", cache: "miss" };
      if (customerDashboardBuilds.get(key) === build) {
        customerDashboardCache.set(key, { payload, at: Date.now(), refreshing: false });
      }
      return payload;
    })
    .finally(() => {
      if (customerDashboardBuilds.get(key) === build) customerDashboardBuilds.delete(key);
    });
  customerDashboardBuilds.set(key, build);
  return build;
}

function invalidateCustomerDashboardCache(tenantId = "") {
  const prefix = tenantId ? `${tenantId}:` : "";
  for (const key of customerDashboardCache.keys()) {
    if (!prefix || key.startsWith(prefix)) customerDashboardCache.delete(key);
  }
  for (const key of customerDashboardBuilds.keys()) {
    if (!prefix || key.startsWith(prefix)) customerDashboardBuilds.delete(key);
  }
}

async function getCustomerDashboardDataCached(session, containerId = "") {
  const key = `${session.tenantId}:${containerId || "default"}`;
  const now = Date.now();
  const entry = customerDashboardCache.get(key);

  if (entry && now - entry.at < CUSTOMER_DASHBOARD_FRESH_MS) {
    return { ...entry.payload, timing: { ...entry.payload.timing, cache: "fresh" } };
  }

  if (entry && now - entry.at < CUSTOMER_DASHBOARD_STALE_MS) {
    if (!entry.refreshing) {
      entry.refreshing = true;
      refreshCustomerDashboardCache(session, containerId, key)
        .catch(() => { entry.refreshing = false; });
    }
    return { ...entry.payload, timing: { ...entry.payload.timing, cache: "stale" } };
  }

  return refreshCustomerDashboardCache(session, containerId, key);
}

// ── Owner dashboard cache (stale-while-revalidate) ──────────────────────────
// The owner payload is expensive to build (Docker stats, Nginx log scans,
// per-tenant usage). Serve a cached copy instantly and refresh in the
// background so the admin panel loads immediately instead of blocking on the
// full rebuild every time.
const OWNER_DASHBOARD_FRESH_MS = Number(process.env.OWNER_DASHBOARD_FRESH_MS || 8000);
// Serve a stale-but-instant copy for up to an hour so an owner logging in after
// idle never blocks on a cold rebuild — they get the last payload immediately
// and it refreshes in the background.
const OWNER_DASHBOARD_STALE_MS = Number(process.env.OWNER_DASHBOARD_STALE_MS || 3600000);
let ownerDashboardCache = null;       // { payload, at, refreshing }
let ownerDashboardLastAccess = 0;
let ownerDashboardBuildInFlight = null;
let ownerDashboardPendingFresh = null;  // rebuild that includes the latest change

// Mark the cache dirty WITHOUT dropping it: keep serving the last payload
// instantly and rebuild in the background. Nulling it would force the next
// load to block on a full cold build right after an owner action.
function invalidateOwnerDashboardCache({ structural = false } = {}) {
  // Container creation/deletion changes which rows exist. Serving the previous
  // list while a background refresh runs makes a successful new container look
  // as if it disappeared, so structural mutations deliberately force one fresh
  // build. Routine status/count updates retain stale-while-revalidate behavior.
  if (structural) {
    ownerDashboardCache = null;
    return;
  }
  if (!ownerDashboardCache) return;
  ownerDashboardLastAccess = Date.now();
  // Data changed: the next read waits briefly for this rebuild (cheap since the
  // 2026-12-08 trim) instead of showing the owner the pre-change list.
  ownerDashboardCache.dirty = true;
  refreshOwnerDashboardCache({ force: true }).catch(() => {});
}

let ownerDashboardRebuildQueued = false;
function refreshOwnerDashboardCache({ force = false } = {}) {
  if (ownerDashboardBuildInFlight) {
    // A build that started before the change may hold old data: chain one more.
    if (force && !ownerDashboardRebuildQueued) {
      ownerDashboardRebuildQueued = true;
      const chained = ownerDashboardBuildInFlight.catch(() => {}).then(() => {
        ownerDashboardRebuildQueued = false;
        return refreshOwnerDashboardCache();
      });
      ownerDashboardPendingFresh = chained;
      return chained;
    }
    return ownerDashboardPendingFresh || ownerDashboardBuildInFlight;
  }
  if (ownerDashboardCache) ownerDashboardCache.refreshing = true;
  ownerDashboardBuildInFlight = getDashboardData()
    .then((payload) => {
      // If a change arrived mid-build, this payload may predate it: stay dirty
      // until the chained rebuild lands.
      ownerDashboardCache = { payload, at: Date.now(), refreshing: false, dirty: ownerDashboardRebuildQueued };
      if (!ownerDashboardRebuildQueued) ownerDashboardPendingFresh = null;
      return payload;
    })
    .catch((error) => {
      if (ownerDashboardCache) ownerDashboardCache.refreshing = false;
      throw error;
    })
    .finally(() => { ownerDashboardBuildInFlight = null; });
  return ownerDashboardBuildInFlight;
}

async function getDashboardDataCached() {
  const now = Date.now();
  ownerDashboardLastAccess = now;
  const entry = ownerDashboardCache;
  if (entry?.dirty) {
    // After an owner action, wait up to 3s for the rebuild that includes it.
    const pending = ownerDashboardPendingFresh || ownerDashboardBuildInFlight || refreshOwnerDashboardCache();
    const fresh = await Promise.race([pending.catch(() => null), new Promise((r) => setTimeout(r, 3000, null))]);
    if (fresh) return { ...fresh, timing: { ...(fresh.timing || {}), cache: "rebuilt" } };
  }
  if (entry && !entry.dirty && now - entry.at < OWNER_DASHBOARD_FRESH_MS) {
    return { ...entry.payload, timing: { ...(entry.payload.timing || {}), cache: "fresh" } };
  }
  if (entry && now - entry.at < OWNER_DASHBOARD_STALE_MS) {
    if (!entry.refreshing) refreshOwnerDashboardCache().catch(() => {});
    return { ...entry.payload, timing: { ...(entry.payload.timing || {}), cache: "stale" } };
  }
  const startedAt = Date.now();
  const payload = await refreshOwnerDashboardCache();
  return {
    ...payload,
    timing: { ...(payload.timing || {}), dashboardMs: Date.now() - startedAt, cache: "miss" }
  };
}

// Keep the payload hot while an owner is actively using the panel; idle after
// 15 minutes of no access so an unattended server isn't running Docker/Nginx
// collectors forever.
const OWNER_DASHBOARD_WARM_MS = Number(process.env.OWNER_DASHBOARD_WARM_MS || 30000);
const ownerDashboardWarmer = setInterval(() => {
  if (Date.now() - ownerDashboardLastAccess > 15 * 60 * 1000) return;
  if (ownerDashboardCache?.refreshing) return;
  refreshOwnerDashboardCache().catch(() => {});
}, OWNER_DASHBOARD_WARM_MS);
ownerDashboardWarmer.unref?.();

function provisioningRequestsForTenant(data, tenantId, containerId = "") {
  const setupIds = new Set((data.customerSetup?.requests || [])
    .filter((request) => request.tenantId === tenantId && !isDeletedStatus(request.status))
    .map((request) => request.id));
  return (data.provisioning?.requests || []).filter((request) => {
    if (isDeletedStatus(request.status) || !(request.tenantId === tenantId || setupIds.has(request.sourceRequestId))) return false;
    return !containerId || request.sourceRequestId === containerId || request.id === containerId;
  });
}

function logPathsForProvisioningRequest(request) {
  const plan = request.plan || provisioningPlan(request);
  const instanceName = sanitizeId(request.instanceName || request.containerName || String(request.domain || "").split(".")[0]);
  return {
    accessLog: plan.accessLog || (instanceName ? `/var/log/nginx/${instanceName}-sgtm-access.log` : ""),
    errorLog: plan.errorLog || (instanceName ? `/var/log/nginx/${instanceName}-sgtm-error.log` : "")
  };
}

function customerAccessLogPaths(data, tenantId, containerId = "") {
  const requests = provisioningRequestsForTenant(data, tenantId, containerId);
  const paths = requests
    .map((request) => logPathsForProvisioningRequest(request).accessLog)
    .filter(Boolean);
  return [...new Set(paths)];
}

async function customerAccessLogForTenant(data, tenantId, containerId = "") {
  const paths = customerAccessLogPaths(data, tenantId, containerId);
  if (!paths.length) {
    return unavailable("No container access log is available yet.", "Create a live container first.");
  }

  const logs = await Promise.all(paths.map(async (pathname) => {
    const log = await tailFile(pathname, config.logTailLines);
    return { pathname, log };
  }));
  const readable = logs.filter((item) => item.log.available);
  if (!readable.length) {
    return unavailable(
      "Container access log is not readable yet.",
      logs.map((item) => `${item.pathname}: ${item.log.detail || item.log.message}`).join(" | ")
    );
  }

  return {
    available: true,
    path: readable.map((item) => item.pathname).join(", "),
    message: "Customer container access logs loaded.",
    lines: readable.flatMap((item) => item.log.lines)
  };
}

function tenantBillingUsageMap(data, tenants = []) {
  // Owner hot path: derive each tenant's billing-period usage from the stored
  // daily counts (rotation-safe, maintained by persistDailySummary) — NOT from a
  // live per-tenant Nginx log scan. The old version ran `tail -n 50000` + a 50k
  // line regex parse PER TENANT on the JS main thread, blocking the event loop
  // for tens of seconds once there were many tenants. Stored daily data is the
  // billing source of truth; the customer's own dashboard still does the precise
  // live scan for its single tenant.
  const todayKey = localDateKey();
  const entries = (tenants || []).map((tenant) => {
    const tenantSetupRequests = (data.customerSetup?.requests || []).filter((request) => request.tenantId === tenant.id && !isDeletedStatus(request.status));
    const period = billingPeriodForTenant(tenant, tenantSetupRequests);
    const tenantDailyReqs = (data.tenantDailyRequests || {})[tenant.id] || {};
    const startKey = localDateKey(period.start);
    // Merge the SQLite event-store daily snapshots (same source the customer
    // dashboard reads) so the owner's per-tenant count matches the customer's. These
    // are cached daily summaries, precomputed by persistSnapshotTick and rebuilt only
    // for uncached days — an in-process SQLite read, NOT a live nginx log scan, so the
    // owner hot path stays cheap and this never touches live tracking. Empty {} for
    // tenants with no event source, leaving their JSON-only count unchanged.
    const billingTenant = tenantSetupRequests.length > 1
      ? { ...tenant, containerDomains: tenantSetupRequests.map((request) => request.trackingDomain).filter(Boolean) }
      : tenant;
    const sqliteSnaps = sqliteSnapshotsForTenant(tenant.id, billingTenant, 30, { cachedOnly: true });
    // Per day in the billing period take the larger of the JSON-stored count and the
    // SQLite snapshot total, so a day missed/undercounted by one source is covered by
    // the other (rotation loss, un-persisted days). Matches customerDashboardData.
    const dayKeys = new Set([
      ...Object.keys(tenantDailyReqs),
      ...Object.keys(sqliteSnaps)
    ]);
    let accumulatedCount = 0;
    // Owner customer table: last day with any events + the last-7-day total,
    // from the same per-day counts (no extra reads).
    const weekStartKey = localDateKey(new Date(Date.now() - 6 * 86400000));
    let lastEventDate = "";
    let events7d = 0;
    const hasTrackingSource = tenant.source === "environment" || tenantSetupRequests.length > 0
      || getTenantContainers(tenant.id, tenant, [], data.provisioning?.requests || []).length > 0;
    for (const d of dayKeys) {
      if (d > todayKey) continue;
      const dayCount = Math.max(Number(tenantDailyReqs[d] || 0), Number(sqliteSnaps[d]?.total || 0));
      // No container = no real events; older stored days may still hold
      // shared-log counts that were credited to every tenant (fixed 2026-12-08).
      if (hasTrackingSource && dayCount > 0 && d > lastEventDate) lastEventDate = d;
      if (hasTrackingSource && d >= weekStartKey) events7d += dayCount;
      if (d < startKey) continue;
      accumulatedCount += dayCount;
    }
    const isFreeCycle = tenant.plan === "Free" || ["free", "free_capped", "pending_payment"].includes(String(tenant.subscriptionStatus || ""));
    const rawCount = Math.max(accumulatedCount, Number(tenant.requestsMonth || 0));
    const cycleCount = Math.max(0, rawCount - (isFreeCycle ? Number(tenant.cycleBaseline || 0) : 0));
    return [tenant.id, {
      requestsMonth: isFreeCycle ? cycleCount : rawCount,
      period: period.label,
      available: cycleCount > 0,
      lastEventDate,
      events7d
    }];
  });
  return Object.fromEntries(entries);
}

async function customerDashboardData(data, session, requestedContainerId = "") {
  const customerRows = data.owner?.customers || data.customers?.tenants || [];
  const tenant = customerRows.find((customer) => customer.id === session.tenantId) || customerRows[0] || null;
  const tenantSetupRequests = customerContainerRequests(data.customerSetup.requests || [], session.tenantId);
  const activeContainer = selectedContainer(tenant, tenantSetupRequests, requestedContainerId);
  const activeContainerId = activeContainer?.id || "";
  const multiContainer = tenantSetupRequests.length > 1;
  const scopedContainerId = multiContainer ? activeContainerId : "";
  const tenantOrders = filterOrdersForTenant(data.orders, tenant, scopedContainerId, primaryContainerId(tenant, tenantSetupRequests));
  const allTenantLogPaths = customerAccessLogPaths(data, session.tenantId);
  const tenantLogPaths = customerAccessLogPaths(data, session.tenantId, scopedContainerId);
  const scopedTenant = scopedContainerId && activeContainer?.trackingDomain
    ? { ...tenant, domain: activeContainer.trackingDomain }
    : tenant;
  const connectedShopifyShop = tenant
    ? scopedTrackingEntries(tenant, tenantSetupRequests).find((entry) => entry.tracking?.shopify?.shop)?.tracking.shopify.shop || ""
    : "";
  const billingPeriod = billingPeriodForTenant(tenant, tenantSetupRequests);
  const customerSummaryOptions = { lineLimit: config.customerSummaryTailLines, ttl: CUSTOMER_SUMMARY_CACHE_TTL_MS };

  // Run all three I/O operations in parallel instead of sequentially.
  // On cold cache (first load or after TTL) each can block up to DASHBOARD_COMMAND_TIMEOUT_MS.
  // Serial: 3× timeout = 3–9s. Parallel: max(all three) = ~1s worst case.
  // When the tenant has its own per-container access log, use it (multi-tenant prod).
  // Otherwise fall back to the shared nginx access log ONLY for the single-VPS
  // "environment" default customer — on that setup all traffic is theirs. A freshly
  // signed-up customer with no container has no event source of its own, so it must
  // NOT read the shared log (that would leak global scan noise / other tenants'
  // traffic into a brand-new account). Such accounts show empty until a container
  // is provisioned and their dedicated log appears.
  const useDedicatedLogs = tenantLogPaths.length > 0;
  const allowSharedFallback = !useDedicatedLogs && tenant?.source === "environment";
  const hasEventSource = useDedicatedLogs || allowSharedFallback;
  const fallbackPaths = useDedicatedLogs ? tenantLogPaths
    : allowSharedFallback ? [config.accessLog].filter(Boolean)
    : [];
  const emptyPeriodSummary = { available: false, count: 0, period: billingPeriod };
  const [tenantAccessLog, rawTodaySummary, rawPeriodSummary] = await Promise.all([
    useDedicatedLogs
      ? customerAccessLogForTenant(data, session.tenantId, scopedContainerId)
      : allowSharedFallback
        ? tailFile(config.accessLog, config.logTailLines)
        : Promise.resolve(unavailable("No container access log is available yet.", "Create a live container first.")),
    fallbackPaths.length
      ? summarizeRequestsTodayForPaths(fallbackPaths, customerSummaryOptions)
      : Promise.resolve({ available: false, count: 0, recentEvents: [] }),
    allTenantLogPaths.length || fallbackPaths.length
      ? summarizeRequestsForPeriodForPaths(allTenantLogPaths.length ? allTenantLogPaths : fallbackPaths, billingPeriod, customerSummaryOptions)
      : Promise.resolve(emptyPeriodSummary)
  ]);
  const tenantRequestSummary = useDedicatedLogs ? rawTodaySummary : filterRequestSummaryForTenant(rawTodaySummary, scopedTenant);
  const tenantPeriodSummary = rawPeriodSummary;
  const requestLimit = tenant?.requestLimit || data.usage.requestLimit;
  const todayKey = localDateKey();
  // No event source → no retained history / SQLite snapshots either, so the daily
  // charts and Event-Log-by-Day table stay empty for containerless accounts.
  const tenantEventHistory = hasEventSource && !multiContainer
    ? (data.history?.tenantEventHistory || data.tenantEventHistory || {})[session.tenantId] || {}
    : {};
  const eventHistoryCutoff = localDateKey(addDays(new Date(), -29));
  const retainedSnapshotsByDate = Object.fromEntries(
    Object.entries(tenantEventHistory).filter(([dateKey]) => dateKey >= eventHistoryCutoff)
  );
  if (tenantRequestSummary.available) {
    retainedSnapshotsByDate[todayKey] = historySnapshotFromSummary(tenantRequestSummary, todayKey);
  }
  // SQLite event store: per-day snapshots rebuilt from raw ingested lines. Survives
  // log rotation and works across worker VPSes. Per date, keep whichever source saw
  // more events (tail summaries undercount after rotation; SQLite may lag a tick).
  const scopedSource = scopedContainerId ? tenantLogPaths[0] || "" : "";
  const snapshotCacheKey = `${scopedContainerId ? `${session.tenantId}:${scopedContainerId}` : session.tenantId}${useDedicatedLogs ? ':dedicated-v2' : ''}`;
  const sqliteSnapshotsByDate = hasEventSource
    ? sqliteSnapshotsForTenant(session.tenantId, scopedTenant, 30, { source: scopedSource, cacheKey: snapshotCacheKey, dedicatedOnly: useDedicatedLogs })
    : {};
  const accountTenant = multiContainer
    ? { ...tenant, containerDomains: tenantSetupRequests.map((request) => request.trackingDomain).filter(Boolean) }
    : tenant;
  const accountSqliteSnapshots = multiContainer && hasEventSource
    ? sqliteSnapshotsForTenant(session.tenantId, accountTenant, 30, { cacheKey: `${session.tenantId}:dedicated-v2`, dedicatedOnly: useDedicatedLogs })
    : sqliteSnapshotsByDate;
  for (const [dateKey, snapshot] of Object.entries(sqliteSnapshotsByDate)) {
    const existing = retainedSnapshotsByDate[dateKey];
    if (!existing || Number(snapshot.total || 0) > Number(existing.total || 0)) {
      retainedSnapshotsByDate[dateKey] = snapshot;
    }
  }

  // The SQLite event store is the source of truth the Event Logs read from; the live
  // nginx tail is lossy (rotation, partial dedup) and can report fewer purchases /
  // revenue for the same day. Prefer today's FULL SQLite summary (cached by
  // sqliteSnapshotsForTenant) whenever it has seen at least as many events, so the
  // dashboard's today KPIs / top events / distribution / graph match the Event Logs.
  // Only fall back to the tail when SQLite is momentarily lagging (fewer events).
  const sqliteTodayCache = hasEventSource ? todaySnapshotCache.get(snapshotCacheKey) : null;
  const sqliteTodaySummary = (sqliteTodayCache && sqliteTodayCache.dateKey === todayKey && sqliteTodayCache.summary?.available)
    ? sqliteTodayCache.summary
    : null;
  let todayEventsSummary = (sqliteTodaySummary && Number(sqliteTodaySummary.count || 0) >= Number(tenantRequestSummary.count || 0))
    ? sqliteTodaySummary
    : tenantRequestSummary;
  // Aggregate counts (events/purchases/hourly) are already computed over all lines,
  // so trimming the raw recentEvents list keeps totals accurate while bounding the
  // dashboard payload to the same size the live tail produced.
  if (todayEventsSummary === sqliteTodaySummary && Array.isArray(todayEventsSummary.recentEvents) && todayEventsSummary.recentEvents.length > config.customerSummaryTailLines) {
    todayEventsSummary = { ...todayEventsSummary, recentEvents: todayEventsSummary.recentEvents.slice(-config.customerSummaryTailLines) };
  }
  if (todayEventsSummary.available) {
    retainedSnapshotsByDate[todayKey] = historySnapshotFromSummary(todayEventsSummary, todayKey);
  }
  const retainedEventsSummary = retainedSummaryFromSnapshots(Object.values(retainedSnapshotsByDate), todayEventsSummary);

  // Compute billing-period event count that survives nightly log rotation.
  // Strategy: sum stored per-tenant daily counts for past days (from persistDailySummary)
  // plus today's live count from the current nginx log. If the live period summary
  // (tail-based) returns a higher value—meaning the log hasn't rotated yet and covers
  // the full billing period—we use that instead so we never under-report.
  const tenantDailyReqs = (data.history?.tenantDailyRequests || data.tenantDailyRequests || {})[session.tenantId] || {};
  // Build per-day rows enriched with per-event-type counts + purchase totals so the
  // browser can drive the 24h/7d/30d KPI slider and multi-series daily chart without
  // another request. `total` is kept for back-compat with the existing chart.
  const containerDailyReqs = multiContainer ? {} : tenantDailyReqs;
  const dailyDateKeys = [...new Set([...Object.keys(containerDailyReqs), ...Object.keys(retainedSnapshotsByDate)])]
    .sort((a, b) => b.localeCompare(a))
    .slice(0, 30);
  const tenantDailyHistory = dailyDateKeys.map((date) => {
    const snap = retainedSnapshotsByDate[date];
    const events = snap?.events || [];
    const byType = (name) => Number((events.find((e) => e.name === name) || {}).count || 0);
    const ps = snap?.purchaseSummary || {};
    const purchaseCount = Number(ps.uniqueCount || 0) || byType("Purchase");
    return {
      date,
      total: Math.max(Number(containerDailyReqs[date] || 0), Number(snap?.total || 0)),
      errors: Number(snap?.errors || 0),
      pageView: byType("PageView"),
      viewItem: byType("ViewItem"),
      addToCart: byType("AddToCart"),
      beginCheckout: byType("BeginCheckout"),
      purchases: purchaseCount,
      purchaseCount,
      purchaseRevenue: Number(ps.uniqueRevenue || ps.rawRevenue || 0),
      currency: ps.currency || ""
    };
  });
  const billingStartKey = localDateKey(billingPeriod.start);
  // Per past day take the larger of the JSON-stored count and the SQLite snapshot
  // total (clean events), so a day missed by one source is covered by the other.
  const billingDayKeys = new Set([
    ...Object.keys(tenantDailyReqs).filter((d) => d >= billingStartKey && d < todayKey),
    ...Object.keys(accountSqliteSnapshots).filter((d) => d >= billingStartKey && d < todayKey)
  ]);
  const historicCount = [...billingDayKeys].reduce((sum, d) => sum + Math.max(
    Number(tenantDailyReqs[d] || 0),
    Number(accountSqliteSnapshots[d]?.total || 0)
  ), 0);
  const todayLiveCount = Math.max(
    Number(tenantRequestSummary.count || 0),
    Number(sqliteSnapshotsByDate[todayKey]?.total || 0)
  );
  const sourceCountsToday = eventStore?.sourceCountsForTenantDate(session.tenantId, todayKey) || {};
  const containerRequestCounts = Object.fromEntries(tenantSetupRequests.map((request) => {
    const sourceCount = customerAccessLogPaths(data, session.tenantId, request.id)
      .reduce((total, pathname) => total + Number(sourceCountsToday[pathname] || 0), 0);
    return [request.id, request.id === activeContainerId ? Math.max(sourceCount, todayLiveCount) : sourceCount];
  }));
  const accountTodayCount = Math.max(todayLiveCount, Number(accountSqliteSnapshots[todayKey]?.total || 0), Number(tenantDailyReqs[todayKey] || 0));
  const accumulatedCount = historicCount + accountTodayCount;
  // Keep whichever is higher: accumulated (rotation-safe) vs live log period scan
  const livePeriodCount = tenantPeriodSummary.available ? Number(tenantPeriodSummary.count || 0) : 0;
  const rawRequestsMonth = Math.max(accumulatedCount, livePeriodCount);
  const isFreeCycle = tenant?.plan === "Free" || ["free", "free_capped", "pending_payment"].includes(String(tenant?.subscriptionStatus || ""));
  const requestsMonth = Math.max(0, rawRequestsMonth - (isFreeCycle ? Number(tenant?.cycleBaseline || 0) : 0));
  const usagePercent = requestLimit ? Math.min(100, Math.round((requestsMonth / requestLimit) * 1000) / 10) : 0;
  const containerHistoricCount = Object.entries(retainedSnapshotsByDate)
    .filter(([dateKey]) => dateKey >= billingStartKey && dateKey < todayKey)
    .reduce((total, [, snapshot]) => total + Number(snapshot.total || 0), 0);
  const containerRequestsMonth = multiContainer ? containerHistoricCount + todayLiveCount : requestsMonth;
  const tenantUsage = {
    ...data.usage,
    plan: tenant?.plan || data.usage.plan,
    subscriptionStatus: tenant?.subscriptionStatus || data.usage.subscriptionStatus,
    paymentStatus: tenant?.paymentStatus || data.usage.paymentStatus,
    lifetimeAccess: Boolean(tenant?.lifetimeAccess),
    renewalDate: tenant?.renewalDate || data.usage.renewalDate,
    monthlyAmount: tenant?.monthlyAmount ?? data.usage.monthlyAmount,
    containerLimit: tenant?.containerLimit || data.usage.containerLimit,
    // Free accounts see the card catalog; existing manual paid plans retain BDT.
    paymentProvider: requiresShopifyBilling(tenant) ? "shopify" : (tenant?.paymentProvider || ""),
    billingCurrency: billingCurrencyForTenant(tenant),
    shopifyPlanSelectionUrl: requiresShopifyBilling(tenant) ? shopifyPlanSelectionUrl(connectedShopifyShop || tenant?.shopifyShop) : "",
    freeGraceUntil: requiresShopifyBilling(tenant) ? activeFreeGraceUntil(tenant) : "",
    requestsToday: todayLiveCount,
    requestsMonth,
    requestLimit,
    period: billingPeriod.label,
    periodStart: billingPeriod.start.toISOString(),
    periodEnd: billingPeriod.renewal.toISOString(),
    renewalDate: tenant?.lifetimeAccess ? "" : (tenant?.renewalDate || billingPeriod.renewal.toISOString()),
    periodSummary: tenantPeriodSummary,
    usagePercent,
    status: !requestLimit ? "unmetered" : usagePercent >= 100 ? "over_limit" : usagePercent >= 80 ? "warning" : "healthy"
  };
  const tenantReconciliation = getReconciliationSummary({ requestSummary: todayEventsSummary, orders: tenantOrders });

  return {
    ...data,
    session,
    owner: null,
    workers: { available: true, nodes: [], metrics: {} },
    customerAccounts: { available: true, path: "", accounts: [] },
    customerSetup: {
      available: data.customerSetup.available,
      path: "",
      requests: tenantSetupRequests
    },
    customers: tenant
      ? {
        available: data.customers.available,
        active: tenant.subscriptionStatus === "active" ? 1 : 0,
        queued: 0,
        tenants: [publicTenantForCustomer(tenant, trackingForContainer(tenant, tenantSetupRequests, activeContainerId))]
      }
      : { available: data.customers.available, active: 0, queued: 0, tenants: [] },
    provisioning: { available: true, path: "", requests: [] },
    deploymentChecks: [],
    alerts: data.alerts.filter((alert) => ["no-tracking-requests", "ssl-expiring"].includes(alert.key)),
    docker: {
      available: data.docker.available,
      message: data.docker.available ? "Customer infrastructure is monitored." : data.docker.message,
      detail: "",
      containers: [],
      totals: {
        running: tenant?.containers?.running || 0,
        stopped: Math.max(0, Number(tenant?.containers?.total || 0) - Number(tenant?.containers?.running || 0)),
        unhealthy: tenant?.containers?.unhealthy || 0,
        total: tenant?.containers?.total || 0
      }
    },
    dockerLogs: unavailable("Docker logs are owner-only."),
    nginx: {
      ...data.nginx,
      requestCountToday: tenantRequestSummary,
      todayEvents: todayEventsSummary,
      retainedEvents: retainedEventsSummary,
      accessLog: tenantAccessLog,
      errorLog: unavailable("Nginx error logs are owner-only.")
    },
    // tenantEventHistory is only consumed server-side to build tenantDailyHistory;
    // shipping the all-tenants map to the browser leaked cross-tenant data and
    // inflated the payload, so the customer response carries an empty map.
    history: { available: data.history.available, daily: tenantDailyHistory, tenantEventHistory: {} },
    activeContainer: activeContainer ? {
      id: activeContainer.id,
      name: activeContainer.containerName || activeContainer.tenantName || activeContainer.trackingDomain || "Container",
      trackingDomain: activeContainer.trackingDomain || "",
      websiteUrl: activeContainer.websiteUrl || ""
    } : null,
    containerRequestCounts,
    containerUsage: {
      requestsToday: todayLiveCount,
      requestsMonth: containerRequestsMonth,
      requestLimit,
      usagePercent: requestLimit ? Math.min(100, Math.round((containerRequestsMonth / requestLimit) * 1000) / 10) : 0
    },
    tracking: publicTenantTracking(tenant, trackingForContainer(tenant, tenantSetupRequests, activeContainerId)),
    orders: tenantOrders,
    usage: tenantUsage,
    reconciliation: tenantReconciliation,
    integrations: getIntegrationSummary({ orders: tenantOrders, requestSummary: todayEventsSummary }),
    config: { ...publicCustomerConfig(data), cpanelBridgeEnabled: cpanelBridgeAvailableFor(session.tenantId) }
  };
}

// Today's count from the shared access log for one tenant. Without host info
// the log can't say whose hits they are, so they belong to the default
// (environment) account only. Giving them to every tenant credited each
// customer ~7 phantom events a day, even with no container, which ate Free
// quotas and made every customer look active today.
function sharedLogCountForTenant(summary, tenant, hasHostInfo) {
  if (!hasHostInfo) return tenant?.source === "environment" ? Number(summary?.count || 0) : 0;
  return (summary?.hosts || [])
    .filter((h) => hostMatchesTenant(h.key || h.name, tenant))
    .reduce((sum, h) => sum + Number(h.count || 0), 0);
}

function hostMatchesTenant(host, tenant) {
  if (!tenant) return true;
  if (Array.isArray(tenant.containerDomains) && tenant.containerDomains.length) {
    const hostName = normalizeHost(host);
    return tenant.containerDomains.some((value) => {
      const domain = normalizeHost(value);
      return domain && (hostName === domain || hostName.endsWith(`.${domain}`) || domain.endsWith(`.${hostName}`));
    });
  }
  const domain = normalizeHost(tenant.domain);
  if (!domain) return tenant.source === "environment";
  const hostName = normalizeHost(host);
  return hostName === domain || hostName.endsWith(`.${domain}`) || domain.endsWith(`.${hostName}`);
}

function filterRequestSummaryForTenant(summary, tenant) {
  if (!summary?.available || !tenant || (!tenant.domain && tenant.source === "environment")) return summary;

  // If the nginx log format does not expose the request host (default `combined`
  // format does not), every event reads as "Unknown host" and domain matching would
  // filter everything to zero. On a single-VPS setup all requests belong to the only
  // customer, so return the full summary instead of zeroing it out.
  const hasHostInfo = [...(summary.recentEvents || []), ...(summary.purchaseEvents || [])].some((event) => {
    const host = normalizeHost(event.host);
    return host && host !== "unknown host";
  });
  if (!hasHostInfo) return summary;

  const recentEvents = (summary.recentEvents || []).filter((event) => hostMatchesTenant(event.host, tenant));
  const purchaseEvents = (summary.purchaseEvents || (summary.recentEvents || []).filter((event) => event.eventName === "Purchase"))
    .filter((event) => hostMatchesTenant(event.host, tenant));
  const eventCounts = new Map();
  const clientCounts = new Map();
  const hostCounts = new Map();
  const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, total: 0, errors: 0, purchases: 0, pageView: 0, viewItem: 0, addToCart: 0, beginCheckout: 0 }));
  const purchases = {
    rawCount: 0,
    uniqueCount: 0,
    duplicateCount: 0,
    keyedCount: 0,
    estimatedKeyCount: 0,
    missingKeyCount: 0,
    uniqueRevenue: 0,
    rawRevenue: 0,
    averageOrderValue: 0,
    currency: ""
  };
  const purchaseKeys = new Set();
  const purchaseOrders = new Map();
  const purchaseCurrencies = new Set();
  let errors = 0;

  for (const event of recentEvents) {
    if (Number(event.status) >= 400) errors += 1;
    const eventEntry = eventCounts.get(event.eventName) || { count: 0, rawCount: 0, duplicateCount: 0, errors: 0, lastSeen: null };
    eventEntry.count += 1;
    eventEntry.rawCount += 1;
    if (Number(event.status) >= 400) eventEntry.errors += 1;
    if (event.date && (!eventEntry.lastSeen || new Date(event.date) > eventEntry.lastSeen)) eventEntry.lastSeen = new Date(event.date);
    eventCounts.set(event.eventName, eventEntry);

    const clientEntry = clientCounts.get(event.client) || { count: 0, errors: 0, lastSeen: null };
    clientEntry.count += 1;
    if (Number(event.status) >= 400) clientEntry.errors += 1;
    if (event.date && (!clientEntry.lastSeen || new Date(event.date) > clientEntry.lastSeen)) clientEntry.lastSeen = new Date(event.date);
    clientCounts.set(event.client, clientEntry);

    const hostName = event.host || "Unknown host";
    const hostEntry = hostCounts.get(hostName) || { count: 0, errors: 0, lastSeen: null };
    hostEntry.count += 1;
    if (Number(event.status) >= 400) hostEntry.errors += 1;
    if (event.date && (!hostEntry.lastSeen || new Date(event.date) > hostEntry.lastSeen)) hostEntry.lastSeen = new Date(event.date);
    hostCounts.set(hostName, hostEntry);

    const date = event.date ? new Date(event.date) : null;
    if (date && !Number.isNaN(date.getTime())) {
      const bucket = hourly[dhakaShifted(date).getUTCHours()];
      bucket.total += 1;
      if (Number(event.status) >= 400) bucket.errors += 1;
      if (event.eventName === "Purchase") bucket.purchases += 1;
      else if (event.eventName === "PageView") bucket.pageView += 1;
      else if (event.eventName === "ViewItem") bucket.viewItem += 1;
      else if (event.eventName === "AddToCart") bucket.addToCart += 1;
      else if (event.eventName === "BeginCheckout") bucket.beginCheckout += 1;
    }
  }

  // Purchase cards have their own uncapped feed. Derive the tenant's purchase
  // totals from it as well, otherwise host filtering would still reduce a busy
  // day's accurate aggregate to however many purchases happened to be in the
  // latest general-event slice.
  for (const event of purchaseEvents) {
    if (event.eventName === "Purchase") {
      purchases.rawCount += 1;
      const amount = parseMoney(event.value);
      if (amount !== null) purchases.rawRevenue += amount;
      // Dedupe by transaction_id (or event_id) so the browser hit and the
      // server-side recovery hit for the same order — both logged to /g/collect —
      // count as one purchase. Keyless rows fall back to a per-row token so they
      // still count individually. uniqueRevenue is summed once per unique order.
      const key = event.transactionId || event.eventId;
      if (key) {
        if (!purchaseOrders.has(key)) {
          purchaseOrders.set(key, true);
          purchases.uniqueCount += 1;
          if (amount !== null) purchases.uniqueRevenue += amount;
        }
        purchaseKeys.add(key);
      } else {
        purchases.uniqueCount += 1;
        if (amount !== null) purchases.uniqueRevenue += amount;
      }
      if (event.currency) purchaseCurrencies.add(String(event.currency).toUpperCase());
    }
  }

  purchases.keyedCount = purchaseKeys.size;
  purchases.duplicateCount = Math.max(0, purchases.rawCount - purchases.uniqueCount);
  purchases.averageOrderValue = purchases.uniqueCount ? purchases.uniqueRevenue / purchases.uniqueCount : 0;
  purchases.currency = purchaseCurrencies.size === 1 ? [...purchaseCurrencies][0] : "";

  return {
    ...summary,
    count: recentEvents.length,
    errors,
    events: serializeSummaryMap(eventCounts),
    clients: serializeSummaryMap(clientCounts),
    hosts: serializeSummaryMap(hostCounts),
    hourly,
    recentEvents,
    purchaseEvents,
    purchases
  };
}

function filterOrdersForTenant(orders, tenant, containerId = "", primaryId = "") {
  if (!tenant || (tenant.source === "environment" && !containerId)) return orders;
  const todayOrders = orders.today || {};
  const rawOrders = (orders.rawToday || []).filter((order) => {
    if (order.tenantId !== tenant.id) return false;
    if (!containerId) return true;
    return String(order.containerId || "") === containerId || (!order.containerId && containerId === primaryId);
  });
  const revenue = rawOrders.reduce((total, order) => total + Number(order.amount || 0), 0);
  const currencies = new Set(rawOrders.map((order) => order.currency).filter(Boolean));
  return {
    ...orders,
    rawToday: rawOrders,
    today: {
      ...todayOrders,
      count: rawOrders.length,
      revenue,
      currency: currencies.size === 1 ? [...currencies][0] : "",
      averageOrderValue: rawOrders.length ? revenue / rawOrders.length : 0,
      latest: rawOrders.slice().sort((a, b) => orderDate(b.createdAt) - orderDate(a.createdAt))[0] || null
    }
  };
}

// In-memory static-asset cache: avoids re-reading + re-gzipping large files
// (app.js ~208KB, styles.css ~80KB) on every cold request. Keyed by path; the
// stored entry is invalidated when the file's mtime/size changes on disk.
const staticAssetCache = new Map();

async function loadStaticAsset(absolutePath) {
  const fileStat = await stat(absolutePath);
  const sig = `${fileStat.mtimeMs}-${fileStat.size}`;
  const cached = staticAssetCache.get(absolutePath);
  if (cached && cached.sig === sig) return cached;

  const content = await readFile(absolutePath);
  const mime = mimeTypes[extname(absolutePath)] || "application/octet-stream";
  const compressible = /javascript|css|html|json|xml|svg|text\//.test(mime);
  const { gzipped, brotli } = compressible && content.length > 1024 ? await compressBody(content) : {};
  const entry = {
    sig,
    content,
    gzipped,
    brotli,
    mime,
    etag: `"${fileStat.mtime.getTime().toString(16)}-${fileStat.size.toString(16)}"`,
    lastModified: fileStat.mtime.toUTCString()
  };
  staticAssetCache.set(absolutePath, entry);
  return entry;
}

// Compressed once per file change and cached, so max Brotli quality is affordable.
async function compressBody(content) {
  const [gzipped, brotli] = await Promise.all([
    gzipAsync(content),
    brotliAsync(content, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 11, [zlibConstants.BROTLI_PARAM_SIZE_HINT]: content.length } })
  ]);
  return { gzipped, brotli };
}

function sendEncoded(req, res, status, headers, asset) {
  const accept = String(req.headers["accept-encoding"] || "");
  let body = asset.content;
  if (asset.brotli && /\bbr\b/.test(accept)) {
    headers["content-encoding"] = "br";
    body = asset.brotli;
  } else if (asset.gzipped && /gzip/.test(accept)) {
    headers["content-encoding"] = "gzip";
    body = asset.gzipped;
  }
  if (asset.brotli || asset.gzipped) headers["vary"] = "Accept-Encoding";
  res.writeHead(status, headers);
  res.end(req.method === "HEAD" ? undefined : body);
}

async function serveStatic(req, res) {
  const reqUrl = new URL(req.url, `http://${req.headers.host}`);
  const requestPath = reqUrl.pathname;
  const filePath = requestPath === "/" ? "/index.html" : requestPath;
  const normalizedPath = normalize(filePath).replace(/^(\.\.[/\\])+/, "");
  const absolutePath = join(publicDir, normalizedPath);

  if (!absolutePath.startsWith(publicDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  try {
    const asset = await loadStaticAsset(absolutePath);

    // Versioned assets (?v=…) are content-addressed by the caller (e.g. app.js?v=3):
    // serve them immutable for a year so normal navigation (login → dashboard) reuses
    // the cached copy with zero revalidation round-trips. Unversioned files keep
    // must-revalidate so edits show up immediately. HTML reaching this fallback is
    // the logged-in app shell (/ and /index.html), so it stays out of shared caches.
    const versioned = reqUrl.searchParams.has("v");
    const cacheControl = asset.mime.startsWith("text/html")
      ? PRIVATE_CACHE_CONTROL
      : versioned
        ? "public, max-age=31536000, immutable"
        : "public, max-age=0, must-revalidate";

    // Ctrl+R sends If-None-Match; 304 means browser uses cached copy → zero download
    if (req.headers["if-none-match"] === asset.etag) {
      res.writeHead(304, { "cache-control": cacheControl, "etag": asset.etag });
      res.end();
      return;
    }

    const headers = {
      "content-type": asset.mime,
      "cache-control": cacheControl,
      "etag": asset.etag,
      "last-modified": asset.lastModified
    };

    // iPhones only play video from a server that answers byte-range requests.
    if (asset.mime.startsWith("video/")) {
      headers["accept-ranges"] = "bytes";
      const size = asset.content.length;
      const range = String(req.headers.range || "").match(/^bytes=(\d*)-(\d*)$/);
      const ifRange = req.headers["if-range"];
      if (range && (range[1] || range[2]) && (!ifRange || ifRange === asset.etag)) {
        const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
        const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
        if (start > end) {
          res.writeHead(416, { "content-range": `bytes */${size}` });
          res.end();
          return;
        }
        res.writeHead(206, { ...headers, "content-range": `bytes ${start}-${end}/${size}`, "content-length": end - start + 1 });
        res.end(req.method === "HEAD" ? undefined : asset.content.subarray(start, end + 1));
        return;
      }
      headers["content-length"] = size;
    }

    sendEncoded(req, res, 200, headers, asset);
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

// Marketing pages ship their local stylesheets inline: each <link> to /assets/*.css
// or /landing.css is a render-blocking round trip on slow mobile links, so the
// served HTML carries the CSS itself and paints from a single response. Source
// files stay as-is; the rendered page is rebuilt when the HTML or any CSS changes.
const MARKETING_CONTENT_PATH = join(rootDir, "content", "marketing.json");
const INLINE_STYLESHEET_RE = /<link\s+rel="stylesheet"\s+href="(\/(?:assets\/[\w.-]+|landing)\.css)(?:\?[^"]*)?"\s*\/?>/g;
const marketingPageCache = new Map();

async function fileSignature(path) {
  const fileStat = await stat(path).catch(() => null);
  return fileStat ? `${path}:${fileStat.mtimeMs}-${fileStat.size}` : `${path}:missing`;
}

async function loadMarketingPage(filename, region = "intl") {
  // Shopify stores pay in dollars, so that page keeps them (Starter $12 below) and shows no ৳499 banner.
  const bdVisitorOffer = region === "bd" && bdOfferPublic(config.eps, config.appUrl);
  const bdOffer = bdVisitorOffer && filename !== "shopify.html";
  const htmlPath = join(publicDir, filename);
  const cacheKey = `${htmlPath}|${region}`;
  const cached = marketingPageCache.get(cacheKey);
  if (cached && (await Promise.all(cached.deps.map(fileSignature))).join("|") === cached.sig) return cached;

  const sigs = [await fileSignature(htmlPath)];
  const deps = [htmlPath];
  const html = await readFile(htmlPath, "utf8");
  const styles = new Map();
  for (const [, href] of html.matchAll(INLINE_STYLESHEET_RE)) {
    if (styles.has(href)) continue;
    const cssPath = join(publicDir, href);
    sigs.push(await fileSignature(cssPath));
    deps.push(cssPath);
    styles.set(href, await readFile(cssPath, "utf8"));
  }
  // Case studies and setup videos come from content/marketing.json (hand-edited).
  let rendered = html;
  if (html.includes("<!-- tagioo:")) {
    sigs.push(await fileSignature(MARKETING_CONTENT_PATH));
    deps.push(MARKETING_CONTENT_PATH);
    let marketingContent = {};
    try { marketingContent = JSON.parse(await readFile(MARKETING_CONTENT_PATH, "utf8")); } catch (error) {
      console.warn(`[marketing] content/marketing.json unreadable: ${error.message}`);
    }
    // The Bangla page never shows the English video: it has its own, or none.
    if (filename === "founding-bd.html") {
      const { EXPLAINER_VIDEO_URL_BD = "", EXPLAINER_POSTER_BD = "", EXPLAINER_GLIMPSE_BD = "", WHATSAPP_URL, WHATSAPP_URL_BD } = marketingContent.founding || {};
      marketingContent.founding = { ...marketingContent.founding, EXPLAINER_VIDEO_URL: EXPLAINER_VIDEO_URL_BD, EXPLAINER_POSTER: EXPLAINER_POSTER_BD, EXPLAINER_GLIMPSE: EXPLAINER_GLIMPSE_BD, WHATSAPP_URL: WHATSAPP_URL_BD || WHATSAPP_URL };
    }
    if (html.includes("<!-- tagioo:founding-avatar") && !marketingContent.founding?.FOUNDER_AVATAR) {
      for (const name of ["sif-avatar.webp", "sif-avatar.jpg"]) {
        const photoPath = join(publicDir, "assets", name);
        const signature = await fileSignature(photoPath);
        // A missing file is watched too, so the photo shows up as soon as it is added.
        sigs.push(signature);
        deps.push(photoPath);
        const photo = await stat(photoPath).catch(() => null);
        if (!photo) continue;
        marketingContent.founding = { ...marketingContent.founding, FOUNDER_AVATAR: `/assets/${name}?v=${Math.floor(photo.mtimeMs)}` };
        break;
      }
    }
    rendered = applyMarketingContent(html, marketingContent);
  }
  rendered = renderMarketingRegion(rendered, region, { bdOffer });
  if (bdVisitorOffer && !bdOffer) rendered = rendered.replace('<h3>Starter</h3><p class="price-amt">$30<', `<h3>Starter</h3><p class="price-amt">$${BD_OFFER.shopifyMonthlyUsd}<`);
  rendered = withFoundingBar(rendered, foundingBarEnabled() && bdVisitorOffer === bdOffer, { bdOffer });
  rendered = withFirstPartyGtm(rendered, config.gtmLoaderBase);
  const content = Buffer.from(rendered.replace(INLINE_STYLESHEET_RE, (_, href) => `<style>${styles.get(href)}</style>`), "utf8");
  const entry = {
    sig: sigs.join("|"),
    deps,
    content,
    ...(await compressBody(content)),
    etag: `"${createHash("sha1").update(content).digest("base64url")}"`
  };
  marketingPageCache.set(cacheKey, entry);
  return entry;
}

// Same precedence as /api/geo: a manual /bd or /global choice wins over Cloudflare.
function marketingRegion(req) {
  const forced = parseCookies(req.headers.cookie).tg_currency;
  if (forced === "BDT" || forced === "USD") return forced === "BDT" ? "bd" : "intl";
  return currencyForCountry(detectCountryCode(req)) === "BDT" ? "bd" : "intl";
}

async function servePublicPage(req, res, filename, region = marketingRegion(req)) {
  try {
    const page = await loadMarketingPage(filename, region);
    // Only the international render may enter shared caches: Cloudflare's cache
    // key ignores the visitor's country, so a cached Bangladesh page (WhatsApp,
    // bKash/Nagad) would be served to everyone.
    const cacheHeaders = region === "bd"
      ? { "cache-control": "private, no-cache" }
      : filename === "landing.html" ? HOMEPAGE_CACHE_HEADERS : { "cache-control": MARKETING_CACHE_CONTROL };
    const headers = { ...cacheHeaders, "etag": page.etag, "vary": "Accept-Encoding" };
    if (req.headers["if-none-match"] === page.etag) {
      res.writeHead(304, headers);
      res.end();
      return;
    }
    sendEncoded(req, res, 200, { ...headers, "content-type": "text/html; charset=utf-8" }, page);
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8", "cache-control": PRIVATE_CACHE_CONTROL });
    res.end("Not found");
  }
}

let paddleInbox;
function getPaddleInbox() {
  return paddleInbox ||= openPaddleInbox(config.dataDir, config.dataEncryptionKey);
}

async function processPaddleWebhook(payload) {
  const response = (status, body) => ({ status, body });
  const eventType = String(payload.event_type || "");
  const eventData = payload.data || {};

  if (eventType === "subscription.trialing") {
    const customData = eventData.custom_data || {};
    const planName = paddlePlanNameFromItems(eventData.items, paddleAllPriceIds());
    if (!eventData.id || eventData.status !== "trialing" || !eventData.next_billed_at) {
      return response(400, { errors: ["Paddle trial is missing its status or end date."] });
    }
    const result = await activatePaddleTenant({
      tenantId: String(customData.tenantId || "").trim(),
      planName,
      amount: 0,
      currency: eventData.currency_code || "USD",
      // Trial access is granted by the signed subscription event, not a charge.
      paddleTransactionId: `trial_${eventData.id}`,
      paddleSubscriptionId: eventData.id || "",
      paddleCustomerId: eventData.customer_id || "",
      paddleInvoiceNo: String(customData.invoiceNo || ""),
      occurredAt: payload.occurred_at,
      trialEndsAt: eventData.next_billed_at,
      discountId: paddleDiscountIdFromEvent(eventData)
    });
    if (result.ok) invalidateOwnerDashboardCache();
    return response(result.ok ? 202 : (result.status || 400), result.ok ? { trial: true, duplicate: Boolean(result.duplicate) } : { errors: result.errors });
  }

  if (eventType === "transaction.completed") {
    // Updating a card creates a zero-value transaction, not a plan purchase.
    // Its items can reflect an older plan; never use it to change access.
    if (eventData.origin === "subscription_payment_method_change") {
      await savePaddlePaymentMethod(eventData.subscription_id, paddlePaymentMethod(eventData));
      return response(200, { ignored: "subscription_payment_method_change" });
    }
    const customData = eventData.custom_data || {};
    const tenantId = String(customData.tenantId || "").trim();
    // Price IDs come from Paddle's signed payload and are the billing
    // authority. Never trust planName in browser-controlled custom_data.
    const planName = paddlePlanNameFromItems(eventData.items, paddleAllPriceIds());
    if (!planName) {
      return response(400, { errors: ["Paddle transaction does not contain a configured Tagioo price."] });
    }
    const totalMinor = Number(eventData.details?.totals?.total || 0);
    // Paddle completes a zero-value checkout before sending subscription.trialing.
    // Wait for that signed event to grant access with the authoritative trial end.
    if (totalMinor === 0 && !String(eventData.origin || "").startsWith("subscription_")
      && eventData.items?.some((item) => item.price?.trial_period && !item.price.trial_period.unit_price)) {
      return response(200, { ignored: "trial_checkout", awaiting: "subscription.trialing" });
    }
    const result = await activatePaddleTenant({
      tenantId,
      planName,
      amount: totalMinor / 100,
      currency: eventData.currency_code || "USD",
      paddleTransactionId: eventData.id,
      paddleSubscriptionId: eventData.subscription_id || "",
      paddleCustomerId: eventData.customer_id || "",
      occurredAt: payload.occurred_at,
      paddleNextBilledAt: eventData.billing_period?.ends_at || "",
      paddleInvoiceNo: String(customData.invoiceNo || ""),
      paymentMethod: paddlePaymentMethod(eventData),
      discountId: paddleDiscountIdFromEvent(eventData)
    });
    if (result.ok) invalidateOwnerDashboardCache();
    return response(result.ok ? 202 : (result.status || 400), result.ok ? { activated: true, duplicate: Boolean(result.duplicate) } : { errors: result.errors });
  }

  if (eventType === "subscription.canceled" || eventType === "subscription.paused"
    || (eventType === "subscription.updated" && ["canceled", "paused"].includes(String(eventData.status || "")))) {
    const result = await deactivatePaddleTenant(eventData.id, payload.occurred_at, eventData.status || (eventType === "subscription.paused" ? "paused" : "canceled"));
    if (result.ok) invalidateOwnerDashboardCache();
    return response(result.ok ? 202 : (result.status || 400), result.ok ? { deactivated: true } : { errors: result.errors });
  }

  // Fires on any subscription change — the customer-initiated plan-change
  // path (POST /api/customer/subscription/paddle below) only calls
  // Paddle's API; this webhook is what actually applies the new plan/limits.
  if (["subscription.updated", "subscription.activated", "subscription.resumed", "subscription.past_due"].includes(eventType)) {
    const result = await syncPaddleSubscriptionPlan(eventData, payload.occurred_at);
    if (result.ok && !result.skipped && !result.unchanged) invalidateOwnerDashboardCache();
    return response(result.ok ? 202 : (result.status || 400), result.ok ? { synced: true } : { errors: result.errors });
  }

  // Unhandled event types: acknowledge so Paddle doesn't treat it as a
  // failed delivery and keep retrying.
  return response(200, { ignored: eventType });
}

let paddleInboxBusy = false;
async function drainPaddleInbox() {
  if (paddleInboxBusy || !config.paddleWebhookSecret) return;
  paddleInboxBusy = true;
  let job;
  try {
    job = getPaddleInbox().claim();
    if (!job) return;
    const result = await processPaddleWebhook(job.event);
    if (result.status >= 300) throw new Error(JSON.stringify(result.body));
    getPaddleInbox().complete(job.id);
  } catch (error) {
    if (job) getPaddleInbox().retry(job.id, job.attempts, error.message);
    console.error("Paddle inbox processing failed:", job?.id || "storage", error.message);
  } finally { paddleInboxBusy = false; }
}

const server = createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || "/", `http://${req.headers.host}`);
    const pathname = reqUrl.pathname;
    const hostname = String(req.headers.host || "").split(":")[0].toLowerCase();

    // GTM server Preview auto-start: nginx's wake fallback for a stopped preview
    // container (token-checked; any method, the body is forwarded).
    if (pathname.startsWith(`${PREVIEW_WAKE_PATH}/`)) {
      await handlePreviewWake(req, res, pathname.slice(PREVIEW_WAKE_PATH.length + 1));
      return;
    }

    // Marketing discovery must work before customer authentication.
    if (hostname.startsWith("app.") || pathname === "/index.html") {
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
    }
    const isReadRequest = req.method === "GET" || req.method === "HEAD";
    // One canonical marketing host and one URL per page, so search engines don't split signals.
    if (hostname === "www.tagioo.com" && isReadRequest) {
      res.writeHead(301, { location: `https://tagioo.com${req.url || "/"}`, "cache-control": "public, max-age=86400" });
      res.end();
      return;
    }
    if (isReadRequest && /^\/(?:blog|features|pricing|compare|founding|foundingbd|how-it-works|docs|shopify|woocommerce|website-tracking-checker|terms|privacy|refunds|blog\/[a-z0-9-]+)\/$/.test(pathname)) {
      res.writeHead(301, { location: pathname.slice(0, -1) + reqUrl.search, "cache-control": "public, max-age=86400" });
      res.end();
      return;
    }
    // AI agent discovery: the ARD catalog (old and new well-known paths) and the skill it lists.
    if (isReadRequest && (pathname === "/.well-known/ai-catalog.json" || pathname === "/.well-known/ard.json")) {
      req.url = "/.well-known/ai-catalog.json";
      await serveStatic(req, res);
      return;
    }
    if (isReadRequest && pathname === "/skills/tagioo-tracking-check/SKILL.md") {
      await serveStatic(req, res);
      return;
    }
    if ((pathname === "/robots.txt" || pathname === "/sitemap.xml" || pathname === "/llms.txt") && isReadRequest) {
      if (pathname === "/robots.txt" && hostname.startsWith("app.")) {
        res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
        res.end(req.method === "HEAD" ? "" : "User-agent: *\nDisallow: /\n");
      } else {
        await serveStatic(req, res);
      }
      return;
    }
    if (pathname === "/blog" && isReadRequest) {
      await servePublicPage(req, res, "blog/index.html");
      return;
    }
    if (pathname.startsWith("/blog/") && isReadRequest) {
      const slug = pathname.slice(6);
      if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        await servePublicPage(req, res, `blog/${slug}.html`);
        return;
      }
    }

    if (pathname === "/" && !isAuthenticated(req)) {
      if (hostname.startsWith("app.")) {
        redirect(res, "/login");
        return;
      }
      await servePublicPage(req, res, "landing.html");
      return;
    }

    // Paid-plan customer hasn't submitted their transaction ID yet → hold them on
    // the /checkout page instead of the dashboard until they do.
    if (shouldGateAppShellToCheckout(pathname, req.method)) {
      const session = getSession(req);
      if (session?.role === "customer") {
        const loaded = await readDatabaseCached();
        const tenant = loaded.available ? (loaded.data.tenants || []).find((t) => t.id === session.tenantId) : null;
        if (tenant && checkoutRequired(tenant, loaded.data)) {
          redirect(res, "/checkout");
          return;
        }
      }
    }

    if (pathname === "/landing.css" || pathname === "/terms.css" || pathname.startsWith("/assets/") || pathname.startsWith("/images/docs/")) {
      await serveStatic(req, res);
      return;
    }

    if (pathname === "/website-tracking-checker" && req.method === "GET") {
      await servePublicPage(req, res, "tracking-checker.html");
      return;
    }
    // Shared reports: the same page, which loads the stored report. Kept out of search.
    if (/^\/website-tracking-checker\/r\/[A-Za-z0-9]{12}$/.test(pathname) && isReadRequest) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
      await servePublicPage(req, res, "tracking-checker.html");
      return;
    }
    if (pathname === "/api/public/tracking-checker" && req.method === "POST") {
      res.setHeader("cache-control", "no-store");
      if (!checkRateLimit(req, "tracking-checker", 8, 10 * 60 * 1000)) {
        res.setHeader("retry-after", "600");
        jsonResponse(res, 429, { error: "Scan limit reached. Please try again in ten minutes." });
        return;
      }
      try {
        const body = await readJson(req, 4096);
        const report = await scanWebsite(body.url);
        jsonResponse(res, 200, { ...report, shareId: saveCheckerReport(report) });
      } catch (error) {
        jsonResponse(res, error.status || 400, { error: error.status ? error.message : "Enter a valid website URL." });
      }
      return;
    }
    const checkerReportMatch = pathname.match(/^\/api\/public\/tracking-checker\/r\/([A-Za-z0-9]{12})(\/email)?$/);
    if (checkerReportMatch) {
      res.setHeader("cache-control", "no-store");
      const stored = eventStore?.getTrackingReport(checkerReportMatch[1]);
      if (!stored) {
        jsonResponse(res, 404, { error: "This report has expired or doesn't exist. Run a new check." });
        return;
      }
      if (!checkerReportMatch[2] && req.method === "GET") {
        jsonResponse(res, 200, { ...stored.report, shareId: checkerReportMatch[1], shared: true, savedAt: new Date(stored.createdAt).toISOString() });
        return;
      }
      if (checkerReportMatch[2] && req.method === "POST") {
        if (!checkRateLimit(req, "tracking-checker-email", 3, 10 * 60 * 1000)) {
          res.setHeader("retry-after", "600");
          jsonResponse(res, 429, { error: "Too many emails sent. Please try again in ten minutes." });
          return;
        }
        try {
          const body = await readJson(req, 2048);
          const email = String(body.email || "").trim().toLowerCase();
          if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
            jsonResponse(res, 400, { error: "Enter a valid email address." });
            return;
          }
          const sent = await emailCheckerReport(email, checkerReportMatch[1], stored.report, body.optIn === true);
          jsonResponse(res, sent ? 200 : 502, sent ? { ok: true } : { error: "We couldn't send the email right now. Please try again." });
        } catch {
          jsonResponse(res, 400, { error: "Enter a valid email address." });
        }
        return;
      }
      jsonResponse(res, 405, { error: "Method not allowed." });
      return;
    }

    if (pathname === "/features") {
      await servePublicPage(req, res, "features.html");
      return;
    }

    if (pathname === "/pricing") {
      await servePublicPage(req, res, "pricing.html");
      return;
    }

    if (pathname === "/compare") {
      await servePublicPage(req, res, "compare.html");
      return;
    }

    // Two founding pages: /founding (English, $3, card) and /foundingbd (Bangla, ৳499, EPS).
    // Bangladesh is sent to its own page, and /foundingbd exists only while its offer is open.
    if (pathname === "/founding" || pathname === "/foundingbd") {
      const bdOpen = bdOfferPublic(config.eps, config.appUrl);
      const bdPage = pathname === "/foundingbd";
      if (bdPage ? !bdOpen : bdOpen && marketingRegion(req) === "bd") {
        res.writeHead(302, { location: `${bdPage ? "/founding" : "/foundingbd"}${reqUrl.search}`, "cache-control": "no-store" });
        res.end();
        return;
      }
      if (!bdPage) {
        await servePublicPage(req, res, "founding.html");
        return;
      }
      // The form charges taka only to the Bangladesh region, so opening this page picks it (like /bd).
      if (marketingRegion(req) !== "bd") res.setHeader("set-cookie", "tg_currency=BDT; Path=/; Max-Age=31536000; SameSite=Lax");
      await servePublicPage(req, res, "founding-bd.html", "bd");
      return;
    }

    // Calendly's redirect after a setup call is booked.
    if (pathname === "/founding/booked") {
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
      await servePublicPage(req, res, "founding-booked.html");
      return;
    }

    // Server copies of the page's Meta events. Always answers 204: tracking must
    // never show an error to a visitor.
    if (pathname === "/api/public/founding/event" && req.method === "POST") {
      const done = () => { res.writeHead(204, { "cache-control": "no-store" }); res.end(); };
      if (!isSameOriginPost(req.headers) || !checkRateLimit(req, "founding-event", 300, 10 * 60 * 1000)) { done(); return; }
      const funnelEvent = parseFunnelEvent(await readJson(req, 2048).catch(() => null));
      if (!funnelEvent) { done(); return; }
      const session = getSession(req);
      let tenant = null;
      if (session?.role === "customer") {
        const loaded = await readDatabaseCached();
        tenant = loaded.available ? (loaded.data.tenants || []).find((item) => item.id === session.tenantId) || null : null;
      }
      if (!funnelEvent.needsAccount || tenant?.pendingPlan) {
        sendTagiooFoundingEventToMetaCapi(funnelEvent, tagiooPageVisitorContext(req, funnelEvent.page), tenant).catch(() => {});
      }
      done();
      return;
    }

    if (pathname === "/api/public/founding/price" && req.method === "GET") {
      const loaded = await readDatabaseCached();
      const price = loaded.available ? foundingPricePreview(loaded.data, detectCountryCode(req)) : null;
      jsonResponse(res, 200, price || {});
      return;
    }

    if (pathname === "/api/public/founding/payment-problem" && req.method === "POST") {
      const session = getSession(req);
      if (!isSameOriginPost(req.headers) || session?.role !== "customer") { jsonResponse(res, 403, { error: "Not allowed." }); return; }
      if (!checkRateLimit(req, "founding-problem", 30, 60 * 60 * 1000)) { jsonResponse(res, 429, { error: "Too many attempts." }); return; }
      const body = await readJson(req, 512).catch(() => ({}));
      if (["failed", "closed"].includes(body.kind)) {
        recordPaymentProblem(session.tenantId, body.kind, ["paypal", "card", "upi"].includes(body.method) ? body.method : "").catch((error) => console.error(`[payment-problem] ${error.message}`));
      }
      jsonResponse(res, 200, { ok: true });
      return;
    }

    // Inline signup on /founding: creates the account, signs the visitor in and
    // returns what Paddle.js needs, so the $3 checkout opens on the same page.
    if (pathname === "/api/public/founding/signup" && req.method === "POST") {
      if (!isSameOriginPost(req.headers)) { jsonResponse(res, 403, { error: "Open tagioo.com/founding to sign up." }); return; }
      // Signed in already: say as whom, and let the visitor choose which account pays.
      // The session of a deleted workspace opens nothing, so it doesn't stop a new sign-up.
      const signedIn = getSession(req);
      if (signedIn?.role === "customer") {
        if (!checkRateLimit(req, "founding-checkout", 30, 60 * 60 * 1000)) { jsonResponse(res, 429, { error: "Too many attempts. Please try again later." }); return; }
        const current = await readDatabase();
        if (!current.available) { jsonResponse(res, 503, { error: "Billing is temporarily unavailable. Please try again." }); return; }
        const tenant = (current.data.tenants || []).find((item) => item.id === signedIn.tenantId);
        if (tenant) { jsonResponse(res, 409, foundingSignedInAs(tenant, signedIn)); return; }
      }
      // A merchant sent here by the Tagioo Shopify app pays in Shopify admin only.
      if (readShopifyHandoffCookie(parseCookies(req.headers.cookie).tg_shopify, signSession)) {
        jsonResponse(res, 409, { code: "shopify_app", url: "/signup", error: "Your store came from the Tagioo Shopify app, so your plan is billed by Shopify." });
        return;
      }
      if (!checkRateLimit(req, "founding-signup", 10, 60 * 60 * 1000)) { jsonResponse(res, 429, { error: "Too many attempts. Please try again in an hour, or message us." }); return; }
      const body = await readJson(req, 4096).catch(() => ({}));
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const bdOffer = marketingRegion(req) === "bd" && bdOfferPublic(config.eps, config.appUrl);
      const plan = bdOffer ? BD_OFFER.plan : FOUNDING_PLANS.includes(body.plan) ? body.plan : "";
      const billingCycle = bdOffer && body.cycle === "bimonthly" ? "bimonthly" : "monthly";
      const storePlatform = String(body.platform || "");
      // "company" is a hidden field that only form-filling bots complete.
      // A page opened before this field existed sends no address; a wrong one is refused.
      if (body.company || !plan || email.length > 254 || password.length > 200 || !FOUNDING_PLATFORMS.includes(storePlatform) || (body.store && !storeHost(body.store))) {
        jsonResponse(res, 400, { error: "Check your details and try again." });
        return;
      }
      // After the first month a Shopify store is billed by Shopify in USD, so it can't be
      // promised the taka price: it starts in the Shopify app instead.
      if (bdOffer && storePlatform === "shopify") {
        jsonResponse(res, 409, { code: "shopify_store", url: "/shopify", error: "Shopify stores pay through Shopify." });
        return;
      }
      // The Bangla form asks for a mobile number: EPS wants one, and the owner calls or messages on it.
      // Elsewhere it is optional, and saved with its country code so WhatsApp links work.
      const typedPhone = String(body.phone || "").trim();
      const phoneDigits = phoneE164Digits(typedPhone, detectCountryCode(req));
      const phone = bdOffer ? bdMobile(typedPhone) : /^\d{8,15}$/.test(phoneDigits) ? `+${phoneDigits}` : "";
      if (bdOffer && !phone) { jsonResponse(res, 400, { error: "Enter a valid Bangladesh mobile number." }); return; }
      if (!bdOffer && !paddleCatalogReady()) {
        jsonResponse(res, 503, { code: "checkout_unavailable", url: `/signup?plan=${plan}&cycle=monthly`, error: "Card checkout isn't available right now." });
        return;
      }
      // Same country rule as POST /signup.
      const forcedCurrency = parseCookies(req.headers.cookie).tg_currency;
      const detected = detectCountryCode(req);
      const country = forcedCurrency === "BDT" ? "BD" : forcedCurrency === "USD" && detected === "BD" ? "OTHER" : detected || "OTHER";
      const values = { fullName: nameFromEmail(email), email, phone, password, confirmPassword: password, plan, billingCycle, storePlatform, storeUrl: body.store, country };
      const check = await validateSignupInput(values);
      const visitor = tagiooPageVisitorContext(req, bdOffer ? "/foundingbd" : "/founding");
      const result = check.ok ? await addCustomerSignup(values, visitor, { foundingCheckout: true }) : check;
      if (!result.ok) {
        const exists = (result.errors || []).some((message) => /already exists/i.test(message));
        jsonResponse(res, exists ? 409 : 400, exists
          ? { code: "account_exists", url: "/login", error: "You already have a Tagioo account with this email." }
          : { error: (result.errors || ["Signup failed."]).join(" ") });
        return;
      }
      invalidateOwnerDashboardCache();
      const eventId = funnelEventId(body.event_id) || `signup_${result.account.id}`;
      sendTagiooSignupToMetaCapi({ email, phone, country }, eventId, visitor, result.account.tenantId).catch(() => {});
      const loaded = await readDatabase();
      const tenant = (loaded.data?.tenants || []).find((item) => item.id === result.account.tenantId);
      const account = { username: result.account.username, role: "customer", tenantId: result.account.tenantId, accountId: result.account.id };
      res.setHeader("set-cookie", `sgtm_session=${makeSessionCookie(account)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=43200`);
      jsonResponse(res, 201, { eventId, userId: result.account.tenantId, capiDirect: tagiooCapiDirect(), checkout: tenant ? foundingCheckoutFor(tenant, loaded.data, detectCountryCode(req)) : null, eps: Boolean(tenant && bdOfferFor(tenant, loaded.data)) });
      return;
    }

    // Reopens the checkout for an account made on this page (overlay closed, page
    // reloaded, or another plan picked).
    if (pathname === "/api/public/founding/checkout" && req.method === "POST") {
      if (!isSameOriginPost(req.headers)) { jsonResponse(res, 403, { error: "Open tagioo.com/founding to pay." }); return; }
      const session = getSession(req);
      if (session?.role !== "customer") { jsonResponse(res, 401, { code: "signed_out", url: "/login", error: "Sign in to continue." }); return; }
      if (!checkRateLimit(req, "founding-checkout", 30, 60 * 60 * 1000)) { jsonResponse(res, 429, { error: "Too many attempts. Please try again later." }); return; }
      const body = await readJson(req, 2048).catch(() => ({}));
      let loaded = await readDatabase();
      let tenant = loaded.available ? (loaded.data.tenants || []).find((item) => item.id === session.tenantId) : null;
      if (!loaded.available) { jsonResponse(res, 503, { error: "Billing is temporarily unavailable. Please try again." }); return; }
      if (!tenant) { jsonResponse(res, 401, { code: "signed_out", url: "/login", error: "Sign in to continue." }); return; }
      // email: the account the page showed. Another one may have signed in since, in another tab.
      const current = foundingSignedInAs(tenant, session);
      if (body.email && String(body.email).trim().toLowerCase() !== current.email) { jsonResponse(res, 409, current); return; }
      if (requiresShopifyBilling(tenant)) { jsonResponse(res, 409, { code: "shopify_app", url: "/", error: "Your plan is managed in the Tagioo app in Shopify admin." }); return; }
      // setup: whether Tagioo does the setup for this customer (two months paid together).
      if (tenant.plan !== "Free") { jsonResponse(res, 200, { active: true, plan: tenant.plan, setup: Number(tenant.foundingOffer?.months || 1) > 1 }); return; }
      const plan = FOUNDING_PLANS.includes(body.plan) ? body.plan : FOUNDING_PLANS.includes(tenant.pendingPlan) ? tenant.pendingPlan : "Pro";
      const staysOn = tenant.pendingBillingCycle || "monthly";
      const billingCycle = !epsAvailableFor(tenant) ? "monthly" : ["monthly", "bimonthly"].includes(body.cycle) ? body.cycle : staysOn;
      if (tenant.pendingPlan !== plan || staysOn !== billingCycle) {
        const staged = await selectCustomerPlan({ plan, billingCycle }, session);
        if (!staged.ok) { jsonResponse(res, staged.status || 400, { error: (staged.errors || ["Could not change the plan."]).join(" ") }); return; }
        invalidateOwnerDashboardCache();
        loaded = await readDatabase();
        tenant = (loaded.data.tenants || []).find((item) => item.id === session.tenantId);
      }
      jsonResponse(res, 200, { active: false, email: current.email, platform: tenant.signupPlatform || "", userId: tenant.id, capiDirect: tagiooCapiDirect(), checkout: foundingCheckoutFor(tenant, loaded.data, detectCountryCode(req)), eps: Boolean(bdOfferFor(tenant, loaded.data)), cycle: tenant.pendingBillingCycle || "monthly" });
      return;
    }

    // Ad landing pages (Meta campaigns).
    if (pathname === "/shopify" || pathname === "/woocommerce") {
      await servePublicPage(req, res, `${pathname.slice(1)}.html`);
      return;
    }

    if (pathname === "/how-it-works") {
      await servePublicPage(req, res, "how-it-works.html");
      return;
    }

    if (pathname === "/docs") {
      await servePublicPage(req, res, "docs.html");
      return;
    }

    if (pathname === "/refunds") {
      await servePublicPage(req, res, "refunds.html");
      return;
    }

    if (pathname === "/terms") {
      await servePublicPage(req, res, "terms.html");
      return;
    }

    if (pathname === "/privacy") {
      await servePublicPage(req, res, "privacy.html");
      return;
    }

    if (pathname === "/login" && req.method === "GET") {
      if (isAuthenticated(req)) {
        redirect(res, "/");
        return;
      }
      const resetParam = reqUrl.searchParams.get("reset");
      const opts = {
        resetSent: resetParam === "sent",
        resetDone: resetParam === "done",
        shopifyShop: readShopifyHandoffCookie(parseCookies(req.headers.cookie).tg_shopify, signSession)
      };
      htmlResponse(res, 200, loginPage(config.authPassword ? "" : "Set AUTH_PASSWORD in .env before using the panel.", opts));
      return;
    }

    if (pathname === "/forgot-password" && req.method === "POST") {
      if (!checkRateLimit(req, "forgot-password", 5, 60 * 60 * 1000)) { tooManyRequests(res); return; }
      const form = await readForm(req);
      const email = String(form.get("email") || "").trim().toLowerCase();
      if (email) {
        const account = await findCustomerAccountByEmail(email);
        if (account) await emailPasswordLink(account, email);
      }
      res.writeHead(302, { location: "/login?reset=sent", "cache-control": "no-store" });
      res.end();
      return;
    }

    if (pathname === "/reset-password" && req.method === "GET") {
      const token = reqUrl.searchParams.get("token") || "";
      const entry = resetTokens.get(token);
      if (!token || !entry || entry.expires < Date.now()) {
        htmlResponse(res, 400, resetPasswordPage("", ""));
        return;
      }
      htmlResponse(res, 200, resetPasswordPage(token, ""));
      return;
    }

    if (pathname === "/reset-password" && req.method === "POST") {
      const form = await readForm(req);
      const token = String(form.get("token") || "");
      const password = String(form.get("password") || "");
      const confirm = String(form.get("confirm") || "");
      const entry = resetTokens.get(token);
      if (!entry || entry.expires < Date.now()) {
        htmlResponse(res, 400, resetPasswordPage("", "This reset link has expired. Please request a new one."));
        return;
      }
      if (password.length < 8) {
        htmlResponse(res, 400, resetPasswordPage(token, "Password must be at least 8 characters."));
        return;
      }
      if (password !== confirm) {
        htmlResponse(res, 400, resetPasswordPage(token, "Passwords do not match."));
        return;
      }
      const db = await readDatabase();
      const account = (db.data.customerAccounts || []).find((a) => a.username === entry.username);
      if (!account) {
        htmlResponse(res, 400, resetPasswordPage("", "Account not found. Please contact support."));
        return;
      }
      account.passwordHash = hashPassword(password);
      delete account.passwordUnset;
      await writeDatabase(db.data);
      resetTokens.delete(token);
      res.writeHead(302, { location: "/login?reset=done", "cache-control": "no-store" });
      res.end();
      return;
    }

    // Entry point from the Tagioo Shopify app. The signed tg_shopify cookie makes
    // the next signup or login Shopify-billed, so these merchants never reach
    // Paddle or bKash/Nagad (Shopify App Store requirement 1.2.1).
    if (pathname === "/shopify/start" && req.method === "GET") {
      const shop = normalizeShopDomain(reqUrl.searchParams.get("shop"));
      const handoffCookie = shop
        ? [`tg_shopify=${encodeURIComponent(makeShopifyHandoffCookie(shop, signSession))}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SHOPIFY_HANDOFF_TTL_MS / 1000}`]
        : [];
      const session = getSession(req);
      if (session?.role === "customer" && shop) {
        const loaded = await readDatabaseCached();
        const tenant = loaded.available ? (loaded.data.tenants || []).find((item) => item.id === session.tenantId) || null : null;
        if (tenant && tenant.shopifyBillingRequired && tenantShopifyShops(tenant, loaded.data.customerSetupRequests || []).includes(shop)) {
          redirect(res, "/#setupAssistant");
          return;
        }
        htmlResponse(res, 200, shopifyHandoffPage({
          shop,
          workspace: tenant?.name || session.tenantId,
          error: loaded.available ? shopifyAdoptionBlocker(tenant, loaded.data.payments || []) : "Tagioo is temporarily unavailable. Try again shortly."
        }), { "set-cookie": handoffCookie, "cache-control": "no-store" });
        return;
      }
      if (session) {
        redirect(res, "/");
        return;
      }
      res.writeHead(302, {
        location: reqUrl.searchParams.get("account") === "existing" ? "/login" : "/signup",
        "set-cookie": handoffCookie,
        "cache-control": "no-store"
      });
      res.end();
      return;
    }

    // One-click dashboard sign-in from the Tagioo Shopify app. The app signs a
    // short-lived, single-use link for the store's workspace, so a merchant who
    // installed from Shopify never needs the tagioo.com signup or login forms.
    if (pathname === "/shopify/login" && req.method === "GET") {
      if (!checkRateLimit(req, "shopify-login", 30, 10 * 60 * 1000)) { tooManyRequests(res); return; }
      const claims = verifyShopifyAppToken(reqUrl.searchParams.get("token"), config.shopifyAppSecret);
      if (!claims) {
        htmlResponse(res, 400, shopifyNoticePage("This sign-in link has expired. Open Tagioo again from Apps in your Shopify admin."));
        return;
      }
      const loaded = await readDatabaseCached();
      const tenant = loaded.available ? findShopifyWorkspace(loaded.data, claims.shop, claims.tenantId) : null;
      const account = tenant
        ? (loaded.data.customerAccounts || []).find((item) => item.tenantId === tenant.id && item.status === "active")
        : null;
      if (!claimShopifyLoginNonce(claims.nonce, claims.exp)) {
        // A second click on the same link keeps a session already opened by it.
        if (account && getSession(req)?.tenantId === account.tenantId) { redirect(res, "/"); return; }
        htmlResponse(res, 400, shopifyNoticePage("This sign-in link was already used. Open Tagioo again from Apps in your Shopify admin."));
        return;
      }
      if (!account) {
        htmlResponse(res, 404, shopifyNoticePage("No Tagioo workspace is linked to this store yet. Open Tagioo from Apps in your Shopify admin and create one there."));
        return;
      }
      res.writeHead(302, {
        location: "/",
        "set-cookie": [`sgtm_session=${makeSessionCookie({ username: account.username, role: "customer", tenantId: account.tenantId })}; HttpOnly; SameSite=Lax; Path=/; Max-Age=43200`],
        "cache-control": "no-store",
        "referrer-policy": "no-referrer"
      });
      res.end();
      return;
    }

    if (pathname === "/shopify/start" && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "customer") { redirect(res, "/login"); return; }
      const shop = readShopifyHandoffCookie(parseCookies(req.headers.cookie).tg_shopify, signSession);
      if (!shop) { redirect(res, "/"); return; }
      const result = await adoptShopifyBilling(session.tenantId, shop);
      if (!result.ok) {
        htmlResponse(res, result.status || 400, shopifyHandoffPage({ shop, workspace: session.tenantId, error: (result.errors || []).join(" ") }));
        return;
      }
      invalidateOwnerDashboardCache();
      res.writeHead(302, {
        location: "/#setupAssistant",
        "set-cookie": "tg_shopify=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0",
        "cache-control": "no-store"
      });
      res.end();
      return;
    }

    if (pathname === "/signup" && req.method === "GET") {
      if (isAuthenticated(req)) {
        redirect(res, "/");
        return;
      }
      const prefillEmail = reqUrl.searchParams.get("email") || "";
      const cookies = parseCookies(req.headers.cookie);
      const shopifyShop = readShopifyHandoffCookie(cookies.tg_shopify, signSession);
      const rawPlatform = String(reqUrl.searchParams.get("platform") || "").trim().toLowerCase();
      const storePlatform = shopifyShop ? "shopify" : SIGNUP_STORE_PLATFORMS.includes(rawPlatform) ? rawPlatform : "";
      // Carry a chosen paid plan from the pricing page through signup so a
      // paid-plan visitor is routed to payment after registering, not dropped
      // onto the Free/trial dashboard. Only accept known paid plans; anything
      // else (incl. "Free") falls through to the normal free signup. Shopify
      // stores choose paid plans in Shopify admin instead.
      const rawPlan = String(reqUrl.searchParams.get("plan") || "").trim();
      const selectedPlan = ["Starter", "Pro", "Enterprise"].includes(rawPlan) && storePlatform !== "shopify" ? rawPlan : "";
      const rawCycle = String(reqUrl.searchParams.get("cycle") || "").trim();
      const selectedCycle = billingCycleConfig[rawCycle] ? rawCycle : "monthly";
      // Viewing the form is not a lead: bots, link previews and reloads hit this
      // route too. Lead now fires on a valid form submission (POST /signup).
      // tg_vid is a stable per-visitor seed reused as Meta external_id and the
      // GA4 client seed, so Lead -> CompleteRegistration tie to the same visitor.
      const setCookies = [];
      // tg_vid is client-supplied, and it now reaches an inline <script> on this page as
      // well as Meta's hashed external_id and the GA4 client seed. Only accept the shape
      // this server issues (32 hex chars); anything else is treated as absent and a fresh
      // id is minted, so a forged cookie can neither inject markup nor poison match keys.
      let visitorId = /^[0-9a-f]{32}$/.test(String(cookies.tg_vid || "")) ? cookies.tg_vid : "";
      if (!visitorId) {
        visitorId = randomBytes(16).toString("hex");
        setCookies.push(`tg_vid=${visitorId}; Path=/; Max-Age=7776000; SameSite=Lax`);
      }
      const headers = setCookies.length ? { "set-cookie": setCookies } : {};
      htmlResponse(res, 200, signupPage("", { email: prefillEmail, plan: selectedPlan, billingCycle: selectedCycle, storePlatform, shopifyShop }, marketingRegion(req)), headers);
      return;
    }

    if (pathname === "/signup" && req.method === "POST") {
      if (!checkRateLimit(req, "signup", 5, 60 * 60 * 1000)) { tooManyRequests(res); return; }
      const form = await readForm(req);
      const values = Object.fromEntries(form.entries());
      // Only the signed handoff cookie may name a shop; a posted value is ignored.
      delete values.shopifyShop;
      const shopifyShop = readShopifyHandoffCookie(parseCookies(req.headers.cookie).tg_shopify, signSession);
      if (shopifyShop) {
        values.storePlatform = "shopify";
        values.shopifyShop = shopifyShop;
      }
      // The form no longer asks for country: take it from the visitor's location
      // (or the /bd, /global currency choice) so BD visitors keep bKash/Nagad and
      // everyone else gets USD. Unknown → OTHER, never a silent BD default.
      if (!values.country) {
        const forcedCurrency = parseCookies(req.headers.cookie).tg_currency;
        const detected = detectCountryCode(req);
        values.country = forcedCurrency === "BDT" ? "BD"
          : forcedCurrency === "USD" && detected === "BD" ? "OTHER"
          : (detected || "OTHER");
      }
      // Shopify stores pay through Shopify App Pricing, never a Tagioo checkout.
      if (values.storePlatform === "shopify") {
        values.plan = "";
        values.billingCycle = "";
      }
      // Don't create the account yet — validate, then email a code. The account
      // is only created once the code is confirmed at POST /verify, so an
      // unverified email never becomes a usable login.
      const check = await validateSignupInput(values);
      if (!check.ok) {
        htmlResponse(res, 400, signupPage((check.errors || ["Signup failed."]).join(" "), values, marketingRegion(req)));
        return;
      }
      pendingSignupStore.sweep();
      const token = randomBytes(32).toString("hex");
      const code = makeVerificationCode();
      // Hash the password NOW. validateSignupInput has already confirmed the two
      // fields match, so the plaintext has no further use — and this record is
      // persisted to disk, where a plaintext credential must never land.
      const { password, confirmPassword, confirm_password: confirmPasswordAlt, ...safeValues } = values;
      // A valid, submitted signup form is the Lead. One per email per day, so a
      // double submit or a "wrong email, try again" doesn't inflate the count.
      const signupCookies = parseCookies(req.headers.cookie);
      const leadKey = sha256Hex(check.email).slice(0, 16);
      let leadEventId = "";
      if (signupCookies.tg_lead_sent !== leadKey) {
        const vid = /^[0-9a-f]{32}$/.test(String(signupCookies.tg_vid || "")) ? signupCookies.tg_vid : "";
        const leadVisitor = { ...(tagiooVisitorContext(req) || {}), vid };
        leadEventId = `lead_${token.slice(0, 24)}`;
        // Browser GTM owns GA4 generate_lead delivery (pushed once on /verify,
        // like sign_up); this direct CAPI copy shares its event_id for dedup.
        sendTagiooLeadToMetaCapi(leadVisitor, leadEventId, { ...safeValues, email: check.email }).catch(() => {});
      }
      // The store persists only `values`, so the Lead id rides along under a
      // private key and is stripped before the account is created.
      pendingSignupStore.put(token, {
        values: { ...safeValues, passwordHash: hashPassword(password), ...(leadEventId ? { __leadEventId: leadEventId } : {}) },
        email: check.email,
        code,
        expires: Date.now() + SIGNUP_VERIFY_TTL_MS,
        attempts: 0,
        resendAt: Date.now() + 30 * 1000
      });
      emailVerificationCode(check.email, values.fullName, code).catch(() => {});
      const redirectCookies = [`tg_signup=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SIGNUP_VERIFY_TTL_MS / 1000}`];
      if (leadEventId) redirectCookies.push(`tg_lead_sent=${leadKey}; Path=/; Max-Age=86400; SameSite=Lax`);
      res.writeHead(302, {
        location: "/verify",
        "set-cookie": redirectCookies,
        "cache-control": "no-store"
      });
      res.end();
      return;
    }

    if (pathname === "/verify" && req.method === "GET") {
      const token = parseCookies(req.headers.cookie).tg_signup || "";
      const pending = pendingSignupStore.get(token);
      if (isAuthenticated(req) && !confirmingTenantId(pending, getSession(req))) { redirect(res, "/"); return; }
      if (!token || !pending) {
        redirect(res, "/signup");
        return;
      }
      // Hand the browser pixel the server Lead's event_id exactly once, so
      // reloading /verify can't create unmatched browser Leads.
      const leadEventId = String(pending.values?.__leadEventId || "");
      if (leadEventId) {
        delete pending.values.__leadEventId;
        pendingSignupStore.put(token, pending);
      }
      htmlResponse(res, 200, verifyPage({ signup: pending.values, email: pending.email, leadEventId }));
      return;
    }

    if (pathname === "/verify/resend" && req.method === "POST") {
      const token = parseCookies(req.headers.cookie).tg_signup || "";
      const pending = pendingSignupStore.get(token);
      if (!token || !pending) {
        redirect(res, "/signup");
        return;
      }
      if (Date.now() < pending.resendAt) {
        htmlResponse(res, 429, verifyPage({ signup: pending.values, email: pending.email, error: "Please wait a moment before requesting another code." }));
        return;
      }
      pending.code = makeVerificationCode();
      pending.expires = Date.now() + SIGNUP_VERIFY_TTL_MS;
      pending.attempts = 0;
      pending.resendAt = Date.now() + 30 * 1000;
      // The record is a detached copy once it lives in SQLite, so mutations only
      // take effect when written back.
      pendingSignupStore.put(token, pending);
      emailVerificationCode(pending.email, pending.values.fullName, pending.code).catch(() => {});
      htmlResponse(res, 200, verifyPage({ signup: pending.values, email: pending.email, info: "A new code is on its way to your inbox." }));
      return;
    }

    if (pathname === "/verify" && req.method === "POST") {
      if (!checkRateLimit(req, "verify", 10, 60 * 60 * 1000)) { tooManyRequests(res); return; }
      const token = parseCookies(req.headers.cookie).tg_signup || "";
      const pending = pendingSignupStore.get(token);
      if (!token || !pending) {
        if (token) pendingSignupStore.delete(token);
        htmlResponse(res, 400, signupPage("Your verification session expired. Please sign up again."));
        return;
      }
      const form = await readForm(req);
      const submitted = String(form.get("code") || "").trim();
      pending.attempts += 1;
      if (pending.attempts > 6) {
        pendingSignupStore.delete(token);
        htmlResponse(res, 400, signupPage("Too many incorrect attempts. Please sign up again."));
        return;
      }
      // Persist the attempt count before answering, so the brute-force ceiling
      // survives a restart instead of silently resetting to zero.
      pendingSignupStore.put(token, pending);
      if (submitted !== pending.code) {
        htmlResponse(res, 400, verifyPage({ signup: pending.values, email: pending.email, error: "Incorrect code. Check your email and try again." }));
        return;
      }

      // A workspace opened on /founding already exists: confirm its email and
      // continue on the Free plan.
      if (pending.values?.confirmTenantId) {
        const tenantId = confirmingTenantId(pending, getSession(req));
        pendingSignupStore.delete(token);
        if (tenantId && await markEmailVerified(tenantId, pending.email)) {
          await releaseUnpaidSignupToFree(tenantId).catch(() => ({ released: false }));
          invalidateOwnerDashboardCache();
        }
        redirect(res, tenantId ? "/" : "/login");
        return;
      }

      // Code confirmed — now create the account.
      const { __leadEventId, ...values } = pending.values;
      const signupVisitor = tagiooVisitorContext(req);
      const result = await addCustomerSignup(values, signupVisitor);
      if (!result.ok) {
        htmlResponse(res, 400, signupPage((result.errors || ["Signup failed."]).join(" "), values, marketingRegion(req)));
        return;
      }
      pendingSignupStore.delete(token);
      invalidateOwnerDashboardCache();

      // Account creation precedes checkout; signup is not a paid conversion.
      const signupEventId = `signup_${result.account.id}`;
      // Browser GTM owns GA4 signup delivery. Meta CAPI shares its event ID for deduplication.
      sendTagiooSignupToMetaCapi(values, signupEventId, signupVisitor, result.account.tenantId).catch(() => {});
      // Keep the snapshot: a paid upgrade is confirmed later in an owner session,
      // where the buyer's own request context is no longer available.

      // If the visitor picked a paid plan on the pricing page, don't drop them
      // on the Free/trial dashboard — stage the upgrade as pending_payment
      // (issues an invoice, keeps limits at Free until owner confirms) and send
      // them to the billing view to pay via bKash/Nagad. Payment is manual:
      // owner verifies the transaction, then confirmPayment flips to active.
      // Paid plan → stage the upgrade and route to the standalone /checkout page
      // where they must submit a bKash/Nagad transaction ID before the dashboard
      // opens. Free signups go straight in.
      const chosenPlan = String(values.plan || "").trim();
      let landing = "/#customerContainers";
      if (["Starter", "Pro", "Enterprise"].includes(chosenPlan)) {
        if (result.checkout) {
          landing = "/checkout";
          // Paid plan staged at signup — the SaaS InitiateCheckout. Reuse this
          // request's own visitor context rather than the stored snapshot; it was
          // written moments ago and this is the same visit.
          trackTagiooCheckoutStep("initiate_checkout", {
            tenantId: result.account.tenantId,
            plan: chosenPlan,
            amount: result.payment?.amount,
            orderId: result.payment?.invoiceNo,
            visitor: signupVisitor
          }).catch(() => {});
        }
      }

      const account = {
        username: result.account.username,
        role: "customer",
        tenantId: result.account.tenantId,
        accountId: result.account.id
      };
      htmlResponse(res, 200, signupCompletePage(signupEventId, landing), {
        "set-cookie": [
          `sgtm_session=${makeSessionCookie(account)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=43200`,
          `tg_signup=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`,
          // The handoff is consumed; it must not mark a later login on this browser.
          `tg_shopify=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`
        ],
        "cache-control": "no-store"
      });
      return;
    }

    if (pathname === "/checkout" && req.method === "GET") {
      // A Paddle payment link works without signing in: the person may open the email on
      // another phone. The transaction already carries their account, plan and price.
      const linkTransaction = paddleLinkTransaction(reqUrl.searchParams.get("_ptxn"));
      if (linkTransaction && config.paddleClientToken) {
        res.setHeader("cache-control", "no-store");
        htmlResponse(res, 200, paymentLinkPage(await foundingWhatsAppUrl()));
        return;
      }
      const session = getSession(req);
      if (!session || session.role !== "customer") { redirect(res, "/login"); return; }
      const loaded = await readDatabase();
      const tenant = loaded.available ? (loaded.data.tenants || []).find((t) => t.id === session.tenantId) : null;
      // Nothing to pay for (free, already claimed, or already active) → dashboard.
      if (!tenant || !checkoutRequired(tenant, loaded.data)) { redirect(res, "/"); return; }
      htmlResponse(res, 200, checkoutPage({ instructions: paymentInstructionsFor(tenant, loaded.data), paddle: await paddleCheckoutPageConfig(tenant, loaded.data, detectCountryCode(req)) }));
      return;
    }

    // "Not now — continue on the Free plan": drops the unpaid invoice and opens
    // the dashboard on Free. Same release the next login would perform, so the
    // customer isn't stuck behind the wall for the rest of this session.
    if (pathname === "/checkout/skip" && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "customer") { redirect(res, "/login"); return; }
      const loaded = await readDatabaseCached();
      const tenant = loaded.available ? (loaded.data.tenants || []).find((t) => t.id === session.tenantId) : null;
      // Free workspaces need a confirmed email address first.
      if (tenant?.emailUnverified) {
        if (!checkRateLimit(req, "verify-send", 5, 60 * 60 * 1000)) { tooManyRequests(res); return; }
        const token = startEmailConfirmation(tenant);
        res.setHeader("set-cookie", `tg_signup=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SIGNUP_VERIFY_TTL_MS / 1000}`);
        redirect(res, "/verify");
        return;
      }
      const released = await releaseUnpaidSignupToFree(session.tenantId).catch(() => ({ released: false }));
      if (released.released) invalidateOwnerDashboardCache();
      redirect(res, "/");
      return;
    }

    // EPS sends the customer back here (no session needed: the page shows no
    // account details). The outcome in the URL only picks the wording; EPS's
    // status API decides whether it is paid.
    const epsReturn = pathname.match(/^\/payments\/eps\/return\/(\d{10,24})\/(success|fail|cancel)$/);
    if (epsReturn && ["GET", "POST"].includes(req.method)) {
      if (!config.eps.ready) { redirect(res, "/#billing"); return; }
      if (!checkRateLimit(req, "eps-return", 120, 10 * 60 * 1000)) { tooManyRequests(res); return; }
      const [, checkoutId, outcome] = epsReturn;
      const settled = await settleEpsCheckout(checkoutId);
      const tries = Math.min(20, Math.max(0, Number(reqUrl.searchParams.get("try")) || 0));
      const state = ["paid", "review"].includes(settled.state) ? settled.state
        : settled.state === "unknown" || outcome !== "success" ? "failed"
        : tries < 12 ? "checking" : "slow";
      let bookingUrl = "";
      const returned = getEpsCheckouts().get(checkoutId);
      if (returned?.offer) {
        // A typo in the hand-edited file must not break this page: the link falls back to email.
        const marketing = await readFile(MARKETING_CONTENT_PATH, "utf8").then(JSON.parse).catch(() => ({}));
        bookingUrl = foundingLinks(marketing).booking;
      }
      htmlResponse(res, 200, epsReturnPage(state, state === "checking" ? `${pathname}?try=${tries + 1}` : "", bookingUrl, Boolean(bookingUrl) && returned.billingCycle === "bimonthly"));
      return;
    }

    if (pathname === "/checkout/eps" && req.method === "POST") {
      if (!checkRateLimit(req, "eps-checkout", 20, 60 * 60 * 1000)) { tooManyRequests(res); return; }
      const session = getSession(req);
      if (!session || session.role !== "customer") { redirect(res, "/login"); return; }
      const result = await startEpsCheckout("plan", session, req);
      if (result.ok) {
        trackEpsPaymentStarted(session, result.checkout, req);
        redirect(res, result.redirectUrl);
        return;
      }
      const loaded = await readDatabase();
      const tenant = loaded.available ? (loaded.data.tenants || []).find((t) => t.id === session.tenantId) : null;
      if (!tenant || !checkoutRequired(tenant, loaded.data)) { redirect(res, "/#billing"); return; }
      htmlResponse(res, result.status || 400, checkoutPage({
        instructions: paymentInstructionsFor(tenant, loaded.data),
        paddle: await paddleCheckoutPageConfig(tenant, loaded.data, detectCountryCode(req)),
        error: result.errors.join(" ")
      }));
      return;
    }

    if (pathname === "/checkout" && req.method === "POST") {
      if (!checkRateLimit(req, "payment-claim", 10, 60 * 60 * 1000)) { tooManyRequests(res); return; }
      const session = getSession(req);
      if (!session || session.role !== "customer") { redirect(res, "/login"); return; }
      const form = await readForm(req);
      const values = Object.fromEntries(form.entries());
      const result = await submitPaymentClaim(values, session);
      if (result.ok) {
        invalidateOwnerDashboardCache();
        // Same as /api/customer/payment-claim: capture the buyer's own match
        // signals now, since the Purchase fires later in an owner session.
        saveTagiooVisitorContext(session.tenantId, tagiooVisitorContext(req)).catch(() => {});
        redirect(res, "/#billing");
        return;
      }
      // Re-render with errors; reload the tenant for fresh payment instructions.
      const loaded = await readDatabase();
      const tenant = loaded.available ? (loaded.data.tenants || []).find((t) => t.id === session.tenantId) : null;
      if (!tenant || !checkoutRequired(tenant, loaded.data)) { redirect(res, "/"); return; }
      htmlResponse(res, 400, checkoutPage({
        instructions: paymentInstructionsFor(tenant, loaded.data),
        paddle: await paddleCheckoutPageConfig(tenant, loaded.data, detectCountryCode(req)),
        error: (result.errors || ["Payment submission failed."]).join(" "),
        values
      }));
      return;
    }

    if (pathname === "/login" && req.method === "POST") {
      if (!checkRateLimit(req, "login", 10, 60 * 1000)) { tooManyRequests(res); return; }
      const form = await readForm(req);
      const username = form.get("username") || "";
      const password = form.get("password") || "";
      const account = await authenticateLogin(username, password);

      if (!account) {
        htmlResponse(res, 401, loginPage("Invalid username or password.", { shopifyShop: readShopifyHandoffCookie(parseCookies(req.headers.cookie).tg_shopify, signSession) }));
        return;
      }

      let location = account.role === "customer" && account.releaseUnpaidSignup ? "/checkout" : "/";
      const loginCookies = [`sgtm_session=${makeSessionCookie(account)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=43200`];
      const shopifyShop = account.role === "customer" ? readShopifyHandoffCookie(parseCookies(req.headers.cookie).tg_shopify, signSession) : "";
      if (shopifyShop) {
        const adopted = await adoptShopifyBilling(account.tenantId, shopifyShop).catch(() => ({ ok: false }));
        if (adopted.ok) {
          invalidateOwnerDashboardCache();
          location = "/#setupAssistant";
          loginCookies.push("tg_shopify=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0");
        } else {
          // Explains why this workspace can't be Shopify-billed (e.g. an external plan).
          location = `/shopify/start?shop=${encodeURIComponent(shopifyShop)}`;
        }
      }
      res.writeHead(302, {
        location,
        "set-cookie": loginCookies,
        "cache-control": "no-store"
      });
      res.end();
      return;
    }

    if (pathname === "/logout") {
      res.writeHead(302, {
        location: "/login",
        "set-cookie": "sgtm_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0",
        "cache-control": "no-store"
      });
      res.end();
      return;
    }

    if (pathname === "/api/orders/webhook" && req.method === "POST") {
      if (!isOrderWebhookAuthorized(req)) {
        jsonResponse(res, 401, { error: "Order webhook is not authorized." });
        return;
      }
      const body = await readJson(req);
      const result = await addOrderWebhook(body);
      jsonResponse(res, result.ok ? 202 : 400, result.ok ? { order: result.order, created: result.created } : { errors: result.errors });
      return;
    }

    // Native WooCommerce webhook target. WooCommerce cannot send custom headers;
    // it signs the raw body with HMAC-SHA256 (base64) in x-wc-webhook-signature
    // using the webhook Secret field, so this verifies against the raw bytes and
    // must stay above the session auth gate below.
    if (pathname === "/api/orders/woocommerce" && req.method === "POST") {
      const tenantParam = sanitizeId(reqUrl.searchParams.get("tenant") || "");
      const requestedContainerId = normalizeContainerId(reqUrl.searchParams.get("container") || "");
      // Per-tenant secret (generated from the customer dashboard) wins; the
      // global ORDER_WEBHOOK_SECRET stays as fallback for single-tenant setups.
      const loadedForSecret = await readDatabase();
      const webhookTenant = loadedForSecret.available
        ? (loadedForSecret.data.tenants || []).find((item) => item.id === tenantParam)
        : null;
      if (requestedContainerId && !customerContainerRequests(loadedForSecret.data?.customerSetupRequests || [], tenantParam)
        .some((request) => request.id === requestedContainerId)) {
        jsonResponse(res, 404, { error: "The selected tracking container was not found." });
        return;
      }
      const perTenantSecret = loadedForSecret.available ? tenantWebhookSecret(loadedForSecret.data, tenantParam) : "";
      const webhookSecret = perTenantSecret || config.orderWebhookSecret;
      if (!webhookSecret) {
        jsonResponse(res, 503, { error: "No webhook secret is configured. Generate one from the Setup Assistant." });
        return;
      }
      let rawBody;
      try {
        rawBody = await readRawBody(req);
      } catch (error) {
        jsonResponse(res, 413, { error: error.message });
        return;
      }
      const rawText = rawBody.toString("utf8");
      // WooCommerce verifies a new webhook with a form-encoded ping (webhook_id=N).
      // deliver_ping() skips the normal delivery path and sends NO signature
      // header, so the ping must be accepted before the signature check.
      if (/^webhook_id=\d+$/.test(rawText.trim())) {
        jsonResponse(res, 200, { ping: true });
        return;
      }
      if (!isWooOrderWebhookAuthorized(req, rawBody, webhookSecret)) {
        jsonResponse(res, 401, { error: "Invalid WooCommerce webhook signature." });
        return;
      }
      let payload;
      try {
        payload = JSON.parse(rawText);
      } catch {
        jsonResponse(res, 400, { error: "Invalid JSON payload." });
        return;
      }
      const primaryId = primaryContainerId(webhookTenant, loadedForSecret.data?.customerSetupRequests || []);
      const containerId = requestedContainerId === primaryId ? "" : requestedContainerId;
      const result = await addOrderWebhook({
        ...normalizeWooOrderPayload(payload, tenantParam),
        container_id: containerId
      });
      jsonResponse(res, result.ok ? 202 : 400, result.ok ? { order: result.order, created: result.created } : { errors: result.errors });
      return;
    }

    // Laravel Bridge purchase endpoint. The Bridge writes to a local outbox and
    // sends after the checkout response; this endpoint verifies its per-tenant
    // HMAC and then reuses the same deduplicated recovery path as WooCommerce.
    if (pathname === "/api/orders/laravel" && req.method === "POST") {
      let rawBody;
      try {
        rawBody = await readRawBody(req, 250000);
      } catch (error) {
        jsonResponse(res, 413, { error: error.message });
        return;
      }
      let payload;
      try {
        payload = JSON.parse(rawBody.toString("utf8"));
      } catch {
        jsonResponse(res, 400, { error: "Invalid JSON payload." });
        return;
      }
      const tenantId = sanitizeId(payload.tenant_id || payload.tenantId || "");
      const requestedContainerId = normalizeContainerId(payload.container_id || payload.containerId || "");
      const loadedForSecret = await readDatabaseCached();
      const snapshotTenant = loadedForSecret.available ? (loadedForSecret.data.tenants || []).find((item) => item.id === tenantId) : null;
      const secret = snapshotTenant?.laravelBridgeSecret || "";
      if (!tenantId || !secret || !isLaravelBridgeAuthorized(req, rawBody, secret)) {
        jsonResponse(res, 401, { error: "Invalid Laravel Bridge signature." });
        return;
      }
      const containerRequests = loadedForSecret.data?.customerSetupRequests || [];
      if (requestedContainerId && !customerContainerRequests(containerRequests, tenantId)
        .some((request) => request.id === requestedContainerId)) {
        jsonResponse(res, 404, { error: "The selected tracking container was not found." });
        return;
      }
      const bridgeTracking = trackingForContainer(snapshotTenant, containerRequests, requestedContainerId);
      if (String(payload.event_name || "purchase") !== "purchase") {
        jsonResponse(res, 400, { error: "This Bridge version accepts purchase events only." });
        return;
      }
      if (payload.source === "tagioo-cpanel-bridge" && !bridgeTracking?.laravelSelfService?.active) {
        jsonResponse(res, 409, { error: "Activate Laravel tracking from the Tagioo dashboard before sending orders." });
        return;
      }
      const result = await addOrderWebhook({
        ...payload,
        tenant_id: tenantId,
        container_id: requestedContainerId === primaryContainerId(snapshotTenant, containerRequests) ? "" : requestedContainerId,
        order_id: payload.order_id || payload.event_id,
        source: payload.source === "tagioo-cpanel-bridge" ? "tagioo-cpanel-bridge" : "tagioo-laravel-bridge"
      });
      jsonResponse(res, result.ok ? (result.created ? 202 : 200) : 400, result.ok
        ? { accepted: true, created: result.created, order_id: result.order.id }
        : { errors: result.errors });
      return;
    }

    // Shopify verifies the original webhook; the app signs this second hop with
    // the tenant-specific integration token before Tagioo accepts the order.
    if (pathname === "/api/orders/shopify" && req.method === "POST") {
      const tenantId = sanitizeId(reqUrl.searchParams.get("tenant") || "");
      let rawBody;
      try {
        rawBody = await readRawBody(req, 500000);
      } catch (error) {
        jsonResponse(res, 413, { error: error.message });
        return;
      }
      const loadedForSecret = await readDatabaseCached();
      const tenant = loadedForSecret.available ? (loadedForSecret.data.tenants || []).find((item) => item.id === tenantId) : null;
      const matchedIntegration = tenant
        ? scopedTrackingEntries(tenant, loadedForSecret.data.customerSetupRequests || []).find((entry) =>
          entry.tracking?.shopify?.integrationToken
          && isShopifyIntegrationAuthorized(req, rawBody, entry.tracking.shopify.integrationToken)
        )
        : null;
      if (!tenantId || !matchedIntegration) {
        jsonResponse(res, 401, { error: "Invalid Shopify integration signature." });
        return;
      }
      let payload;
      try {
        payload = JSON.parse(rawBody.toString("utf8"));
      } catch {
        jsonResponse(res, 400, { error: "Invalid JSON payload." });
        return;
      }
      const primaryId = primaryContainerId(tenant, loadedForSecret.data.customerSetupRequests || []);
      const containerId = matchedIntegration.containerId === primaryId ? "" : matchedIntegration.containerId;
      const result = await addOrderWebhook({ ...payload, shop_domain: matchedIntegration.tracking.shopify.shop, tenant_id: tenantId, container_id: containerId, source: "tagioo-shopify-app" });
      jsonResponse(res, result.ok ? (result.created ? 202 : 200) : 400, result.ok
        ? { accepted: true, created: result.created, order_id: result.order.id }
        : { errors: result.errors });
      return;
    }

    // Shopify App Pricing is the payment authority for connected Shopify
    // merchants. The app queries Shopify's Partner API, then signs this
    // tenant-scoped entitlement update with the existing integration token.
    if (pathname === "/api/integrations/shopify/subscription" && req.method === "POST") {
      const tenantId = sanitizeId(reqUrl.searchParams.get("tenant") || "");
      let rawBody;
      try {
        rawBody = await readRawBody(req, 100000);
      } catch (error) {
        jsonResponse(res, 413, { error: error.message });
        return;
      }
      const loadedForSecret = await readDatabaseCached();
      const tenant = loadedForSecret.available ? (loadedForSecret.data.tenants || []).find((item) => item.id === tenantId) : null;
      const matchedIntegration = tenant
        ? scopedTrackingEntries(tenant, loadedForSecret.data.customerSetupRequests || []).find((entry) =>
          entry.tracking?.shopify?.integrationToken
          && isShopifyIntegrationAuthorized(req, rawBody, entry.tracking.shopify.integrationToken)
        )
        : null;
      if (!tenantId || !matchedIntegration) {
        jsonResponse(res, 401, { error: "Invalid Shopify integration signature." });
        return;
      }
      let payload;
      try {
        payload = JSON.parse(rawBody.toString("utf8"));
      } catch {
        jsonResponse(res, 400, { error: "Invalid JSON payload." });
        return;
      }
      const normalized = normalizeShopifyBillingState(payload);
      const configuredShop = String(matchedIntegration.tracking.shopify.shop || "").toLowerCase();
      if (!normalized.ok || normalized.value?.shop !== configuredShop) {
        jsonResponse(res, 400, { error: normalized.error || "The Shopify subscription does not match this connected store." });
        return;
      }
      const result = await syncShopifySubscription(tenantId, matchedIntegration.containerId, normalized.value);
      if (result.ok) {
        invalidateCustomerDashboardCache(tenantId);
        invalidateOwnerDashboardCache();
      }
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok
        ? { accepted: true, plan: result.tenant.plan, subscriptionStatus: result.tenant.subscriptionStatus }
        : { errors: result.errors });
      return;
    }

    if (pathname === "/api/integrations/shopify/privacy" && req.method === "POST") {
      const tenantId = sanitizeId(reqUrl.searchParams.get("tenant") || "");
      let rawBody;
      try {
        rawBody = await readRawBody(req, 250000);
      } catch (error) {
        jsonResponse(res, 413, { error: error.message });
        return;
      }
      const loadedForSecret = await readDatabaseCached();
      const tenant = loadedForSecret.available ? (loadedForSecret.data.tenants || []).find((item) => item.id === tenantId) : null;
      const privacyEntries = tenant ? [
        ...scopedTrackingEntries(tenant, loadedForSecret.data.customerSetupRequests || []),
        ...(loadedForSecret.data.shopifyPrivacyRoutes || []).filter((route) => route.tenantId === tenantId)
          .map((route) => ({ containerId: route.containerId, tracking: { shopify: route }, archived: true }))
      ] : [];
      const matchedIntegration = tenant
        ? privacyEntries.find((entry) =>
          entry.tracking?.shopify?.integrationToken
          && isShopifyIntegrationAuthorized(req, rawBody, entry.tracking.shopify.integrationToken)
        )
        : null;
      const privacyToken = String(req.headers["x-tagioo-privacy-token"] || "");
      const redacted = (loadedForSecret.data?.shopifyPrivacyRedactions || []).find((entry) =>
        entry.tenantId === tenantId && privacyToken && entry.tokenHash === privacyTokenHash(privacyToken)
        && isShopifyIntegrationAuthorized(req, rawBody, privacyToken));
      if (!tenantId || (!matchedIntegration && !redacted)) {
        jsonResponse(res, 401, { error: "Invalid Shopify integration signature." });
        return;
      }
      let requestPayload;
      try {
        requestPayload = JSON.parse(rawBody.toString("utf8"));
      } catch {
        jsonResponse(res, 400, { error: "Invalid JSON payload." });
        return;
      }
      const topic = String(requestPayload.topic || "").toUpperCase();
      const payload = requestPayload.payload || {};
      const requestedShop = String(requestPayload.shop || payload.shop_domain || "").toLowerCase();
      if (!matchedIntegration && redacted) {
        if (topic === "SHOP_REDACT" && privacyTokenHash(requestedShop) === redacted.shopHash) {
          jsonResponse(res, 200, { accepted: true, removed: 0 });
        } else jsonResponse(res, 400, { error: "Invalid Shopify privacy request." });
        return;
      }
      const configuredShop = String(matchedIntegration.tracking.shopify.shop || "").toLowerCase();
      if (!["CUSTOMERS_DATA_REQUEST", "CUSTOMERS_REDACT", "SHOP_REDACT"].includes(topic)
        || String(requestPayload.shop || payload.shop_domain || "").toLowerCase() !== configuredShop) {
        jsonResponse(res, 400, { error: "Invalid Shopify privacy request." });
        return;
      }
      const primaryId = primaryContainerId(tenant, loadedForSecret.data.customerSetupRequests || []);
      const containerId = matchedIntegration.containerId === primaryId ? "" : matchedIntegration.containerId;
      const options = {
        tenantId,
        shop: configuredShop,
        containerId,
        customer: payload.customer || {},
        orderIds: payload.orders_requested || payload.orders_to_redact || []
      };

      if (topic === "CUSTOMERS_DATA_REQUEST") {
        const orders = shopifyCustomerOrders(loadedForSecret.data.orders || [], options);
        const account = (loadedForSecret.data.customerAccounts || []).find((item) => item.tenantId === tenantId);
        const recipient = account?.email || account?.username || tenant.email || tenant.username || "";
        const sent = await sendEmail({
          to: recipient,
          subject: `Shopify customer data request for ${configuredShop}`,
          bodyHtml: shopifyPrivacyEmailBody(configuredShop, payload, orders)
        });
        if (!sent.ok) {
          jsonResponse(res, 503, { error: "Could not deliver the customer data report to the merchant." });
          return;
        }
        await recordProtectedDataAccess({
          actor: "shopify-app",
          action: "shopify_customer_data_disclosed_to_merchant",
          tenantId,
          recordId: payload.data_request?.id,
          count: orders.length
        });
        jsonResponse(res, 200, { accepted: true, records: orders.length });
        return;
      }

      const result = await withDbLock(async () => {
        const loaded = await readDatabase();
        if (!loaded.available) return { ok: false };
        const data = loaded.data;
        const freshTenant = (data.tenants || []).find((item) => item.id === tenantId);
        retainShopifyPrivacyRoute(data, freshTenant, matchedIntegration.containerId,
          matchedIntegration.tracking, containerId);
        const before = (data.orders || []).length;
        const deletionOptions = { ...options, allForShop: topic === "SHOP_REDACT" };
        await redactShopifyBackups(backupsDir, config.dataEncryptionKey, deletionOptions);
        data.orders = removeShopifyOrders(data.orders || [], deletionOptions);
        await writeDatabase(data);
        return { ok: true, removed: before - data.orders.length };
      });
      if (!result.ok) {
        jsonResponse(res, 503, { error: "Tagioo data store is unavailable." });
        return;
      }
      if (topic === "SHOP_REDACT" && !matchedIntegration.archived) {
        const disconnected = await syncShopifySubscription(tenantId, matchedIntegration.containerId, {
          shop: configuredShop,
          plan: "Free",
          status: "disconnected",
          billingPeriod: "",
          cycleStart: "",
          cycleEnd: "",
          cancelAtEndOfCycle: false,
          amount: 0,
          currency: "USD"
        });
        if (!disconnected.ok) {
          jsonResponse(res, disconnected.status || 503, { errors: disconnected.errors });
          return;
        }
      }
      if (topic === "SHOP_REDACT") {
        await withDbLock(async () => {
          const loaded = await readDatabase();
          if (!loaded.available) throw new Error("Tagioo data store is unavailable.");
          const data = loaded.data;
          const tokenHash = privacyTokenHash(matchedIntegration.tracking.shopify.integrationToken);
          const redactions = data.shopifyPrivacyRedactions ||= [];
          if (!redactions.some((entry) => entry.tokenHash === tokenHash)) {
            redactions.push({ tenantId, tokenHash, shopHash: privacyTokenHash(configuredShop) });
          }
          data.shopifyPrivacyRoutes = (data.shopifyPrivacyRoutes || []).filter((route) =>
            route.integrationToken !== matchedIntegration.tracking.shopify.integrationToken);
          await writeDatabase(data);
        });
      }
      await recordProtectedDataAccess({
        actor: "shopify-app",
        action: topic === "SHOP_REDACT" ? "shopify_shop_redacted" : "shopify_customer_redacted",
        tenantId,
        recordId: payload.customer?.id,
        count: result.removed
      });
      jsonResponse(res, 200, { accepted: true, removed: result.removed });
      return;
    }

    // Server calls from the Tagioo Shopify app, signed with the shared app
    // secret: find, or create, the Shopify-billed workspace for a store.
    if (pathname === "/api/integrations/shopify/workspace" && req.method === "POST") {
      if (!config.shopifyAppSecret) {
        jsonResponse(res, 503, { error: "Shopify app workspace linking is not configured." });
        return;
      }
      let rawBody;
      try {
        rawBody = await readRawBody(req, 20000);
      } catch (error) {
        jsonResponse(res, 413, { error: error.message });
        return;
      }
      if (!isShopifyIntegrationAuthorized(req, rawBody, config.shopifyAppSecret)) {
        jsonResponse(res, 401, { error: "Invalid Shopify app signature." });
        return;
      }
      let payload;
      try {
        payload = JSON.parse(rawBody.toString("utf8"));
      } catch {
        jsonResponse(res, 400, { error: "Invalid JSON." });
        return;
      }
      const shop = normalizeShopDomain(payload?.shop);
      if (!shop) {
        jsonResponse(res, 400, { error: "Invalid Shopify store domain." });
        return;
      }
      if (payload.intent === "create") {
        const result = await createShopifyAppWorkspace({ ...payload, shop });
        if (!result.ok) {
          jsonResponse(res, result.status || 400, { error: (result.errors || []).join(" "), code: result.code || "" });
          return;
        }
        if (result.created) {
          invalidateOwnerDashboardCache();
          foundingSetupUrl()
            .then((setupUrl) => emailShopifyWorkspaceReady(result.email, result.fullName, shop, result.founding, setupUrl))
            .catch(() => {});
        }
        jsonResponse(res, 200, { linked: true, created: result.created, tenantId: result.tenant.id, tenantName: result.tenant.name || result.tenant.id });
        return;
      }
      const loaded = await readDatabaseCached();
      if (!loaded.available) {
        jsonResponse(res, 503, { error: "Tagioo is temporarily unavailable." });
        return;
      }
      const tenant = findShopifyWorkspace(loaded.data, shop, sanitizeId(payload.tenantId || ""));
      if (payload.intent === "web-template" || payload.intent === "verify-tracking" || payload.intent === "checkout-pixel" || payload.intent === "preview-status" || payload.intent === "preview-start") {
        if (!tenant) {
          jsonResponse(res, 404, { error: "This store has no Tagioo workspace yet." });
          return;
        }
        const entry = shopifyTrackingEntry(tenant, loaded.data.customerSetupRequests || [], shop);
        if (!entry?.tracking?.domain || !entry.tracking.measurementId) {
          jsonResponse(res, 409, { error: "Connect a Tagioo container with a GA4 Measurement ID first." });
          return;
        }
        if (payload.intent === "preview-status" || payload.intent === "preview-start") {
          // GTM server Preview for the store's own container only: the setup
          // request behind this tracking entry, then its provisioning record.
          const setup = (loaded.data.customerSetupRequests || []).find((request) => request.id === entry.containerId && request.tenantId === tenant.id);
          const record = setup ? (loaded.data.provisioning?.requests || []).find((item) =>
            (item.id === setup.provisioningRequestId || item.sourceRequestId === setup.id) && item.tenantId === tenant.id) : null;
          if (!record) {
            jsonResponse(res, 200, { ok: true, enabled: false });
            return;
          }
          if ((record.workerId || config.localWorkerId) !== config.localWorkerId) {
            jsonResponse(res, 200, { ok: true, enabled: false, code: "remote_worker" });
            return;
          }
          try {
            const { status: httpStatus, ...result } = await previewManager[payload.intent === "preview-start" ? "start" : "status"](record);
            jsonResponse(res, result.ok ? 200 : httpStatus || 500, result);
          } catch (error) {
            jsonResponse(res, error.status || 500, { ok: false, error: error.status ? error.message : "Preview request failed." });
          }
          return;
        }
        if (payload.intent === "checkout-pixel") {
          const metaPixelId = String(entry.tracking.meta?.pixelId || "");
          if (!/^\d{6,20}$/.test(metaPixelId)) {
            jsonResponse(res, 409, { error: "Add your Meta Pixel ID in Tagioo first." });
            return;
          }
          jsonResponse(res, 200, { metaPixelId });
          return;
        }
        if (payload.intent === "web-template") {
          jsonResponse(res, 200, { fileName: "tagioo-shopify-web-template.json", template: buildWebGtmTemplate(shopifyWebTemplateInput(entry.tracking)) });
          return;
        }
        const result = await verifyTenantTracking({ ...tenant, tracking: entry.tracking });
        await recordTenantVerify(tenant.id, result, entry.containerId);
        jsonResponse(res, 200, { ...result, hasMeta: Boolean(entry.tracking.meta?.pixelId), hasApiSecret: Boolean(entry.tracking.apiSecret) });
        return;
      }
      if (payload.intent === "review-status") {
        jsonResponse(res, 200, { activated: Boolean(tenant && shopifyReviewActivation(loaded.data, tenant, shop)) });
        return;
      }
      if (payload.intent === "billing-offer") {
        const [bookingUrl, whatsappUrl] = tenant ? await Promise.all([foundingSetupUrl(), foundingWhatsAppUrl()]) : [];
        jsonResponse(res, 200, tenant ? {
          linked: true,
          tenantId: tenant.id,
          offer: {
            ...shopifyBillingOffer(loaded.data, tenant),
            usage: shopifyWorkspaceUsage(loaded.data, tenant),
            help: { bookingUrl, whatsappUrl },
            // This panel accepts "store-billing": the app may offer plans before connecting.
            planBeforeConnect: true
          }
        } : { linked: false });
        return;
      }
      // The store's Shopify charge while the app has no connection for it: chosen
      // before connecting, or ended by an uninstall or "Use a different account".
      if (payload.intent === "store-billing") {
        const normalized = normalizeShopifyBillingState({ ...payload, shop });
        if (!normalized.ok) {
          jsonResponse(res, 400, { error: normalized.error });
          return;
        }
        const ended = normalized.value.status !== "active";
        if (!tenant) {
          jsonResponse(res, ended ? 200 : 404, ended ? { accepted: true } : { error: "This store has no Tagioo workspace yet." });
          return;
        }
        const entry = scopedTrackingEntries(tenant, loaded.data.customerSetupRequests || [])
          .find((item) => normalizeShopDomain(item.tracking?.shopify?.shop) === shop);
        // Ending it never touches a connected container: "subscription" and "release" do.
        const result = await syncShopifySubscription(tenant.id, entry && !ended ? entry.containerId : null, normalized.value);
        if (result.ok) {
          invalidateCustomerDashboardCache(tenant.id);
          invalidateOwnerDashboardCache();
        }
        jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok
          ? { accepted: true, plan: result.tenant.plan }
          : { error: (result.errors || []).join(" ") });
        return;
      }
      jsonResponse(res, 200, tenant
        ? { linked: true, tenantId: tenant.id, tenantName: tenant.name || tenant.id, usage: shopifyWorkspaceUsage(loaded.data, tenant) }
        : { linked: false });
      return;
    }

    if (pathname === "/api/integrations/shopify/connect" && req.method === "POST") {
      const result = await redeemShopifyConnectionCode(await readJson(req));
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? {
        tenantId: result.tenantId,
        tenantName: result.tenantName,
        containerId: result.containerId,
        trackingDomain: result.trackingDomain,
        measurementId: result.measurementId,
        integrationToken: result.integrationToken
      } : { errors: result.errors, code: result.code || "" });
      return;
    }

    // Self-service bridge control channel. It carries schema names and runtime
    // health only—never order rows—and uses the same isolated Laravel HMAC key.
    if (pathname === "/api/laravel/bridge/heartbeat" && req.method === "POST") {
      let rawBody;
      try {
        rawBody = await readRawBody(req, 100000);
      } catch (error) {
        jsonResponse(res, 413, { error: error.message });
        return;
      }
      let payload;
      try {
        payload = JSON.parse(rawBody.toString("utf8"));
      } catch {
        jsonResponse(res, 400, { error: "Invalid JSON payload." });
        return;
      }
      const tenantId = sanitizeId(payload.tenant_id || payload.tenantId || "");
      const requestedContainerId = normalizeContainerId(payload.container_id || payload.containerId || "");
      if (!cpanelBridgeAvailableFor(tenantId)) {
        jsonResponse(res, 404, { error: "Laravel self-service is not enabled for this tenant." });
        return;
      }
      const loadedForSecret = await readDatabaseCached();
      const snapshotTenant = loadedForSecret.available ? (loadedForSecret.data.tenants || []).find((item) => item.id === tenantId) : null;
      const secret = snapshotTenant?.laravelBridgeSecret || "";
      if (!tenantId || !secret || !isLaravelBridgeAuthorized(req, rawBody, secret)) {
        jsonResponse(res, 401, { error: "Invalid Laravel Bridge signature." });
        return;
      }
      const containerRequests = loadedForSecret.data?.customerSetupRequests || [];
      if (requestedContainerId && !customerContainerRequests(containerRequests, tenantId)
        .some((request) => request.id === requestedContainerId)) {
        jsonResponse(res, 404, { error: "The selected tracking container was not found." });
        return;
      }
      const result = await recordLaravelBridgeHeartbeat(payload, tenantId, snapshotTenant, containerRequests);
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok
        ? { accepted: true, active: result.active, status: result.status, mapping: result.mapping, heartbeat_interval: result.heartbeatInterval }
        : { errors: result.errors });
      return;
    }

    // Worker VPS agents ship raw tracking log lines here. Authenticated by HMAC
    // signature over the raw body (shared WORKER_INGEST_SECRET), not by session,
    // so this route must stay above the session auth gate below.
    if (pathname === "/api/worker/ingest" && req.method === "POST") {
      if (!eventStore) {
        jsonResponse(res, 503, { error: "Event store is not available on this panel." });
        return;
      }
      if (!config.workerIngestSecret) {
        jsonResponse(res, 503, { error: "WORKER_INGEST_SECRET is not configured on the panel." });
        return;
      }
      let rawBody;
      try {
        rawBody = await readRawBody(req);
      } catch (error) {
        jsonResponse(res, 413, { error: error.message });
        return;
      }
      const signature = String(req.headers["x-worker-signature"] || "");
      const expected = createHmac("sha256", config.workerIngestSecret).update(rawBody).digest("hex");
      if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
        jsonResponse(res, 401, { error: "Invalid worker signature." });
        return;
      }
      let payload;
      try {
        payload = JSON.parse(rawBody.toString("utf8"));
      } catch {
        jsonResponse(res, 400, { error: "Invalid JSON body." });
        return;
      }
      const workerId = String(payload.workerId || "").slice(0, 100);
      const batchId = String(payload.batchId || "").slice(0, 200);
      const tenantId = String(payload.tenantId || "").slice(0, 200);
      const source = String(payload.source || "").slice(0, 500);
      const lines = Array.isArray(payload.lines) ? payload.lines.slice(0, 20000) : [];
      if (!workerId || !batchId) {
        jsonResponse(res, 400, { error: "workerId and batchId are required." });
        return;
      }
      // At-least-once delivery from agents: a retried batch must not double-count.
      if (eventStore.hasBatch(batchId)) {
        jsonResponse(res, 200, { ok: true, inserted: 0, duplicate: true });
        return;
      }
      const rows = trackingRowsFromLines(lines, { tenantId, workerId, source });
      const inserted = rows.length ? eventStore.insertLines(rows) : 0;
      eventStore.markBatch(batchId, workerId);
      jsonResponse(res, 200, { ok: true, inserted, skipped: lines.length - rows.length });
      return;
    }

    // Public, unauthenticated — the marketing/pricing pages call this client-side
    // (before any session exists) to decide which currency to display. A manual
    // /bd or /global visit (see below) sets tg_currency, which wins over the
    // Cloudflare-derived guess — handles VPNs and lets a visitor self-correct.
    if (pathname === "/api/geo" && req.method === "GET") {
      const forced = parseCookies(req.headers.cookie).tg_currency;
      // Office IPs (TAGIOO_INTERNAL_IPS) are flagged so geo.js can set the
      // tg_internal cookie and keep tagioo's own GA4/Meta free of test traffic.
      const internal = TAGIOO_OWN_TRACKING.internalIps.includes(getClientIp(req)) ? { internal: true } : {};
      if (forced === "BDT" || forced === "USD") {
        jsonResponse(res, 200, { country: forced === "BDT" ? "BD" : "", currency: forced, forced: true, ...internal });
        return;
      }
      const country = detectCountryCode(req);
      jsonResponse(res, 200, { country, currency: currencyForCountry(country), ...internal });
      return;
    }

    // Manual currency override: /bd forces BDT, /global forces USD, both sticky
    // for a year via cookie. next must be a same-site relative path — reject
    // anything that could redirect off tagioo.com (open-redirect guard).
    if ((pathname === "/bd" || pathname === "/global") && req.method === "GET") {
      const nextParam = String(reqUrl.searchParams.get("next") || "/");
      const next = nextParam.startsWith("/") && !nextParam.startsWith("//") && !nextParam.includes("://") ? nextParam : "/";
      const currency = pathname === "/bd" ? "BDT" : "USD";
      res.writeHead(302, {
        location: next,
        "set-cookie": `tg_currency=${currency}; Path=/; Max-Age=31536000; SameSite=Lax`,
        "cache-control": "no-store"
      });
      res.end();
      return;
    }

    // Paddle webhook: card checkout activation for US/international customers,
    // parallel to the manual bKash/Nagad claim flow. Signed over the raw body
    // (Paddle-Signature header), so this must stay above the session auth gate.
    if (pathname === "/api/paddle/webhook" && req.method === "POST") {
      let rawBody;
      try {
        rawBody = await readRawBody(req);
      } catch (error) {
        jsonResponse(res, 413, { error: error.message });
        return;
      }
      if (!isPaddleWebhookAuthorized(req, rawBody)) {
        jsonResponse(res, 401, { error: "Invalid Paddle webhook signature." });
        return;
      }
      let payload;
      try {
        payload = JSON.parse(rawBody.toString("utf8"));
      } catch {
        jsonResponse(res, 400, { error: "Invalid JSON payload." });
        return;
      }

      try {
        jsonResponse(res, 200, { received: true, ...getPaddleInbox().accept(rawBody) });
      } catch (error) {
        jsonResponse(res, 503, { error: "Webhook storage unavailable." });
      }
      return;
    }
    if (pathname !== "/login" && pathname !== "/signup" && pathname !== "/tokens.css" && pathname !== "/login.css" && pathname !== "/favicon.svg" && pathname !== "/favicon.ico" && !isAuthenticated(req)) {
      if (pathname.startsWith("/api/")) {
        jsonResponse(res, 401, { error: "Authentication required." });
        return;
      }
      redirect(res, "/login");
      return;
    }

    if (pathname === "/api/customer/payment-status" && req.method === "GET") {
      const session = getSession(req);
      if (session?.role !== "customer") { jsonResponse(res, 403, { error: "Customer access required." }); return; }
      const loaded = await readDatabaseCached();
      if (!loaded.available) { jsonResponse(res, 503, { error: "Billing status temporarily unavailable." }); return; }
      const tenant = (loaded.data.tenants || []).find((t) => t.id === session.tenantId);
      const active = Boolean(tenant?.paymentProvider === "paddle" && ["active", "trial"].includes(tenant.subscriptionStatus) && !tenant.pendingPlan);
      // Trial state is set only by signed subscription.trialing activation; the
      // event ID matches the backend StartTrial CAPI send for Meta deduplication.
      const trial = active && tenant.subscriptionStatus === "trial" && Boolean(tenant.paddleSubscriptionId);
      jsonResponse(res, 200, { active, trial, ...(trial ? { trialEventId: `trial_${tenant.paddleSubscriptionId}` } : {}) });
      return;
    }

    // The dashboard shell is normally requested as "/", but browsers/bookmarks can
    // hit /index.html directly. Keep the checkout wall on both app-shell URLs so
    // paid-plan signups cannot bypass the standalone payment step.
    if (shouldGateAppShellToCheckout(pathname, req.method)) {
      const session = getSession(req);
      if (session?.role === "customer") {
        const loaded = await readDatabaseCached();
        const tenant = loaded.available ? (loaded.data.tenants || []).find((t) => t.id === session.tenantId) : null;
        if (tenant && checkoutRequired(tenant, loaded.data)) {
          redirect(res, "/checkout");
          return;
        }
      }
    }

    if (req.url?.startsWith("/api/dashboard")) {
      const session = getSession(req);
      const startedAt = Date.now();
      if (session?.role === "customer") {
        const containerId = normalizeContainerId(reqUrl.searchParams.get("container") || "");
        const payload = await getCustomerDashboardDataCached(session, containerId);
        if (payload.timing?.dashboardMs > 2000) {
          console.warn(`[dashboard] customer dashboard took ${payload.timing.dashboardMs}ms for tenant ${session.tenantId}`);
        }
        await jsonResponseGzip(req, res, 200, payload);
        return;
      }
      const dashboardData = await getDashboardDataCached();
      const payload = { ...dashboardData, session, timing: { ...(dashboardData.timing || {}), role: session?.role || "unknown", requestMs: Date.now() - startedAt } };
      if (payload.timing.cache === "miss" && payload.timing.dashboardMs > 2000) {
        console.warn(`[dashboard] owner dashboard cold build took ${payload.timing.dashboardMs}ms`);
      }
      await jsonResponseGzip(req, res, 200, payload);
      return;
    }

    if (pathname === "/api/customer/setup" && req.method === "POST") {
      const session = getSession(req);
      if (!session) {
        jsonResponse(res, 401, { error: "Authentication required." });
        return;
      }
      const body = await readJson(req);
      const result = await addCustomerSetupRequest(body, session);
      if (result.ok) {
        invalidateCustomerDashboardCache(result.request.tenantId);
        invalidateOwnerDashboardCache({ structural: true });
      }
      jsonResponse(res, result.ok ? 201 : (result.status || 400), result.ok ? { request: result.request } : { errors: result.errors });
      return;
    }

    if (pathname === "/api/customer/webhook-secret" && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const result = await rotateCustomerWebhookSecret(session);
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? { webhookSecret: result.webhookSecret } : { errors: result.errors });
      return;
    }

    if (pathname === "/api/customer/shopify/connect-code" && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const containerId = normalizeContainerId(reqUrl.searchParams.get("container") || "");
      const result = await createShopifyConnectionCode(session, containerId);
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok
        ? { code: result.code, expiresAt: result.expiresAt, connectedShop: result.connectedShop }
        : { errors: result.errors });
      return;
    }

    if (pathname === "/api/customer/laravel-managed-setup" && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const body = await readJson(req);
      const result = await requestLaravelManagedSetup(body, session);
      if (result.ok) invalidateOwnerDashboardCache();
      jsonResponse(res, result.ok ? 201 : result.status || 400, result.ok
        ? { setup: result.setup }
        : { errors: result.errors });
      return;
    }

    if (pathname === "/api/customer/laravel-self-service" && req.method === "GET") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const tenant = await tenantForSession(session);
      const loaded = await readDatabaseCached();
      const containerId = normalizeContainerId(reqUrl.searchParams.get("container") || "");
      const tracking = trackingForContainer(tenant, loaded.available ? loaded.data.customerSetupRequests || [] : [], containerId);
      jsonResponse(res, 200, {
        available: cpanelBridgeAvailableFor(session.tenantId),
        setup: publicLaravelSelfService(tracking?.laravelSelfService || {})
      });
      return;
    }

    if (pathname === "/api/customer/laravel-self-service/start" && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const result = await startLaravelSelfService(await readJson(req), session);
      if (result.ok) invalidateOwnerDashboardCache();
      jsonResponse(res, result.ok ? 201 : result.status || 400, result.ok ? { setup: result.setup } : { errors: result.errors });
      return;
    }

    if (pathname === "/api/customer/laravel-self-service/mapping" && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const result = await saveLaravelSelfServiceMapping(await readJson(req), session);
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? { setup: result.setup } : { errors: result.errors });
      return;
    }

    if (pathname === "/api/customer/laravel-self-service/activate" && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const result = await activateLaravelSelfService(session, normalizeContainerId(reqUrl.searchParams.get("container") || ""));
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? { setup: result.setup } : { errors: result.errors });
      return;
    }

    if (pathname === "/api/customer/laravel-self-service/deactivate" && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const result = await deactivateLaravelSelfService(session, normalizeContainerId(reqUrl.searchParams.get("container") || ""));
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? { setup: result.setup } : { errors: result.errors });
      return;
    }

    if (pathname === "/api/customer/laravel-self-service/verify" && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const result = await verifyLaravelSelfService(session, normalizeContainerId(reqUrl.searchParams.get("container") || ""));
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok
        ? { verified: result.verified, verification: result.verification }
        : { errors: result.errors });
      return;
    }

    if (pathname === "/api/customer/setup-assistant/templates" && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const body = await readJson(req);
      const containerId = normalizeContainerId(body.containerId || "");
      if (containerId) {
        const loaded = await readDatabaseCached();
        if (!loaded.available || !customerContainerRequests(loaded.data.customerSetupRequests || [], session.tenantId)
          .some((request) => request.id === containerId)) {
          jsonResponse(res, 404, { error: "The selected tracking container was not found." });
          return;
        }
      }
      if (selectedDestinations(body).length === 0) {
        jsonResponse(res, 400, { error: "Select at least one tracking destination." });
        return;
      }
      const templates = buildSetupAssistantTemplates(body);
      // Persist GA4 creds + tracking origin so the order webhook can forward
      // server-side purchase recovery events to this tenant's sGTM.
      await saveTenantTrackingConfig(session.tenantId, { ...body, setupAssistantCompleted: true }, containerId);
      jsonResponse(res, 200, templates);
      return;
    }

    if (pathname === "/api/customer/setup-assistant/plugin" && req.method === "GET") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      try {
        const phpContent = await readFile(join(rootDir, "tagioo-woocommerce.php"));
        const zip = buildSingleFileZip("tagioo-woocommerce/tagioo-woocommerce.php", phpContent);
        res.writeHead(200, {
          "Content-Type": "application/zip",
          "Content-Disposition": "attachment; filename=\"tagioo-woocommerce.zip\"",
          "Content-Length": String(zip.length),
          "Cache-Control": "no-store",
        });
        res.end(zip);
      } catch {
        jsonResponse(res, 500, { error: "Plugin file not found on server." });
      }
      return;
    }

    if (pathname === "/api/customer/setup-assistant/laravel-bridge" && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const ensured = await ensureCustomerLaravelBridgeSecret(session);
      if (!ensured.ok) {
        jsonResponse(res, ensured.status || 500, { errors: ensured.errors });
        return;
      }
      const webhookSecret = ensured.secret;
      const forwardedProto = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
      const forwardedHost = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
      const panelBaseUrl = String(config.publicBaseUrl || config.appUrl || `${forwardedProto}://${forwardedHost}`).replace(/\/$/, "");
      const endpoint = `${panelBaseUrl}/api/orders/laravel`;
      jsonResponse(res, 200, {
        endpoint,
        tenantId: session.tenantId,
        webhookSecret,
        composerCommand: "composer require tagioo/laravel",
        migrateCommand: "php artisan migrate",
        doctorCommand: "php artisan tagioo:doctor",
        env: [
          "TAGIOO_ENABLED=true",
          `TAGIOO_ENDPOINT=${endpoint}`,
          `TAGIOO_TENANT=${session.tenantId}`,
          `TAGIOO_SECRET=${webhookSecret}`
        ].join("\n")
      });
      return;
    }

    if (pathname === "/api/customer/setup-assistant/laravel-bridge.zip" && req.method === "GET") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      try {
        const packageDir = join(rootDir, "packages", "tagioo-laravel");
        const entries = (await filesForZip(packageDir)).map((entry) => ({
          ...entry,
          name: `tagioo-laravel/${entry.name}`
        }));
        const zip = buildZip(entries);
        res.writeHead(200, {
          "Content-Type": "application/zip",
          "Content-Disposition": "attachment; filename=\"tagioo-laravel-bridge.zip\"",
          "Content-Length": String(zip.length),
          "Cache-Control": "no-store"
        });
        res.end(zip);
      } catch (error) {
        jsonResponse(res, 500, { error: `Laravel Bridge package could not be prepared: ${error.message}` });
      }
      return;
    }

    if (pathname === "/api/customer/setup-assistant/cpanel-bridge.zip" && req.method === "GET") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      // Deliberately invisible until enabled for a controlled staging/pilot
      // tenant. Existing production customers and tracking paths are unchanged.
      if (!cpanelBridgeAvailableFor(session.tenantId)) {
          jsonResponse(res, 404, { error: "The cPanel Bridge is not enabled for this account." });
        return;
      }
      try {
        const loaded = await readDatabase();
        if (!loaded.available) throw new Error(loaded.detail || loaded.message || "Database unavailable.");
        const tenant = (loaded.data.tenants || []).find((item) => item.id === session.tenantId);
        const containerId = normalizeContainerId(reqUrl.searchParams.get("container") || "");
        const requests = loaded.data.customerSetupRequests || [];
        if (containerId && !customerContainerRequests(requests, session.tenantId).some((request) => request.id === containerId)) {
          jsonResponse(res, 404, { error: "The selected tracking container was not found." });
          return;
        }
        const tracking = trackingForContainer(tenant, requests, containerId);
        const setup = tracking?.laravelSelfService || tracking?.laravelManagedSetup;
        const webhookSecret = tenant?.laravelBridgeSecret || "";
        if (!tenant || !setup?.storeUrl || !webhookSecret) {
          jsonResponse(res, 409, { error: "Create your Laravel installation package before downloading the bridge." });
          return;
        }
        const forwardedProto = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
        const forwardedHost = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
        const panelBaseUrl = String(config.publicBaseUrl || config.appUrl || `${forwardedProto}://${forwardedHost}`).replace(/\/$/, "");
        if (!panelBaseUrl.startsWith("https://")) {
          jsonResponse(res, 503, { error: "The cPanel Bridge requires an HTTPS PUBLIC_BASE_URL on the Tagioo panel." });
          return;
        }
        const sourceDir = join(rootDir, "packages", "tagioo-cpanel-bridge");
        const sourceEntries = (await filesForZip(sourceDir))
          .filter((entry) => entry.name !== "config.example.php")
          .map((entry) => ({ ...entry, name: `tagioo-bridge/${entry.name}` }));
        sourceEntries.push({
          name: "tagioo-bridge/config.php",
          content: buildCpanelBridgeConfig({
            endpoint: `${panelBaseUrl}/api/orders/laravel`,
            heartbeatEndpoint: `${panelBaseUrl}/api/laravel/bridge/heartbeat`,
            tenantId: tenant.id,
            containerId: containerId === primaryContainerId(tenant, requests) ? "" : containerId,
            webhookSecret,
            storeUrl: setup.storeUrl,
            currency: setup.currency || "BDT"
          })
        });
        const zip = buildZip(sourceEntries);
        res.writeHead(200, {
          "Content-Type": "application/zip",
          "Content-Disposition": "attachment; filename=\"tagioo-cpanel-bridge.zip\"",
          "Content-Length": String(zip.length),
          "Cache-Control": "no-store, private",
          "X-Content-Type-Options": "nosniff"
        });
        res.end(zip);
      } catch (error) {
        jsonResponse(res, 500, { error: `cPanel Bridge package could not be prepared: ${error.message}` });
      }
      return;
    }

    if ((pathname === "/api/customer/offline-conversions" || pathname === "/api/customer/offline-conversions/validate") && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const body = await readJson(req);
      const csvText = typeof body === "string" ? body : String(body.csv || "");
      const validateOnly = pathname.endsWith("/validate");
      const containerId = normalizeContainerId(body.containerId || reqUrl.searchParams.get("container") || "");
      const result = await handleOfflineConversionUpload(session, csvText, { validateOnly, containerId });
      const { ok, status, ...rest } = result;
      jsonResponse(res, status || (ok ? 200 : 400), rest);
      return;
    }

    if (pathname === "/api/customer/verify-tracking" && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const tenant = await tenantForSession(session);
      if (!tenant) {
        jsonResponse(res, 404, { error: "Tenant not found." });
        return;
      }
      const containerId = normalizeContainerId(reqUrl.searchParams.get("container") || "");
      const loaded = await readDatabaseCached();
      const tracking = trackingForContainer(tenant, loaded.available ? loaded.data.customerSetupRequests || [] : [], containerId);
      const result = await verifyTenantTracking({ ...tenant, tracking });
      await recordTenantVerify(tenant.id, result, containerId);
      jsonResponse(res, 200, result);
      return;
    }

    if (pathname === "/api/customer/cookie-extension" && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const body = await readJson(req);
      const containerId = normalizeContainerId(body.containerId || "");
      await saveTenantTrackingConfig(session.tenantId, {
        cookieExtensionEnabled: Boolean(body.enabled),
        cookieExtensionDays: body.days
      }, containerId);
      const tenant = await tenantForSession(session);
      const loaded = await readDatabaseCached();
      jsonResponse(res, 200, { tracking: publicTenantTracking(tenant, trackingForContainer(tenant, loaded.available ? loaded.data.customerSetupRequests || [] : [], containerId)) });
      return;
    }

    const customerDeleteMatch = pathname.match(/^\/api\/customer\/containers\/([^/]+)$/);
    if (customerDeleteMatch && req.method === "DELETE") {
      const session = getSession(req);
      if (!session) {
        jsonResponse(res, 401, { error: "Authentication required." });
        return;
      }
      const result = await deleteCustomerContainer(decodeURIComponent(customerDeleteMatch[1]), session);
      if (result.ok) {
        invalidateCustomerDashboardCache(result.request.tenantId);
        invalidateOwnerDashboardCache({ structural: true });
      }
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? { request: result.request } : { errors: result.errors });
      return;
    }

    if (pathname === "/api/customer/subscription" && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const body = await readJson(req);
      const result = await selectCustomerPlan(body, session);
      if (result.ok) {
        invalidateOwnerDashboardCache();
        // An upgrade picked from the billing UI reaches the same payment step as a
        // paid signup, so it's the same InitiateCheckout. Scheduled downgrades carry
        // no invoice and aren't a checkout — result.payment gates that.
        if (result.payment) {
          trackTagiooCheckoutStep("initiate_checkout", {
            tenantId: session.tenantId,
            plan: result.payment.plan,
            amount: result.payment.amount,
            orderId: result.payment.invoiceNo,
            visitor: tagiooVisitorContext(req)
          }).catch(() => {});
        }
      }
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok
        ? {
          tenant: result.tenant,
          payment: result.payment || null,
          // /checkout serves accounts that are not paid yet; a live BDT plan that is
          // renewing or upgrading pays from the billing page instead.
          checkoutProvider: result.payment && paddleCheckoutConfigFor(result.tenant).enabled
            && (result.tenant.subscriptionStatus === "pending_payment" || billingCurrencyForTenant(result.tenant) !== "BDT") ? "paddle" : "manual",
          scheduled: Boolean(result.scheduled),
          scheduledCancelled: Boolean(result.scheduledCancelled),
          scheduledPlan: result.scheduledPlan || "",
          effectiveDate: result.effectiveDate || ""
        }
        : { errors: result.errors });
      return;
    }

    // Plan change for a Paddle (USD) tenant — calls Paddle's Subscription API;
    // does NOT update the tenant's plan/limits itself. The subscription.updated
    // webhook is what actually applies the change once Paddle confirms it, so
    // the response here just reports whether the request was accepted.
    if (pathname === "/api/customer/subscription/paddle" && req.method === "POST") {
      if (!checkRateLimit(req, "paddle-plan-change", 10, 60 * 60 * 1000)) { tooManyRequests(res); return; }
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const loaded = await readDatabase();
      const tenant = loaded.available ? (loaded.data.tenants || []).find((t) => t.id === session.tenantId) : null;
      if (!tenant) { jsonResponse(res, 404, { error: "Customer account was not found." }); return; }
      if (tenant.paymentProvider !== "paddle") { jsonResponse(res, 400, { error: "This account is not on a card subscription." }); return; }

      const body = await readJson(req);
      const planName = String(body.planName || "").trim();
      const result = planName === "Free"
        ? await cancelPaddleSubscription(tenant)
        : await updatePaddleSubscriptionPlan(tenant, planName);
      jsonResponse(res, result.ok ? 202 : (result.status || 400), result.ok ? { accepted: true, ...(result.upi ? { upi: true, approveUrl: result.approveUrl } : {}) } : { errors: result.errors });
      return;
    }

    if (pathname === "/api/customer/paddle/portal" && req.method === "POST") {
      if (!checkRateLimit(req, "paddle-portal", 10, 60 * 60 * 1000)) { tooManyRequests(res); return; }
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const loaded = await readDatabase();
      const tenant = loaded.available ? (loaded.data.tenants || []).find((item) => item.id === session.tenantId) : null;
      if (!tenant) { jsonResponse(res, 404, { error: "Customer account was not found." }); return; }
      if (tenant.paymentProvider !== "paddle") { jsonResponse(res, 400, { error: "This account is not on a card subscription." }); return; }
      const result = await createPaddlePortalSession(tenant);
      jsonResponse(res, result.ok ? 200 : (result.status || 400), result.ok ? { portalUrl: result.portalUrl } : { errors: result.errors });
      return;
    }

    // Cheap session probe so the UI can resolve owner/customer role + apply nav
    // access without waiting on (or depending on) the heavy /api/dashboard build.
    if (pathname === "/api/session" && req.method === "GET") {
      const session = getSession(req);
      if (!session) { jsonResponse(res, 401, { error: "Authentication required." }); return; }
      jsonResponse(res, 200, { session: { role: session.role, username: session.username, tenantId: session.tenantId } });
      return;
    }

    if (pathname === "/api/customer/billing" && req.method === "GET") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const result = await getCustomerBilling(session);
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? { billing: result.billing } : { errors: result.errors });
      return;
    }

    if (pathname === "/api/customer/payment-claim" && req.method === "POST") {
      if (!checkRateLimit(req, "payment-claim", 10, 60 * 60 * 1000)) { tooManyRequests(res); return; }
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const body = await readJson(req);
      const result = await submitPaymentClaim(body, session);
      if (result.ok) {
        invalidateOwnerDashboardCache();
        // Owner confirmation happens later without the buyer's request, so
        // refresh their match snapshot now — this is the closest real visit to
        // the eventual Purchase event.
        const claimVisitor = tagiooVisitorContext(req);
        saveTagiooVisitorContext(session.tenantId, claimVisitor).catch(() => {});
        // Transaction ID submitted = the buyer's real moment of purchase intent.
        // Everything after this is owner bookkeeping, so this is the last funnel
        // signal Meta gets with the buyer actually present.
        trackTagiooCheckoutStep("add_payment_info", {
          tenantId: session.tenantId,
          plan: result.payment?.plan,
          amount: result.payment?.amount,
          orderId: result.payment?.invoiceNo || result.payment?.id,
          when: result.payment?.claimedAt,
          visitor: claimVisitor
        }).catch(() => {});
      }
      jsonResponse(res, result.ok ? 201 : result.status || 400, result.ok ? { payment: result.payment } : { errors: result.errors });
      return;
    }

    // Opens an EPS payment for the staged plan or for one extra container.
    if (pathname === "/api/customer/eps-checkout" && req.method === "POST") {
      if (!checkRateLimit(req, "eps-checkout", 20, 60 * 60 * 1000)) { tooManyRequests(res); return; }
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const body = await readJson(req);
      const result = await startEpsCheckout(body?.kind === "addon_container" ? "addon_container" : "plan", session, req);
      if (result.ok) trackEpsPaymentStarted(session, result.checkout, req);
      jsonResponse(res, result.ok ? 201 : result.status || 400, result.ok ? { redirectUrl: result.redirectUrl } : { errors: result.errors });
      return;
    }

    if (pathname === "/api/customer/extra-container-claim" && req.method === "POST") {
      if (!checkRateLimit(req, "payment-claim", 10, 60 * 60 * 1000)) { tooManyRequests(res); return; }
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const body = await readJson(req);
      const result = await submitExtraContainerClaim(body, session);
      if (result.ok) invalidateOwnerDashboardCache();
      jsonResponse(res, result.ok ? 201 : result.status || 400, result.ok ? { payment: result.payment } : { errors: result.errors });
      return;
    }

    if (pathname === "/api/communication" && ["GET", "POST"].includes(req.method)) {
      const session = getSession(req);
      if (!session || !["owner", "customer"].includes(session.role) || (session.role === "customer" && !session.tenantId)) {
        jsonResponse(res, 401, { error: "Account session required." });
        return;
      }
      if (req.method === "GET") {
        const loaded = await readDatabaseCached();
        jsonResponse(res, loaded.available ? 200 : 503, loaded.available ? communicationFeed(loaded.data, session) : { error: "Database unavailable." });
        return;
      }
      if (!checkRateLimit(req, "communication", 60, 60 * 60 * 1000)) { tooManyRequests(res); return; }
      const body = await readJson(req);
      try {
        const result = await withDbLock(async () => {
          const loaded = await readDatabase();
          if (!loaded.available) throw Object.assign(new Error("Database unavailable."), { status: 503 });
          const result = updateCommunication(loaded.data, session, body?.action, body);
          await writeDatabase(loaded.data);
          return result;
        });
        jsonResponse(res, 200, result);
      } catch (error) {
        if (!error.status) throw error;
        jsonResponse(res, error.status, { error: error.message });
      }
      return;
    }

    if (pathname === "/api/customer/me" && req.method === "GET") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const loaded = await readDatabase();
      if (!loaded.available) {
        jsonResponse(res, 500, { error: loaded.detail || "Database unavailable." });
        return;
      }
      const account = (loaded.data.customerAccounts || []).find((a) => a.id === session.accountId || a.tenantId === session.tenantId);
      if (!account) {
        jsonResponse(res, 404, { error: "Account not found." });
        return;
      }
      const tenant = (loaded.data.tenants || []).find((t) => t.id === account.tenantId) || null;
      const containerId = normalizeContainerId(reqUrl.searchParams.get("container") || "");
      const tracking = trackingForContainer(tenant, loaded.data.customerSetupRequests || [], containerId);
      jsonResponse(res, 200, { account: publicCustomerAccount(account), tracking: publicTenantTracking(tenant, tracking) });
      return;
    }

    if (pathname === "/api/customer/me" && req.method === "PATCH") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const body = await readJson(req);
      const result = await updateCustomerProfile(session, body);
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? { account: result.account } : { errors: result.errors });
      return;
    }

    if (pathname === "/api/customer/me/password" && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "customer") {
        jsonResponse(res, 401, { error: "Customer session required." });
        return;
      }
      const body = await readJson(req);
      const result = await changeCustomerPassword(session, body);
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? { ok: true } : { errors: result.errors });
      return;
    }

    // A link to set a new password, for customers who don't know the current one. It goes to the
    // address they sign in with, never to one that was changed in this session.
    if (pathname === "/api/customer/me/password-link" && req.method === "POST") {
      const session = getSession(req);
      if (!isSameOriginPost(req.headers) || session?.role !== "customer") { jsonResponse(res, 401, { error: "Customer session required." }); return; }
      if (!checkRateLimit(req, "forgot-password", 5, 60 * 60 * 1000)) { jsonResponse(res, 429, { error: "Too many attempts. Please try again in an hour." }); return; }
      const loaded = await readDatabase();
      const account = loaded.available ? (loaded.data.customerAccounts || []).find((item) => item.tenantId === session.tenantId && item.status === "active") : null;
      if (!account) { jsonResponse(res, loaded.available ? 404 : 503, { error: loaded.available ? "Account not found." : "Tagioo is temporarily unavailable. Please try again." }); return; }
      const to = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account.username) ? account.username : account.email;
      const sent = await emailPasswordLink(account, to);
      jsonResponse(res, sent?.ok ? 200 : 502, sent?.ok ? { ok: true, email: to } : { error: "The email could not be sent. Please try again, or message us." });
      return;
    }

    if (pathname === "/api/customer-accounts" && req.method === "POST") {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      const body = await readJson(req);
      const result = await addCustomerAccount(body);
      jsonResponse(res, result.ok ? 201 : 400, result.ok ? { account: result.account } : { errors: result.errors });
      return;
    }

    const customerPasswordMatch = pathname.match(/^\/api\/customer-accounts\/([^/]+)\/password$/);
    if (customerPasswordMatch && req.method === "PATCH") {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      const body = await readJson(req);
      const result = await resetCustomerAccountPassword(decodeURIComponent(customerPasswordMatch[1]), body.password);
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? { account: result.account } : { errors: result.errors });
      return;
    }

    if (pathname === "/api/worker-nodes" && req.method === "POST") {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      const body = await readJson(req);
      const result = await addWorkerNode(body);
      jsonResponse(res, result.ok ? 201 : 400, result.ok ? { worker: result.worker } : { errors: result.errors });
      return;
    }

    if (pathname === "/api/provisioning/requests" && req.method === "POST") {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      const body = await readJson(req);
      const result = await addProvisioningRequest(body);
      jsonResponse(res, result.ok ? 201 : 400, result.ok ? { request: result.request } : { errors: result.errors });
      return;
    }

    if (pathname === "/api/provisioning/checks" && req.method === "GET") {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      const enriched = await getEnrichedProvisioningSummary();
      jsonResponse(res, 200, enriched);
      return;
    }

    // Owner: manual-payment settings (bKash/Nagad numbers, notify email).
    if (pathname === "/api/admin/settings/payment" && (req.method === "GET" || req.method === "PUT")) {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      const result = req.method === "GET"
        ? await getPaymentSettings()
        : await updatePaymentSettings(await readJson(req));
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? { settings: result.settings } : { errors: result.errors });
      return;
    }

    // Owner: list manual-payment claims (?status=pending|confirmed|rejected).
    if (pathname === "/api/admin/payments" && req.method === "GET") {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      const result = await listPayments(String(reqUrl.searchParams.get("status") || "").trim() || null);
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? { payments: result.payments } : { errors: result.errors });
      return;
    }

    // Owner: confirm / reject a payment claim.
    const paymentActionMatch = pathname.match(/^\/api\/admin\/payments\/([^/]+)\/(confirm|reject)$/);
    if (paymentActionMatch && req.method === "POST") {
      const session = getSession(req);
      if (!session || session.role !== "owner") {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      const paymentId = decodeURIComponent(paymentActionMatch[1]);
      const result = paymentActionMatch[2] === "confirm"
        ? await confirmPayment(paymentId, session)
        : await rejectPayment(paymentId, (await readJson(req)).reason, session);
      if (result.ok) invalidateOwnerDashboardCache();
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? result : { errors: result.errors });
      return;
    }

    // Owner: local database backups (create/list/restore/import/delete).
    if (pathname === "/api/admin/backups" && req.method === "GET") {
      if (!isOwner(req)) { jsonResponse(res, 403, { error: "Owner access required." }); return; }
      const backups = await listBackups();
      await recordProtectedDataAccess({ actor: "owner", action: "protected_backup_inventory_viewed" });
      jsonResponse(res, 200, { backups });
      return;
    }

    if (pathname === "/api/admin/backups" && req.method === "POST") {
      if (!isOwner(req)) { jsonResponse(res, 403, { error: "Owner access required." }); return; }
      try {
        const id = await createBackup("manual");
        await recordProtectedDataAccess({ actor: "owner", action: "protected_backup_created", recordId: id });
        jsonResponse(res, 201, { id, backups: await listBackups() });
      } catch (error) {
        jsonResponse(res, 500, { errors: [error.message || "Backup failed."] });
      }
      return;
    }

    if (pathname === "/api/admin/backups/import" && req.method === "POST") {
      if (!isOwner(req)) { jsonResponse(res, 403, { error: "Owner access required." }); return; }
      let body;
      try {
        body = await readJson(req, 25 * 1024 * 1024);
      } catch (error) {
        jsonResponse(res, 400, { errors: [error.message || "Invalid JSON body."] });
        return;
      }
      const result = await importBackup(body?.data ?? body);
      if (result.ok) await recordProtectedDataAccess({ actor: "owner", action: "protected_backup_imported", recordId: result.id });
      jsonResponse(res, result.ok ? 201 : result.status || 400, result.ok ? { id: result.id, backups: await listBackups() } : { errors: result.errors });
      return;
    }

    const backupActionMatch = pathname.match(/^\/api\/admin\/backups\/([^/]+)\/restore$/);
    if (backupActionMatch && req.method === "POST") {
      if (!isOwner(req)) { jsonResponse(res, 403, { error: "Owner access required." }); return; }
      const id = decodeURIComponent(backupActionMatch[1]);
      const result = await restoreBackup(id);
      if (result.ok) await recordProtectedDataAccess({ actor: "owner", action: "protected_backup_restored", recordId: id });
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? { id: result.id } : { errors: result.errors });
      return;
    }

    const backupDeleteMatch = pathname.match(/^\/api\/admin\/backups\/([^/]+)$/);
    if (backupDeleteMatch && req.method === "DELETE") {
      if (!isOwner(req)) { jsonResponse(res, 403, { error: "Owner access required." }); return; }
      const id = decodeURIComponent(backupDeleteMatch[1]);
      const result = await deleteBackup(id);
      if (result.ok) await recordProtectedDataAccess({ actor: "owner", action: "protected_backup_deleted", recordId: id });
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? { backups: await listBackups() } : { errors: result.errors });
      return;
    }

    // Owner: error log (server exceptions + reported client-side JS errors).
    if (pathname === "/api/admin/error-logs" && req.method === "GET") {
      if (!isOwner(req)) { jsonResponse(res, 403, { error: "Owner access required." }); return; }
      if (!eventStore) { jsonResponse(res, 200, { errors: [], total: 0 }); return; }
      jsonResponse(res, 200, { errors: eventStore.listErrorLogs(200), total: eventStore.countErrorLogs() });
      return;
    }

    if (pathname === "/api/admin/error-logs" && req.method === "DELETE") {
      if (!isOwner(req)) { jsonResponse(res, 403, { error: "Owner access required." }); return; }
      if (eventStore) eventStore.clearErrorLogs();
      jsonResponse(res, 200, { ok: true });
      return;
    }

    // Public: browser reports a client-side JS error. Rate-limited (no auth — errors
    // can happen on the login/landing pages too), payload size capped in insertErrorLog.
    if (pathname === "/api/client-error" && req.method === "POST") {
      if (!checkRateLimit(req, "client-error", 20, 60 * 1000)) { tooManyRequests(res); return; }
      let body;
      try {
        body = await readJson(req, 20000);
      } catch {
        jsonResponse(res, 400, { errors: ["Invalid JSON body."] });
        return;
      }
      recordErrorLog("client", { message: body.message, stack: body.stack }, { url: body.url }).catch(() => {});
      jsonResponse(res, 202, { ok: true });
      return;
    }

    // Owner container controls: restart / stop / start / resize an sgtm-* container.
    const containerActionMatch = pathname.match(/^\/api\/admin\/containers\/([^/]+)\/(restart|stop|start|resize)$/);
    if (containerActionMatch && req.method === "POST") {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      const containerName = decodeURIComponent(containerActionMatch[1]);
      const action = containerActionMatch[2];
      const result = action === "resize"
        ? await resizeContainer(containerName, await readJson(req))
        : await controlContainerLifecycle(containerName, action);
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? result : { error: result.error });
      return;
    }

    // Owner changes a customer's plan → updates billing limits + auto-resizes container.
    const planChangeMatch = pathname.match(/^\/api\/admin\/customers\/([^/]+)\/plan$/);
    if (planChangeMatch && req.method === "POST") {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      const body = await readJson(req);
      const result = await changeTenantPlan(decodeURIComponent(planChangeMatch[1]), String(body.plan || "").trim());
      if (result.ok) invalidateOwnerDashboardCache();
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? result : { error: result.error });
      return;
    }

    const lifetimeAccessMatch = pathname.match(/^\/api\/admin\/customers\/([^/]+)\/lifetime-access$/);
    if (lifetimeAccessMatch && req.method === "POST") {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      const body = await readJson(req);
      if (typeof body.enabled !== "boolean") {
        jsonResponse(res, 400, { error: "enabled must be true or false." });
        return;
      }
      const result = await setTenantLifetimeAccess(decodeURIComponent(lifetimeAccessMatch[1]), body.enabled, getSession(req));
      if (result.ok) invalidateOwnerDashboardCache();
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? result : { error: result.error });
      return;
    }

    // Owner deletes a customer entirely (containers torn down + records purged).
    const customerAdminDeleteMatch = pathname.match(/^\/api\/admin\/customers\/([^/]+)$/);
    if (customerAdminDeleteMatch && req.method === "DELETE") {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      const result = await deleteCustomerCompletely(decodeURIComponent(customerAdminDeleteMatch[1]), getSession(req));
      if (result.ok) invalidateOwnerDashboardCache();
      jsonResponse(res, result.ok ? 200 : result.status || 400, result.ok ? result : { errors: result.errors });
      return;
    }

    const prepareMatch = pathname.match(/^\/api\/provisioning\/requests\/([^/]+)\/prepare$/);
    if (prepareMatch && req.method === "POST") {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      const result = await prepareProvisioningFiles(decodeURIComponent(prepareMatch[1]));
      jsonResponse(res, result.ok ? 200 : 400, result.ok ? { request: result.request } : { errors: result.errors });
      return;
    }

    const launchMatch = pathname.match(/^\/api\/provisioning\/requests\/([^/]+)\/launch$/);
    if (launchMatch && req.method === "POST") {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      const result = await launchExistingProvisioningRequest(decodeURIComponent(launchMatch[1]));
      jsonResponse(res, result.ok ? 200 : 400, result.ok ? { request: result.request } : { errors: result.errors });
      return;
    }

    // ── Power-Ups ───────────────────────────────────────────────────────────

    if (pathname === "/api/powerups/status" && req.method === "GET") {
      if (!getSession(req)) {
        jsonResponse(res, 401, { error: "Authentication required." });
        return;
      }
      // Customers get status (read-only). Owners also get mapsPath.
      const extra = isOwner(req) ? { mapsPath: powerUpMapsPath } : {};
      jsonResponse(res, 200, { powerUpsEnabled: powerUpsActive, ...extra });
      return;
    }

    if (pathname === "/api/powerups/init" && req.method === "POST") {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      const result = await initPowerUpMaps();
      if (result.ok) {
        powerUpsActive = true;
        // Persist in database
        const loaded = await readDatabase();
        if (loaded.available) {
          loaded.data.settings = { ...(loaded.data.settings || {}), powerUpsEnabled: true };
          await writeDatabase(loaded.data);
        }
      }
      jsonResponse(res, result.ok ? 200 : 500, { ok: result.ok, steps: result.steps, mapsPath: result.mapsPath });
      return;
    }

    if (pathname === "/api/powerups/regen-nginx" && req.method === "POST") {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      if (!powerUpsActive) {
        jsonResponse(res, 400, { error: "Power-Ups not initialized. Run /api/powerups/init first." });
        return;
      }
      const loaded = await readDatabase();
      if (!loaded.available) {
        jsonResponse(res, 500, { error: "Database unavailable." });
        return;
      }
      const requests = loaded.data.provisioning?.requests || [];
      const active = requests.filter((r) => r.status === "live" || r.status === "files_prepared" || r.status === "launching");
      const results = [];
      for (const request of active) {
        const regenResult = await regenNginxForContainer(request);
        results.push({ domain: request.domain, ...regenResult });
      }
      await writeDatabase(loaded.data);
      const allOk = results.every((r) => r.ok);
      jsonResponse(res, allOk ? 200 : 207, { ok: allOk, containers: results });
      return;
    }

    // ── GTM server Preview: on-demand start / stop / status ─────────────────
    // Customer (own tenant) or owner. Starts a separate RUN_AS_PREVIEW_SERVER
    // container only for enabled containers, within the worker's slot limit.
    const previewSessionMatch = pathname.match(/^\/api\/preview\/([^/]+)(?:\/(start|stop))?$/);
    if (previewSessionMatch && ((req.method === "GET" && !previewSessionMatch[2]) || (req.method === "POST" && previewSessionMatch[2]))) {
      const session = getSession(req);
      if (!session) {
        jsonResponse(res, 401, { error: "Authentication required." });
        return;
      }
      if (req.method === "POST" && !checkRateLimit(req, "preview-session", 20, 10 * 60 * 1000)) {
        tooManyRequests(res);
        return;
      }
      const loaded = await readDatabaseCached();
      if (!loaded.available) {
        jsonResponse(res, 500, { error: "Database unavailable." });
        return;
      }
      const record = (loaded.data.provisioning?.requests || []).find((r) => r.id === decodeURIComponent(previewSessionMatch[1]));
      if (!record || (session.role !== "owner" && record.tenantId !== session.tenantId)) {
        jsonResponse(res, 404, { error: "Container not found." });
        return;
      }
      if ((record.workerId || config.localWorkerId) !== config.localWorkerId) {
        jsonResponse(res, 409, { error: "Server Preview on demand is only available on the main server for now.", code: "remote_worker" });
        return;
      }
      try {
        const action = previewSessionMatch[2] || "status";
        const result = await previewManager[action](record);
        const { status: httpStatus, ...payload } = result;
        if (result.ok && result.enabled) payload.autoStart = await previewAutoStartLive(record);
        jsonResponse(res, result.ok ? 200 : httpStatus || 500, payload);
      } catch (error) {
        jsonResponse(res, error.status || 500, { ok: false, error: error.status ? error.message : "Preview request failed." });
      }
      return;
    }

    // ── GTM server Preview port (record only) ────────────────────────────────
    // Records which loopback port serves this container's separate preview
    // server so regen-nginx / prepare / launch keep the /__tagioo_preview/ route
    // and PREVIEW_SERVER_URL. Writes no nginx, .env or Docker state itself.
    const previewPortMatch = pathname.match(/^\/api\/provisioning\/requests\/([^/]+)\/preview$/);
    if (previewPortMatch && req.method === "POST") {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      const body = await readJson(req, 1024);
      if (!body || typeof body !== "object" || !Object.hasOwn(body, "port")) {
        jsonResponse(res, 400, { error: 'Send {"port": <loopback port>} or {"port": null} to clear.' });
        return;
      }
      const loaded = await readDatabase();
      if (!loaded.available) {
        jsonResponse(res, 500, { error: "Database unavailable." });
        return;
      }
      const requests = loaded.data.provisioning?.requests || [];
      const request = requests.find((r) => r.id === decodeURIComponent(previewPortMatch[1]));
      if (!request) {
        jsonResponse(res, 404, { error: "Provisioning request not found." });
        return;
      }
      const checked = validatePreviewPortChange(requests, request, body?.port, {
        start: config.provisionPortStart, end: config.provisionPortEnd, localWorkerId: config.localWorkerId
      });
      if (checked.error) {
        jsonResponse(res, 400, { error: checked.error });
        return;
      }
      if (checked.port) request.preview = { port: checked.port, updatedAt: new Date().toISOString() };
      else delete request.preview;
      request.plan = provisioningPlan(request);
      request.updatedAt = new Date().toISOString();
      await writeDatabase(loaded.data);
      jsonResponse(res, 200, {
        ok: true,
        domain: request.domain,
        previewPort: previewServerPort(request),
        previewServerUrl: previewServerUrl(request) || null,
        note: "Recorded only. Nginx changes apply on the next regen-nginx; PREVIEW_SERVER_URL applies on the next prepare/launch."
      });
      return;
    }

    // ── GTM server Preview auto-start snippet (owner, read only) ─────────────
    // The exact nginx lines that add the wake fallback to this container's
    // existing /__tagioo_preview/ location, for a scoped hand edit of a live
    // vhost instead of a full regen. Changes nothing itself.
    const previewWakeMatch = pathname.match(/^\/api\/provisioning\/requests\/([^/]+)\/preview-wake$/);
    if (previewWakeMatch && req.method === "GET") {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      const loaded = await readDatabaseCached();
      const request = loaded.available ? (loaded.data.provisioning?.requests || []).find((r) => r.id === decodeURIComponent(previewWakeMatch[1])) : null;
      if (!request) {
        jsonResponse(res, 404, { error: "Provisioning request not found." });
        return;
      }
      const wake = previewWakeNginx(request);
      if (!wake) {
        jsonResponse(res, 409, { error: "No auto-start for this container: it needs a preview port on this server, PREVIEW_WAKE on and a wake secret." });
        return;
      }
      const location = buildPreviewLocation(previewServerPort(request), wake);
      jsonResponse(res, 200, {
        ok: true,
        domain: request.domain,
        previewPort: previewServerPort(request),
        vhost: join(config.nginxSitesAvailableDir, request.domain),
        live: await previewAutoStartLive(request),
        insideLocation: "        error_page 502 = @tagioo_preview_wake;",
        namedLocation: location.slice(location.indexOf("    location @tagioo_preview_wake")),
        fullLocation: location,
        note: "Add insideLocation to the existing location ^~ /__tagioo_preview/ block of the HTTPS server, and namedLocation after that block in the same server. Then nginx -t and reload. Docs: docs/sgtm-preview-autostart.md."
      });
      return;
    }

    // ── Power-Ups per-container regen ────────────────────────────────────────

    const regenNginxMatch = pathname.match(/^\/api\/provisioning\/requests\/([^/]+)\/regen-nginx$/);
    if (regenNginxMatch && req.method === "POST") {
      if (!isOwner(req)) {
        jsonResponse(res, 403, { error: "Owner access required." });
        return;
      }
      if (!powerUpsActive) {
        jsonResponse(res, 400, { error: "Power-Ups not initialized. Run /api/powerups/init first." });
        return;
      }
      const loaded = await readDatabase();
      if (!loaded.available) {
        jsonResponse(res, 500, { error: "Database unavailable." });
        return;
      }
      const requests = loaded.data.provisioning?.requests || [];
      const request = requests.find((r) => r.id === decodeURIComponent(regenNginxMatch[1]));
      if (!request) {
        jsonResponse(res, 404, { error: "Provisioning request not found." });
        return;
      }
      const regenResult = await regenNginxForContainer(request);
      if (regenResult.ok) {
        request.updatedAt = new Date().toISOString();
        await writeDatabase(loaded.data);
      }
      jsonResponse(res, regenResult.ok ? 200 : 500, { ok: regenResult.ok, domain: request.domain, error: regenResult.error || null });
      return;
    }

    await serveStatic(req, res);
  } catch (error) {
    recordErrorLog("server", error, { url: req.url, method: req.method }).catch(() => {});
    jsonResponse(res, 500, {
      error: "Dashboard failed to load.",
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

// Load power-ups state from database on startup
(async () => {
  try {
    const loaded = await readDatabase();
    if (loaded.data.settings?.powerUpsEnabled) {
      powerUpsActive = true;
      console.log("Power-Ups: enabled (Cookie Keeper, Click ID Restorer, Custom Loader active)");
    }
  } catch (_) {
    // Non-fatal; power-ups default to off
  }
})();

// ---------------------------------------------------------------------------
// SQLite event ingest
// ---------------------------------------------------------------------------
// Tails local access logs by byte offset (rotation-aware via inode) and stores raw
// tracking lines per tenant per day, so event history survives logrotate and
// container restarts. Remote worker VPSes ship their lines to /api/worker/ingest.

const NGINX_MONTH_KEYS = { Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06", Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12" };

function dateKeyFromNginxLine(line) {
  // Store each line under its Asia/Dhaka calendar day (using the line's own
  // offset) so event_lines keys match the Dhaka date keys queried by the
  // dashboard. Falls back to the raw date if the offset can't be parsed.
  const dhaka = nginxLineDhakaKey(line);
  if (dhaka) return dhaka;
  const match = String(line || "").match(/\[(\d{2})\/([A-Za-z]{3})\/(\d{4}):/);
  if (!match) return "";
  const month = NGINX_MONTH_KEYS[match[2]];
  return month ? `${match[3]}-${month}-${match[1]}` : "";
}

function trackingRowsFromLines(lines, { tenantId = "", workerId = "local", source = "" } = {}) {
  const rows = [];
  for (const raw of lines) {
    const line = String(raw || "").trim();
    if (!line || !isTrackingLogLine(line)) continue;
    const dateKey = dateKeyFromNginxLine(line) || localDateKey();
    rows.push({ tenantId, workerId, source, dateKey, line });
  }
  return rows;
}

// Read new bytes from a log file since the stored cursor. Inode change or shrink
// means the file was rotated, so reading restarts from byte 0 of the new file.
async function ingestLogFile(source, tenantId) {
  if (!eventStore) return;
  const fileStat = await stat(source).catch(() => null);
  if (!fileStat) return;
  const cursor = eventStore.getCursor(source);
  let offset = Number(cursor.offset) || 0;
  if (Number(cursor.inode) !== Number(fileStat.ino) || fileStat.size < offset) offset = 0;
  if (fileStat.size === offset) {
    if (Number(cursor.inode) !== Number(fileStat.ino)) eventStore.setCursor(source, fileStat.ino, offset);
    return;
  }
  const handle = await open(source, "r");
  try {
    const toRead = Math.min(fileStat.size - offset, config.ingestMaxBytesPerTick);
    const buffer = Buffer.alloc(toRead);
    const { bytesRead } = await handle.read(buffer, 0, toRead, offset);
    if (!bytesRead) return;
    const chunk = buffer.subarray(0, bytesRead).toString("utf8");
    const lastNewline = chunk.lastIndexOf("\n");
    if (lastNewline === -1) {
      // Only a partial line so far; try again next tick once the line completes.
      eventStore.setCursor(source, fileStat.ino, offset);
      return;
    }
    const complete = chunk.slice(0, lastNewline);
    const consumedBytes = Buffer.byteLength(chunk.slice(0, lastNewline + 1), "utf8");
    const rows = trackingRowsFromLines(complete.split("\n"), { tenantId, source });
    if (rows.length) eventStore.insertLines(rows);
    eventStore.setCursor(source, fileStat.ino, offset + consumedBytes);
  } finally {
    await handle.close();
  }
}

// One owner per access log. The ingest cursor is keyed by file path, so when a
// stale live record of another tenant names the same container log, whichever
// tenant came first used to take every line and the real owner got none (its
// dashboard stayed empty and purchase recovery never saw the pixel purchase).
// The most recently created live record for the path wins.
function accessLogOwners(dbShape, tenantIds) {
  const owners = new Map();
  for (const tenantId of tenantIds) {
    for (const request of provisioningRequestsForTenant(dbShape, tenantId)) {
      const logPath = logPathsForProvisioningRequest(request).accessLog;
      if (!logPath) continue;
      const stamp = Date.parse(request.createdAt || request.approvedAt || request.updatedAt || "") || 0;
      const current = owners.get(logPath);
      if (!current || stamp > current.stamp) owners.set(logPath, { tenantId, stamp });
    }
  }
  return [...owners].map(([logPath, owner]) => [logPath, owner.tenantId]);
}

let ingestTickRunning = false;
let lastEventPruneDate = "";
async function ingestLocalLogsTick() {
  if (!eventStore || ingestTickRunning) return;
  ingestTickRunning = true;
  try {
    // Shared nginx log: tenant resolved at query time via host matching (tenant_id '').
    if (config.accessLog) await ingestLogFile(config.accessLog, "");
    // Dedicated per-container logs: tenant known from the provisioning record.
    const loaded = await readDatabase();
    if (loaded.available) {
      const dbShape = {
        customerSetup: { requests: loaded.data.customerSetupRequests || [] },
        provisioning: loaded.data.provisioning || { requests: [] }
      };
      const tenantIds = new Set([
        ...(loaded.data.tenants || []).map((tenant) => tenant?.id),
        ...(loaded.data.customerSetupRequests || []).map((request) => request?.tenantId)
      ].filter(Boolean));
      for (const [logPath, tenantId] of accessLogOwners(dbShape, tenantIds)) {
        await ingestLogFile(logPath, tenantId);
      }
    }
    // Retention: prune once per day.
    const today = localDateKey();
    if (lastEventPruneDate !== today) {
      const pruned = eventStore.prune(config.eventRetentionDays);
      if (loaded.available) {
        const privacyTenantIds = new Set([
          ...(loaded.data.shopifyPrivacyRoutes || []).map(route => route.tenantId),
          ...(loaded.data.shopifyPrivacyRedactions || []).map(route => route.tenantId)
        ]);
        for (const tenant of loaded.data.tenants || []) {
          // Only confirmed Shopify connections or archived privacy routes qualify;
          // generic workspace platform flags are not proof of a Shopify customer.
          const entries = scopedTrackingEntries(tenant, loaded.data.customerSetupRequests || []);
          if (!privacyTenantIds.has(tenant.id) && !entries.some(entry => entry.tracking?.shopify?.shop)) continue;
          const hosts = entries.map(entry => {
            try { return new URL(entry.tracking?.domain || "").hostname.toLowerCase(); } catch { return ""; }
          }).filter(Boolean);
          eventStore.pruneShopifyTenant(tenant.id, hosts);
        }
        lastEventPruneDate = today;
      }
      if (pruned.lines || pruned.summaries) {
        console.log(`[events] pruned ${pruned.lines} lines, ${pruned.summaries} summaries older than ${pruned.cutoff}`);
      }
    }
  } catch (error) {
    console.error(`[events] ingest tick failed: ${error.message}`);
  } finally {
    ingestTickRunning = false;
  }
}

// Build per-day snapshots for a tenant from the SQLite store, in the exact shape
// history.json snapshots use. Closed days are computed once and cached; today is
// always computed live from the stored lines.
// Today's snapshot is recomputed from raw lines on demand. Aggregating tens of
// thousands of lines is synchronous and was blocking every dashboard load for
// seconds, so reuse the result until new lines arrive for that tenant+day.
const todaySnapshotCache = new Map();

function sqliteSnapshotsForTenant(tenantId, tenant, days = 30, { source = "", cacheKey = tenantId, cachedOnly = false, dedicatedOnly = false } = {}) {
  if (!eventStore) return {};
  const fromKey = localDateKey(addDays(new Date(), -(days - 1)));
  const todayKey = localDateKey();
  const snapshots = {};
  try {
    // Owner reads must not synchronously aggregate every tenant's raw events.
    // The snapshot timer/customer reads populate these; JSON counts cover gaps.
    if (cachedOnly) {
      for (let offset = 0; offset < days; offset += 1) {
        const dateKey = localDateKey(addDays(new Date(), -offset));
        const todayCached = todaySnapshotCache.get(cacheKey);
        const cached = dateKey === todayKey
          ? (todayCached?.dateKey === todayKey ? todayCached.snapshot : null)
          : eventStore.getDailySummary(cacheKey, dateKey);
        if (cached) snapshots[dateKey] = cached;
      }
      return snapshots;
    }
    const lineCounts = eventStore.dateCountsForTenant(tenantId, fromKey, source, dedicatedOnly);
    for (const dateKey of eventStore.tenantDates(tenantId, fromKey, source, dedicatedOnly)) {
      if (dateKey !== todayKey) {
        const cached = eventStore.getDailySummary(cacheKey, dateKey);
        if (cached) {
          snapshots[dateKey] = cached;
          continue;
        }
      } else {
        const cached = todaySnapshotCache.get(cacheKey);
        if (cached && cached.dateKey === todayKey && cached.lineCount === (lineCounts[dateKey] || 0)) {
          snapshots[dateKey] = cached.snapshot;
          continue;
        }
      }
      const lines = eventStore.linesForTenantDate(tenantId, dateKey, source, dedicatedOnly);
      if (!lines.length) continue;
      const rawSummary = aggregateTrackingLines(lines, { path: "sqlite:events.db" });
      const summary = dedicatedOnly ? rawSummary : filterRequestSummaryForTenant(rawSummary, tenant);
      if (!summary?.available) continue;
      const snapshot = historySnapshotFromSummary(summary, dateKey);
      snapshots[dateKey] = snapshot;
      // Cache today's FULL summary (untruncated, unlike the ~500-line live tail) so
      // the dashboard's today KPIs / top events / distribution / graph read accurate
      // counts that match the Event Logs, not the truncated tail summary.
      if (dateKey !== todayKey) eventStore.setDailySummary(cacheKey, dateKey, snapshot);
      else todaySnapshotCache.set(cacheKey, { dateKey, lineCount: lines.length, snapshot, summary });
    }
  } catch (error) {
    console.error(`[events] snapshot build failed for tenant ${tenantId}: ${error.message}`);
  }
  return snapshots;
}

if (eventStore) {
  setInterval(ingestLocalLogsTick, config.ingestIntervalMs).unref();
  setTimeout(ingestLocalLogsTick, 5 * 1000).unref();
}

// Delayed purchase recovery (see ORDER_RECOVERY_DELAY_MS): fire or skip orders
// whose wait is over. Only runs when the event store exists to check against.
if (eventStore) {
  setInterval(() => { runOrderRecovery().catch(() => {}); }, 30 * 1000).unref();
}

// ── Founder emails to Shopify stores (shopify-review-flow.js) ───────────────
// Hourly. An email is marked as sent in the database before it goes out, so a
// crash or an unanswered request can lose one but never send it twice. Only a
// clear refusal from the email provider (4xx) takes the mark back for a retry.
let founderEmailTickRunning = false;
async function founderEmailTick() {
  const mode = config.founderEmailMode;
  if (founderEmailTickRunning || mode === "off") return;
  founderEmailTickRunning = true;
  try {
    const live = mode === "on" && Boolean(config.resendApiKey || config.brevoApiKey);
    const due = await withDbLock(async () => {
      const loaded = await readDatabase();
      if (!loaded.available) return [];
      const plan = planFounderEmails(loaded.data);
      if (live) for (const item of plan.due) item.record[item.field] = new Date().toISOString();
      if (plan.changed || (live && plan.due.length)) await writeDatabase(loaded.data);
      return plan.due.map(({ kind, field, key, shop, email, firstName, storeName }) => ({ kind, field, key, shop, email, firstName, storeName }));
    });
    for (const item of due) {
      if (!live) {
        console.log(`[founder-email] ${mode === "on" ? "no email provider" : "dry-run"}: ${item.kind} email due for ${item.shop}`);
        continue;
      }
      const sent = await sendEmail({
        to: item.email, ...founderEmailContent(item.kind, item), fromName: "Sif from Tagioo",
        replyTo: config.emailReplyTo || "hello@tagioo.com"
      });
      console.log(`[founder-email] ${item.kind} email for ${item.shop}: ${sent.ok ? "sent" : `failed (${sent.status || "no answer"})`}`);
      if (sent.ok || !(sent.status >= 400 && sent.status < 500)) continue;
      await withDbLock(async () => {
        const loaded = await readDatabase();
        const record = loaded.available && loaded.data.shopifyFounderEmails?.[item.key];
        if (!record) return;
        delete record[item.field];
        await writeDatabase(loaded.data);
      });
    }
  } catch (error) {
    console.error(`[founder-email] run failed: ${error.message}`);
  } finally {
    founderEmailTickRunning = false;
  }
}
setInterval(founderEmailTick, 60 * 60 * 1000).unref();
setTimeout(founderEmailTick, 90 * 1000).unref();

// Tell the owner about website sign-ups that are still unpaid after 30 minutes. Marked
// before sending, so a crash can lose one but never repeat it.
let unpaidSignupTickRunning = false;
async function unpaidSignupTick() {
  if (unpaidSignupTickRunning) return;
  unpaidSignupTickRunning = true;
  try {
    const waiting = (data) => unpaidSignupsToReport(data.tenants).filter((tenant) => checkoutRequired(tenant, data));
    const cached = await readDatabaseCached();
    if (!cached.available || !waiting(cached.data).length) return;
    const due = await withDbLock(async () => {
      const loaded = await readDatabase();
      if (!loaded.available) return [];
      const found = waiting(loaded.data);
      if (!found.length) return [];
      for (const tenant of found) tenant.unpaidAlertAt = new Date().toISOString();
      await writeDatabase(loaded.data);
      return found.map((tenant) => ({ tenant: { ...tenant }, ownerEmail: paymentSettings(loaded.data).ownerNotifyEmail }));
    });
    for (const item of due) await notifyOwnerUnpaidSignup(item.tenant, item.ownerEmail, false);
  } catch (error) {
    console.error(`[unpaid-signup] run failed: ${error.message}`);
  } finally {
    unpaidSignupTickRunning = false;
  }
}
setInterval(unpaidSignupTick, 10 * 60 * 1000).unref();
setTimeout(unpaidSignupTick, 2 * 60 * 1000).unref();

// Persist daily event snapshots in the background. Previously snapshots were only
// written when the owner dashboard API ran, so on days with only customer logins
// (or no logins) nothing was stored — and the nightly logrotate / watchdog container
// restart then erased that day's events for good, making dashboard totals "reset".
const persistSnapshotIntervalMs = Number(process.env.PERSIST_SNAPSHOT_INTERVAL_MS || 10 * 60 * 1000);
let persistSnapshotRunning = false;
async function persistSnapshotTick() {
  if (persistSnapshotRunning) return;
  persistSnapshotRunning = true;
  try {
    const summary = await summarizeRequestsToday(config.accessLog);
    await persistDailySummary(summary);
  } catch (error) {
    console.error(`[history] scheduled snapshot persist failed: ${error.message}`);
  } finally {
    persistSnapshotRunning = false;
  }
}
setInterval(persistSnapshotTick, persistSnapshotIntervalMs).unref();
setTimeout(persistSnapshotTick, 30 * 1000).unref();

// ── GTM server Preview auto-start (nginx wake fallback) ─────────────────────
// A tenant vhost sends /__tagioo_preview/ requests here when the preview
// container is down (error_page 502 → @tagioo_preview_wake). Only that vhost
// knows the token. GTM Preview traffic starts the container (same limits as the
// dashboard's Start button) and the panel answers the request from it; anything
// else gets the 502 it would have got anyway.
async function handlePreviewWake(req, res, requestId) {
  const page = (status, title, message, retrySeconds = 0) => {
    const headers = { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" };
    if (retrySeconds) headers["retry-after"] = String(retrySeconds);
    res.writeHead(status, headers);
    res.end(req.method === "HEAD" ? "" : previewWakePage({ title, message, retrySeconds }));
  };
  if (!config.previewWakeEnabled || !verifyPreviewWakeToken(config.previewWakeSecret, requestId, String(req.headers["x-tagioo-preview-key"] || ""))) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }
  let body;
  try {
    body = await readRawBody(req, 1024 * 1024);
  } catch {
    page(413, "Request too large", "This preview request is too large.");
    return;
  }
  const loaded = await readDatabaseCached();
  const record = loaded.available ? (loaded.data.provisioning?.requests || []).find((r) => r.id === requestId) : null;
  if (!record || !previewServerPort(record) || (record.workerId || config.localWorkerId) !== config.localWorkerId) {
    page(502, "Server Preview is not running", "Server Preview is not set up for this container.");
    return;
  }
  const target = previewWakeTarget({ uri: req.headers["x-tagioo-preview-uri"], headers: req.headers, containerConfig: record.containerConfig });
  if (!target.ok) {
    page(502, "Server Preview is not running", "Open Preview from your Server GTM container to start it.");
    return;
  }
  const result = await previewManager.wake(record);
  if (!result.ok) {
    const retry = result.code === "busy" || result.code === "low_memory" ? 20 : 0;
    page(result.status && result.status >= 400 ? result.status : 503, "Server Preview could not start", result.error || "Try again in a minute.", retry);
    return;
  }
  if (result.started) console.log(`[preview] auto-started ${record.containerName} for a GTM Preview request (healthy: ${result.healthy})`);
  if (!result.healthy) {
    page(503, "Starting Server Preview…", "The preview server is starting. This page reloads by itself in a few seconds.", 3);
    return;
  }
  const proxied = await proxyToPreview({ port: previewServerPort(record), path: target.path, method: req.method, headers: req.headers, body, res });
  if (!proxied.ok) {
    if (!res.headersSent) page(503, "Starting Server Preview…", "The preview server is almost ready. This page reloads by itself in a few seconds.", 3);
    else res.destroy();
  }
}

// Whether this container's live vhost already carries the wake fallback, so the
// dashboard only says "starts by itself" where it is true. Unreadable → false.
async function previewAutoStartLive(record) {
  if (!config.previewWakeEnabled || !record?.domain || !/^[a-z0-9.-]+$/i.test(record.domain)) return false;
  try {
    const vhost = await readFile(join(config.nginxSitesAvailableDir, record.domain), "utf8");
    return vhost.includes("@tagioo_preview_wake") && vhost.includes(`${PREVIEW_WAKE_PATH}/${record.id}`);
  } catch {
    return false;
  }
}

// On-demand GTM server Preview containers: one manager per panel process.
// The reaper removes panel-managed previews that expired, exited or lost their
// tagging container. It never touches unlabelled (operator) containers.
const previewManager = createPreviewManager({
  docker: (args) => systemCommand("docker", args, { timeout: 60000, maxBuffer: 4 * 1024 * 1024 }),
  stateFile: join(config.dataDir, "preview-sessions.json"),
  envDir: join(config.dataDir, "preview"),
  settings: {
    maxConcurrent: config.previewMaxConcurrent,
    memoryMb: config.previewMemoryMb,
    cpus: config.previewCpus,
    sessionMinutes: config.previewSessionMinutes,
    minFreeMb: config.previewMinFreeMb
  },
  healthCheck: async (port) => {
    for (let attempt = 0; attempt < 15; attempt += 1) {
      try {
        const response = await fetch(`http://127.0.0.1:${port}/healthy`, { signal: AbortSignal.timeout(1000) });
        if (response.ok) return true;
      } catch {
        // still booting
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    return false;
  }
});
let previewReapRunning = false;
async function previewReapTick() {
  if (previewReapRunning) return;
  previewReapRunning = true;
  try {
    const removed = await previewManager.reap();
    if (removed.length) console.log(`[preview] stopped ${removed.length} expired preview container(s): ${removed.join(", ")}`);
  } catch {
    // Docker unavailable (e.g. local dev): nothing to reap.
  } finally {
    previewReapRunning = false;
  }
}
setInterval(previewReapTick, 60 * 1000).unref();
setTimeout(previewReapTick, 20 * 1000).unref();

// Auto-create a daily database backup. Checks every 6h whether the newest
// backup is over 20h old rather than relying on a fixed clock time, so it
// still fires correctly after a restart or missed tick.
async function autoBackupTick() {
  try {
    const backups = await listBackups();
    const newest = backups[0];
    const ageMs = newest ? Date.now() - new Date(newest.createdAt).getTime() : Infinity;
    if (ageMs > 20 * 60 * 60 * 1000) await createBackup("auto");
  } catch (error) {
    console.error(`[backups] auto backup failed: ${error.message}`);
  }
}
setInterval(autoBackupTick, 6 * 60 * 60 * 1000).unref();
setTimeout(autoBackupTick, 60 * 1000).unref();

// Catch crashes that happen outside a request (background timers, unawaited
// promises) so they land in the same error log/email path instead of only
// showing up as a silent pm2 restart in the watchdog.
process.on("uncaughtException", (error) => {
  recordErrorLog("server", error, { context: "uncaughtException" }).catch(() => {});
});
process.on("unhandledRejection", (reason) => {
  recordErrorLog("server", reason instanceof Error ? reason : new Error(String(reason)), { context: "unhandledRejection" }).catch(() => {});
});

// Persist daily/tenant history + run usage/renewal enforcement on a timer,
// off the dashboard read path. Was previously done inside every owner dashboard
// build (big DB write + per-tenant log scans + enforcement each load).
const PERSISTENCE_INTERVAL_MS = Number(process.env.PERSISTENCE_INTERVAL_MS || 60000);
const persistenceTimer = setInterval(() => { runPersistenceCycle(); }, PERSISTENCE_INTERVAL_MS);
persistenceTimer.unref?.();

server.listen(config.port, config.host, () => {
  console.log(`SGTM control panel running at http://${config.host}:${config.port}`);
  if (TAGIOO_OWN_TRACKING.metaTestEventCode) {
    console.warn("[tagioo-self-track] TAGIOO_META_TEST_EVENT_CODE is set: Tagioo's own Meta CAPI events go to Test Events and are NOT counted as real conversions. Remove it from .env and restart when testing is done.");
  }
  // Prioritize the first owner paint after a restart. The persistence sweep scans
  // every tenant log and can take many seconds; run it only after the dashboard
  // cache is ready instead of making cache warming wait behind it.
  ownerDashboardLastAccess = Date.now();
  refreshOwnerDashboardCache()
    .catch(() => {})
    .finally(() => { runPersistenceCycle(); });
});

setInterval(drainPaddleInbox, 1000).unref();
setInterval(sweepEpsCheckouts, Number(process.env.EPS_CHECK_INTERVAL_MS || 30000)).unref();
