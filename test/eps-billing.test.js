import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after, before } from "node:test";
import vm from "node:vm";
import Database from "better-sqlite3";
import { bdMobile, BD_OFFER, bdOfferAmount, bdOfferPublic, createEpsClient, epsAllowedForTenant, epsConfigFromEnv, epsNextCheckDelay, epsTransactionId, openEpsCheckouts, EPS_WATCH_MS } from "../eps-billing.js";
import { requiresShopifyBilling, shopifyHandoverFor } from "../shopify-billing.js";
import { STAND_IN_ENV, startEpsStandIn } from "./helpers/eps-stand-in.mjs";

const DAY = 86400000;
const AUTH_SECRET = "eps-test-secret-0123456789";
const inDays = (days) => new Date(Date.now() + days * DAY).toISOString();

test("EPS is off without every credential, and sandbox never opens to a public site", () => {
  assert.equal(epsConfigFromEnv({}).ready, false);
  assert.equal(epsConfigFromEnv({ ...STAND_IN_ENV, EPS_STORE_ID: "" }).ready, false);
  assert.equal(epsConfigFromEnv({ ...STAND_IN_ENV, EPS_ENABLED: "" }).ready, false);
  const sandbox = epsConfigFromEnv(STAND_IN_ENV);
  assert.equal(sandbox.apiBase, "https://sandboxpgapi.eps.com.bd");
  assert.equal(epsAllowedForTenant(sandbox, "a", "https://tagioo.com"), false);
  assert.equal(epsAllowedForTenant(sandbox, "a", "http://localhost:3100"), true);
  const pilot = epsConfigFromEnv({ ...STAND_IN_ENV, EPS_TENANTS: "a, b" });
  assert.equal(epsAllowedForTenant(pilot, "a", "https://tagioo.com"), true);
  assert.equal(epsAllowedForTenant(pilot, "c", "http://localhost:3100"), false);
  const live = epsConfigFromEnv({ ...STAND_IN_ENV, EPS_ENV: "production", EPS_API_BASE: "https://evil.example" });
  assert.equal(live.apiBase, "https://pgapi.eps.com.bd");
  assert.equal(epsAllowedForTenant(live, "a", "https://tagioo.com"), true);
});

test("the ৳499 first month: Starter, monthly, Bangladesh, once, for the first stores", () => {
  const tenant = { id: "t", plan: "Free", country: "BD" };
  const price = (change = {}, input = {}) => bdOfferAmount({ tenant: { ...tenant, ...change }, plan: "Starter", ...input });
  assert.equal(price(), 499);
  assert.equal(price({}, { billingCycle: "bimonthly" }), 1699);
  assert.equal(price({}, { plan: "Pro" }), 0);
  assert.equal(price({}, { plan: "Pro", billingCycle: "bimonthly" }), 0);
  assert.equal(price({}, { billingCycle: "quarterly" }), 0);
  assert.equal(price({ country: "US" }), 0);
  assert.equal(price({ plan: "Starter" }), 0);
  assert.equal(price({ foundingOffer: { source: "eps" } }), 0);
  assert.equal(price({}, { data: { payments: [{ tenantId: "t", status: "confirmed" }] } }), 0);
  const claimed = Array.from({ length: 2 }, () => ({ foundingOffer: { source: "eps" } }));
  assert.equal(price({}, { data: { tenants: claimed }, limit: 2 }), 0);
  assert.equal(price({}, { data: { tenants: claimed.map(() => ({ foundingOffer: { discountId: "paddle" } })) }, limit: 2 }), 499);

  const live = { ...STAND_IN_ENV, EPS_ENV: "production" };
  assert.equal(bdOfferPublic(epsConfigFromEnv(live), "https://tagioo.com"), true);
  assert.equal(bdOfferPublic(epsConfigFromEnv({ ...live, EPS_TENANTS: "pilot" }), "https://tagioo.com"), false);
  assert.equal(bdOfferPublic(epsConfigFromEnv(STAND_IN_ENV), "https://tagioo.com"), false);
  assert.equal(bdOfferPublic(epsConfigFromEnv({}), "https://tagioo.com"), false);
});

