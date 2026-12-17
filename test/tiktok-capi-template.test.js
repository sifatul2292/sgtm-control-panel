import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import vm from "node:vm";

const source = readFileSync(new URL("../server.js", import.meta.url), "utf8");
const sha = (v) => createHash("sha256").update(v).digest("hex");
// GTM's server parseUrl: searchParams values are strings, or arrays when repeated.
const parseUrl = (u) => {
  try {
    const url = new URL(u), searchParams = {};
    for (const [k, v] of url.searchParams) searchParams[k] = k in searchParams ? [].concat(searchParams[k], v) : v;
    return { searchParams };
  } catch { return undefined; }
};
function templateCode(fnName) {
  const start = source.indexOf(`function ${fnName}()`);
  const data = new Function(source.slice(start, source.indexOf("`;\n}\n", start) + 5) + `;return ${fnName};`)()();
  return data.split("___SANDBOXED_JS_FOR_SERVER___")[1].split("___SERVER_PERMISSIONS___")[0];
}
function run(fnName, eventData, { cookies = {}, now = 1700000000000 } = {}) {
  const sent = [], setCookies = [];
  const apis = {
    getAllEventData: () => eventData, getCookieValues: (n) => (cookies[n] ? [cookies[n]] : []),
    getRequestHeader: () => undefined, getTimestampMillis: () => now, parseUrl,
    getType: (v) => (Array.isArray(v) ? "array" : typeof v), JSON, Math, logToConsole: () => {},
    makeString: (v) => String(v), makeNumber: (v) => Number(v),
    sendHttpRequest: (url, o, body) => { sent.push(JSON.parse(body)); return { then: () => {} }; },
    setCookie: (name, value, options) => setCookies.push({ name, value, options }), sha256Sync: (v) => sha(v)
  };
  new Function("require", "data", templateCode(fnName))((n) => apis[n], { pixelId: "P", accessToken: "t", gtmOnSuccess() {}, gtmOnFailure() {} });
  return { body: sent[0], setCookies };
}

test("TikTok reads dotted user_data params and falls back external_id to hashed phone", () => {
  const { body } = run("tagiooTikTokEventsApiTemplateData", { event_name: "purchase", transaction_id: "9", "user_data.phone_number": "8801711111111", "user_data.email_address": "A@B.co" });
  const user = body.data[0].user;
  assert.equal(user.email, sha("a@b.co"));
  assert.equal(user.phone, sha("+8801711111111"));
  // Same external_id the Meta tag derives from this phone, so the shared cookie stays stable.
  assert.equal(user.external_id, sha("8801711111111"));
});

test("TikTok hashes phones in E.164 form whatever the input formatting", () => {
  const phone = (value) => run("tagiooTikTokEventsApiTemplateData", { event_name: "purchase", event_id: "1", user_data: { phone_number: value } }).body.data[0].user.phone;
  for (const value of ["+8801700000000", "+880 1700-000000", "008801700000000", "8801700000000", " (+880) 1700 000000 "]) {
    assert.equal(phone(value), sha("+8801700000000"), value);
  }
  assert.equal(phone(sha("+8801700000000").toUpperCase()), sha("+8801700000000"), "already hashed passes through");
  assert.equal(phone("n/a"), undefined);
});

test("TikTok prefers a pre-hashed phone_e164 (Shopify pixel) over the Meta-form phone hash", () => {
  const event = { event_name: "purchase", event_id: "1", "user_data.phone_number": sha("15550100200"), "user_data.phone_e164": sha("+15550100200") };
  const { body, setCookies } = run("tagiooTikTokEventsApiTemplateData", event);
  assert.equal(body.data[0].user.phone, sha("+15550100200"));
  const cookie = Object.fromEntries(setCookies[0].value.split("~").map((p) => p.split(":")));
  assert.equal(cookie.ph, sha("15550100200"), "ph stays the Meta form");
  assert.equal(cookie.tph, sha("+15550100200"));
});

test("TikTok keeps its own phone hash (tph) in the shared cookie and Meta preserves it", () => {
  const event = { event_name: "purchase", event_id: "1", user_data: { email_address: "a@b.co", phone_number: "+880 1700-000000" } };
  const fields = (cookie) => Object.fromEntries(cookie.value.split("~").map((p) => p.split(":")));
  const tiktok = fields(run("tagiooTikTokEventsApiTemplateData", event).setCookies[0]);
  assert.equal(tiktok.ph, sha("+880 1700-000000"), "ph stays in the Meta tag's form");
  assert.equal(tiktok.tph, sha("+8801700000000"));
  const cookie = Object.entries(tiktok).map(([k, v]) => k + ":" + v).join("~");

  // A later Meta event without the phone rewrites the cookie and keeps tph.
  const meta = fields(run("tagiooMetaCapiTemplateData", { event_name: "page_view", user_data: { email_address: "a@b.co" } }, { cookies: { tagioo_ud: cookie } }).setCookies[0]);
  assert.equal(meta.tph, tiktok.tph);
  const later = run("tagiooTikTokEventsApiTemplateData", { event_name: "page_view" }, { cookies: { tagioo_ud: Object.entries(meta).map(([k, v]) => k + ":" + v).join("~") } });
  assert.equal(later.body.data[0].user.phone, tiktok.tph);

  // A different phone on the Meta side drops the stale tph.
  const changed = fields(run("tagiooMetaCapiTemplateData", { event_name: "purchase", user_data: { phone_number: "+15551234567" } }, { cookies: { tagioo_ud: cookie } }).setCookies[0]);
  assert.equal(changed.tph, undefined);
});

test("TikTok takes ttclid from the landing URL and remembers it", () => {
  const landing = run("tagiooTikTokEventsApiTemplateData", { event_name: "page_view", page_location: "https://shop.example/?utm_source=tt&ttclid=CLICK.123" });
  assert.equal(landing.body.data[0].user.ttclid, "CLICK.123");
  const cookie = landing.setCookies.find((c) => c.name === "tagioo_ttclid");
  assert.equal(cookie.value, "CLICK.123");
  assert.equal(cookie.options.httpOnly, true);
  assert.equal(cookie.options["max-age"], 7776000);

  const later = run("tagiooTikTokEventsApiTemplateData", { event_name: "view_item", event_id: "2", page_location: "https://shop.example/p/1" }, { cookies: { tagioo_ttclid: "CLICK.123" } });
  assert.equal(later.body.data[0].user.ttclid, "CLICK.123");
  assert.equal(later.setCookies.length, 0);

  const fresh = run("tagiooTikTokEventsApiTemplateData", { event_name: "page_view", page_location: "https://shop.example/?ttclid=NEW" }, { cookies: { tagioo_ttclid: "OLD" } });
  assert.equal(fresh.body.data[0].user.ttclid, "NEW", "a fresh ad click wins over the stored one");

  const denied = run("tagiooTikTokEventsApiTemplateData", { event_name: "page_view", "x-ga-gcs": "G100", page_location: "https://shop.example/?ttclid=X" });
  assert.equal(denied.setCookies.length, 0, "no cookie when ad_storage is denied");
});

test("TikTok properties: content_type on properties, search query, string event_id", () => {
  const purchase = run("tagiooTikTokEventsApiTemplateData", { event_name: "purchase", transaction_id: 1234, value: 5, currency: "usd", items: [{ item_id: "s1", item_name: "Book", price: 5, quantity: 2 }] }).body.data[0];
  assert.equal(purchase.properties.content_type, "product");
  assert.deepEqual(purchase.properties.contents, [{ content_id: "s1", content_name: "Book", quantity: 2, price: 5 }]);
  assert.equal(purchase.properties.currency, "USD");
  assert.equal(purchase.event_id, "1234");

  const search = run("tagiooTikTokEventsApiTemplateData", { event_name: "search", event_id: "s", search_term: "red shoes" }).body.data[0];
  assert.equal(search.event, "Search");
  assert.equal(search.properties.query, "red shoes");
  assert.equal(search.properties.content_type, undefined, "no content_type without items");
});

test("TikTok Pageview goes without event_id so TikTok dedupes it on _ttp", () => {
  const pv = run("tagiooTikTokEventsApiTemplateData", { event_name: "page_view", event_id: "pv1" }, { cookies: { _ttp: "ttp1" } }).body.data[0];
  assert.equal(pv.event, "Pageview");
  assert.equal(pv.event_id, undefined);
  assert.equal(pv.user.ttp, "ttp1");
  const vc = run("tagiooTikTokEventsApiTemplateData", { event_name: "view_item", event_id: "v1" }).body.data[0];
  assert.equal(vc.event_id, "v1");
});

test("TikTok honors the upstream event_time within 7 days", () => {
  const now = 1700000000000, nowSec = now / 1000;
  const time = (event_time) => run("tagiooTikTokEventsApiTemplateData", { event_name: "purchase", event_id: "1", event_time }, { now }).body.data[0].event_time;
  assert.equal(time(undefined), nowSec);
  assert.equal(time(String(nowSec - 3 * 86400)), nowSec - 3 * 86400, "COD order placed 3 days ago");
  assert.equal(time(String(nowSec - 8 * 86400)), nowSec, "older than 7 days is clamped");
  assert.equal(time(String(now)), nowSec, "milliseconds are rejected");
});