test("EPS is offered only where the manual BDT flow was", () => {
  const source = readFileSync(new URL("../server.js", import.meta.url), "utf8");
  const start = source.indexOf("function epsAvailableFor(");
  const ctx = vm.createContext({ requiresShopifyBilling, epsAllowedForTenant, paddleCatalogReady: () => true, config: { eps: epsConfigFromEnv({ ...STAND_IN_ENV, EPS_ENV: "production" }), appUrl: "https://tagioo.com" } });
  vm.runInContext(source.slice(start, source.indexOf("\n}\n", start) + 3), ctx);
  const offered = (tenant) => ctx.epsAvailableFor({ id: "t", plan: "Free", ...tenant });
  assert.equal(offered({ country: "BD" }), true);
  assert.equal(offered({ country: "US" }), false);
  assert.equal(offered({ country: "US", plan: "Pro", paymentProvider: "eps" }), true);
  assert.equal(offered({ country: "BD", plan: "Pro", paymentProvider: "paddle" }), false);
  assert.equal(offered({ country: "US", paymentProvider: "manual" }), false);
  assert.equal(offered({ country: "BD", platform: "shopify" }), false);
});

test("client renews a refused token once and rejects answers for another payment", async () => {
  const eps = await startEpsStandIn();
  try {
    const client = createEpsClient({ ...epsConfigFromEnv({ ...STAND_IN_ENV, EPS_API_BASE: eps.url }) });
    const id = epsTransactionId();
    assert.match(id, /^\d{17}$/);
    await client.createPayment({ id, invoiceNo: "INV1", amount: 1200, productName: "Test", returnUrl: "http://localhost/r" });
    assert.equal((await client.checkPayment(id)).paid, false);
    assert.equal(eps.state.tokens, 1);
    eps.dropToken();
    assert.equal((await client.checkPayment(id)).amount, 1200);
    assert.equal(eps.state.tokens, 2);
    const reply = (body) => createEpsClient(epsConfigFromEnv(STAND_IN_ENV), { fetchImpl: async (url) => new Response(JSON.stringify(url.endsWith("GetToken") ? { token: "x" } : body)) });
    await assert.rejects(reply({ MerchantTransactionId: "999", Status: "Success", TotalAmount: "1200" }).checkPayment(id), /another transaction/);
    assert.equal((await reply({ Status: "Success" }).checkPayment(id)).amount, null);
    await assert.rejects(reply({ RedirectURL: "http://evil.example/pay" }).createPayment({ id, invoiceNo: "I", amount: 1, productName: "T", returnUrl: "x" }), /no payment page/);
  } finally { await eps.close(); }
});

test("unpaid checkouts are checked less and less often, then dropped after three days", async () => {
  assert.equal(epsNextCheckDelay(0), 60000);
  assert.equal(epsNextCheckDelay(40 * 60000), 10 * 60000);
  assert.equal(epsNextCheckDelay(EPS_WATCH_MS), 6 * 3600000);
  const directory = await mkdtemp(join(tmpdir(), "tagioo-eps-store-"));
  const store = openEpsCheckouts(directory);
  try {
    const checkout = { id: "12345678901", tenantId: "t", kind: "plan", invoiceNo: "I", plan: "Pro", billingCycle: "monthly", amount: 2900 };
    store.create(checkout, 1000);
    assert.equal(store.due(1000).length, 0);
    assert.equal(store.due(61000)[0].amount, 2900);
    store.postpone(store.get(checkout.id), 61000);
    assert.equal(store.due(61000).length, 0);
    store.postpone(store.get(checkout.id), 2000 + EPS_WATCH_MS);
    assert.equal(store.get(checkout.id).status, "expired");
  } finally { store.close(); await rm(directory, { recursive: true, force: true }); }
});

test("days already paid through EPS carry over to Shopify billing", () => {
  assert.equal(shopifyHandoverFor({ plan: "Pro", paymentStatus: "paid", paymentProvider: "eps", renewalDate: inDays(10) }).provider, "eps");
});