test("TikTok and Meta share one identity cookie with the same fields and hashes", () => {
  const event = { event_name: "purchase", transaction_id: "1", user_data: { email_address: "a@b.co", phone_number: "8801700000000", first_name: "Ann", city: "Dhaka", country: "BD" } };
  const fields = (cookie) => Object.fromEntries(cookie.value.split("~").map((p) => p.split(":")));
  const tiktok = fields(run("tagiooTikTokEventsApiTemplateData", event, { cookies: { FPID: "f1" } }).setCookies[0]);
  const meta = fields(run("tagiooMetaCapiTemplateData", event, { cookies: { FPID: "f1" } }).setCookies[0]);
  for (const key of ["em", "ph", "fn", "ct", "country", "external_id"]) assert.equal(tiktok[key], meta[key], key);

  const later = run("tagiooTikTokEventsApiTemplateData", { event_name: "page_view" }, { cookies: { tagioo_ud: Object.entries(meta).map(([k, v]) => k + ":" + v).join("~") } });
  assert.equal(later.body.data[0].user.email, meta.em);
  assert.equal(later.body.data[0].user.phone, meta.ph);
});

test("TikTok skips the identity cookie when ad_storage is denied", () => {
  const { setCookies, body } = run("tagiooTikTokEventsApiTemplateData", { event_name: "purchase", "x-ga-gcs": "G100", user_data: { email_address: "a@b.co" } }, { cookies: { tagioo_ud: "ph:" + sha("1") } });
  assert.equal(setCookies.length, 0);
  assert.equal(body.data[0].user.phone, undefined);
});

test("TikTok permissions allow the shared cookie", () => {
  const start = source.indexOf("function tagiooTikTokEventsApiTemplateData()");
  const perms = source.slice(start, source.indexOf("`;\n}\n", start)).split("___SERVER_PERMISSIONS___")[1];
  assert.match(perms, /"set_cookies"[\s\S]*"tagioo_ud"/);
  assert.match(perms, /"string": "FPID" \}, \{ "type": 1, "string": "tagioo_ud" \}/);
  assert.match(perms, /"set_cookies"[\s\S]*"tagioo_ttclid"[\s\S]*"read_request"/);
  for (const section of ["INFO", "TEMPLATE_PARAMETERS", "SERVER_PERMISSIONS"]) {
    const value = source.slice(start, source.indexOf("`;\n}\n", start)).split(`___${section}___`)[1].split(/\n\n___/)[0].trim();
    assert.doesNotThrow(() => JSON.parse(value), section);
  }
});

const ctx = vm.createContext({ COOKIE_DAYS_DEFAULT: 730, clampCookieDays: Number });
vm.runInContext(source.slice(source.indexOf("function cleanTemplateValue("), source.indexOf("function loginPage(")), ctx);

test("WooCommerce: TikTok server tag skips the browser-origin purchase like Meta", () => {
  const server = ctx.buildSetupAssistantTemplates({ businessType: "ecommerce", platform: "woocommerce", destinations: ["tiktok"], tiktokPixelId: "T" }).server.containerVersion;
  const tag = server.tag.find((t) => /TikTok/.test(t.name));
  assert.equal(JSON.stringify(tag.blockingTriggerId), '["7"]');
  assert.ok(server.trigger.some((t) => t.triggerId === "7"));
  const shopify = ctx.buildSetupAssistantTemplates({ businessType: "ecommerce", platform: "shopify", destinations: ["tiktok"], tiktokPixelId: "T" }).server.containerVersion;
  assert.equal(shopify.tag.find((t) => /TikTok/.test(t.name)).blockingTriggerId, undefined);
});

test("browser TikTok events identify the shopper from the same dataLayer push", () => {
  const web = ctx.buildSetupAssistantTemplates({ businessType: "ecommerce", platform: "woocommerce", destinations: ["tiktok"], tiktokPixelId: "T" }).web.containerVersion;
  const html = web.tag.find((t) => t.name === "Tagioo TikTok - CompletePayment").parameter.find((p) => p.key === "html").value;
  const script = html.replace(/^<script>|<\/script>$/g, "").replace("{{Tagioo - event_id}}", "1001");
  const calls = [];
  const window = { dataLayer: [{ event: "purchase", event_id: "1001", user_data: { email_address: " A@B.co ", phone_number: "+880 1700-000000" }, ecommerce: { value: 5, currency: "BDT", items: [] } }],
    ttq: { identify: (p) => calls.push(["identify", p]), track: (n, p, o) => calls.push(["track", n, o]) } };
  vm.runInNewContext(script, { window, ttq: window.ttq });
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0])), ["identify", { email: "a@b.co", phone_number: "+8801700000000" }]);
  assert.deepEqual(JSON.parse(JSON.stringify(calls[1])), ["track", "CompletePayment", { event_id: "1001" }]);
  const anon = { dataLayer: [{ event: "view_item", event_id: "v1", ecommerce: { items: [] } }], ttq: { identify: () => calls.push("bad"), track: () => {} } };
  vm.runInNewContext(script.replace("1001", "v1"), { window: anon, ttq: anon.ttq });
  assert.ok(!calls.includes("bad"), "no identify without customer data");
});