// ── The real server against the stand-in ──────────────────────────────────
let eps, child, directory, base, output = "";
const history = async () => JSON.parse(await readFile(join(directory, "history.json"), "utf8"));
const tenantNow = async (id) => (await history()).tenants.find((tenant) => tenant.id === id);
const paymentsOf = async (id) => (await history()).payments.filter((payment) => payment.tenantId === id);
function cookie(tenantId, role = "customer") {
  const payload = JSON.stringify({ username: role === "owner" ? "admin" : `${tenantId}@example.test`, role, tenantId, issuedAt: String(Date.now()) });
  return `sgtm_session=${Buffer.from(payload).toString("base64url")}.${createHmac("sha256", AUTH_SECRET).update(payload).digest("hex")}`;
}
const call = (path, tenantId, { method = "GET", body, role } = {}) => fetch(`${base}${path}`, {
  method, redirect: "manual",
  headers: { ...(tenantId ? { cookie: cookie(tenantId, role) } : {}), ...(body ? { "content-type": "application/json" } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {})
});
const idFrom = (url) => new URL(url, base).pathname.split("/").filter((part) => /^\d{10,}$/.test(part))[0];
async function waitFor(check, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await Promise.resolve().then(check).catch(() => null);
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out.\n${output.slice(-2000)}`);
}

before(async () => {
  eps = await startEpsStandIn();
  directory = await mkdtemp(join(tmpdir(), "tagioo-eps-"));
  const port = await new Promise((resolve) => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => resolve(port)); }); });
  base = `http://127.0.0.1:${port}`;
  const waiting = (id, extra = {}) => ({ id, name: id, email: `${id}@example.test`, country: "BD", plan: "Free", subscriptionStatus: "pending_payment", paymentStatus: "pending", pendingPlan: "Pro", pendingAmount: 2900, pendingBillingCycle: "monthly", pendingInvoiceNo: `${id}-INV001`, paymentProvider: "manual", ...extra });
  const paying = (id, extra = {}) => ({ id, name: id, email: `${id}@example.test`, country: "BD", plan: "Starter", subscriptionStatus: "active", paymentStatus: "paid", paymentProvider: "manual", paidAt: inDays(-25), renewalDate: inDays(5), monthlyAmount: 1200, containerLimit: 1, renewalReminder: 7, ...extra });
  const tenants = [waiting("new-shop", { emailUnverified: true }), waiting("cancels"), waiting("closes-tab"), waiting("underpays"), waiting("switches"), waiting("eps-down"),
    paying("renews", { extraContainers: 1, containerLimit: 2, monthlyAmount: 2400 }), paying("adds-container"),
    paying("lifetime-later", { pendingPlan: "Pro", pendingAmount: 2900, pendingInvoiceNo: "lifetime-later-INV001" }),
    paying("card-customer", { paymentProvider: "paddle", paddleSubscriptionId: "sub_test" }),
    { id: "shopify-shop", name: "s", country: "BD", plan: "Free", platform: "shopify", pendingPlan: "Pro", pendingAmount: 2900, subscriptionStatus: "pending_payment" }];
  await writeFile(join(directory, "history.json"), JSON.stringify({ daily: {}, tenants, customerAccounts: tenants.map((t) => ({ tenantId: t.id, username: t.email, email: t.email, status: "active" })), customerSetupRequests: [], payments: [], tenantDailyRequests: {}, tenantEventHistory: {}, provisioning: { requests: [] } }));
  child = spawn(process.execPath, ["server.js"], {
    cwd: new URL("..", import.meta.url).pathname,
    env: { PATH: process.env.PATH, HOME: process.env.HOME, ...STAND_IN_ENV, EPS_API_BASE: eps.url, EPS_CHECK_INTERVAL_MS: "200", DATA_DIR: directory, PORT: String(port), HOST: "127.0.0.1", APP_URL: base, AUTH_PASSWORD: "owner-test-password", AUTH_SECRET, TAGIOO_SGTM_DOMAIN: "http://127.0.0.1:9", AUTO_LAUNCH_ENABLED: "false", AUTO_LAUNCH_USE_SUDO: "false", PERSISTENCE_INTERVAL_MS: "600000", PERSIST_SNAPSHOT_INTERVAL_MS: "600000", OWNER_DASHBOARD_WARM_MS: "600000" },
    stdio: ["ignore", "pipe", "pipe"]
  });
  child.stdout.on("data", (chunk) => { output += chunk; });
  child.stderr.on("data", (chunk) => { output += chunk; });
  await waitFor(async () => (await fetch(`${base}/login`)).ok);
});
after(async () => {
  child?.kill();
  await eps?.close();
  await rm(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

test("new customer: only EPS shows, a claimed success is not enough, a real payment starts the plan once", async () => {
  const page = await (await call("/checkout", "new-shop")).text();
  assert.match(page, /action="\/checkout\/eps"/);
  assert.match(page, /Pay ৳2,900<\/button>/);
  assert.doesNotMatch(page, /name="txnId"|Send Money/);

  const start = await call("/checkout/eps", "new-shop", { method: "POST" });
  assert.equal(start.status, 302);
  const id = idFrom(start.headers.get("location"));
  const sent = eps.payments.get(id);
  assert.equal(sent.totalAmount, 2900);
  assert.equal(sent.successUrl, `${base}/payments/eps/return/${id}/success`);

  const forged = await (await call(`/payments/eps/return/${id}/success?Status=Success`)).text();
  assert.match(forged, /Checking your payment/);
  assert.equal((await tenantNow("new-shop")).plan, "Free");
  assert.match(await (await call(`/payments/eps/return/${id}/success?try=12`)).text(), /Still checking/);

  sent.status = "Success";
  const pages = await Promise.all(Array.from({ length: 4 }, () => call(`/payments/eps/return/${id}/success`).then((r) => r.text())));
  for (const html of pages) assert.match(html, /Payment received/);
  const tenant = await tenantNow("new-shop");
  assert.equal(tenant.plan, "Pro");
  assert.equal(tenant.subscriptionStatus, "active");
  assert.equal(tenant.paymentProvider, "eps");
  assert.equal(tenant.emailUnverified, false);
  assert.ok(Math.abs(Date.parse(tenant.renewalDate) - Date.now() - 30 * DAY) < 60000);
  const payments = await paymentsOf("new-shop");
  assert.equal(payments.length, 1);
  assert.deepEqual([payments[0].status, payments[0].amount, payments[0].method, payments[0].confirmedBy], ["confirmed", 2900, "EPS (bKash)", "eps"]);
});

test("Bangladesh founding page: ৳499 now, ৳1,200 from month two, and only once", async () => {
  const bd = { "cf-ipcountry": "BD", origin: base, "content-type": "application/json" };
  const signup = (headers, body) => fetch(`${base}/api/public/founding/signup`, { method: "POST", headers, body: JSON.stringify({ phone: "01712-345678", password: "local-test-pass-1", platform: "woocommerce", ...body }) });
  const visit = (path, country) => fetch(`${base}${path}`, { headers: { "cf-ipcountry": country }, redirect: "manual" });
  const moved = await visit("/founding?fbclid=abc", "BD");
  assert.deepEqual([moved.status, moved.headers.get("location")], [302, "/foundingbd?fbclid=abc"]);
  const page = await (await visit("/foundingbd", "BD")).text();
  // Opened from abroad it is the same page, and the form can charge taka.
  const abroad = await visit("/foundingbd", "US");
  assert.match(abroad.headers.get("set-cookie"), /^tg_currency=BDT;/);
  assert.match(abroad.headers.get("cache-control"), /private/);
  assert.match(await abroad.text(), /প্রথম মাস মাত্র ৳৪৯৯/);
  assert.match(page, /<html lang="bn"/);
  assert.match(page, /প্রথম মাস মাত্র ৳৪৯৯/);
  assert.doesNotMatch(page, /<video|tagioo:founding|\sdata-bd-/);
  assert.doesNotMatch(await (await fetch(`${base}/founding`, { headers: { "cf-ipcountry": "US" } })).text(), /৳/);

  assert.equal((await (await signup(bd, { email: "shopify@example.test", platform: "shopify" })).json()).code, "shopify_store");
  assert.equal((await (await signup({ ...bd, "cf-ipcountry": "US" }, { email: "us@example.test", plan: "Pro" })).json()).code, "checkout_unavailable");

  for (const phone of ["", "12345", "01212345678", "+14155550123"]) {
    const refused = await signup(bd, { email: "no-phone@example.test", phone });
    assert.deepEqual([refused.status, (await refused.json()).error], [400, "Enter a valid Bangladesh mobile number."]);
  }
  const created = await signup(bd, { email: "founding-bd@example.test", plan: "Pro" });
  assert.equal(created.status, 201);
  const session = { cookie: created.headers.get("set-cookie").split(";")[0] };
  const { eps: offered, checkout, userId } = await created.json();
  assert.equal(offered, true);
  assert.equal(checkout, null);
  assert.match(await (await fetch(`${base}/checkout`, { headers: session })).text(), /Pay ৳499<\/button>/);

  const pay = async () => idFrom((await (await fetch(`${base}/api/customer/eps-checkout`, { method: "POST", headers: { ...bd, ...session }, body: '{"kind":"plan"}' })).json()).redirectUrl);
  const id = await pay();
  assert.equal(eps.payments.get(id).totalAmount, 499);
  assert.equal(eps.payments.get(id).customerPhone, "01712345678");
  assert.equal((await tenantNow(userId)).phone, "+8801712345678");
  assert.match(await (await call(`/payments/eps/return/${id}/cancel`)).text(), /<html lang="bn">[\s\S]*পেমেন্ট হয়নি[\s\S]*href="\/foundingbd#claim-form"/);
  eps.payments.get(id).status = "Success";
  assert.match(await (await call(`/payments/eps/return/${id}/success`)).text(), /পেমেন্ট পেয়েছি[\s\S]*href="\/#setupAssistant">সেটআপ শুরু করুন/);
  const tenant = await tenantNow(userId);
  assert.deepEqual([tenant.plan, tenant.monthlyAmount, tenant.paymentProvider, tenant.foundingOffer.source], ["Starter", 1200, "eps", "eps"]);

  const renewal = await (await call("/api/customer/subscription", userId, { method: "POST", body: { planName: "Starter", billingCycle: "monthly" } })).json();
  assert.equal(renewal.payment.amount, 1200);
  assert.equal(renewal.payment.monthlyAfter, 0);
  assert.equal(eps.payments.get(await pay()).totalAmount, 1200);
});

test("a browser signed in to another account is asked which one pays", async () => {
  const headers = { "cf-ipcountry": "BD", origin: base, "content-type": "application/json", "x-forwarded-for": "198.51.100.7" };
  const body = { phone: "01712345678", password: "local-test-pass-1", platform: "woocommerce" };
  const send = (path, session, data) => fetch(`${base}/api/public/founding/${path}`, { method: "POST", headers: { ...headers, ...(session ? { cookie: session } : {}) }, body: JSON.stringify(data) });
  const first = await send("signup", "", { ...body, email: "first-account@example.test" });
  const firstCookie = first.headers.get("set-cookie").split(";")[0];
  // Another email: nothing is created, and the page learns whose session this is.
  const asked = await send("signup", firstCookie, { ...body, email: "second-account@example.test" });
  assert.deepEqual([asked.status, await asked.json()], [409, { code: "signed_in", email: "first-account@example.test", shopify: false, error: "You're already signed in." }]);
  assert.equal(asked.headers.get("set-cookie"), null);
  // Paying for the account the page showed works, paying for another one does not.
  assert.equal((await send("checkout", firstCookie, { plan: "Starter", email: "First-Account@example.test" })).status, 200);
  const other = await send("checkout", firstCookie, { plan: "Starter", email: "second-account@example.test" });
  assert.deepEqual([other.status, (await other.json()).code], [409, "signed_in"]);
  // A store billed by Shopify can't be continued with here.
  const store = await (await send("signup", cookie("shopify-shop"), { ...body, email: "second-account@example.test" })).json();
  assert.deepEqual([store.code, store.shopify], ["signed_in", true]);
  // After signing out the new email works.
  const out = await fetch(`${base}/logout`, { headers: { cookie: firstCookie }, redirect: "manual" });
  assert.match(out.headers.get("set-cookie"), /^sgtm_session=;.*Max-Age=0/);
  assert.equal((await send("signup", "", { ...body, email: "second-account@example.test" })).status, 201);
  // A workspace the owner deleted: its old session neither pays nor blocks a new sign-up.
  const gone = cookie("gone");
  assert.equal((await send("checkout", gone, { plan: "Starter" })).status, 401);
  assert.equal((await send("signup", gone, { ...body, email: "gone@example.test" })).status, 201);
});

test("after the owner deletes a customer, the same email can sign up again from zero", async () => {
  const headers = { "cf-ipcountry": "BD", origin: base, "content-type": "application/json", "x-forwarded-for": "198.51.100.8" };
  const email = "comes-back@example.test";
  const signup = () => fetch(`${base}/api/public/founding/signup`, { method: "POST", headers, body: JSON.stringify({ email, phone: "01712345678", password: "local-test-pass-1", platform: "woocommerce", cycle: "monthly" }) });
  const first = await (await signup()).json();
  const pay = async (tenantId) => idFrom((await (await call("/api/customer/eps-checkout", tenantId, { method: "POST", body: { kind: "plan" } })).json()).redirectUrl);
  const paid = await pay(first.userId);
  eps.payments.get(paid).status = "Success";
  await call(`/payments/eps/return/${paid}/success`);
  assert.equal((await tenantNow(first.userId)).plan, "Starter");
  assert.equal((await (await signup()).json()).code, "account_exists");

  const remove = (id) => call(`/api/admin/customers/${id}`, "default", { method: "DELETE", role: "owner" });
  assert.equal((await remove(first.userId)).status, 200);
  const again = await signup();
  const second = await again.json();
  assert.equal(again.status, 201);
  // A new ID: nothing of the old workspace, such as its paid first month, comes back.
  assert.notEqual(second.userId, first.userId);
  assert.equal(second.eps, true);
  assert.equal(eps.payments.get(await pay(second.userId)).totalAmount, 499);
  assert.equal((await paymentsOf(first.userId)).filter((item) => item.status === "confirmed").length, 1);
  assert.equal((await history()).customerAccounts.filter((account) => account.email === email).length, 1);

  // Paddle can't be reached here, so its subscription may still charge: nothing is deleted.
  const refused = await remove("card-customer");
  assert.equal(refused.status, 502);
  assert.match((await refused.json()).errors[0], /^Nothing was deleted: .*Cancel it in Paddle/);
  assert.equal((await tenantNow("card-customer")).plan, "Starter");
});

test("a Paddle subscription counts as stopped only when Paddle says so", async () => {
  const source = readFileSync(new URL("../server.js", import.meta.url), "utf8");
  const take = (name) => { const start = source.indexOf(`async function ${name}(`); return source.slice(start, source.indexOf("\n}\n", start) + 3); };
  const stop = async (cancel, get) => {
    const ctx = vm.createContext({ callPaddleApi: async (_path, method) => method === "POST" ? cancel : get });
    vm.runInContext(take("cancelPaddleSubscription") + take("stopPaddleCharges"), ctx);
    return (await ctx.stopPaddleCharges("sub_1")).ok;
  };
  const no = { ok: false, status: 400, errors: ["no"] };
  assert.equal(await stop({ ok: true }, null), true);
  assert.equal(await stop(no, { ok: true, data: { status: "canceled" } }), true);
  assert.equal(await stop(no, { ok: true, data: { status: "active", scheduled_change: { action: "cancel" } } }), true);
  assert.equal(await stop(no, { ok: false, status: 404 }), true);
  assert.equal(await stop(no, { ok: true, data: { status: "active", scheduled_change: null } }), false);
  assert.equal(await stop(no, { ok: false, status: 502 }), false);
});

test("two months together: ৳1,699, 60 days, setup call included, then ৳1,200", async () => {
  const headers = { "cf-ipcountry": "BD", origin: base, "content-type": "application/json" };
  const created = await fetch(`${base}/api/public/founding/signup`, { method: "POST", headers, body: JSON.stringify({ email: "two-months@example.test", phone: "+8801812345678", password: "local-test-pass-1", platform: "woocommerce", cycle: "monthly" }) });
  const { userId } = await created.json();
  const session = { ...headers, cookie: created.headers.get("set-cookie").split(";")[0] };
  const checkout = async (body) => (await fetch(`${base}/api/public/founding/checkout`, { method: "POST", headers: session, body: JSON.stringify(body) })).json();
  // The choice can change after sign-up, and a reload keeps the last one.
  assert.deepEqual(await checkout({ plan: "Starter", cycle: "bimonthly" }).then(({ eps, cycle }) => ({ eps, cycle })), { eps: true, cycle: "bimonthly" });
  assert.equal((await checkout({})).cycle, "bimonthly");
  const page = await (await fetch(`${base}/checkout`, { headers: session })).text();
  assert.match(page, /Pay ৳1,699<\/button>/);
  assert.match(page, /first 2 months, then ৳1,200\/mo/);
  const id = idFrom((await (await fetch(`${base}/api/customer/eps-checkout`, { method: "POST", headers: session, body: '{"kind":"plan"}' })).json()).redirectUrl);
  assert.equal(eps.payments.get(id).totalAmount, 1699);
  eps.payments.get(id).status = "Success";
  assert.match(await (await call(`/payments/eps/return/${id}/success`)).text(), /href="https:\/\/calendly\.com\/[^"]+">[^<]*সেটআপ কল বুক করুন/);
  const tenant = await tenantNow(userId);
  assert.deepEqual([tenant.plan, tenant.monthlyAmount, tenant.foundingOffer.months], ["Starter", 1200, 2]);
  assert.ok(Math.abs(Date.parse(tenant.renewalDate) - Date.now() - 60 * DAY) < 60000);
  assert.deepEqual(await checkout({}), { active: true, plan: "Starter", setup: true });
  const renewal = await (await call("/api/customer/subscription", userId, { method: "POST", body: { planName: "Starter", billingCycle: "monthly" } })).json();
  assert.equal(renewal.payment.amount, 1200);
});

test("cancelled payment changes nothing and can be tried again", async () => {
  const id = idFrom((await call("/checkout/eps", "cancels", { method: "POST" })).headers.get("location"));
  eps.payments.get(id).status = "Cancelled";
  assert.match(await (await call(`/payments/eps/return/${id}/cancel`)).text(), /Payment not completed/);
  assert.equal((await tenantNow("cancels")).subscriptionStatus, "pending_payment");
  assert.equal((await paymentsOf("cancels")).length, 0);
  assert.equal((await call("/checkout/eps", "cancels", { method: "POST" })).status, 302);
});

test("customer who pays and closes the tab is activated in the background", async () => {
  const id = idFrom((await call("/checkout/eps", "closes-tab", { method: "POST" })).headers.get("location"));
  eps.payments.get(id).status = "Success";
  const db = new Database(join(directory, "eps-checkouts.db"));
  db.prepare("UPDATE eps_checkouts SET due_at=0 WHERE id=?").run(id);
  db.close();
  await waitFor(async () => (await tenantNow("closes-tab")).plan === "Pro");
});

test("customer who paid earlier is not sent to pay again", async () => {
  const first = idFrom((await call("/checkout/eps", "switches", { method: "POST" })).headers.get("location"));
  eps.payments.get(first).status = "Success";
  const count = eps.payments.size;
  const again = await call("/checkout/eps", "switches", { method: "POST" });
  assert.equal(again.headers.get("location"), `/payments/eps/return/${first}/success`);
  assert.equal(eps.payments.size, count);
  assert.equal((await tenantNow("switches")).plan, "Pro");
});

test("early renewal keeps the remaining days and charges paid extra containers", async () => {
  const before = await tenantNow("renews");
  const billing = (await (await call("/api/customer/billing", "renews")).json()).billing;
  assert.equal(billing.eps, true);
  assert.equal(billing.renewSoon, true);
  const picked = await (await call("/api/customer/subscription", "renews", { method: "POST", body: { planName: "Starter", billingCycle: "monthly" } })).json();
  assert.equal(picked.checkoutProvider, "manual");
  assert.equal(picked.payment.eps, true);
  assert.equal(picked.payment.amount, 2400);
  const { redirectUrl } = await (await call("/api/customer/eps-checkout", "renews", { method: "POST", body: { kind: "plan" } })).json();
  const id = idFrom(redirectUrl);
  eps.payments.get(id).status = "Success";
  await call(`/payments/eps/return/${id}/success`);
  const tenant = await tenantNow("renews");
  assert.equal(Date.parse(tenant.renewalDate), Date.parse(before.renewalDate) + 30 * DAY);
  assert.equal(tenant.containerLimit, 2);
  assert.equal(tenant.renewalReminder, 99);
  assert.equal((await (await call("/api/customer/billing", "renews")).json()).billing.renewSoon, false);
});

test("extra container is paid through EPS without touching the plan", async () => {
  const before = await tenantNow("adds-container");
  const { redirectUrl } = await (await call("/api/customer/eps-checkout", "adds-container", { method: "POST", body: { kind: "addon_container" } })).json();
  const id = idFrom(redirectUrl);
  assert.equal(eps.payments.get(id).totalAmount, 1200);
  eps.payments.get(id).status = "Success";
  await call(`/payments/eps/return/${id}/success`);
  const tenant = await tenantNow("adds-container");
  assert.equal(tenant.containerLimit, before.containerLimit + 1);
  assert.equal(tenant.renewalDate, before.renewalDate);
});

test("money that cannot be applied waits for the owner instead of disappearing", async () => {
  const short = idFrom((await call("/checkout/eps", "underpays", { method: "POST" })).headers.get("location"));
  Object.assign(eps.payments.get(short), { status: "Success", paidAmount: 10 });
  assert.match(await (await call(`/payments/eps/return/${short}/success`)).text(), /We received your payment/);
  assert.equal((await tenantNow("underpays")).plan, "Free");

  const { redirectUrl } = await (await call("/api/customer/eps-checkout", "lifetime-later", { method: "POST", body: { kind: "plan" } })).json();
  const late = idFrom(redirectUrl);
  assert.equal((await call("/api/admin/customers/lifetime-later/lifetime-access", "default", { method: "POST", role: "owner", body: { enabled: true } })).ok, true);
  eps.payments.get(late).status = "Success";
  assert.match(await (await call(`/payments/eps/return/${late}/success`)).text(), /We received your payment/);

  const { payments } = await (await call("/api/admin/payments?status=pending", "default", { role: "owner" })).json();
  assert.deepEqual(payments.map((p) => p.tenantId).sort(), ["lifetime-later", "underpays"]);
  assert.match(payments.find((p) => p.tenantId === "underpays").note, /৳10 instead of ৳2900/);
});

test("EPS being down, Shopify stores and signed-out visitors", async () => {
  eps.state.down = true;
  const down = await call("/checkout/eps", "eps-down", { method: "POST" });
  assert.equal(down.status, 502);
  assert.match(await down.text(), /Nothing was charged/);
  eps.state.down = false;
  assert.equal((await call("/api/customer/eps-checkout", "shopify-shop", { method: "POST", body: { kind: "plan" } })).status, 409);
  assert.equal((await call("/checkout/eps", "", { method: "POST" })).headers.get("location"), "/login");
  assert.equal((await call("/api/customer/eps-checkout", "", { method: "POST", body: {} })).status, 401);
  assert.match(await (await call("/payments/eps/return/99999999999999999/success")).text(), /Payment not completed/);
});

test("a Shopify store in Bangladesh pays $12 for Starter on its Shopify bill, others $30", async () => {
  const source = readFileSync(new URL("../server.js", import.meta.url), "utf8");
  const start = source.indexOf("function shopifyBillingOffer(");
  const context = (epsOn) => {
    const ctx = vm.createContext({
      BD_OFFER, FOUNDING_FIRST_MONTH_USD: 3, config: { eps: {}, appUrl: "", foundingOfferLimit: 25 },
      bdOfferPublic: () => epsOn, shopifyHandoverPending: () => false, shopifyHandoverFor: () => null,
      foundingOfferState: () => ({ open: true, remaining: 9 }), shopifyFoundingEligible: () => true, isShopifyOwnerGrant: () => false,
    });
    vm.runInContext(source.slice(start, source.indexOf("\n}\n", start) + 3), ctx);
    return (country) => JSON.parse(JSON.stringify(ctx.shopifyBillingOffer({}, { plan: "Free", country })));
  };
  const offer = context(true);
  assert.deepEqual(offer("BD").monthlyUsd, { Starter: 12 });
  assert.deepEqual(offer("BD").founding, { firstMonthUsd: 3, remaining: 9, monthlyUsd: { Starter: 12 } });
  for (const country of ["US", ""]) assert.equal(offer(country).monthlyUsd, null);
  assert.deepEqual(offer("US").founding, { firstMonthUsd: 3, remaining: 9 });
  assert.equal(context(false)("BD").monthlyUsd, null);

  const starter = async (country) => /<h3>Starter<\/h3><p class="price-amt">([^<]+)</.exec(await (await fetch(`${base}/shopify`, { headers: { "cf-ipcountry": country } })).text())[1];
  assert.equal(await starter("BD"), "$12");
  assert.equal(await starter("US"), "$30");
});

test("mobile numbers are saved in one form, however they are typed", () => {
  for (const typed of ["01712345678", "8801712345678", "+880 1712-345678", " (017) 1234 5678 ", "০১৭১২৩৪৫৬৭৮"]) assert.equal(bdMobile(typed), "+8801712345678", typed);
  for (const wrong of ["", null, "0171234567", "017123456789", "01212345678", "+14155550123", "abc"]) assert.equal(bdMobile(wrong), "", String(wrong));
});
