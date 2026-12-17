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
function run(fnName, eventData, { cookies = {}, now = 1700000000000, data = {}, container = {}, response } = {}) {
  const sent = [], setCookies = [], outcome = [];
  const apis = {
    getAllEventData: () => eventData, getCookieValues: (n) => (cookies[n] ? [cookies[n]] : []),
    getContainerVersion: () => container,
    getRequestHeader: () => undefined, getTimestampMillis: () => now, parseUrl,
    getType: (v) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v), JSON, Math, logToConsole: () => {},
    makeString: (v) => String(v), makeNumber: (v) => Number(v),
    sendHttpRequest: (url, o, body) => { sent.push(JSON.parse(body)); return { then: (ok) => { if (response) ok(response); } }; },
    setCookie: (name, value, options) => setCookies.push({ name, value, options }), sha256Sync: (v) => sha(v)
  };
  new Function("require", "data", templateCode(fnName))((n) => apis[n], { pixelId: "P", accessToken: "t", ...data, gtmOnSuccess() { outcome.push("success"); }, gtmOnFailure() { outcome.push("failure"); } });
  return { body: sent[0], setCookies, outcome };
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
  assert.equal(phone(sha("8801700000000")), undefined, "a hashed phone_number is Meta's form: never reused for TikTok");
  assert.equal(phone("n/a"), undefined);
});

test("TikTok gives local numbers the store's calling code", () => {
  const phone = (value, phoneCountryCode) => run("tagiooTikTokEventsApiTemplateData", { event_name: "purchase", event_id: "1", user_data: { phone_number: value } }, { data: { phoneCountryCode } }).body.data[0].user.phone;
  for (const value of ["01700000000", "017-0000 0000", "1700000000", "+8801700000000", "008801700000000", "8801700000000"]) {
    assert.equal(phone(value, "880"), sha("+8801700000000"), value);
  }
  assert.equal(phone("07700 900123", "44"), sha("+447700900123"));
  assert.equal(phone("01700000000", ""), sha("+01700000000"), "no code configured: digits kept as they are");
});

test("TikTok uses a dedicated E.164 hash and never the Meta-form hash", () => {
  // A Stape Data Client purchase from a custom backend: Meta-form hashes at the
  // top level plus a dedicated TikTok hash.
  const tiktokHash = sha("+8801700000000");
  const event = { event_name: "purchase", event_id: "order_42", transaction_id: "42", value: 323, currency: "BDT",
    phone_number: sha("8801700000000"), email_address: sha("a@b.co"), tiktok_sha256_phone: tiktokHash.toUpperCase() };
  const { body, setCookies } = run("tagiooTikTokEventsApiTemplateData", event);
  const sentEvent = body.data[0];
  assert.equal(sentEvent.user.phone, tiktokHash);
  assert.equal(sentEvent.user.email, sha("a@b.co"));
  assert.equal(sentEvent.event, "CompletePayment");
  assert.equal(sentEvent.event_id, "order_42", "the sender's order_<id> stays the event id");
  assert.equal(sentEvent.properties.value, 323, "the saved order total");
  const cookie = Object.fromEntries(setCookies[0].value.split("~").map((p) => p.split(":")));
  assert.equal(cookie.ph, sha("8801700000000"));
  assert.equal(cookie.tph, tiktokHash);

  const metaOnly = run("tagiooTikTokEventsApiTemplateData", { ...event, tiktok_sha256_phone: undefined }).body.data[0];
  assert.equal(metaOnly.user.phone, undefined);
});

test("TikTok drops a remembered tph once the hit carries a different phone", () => {
  const cookie = "ph:" + sha("+8801700000000") + "~tph:" + sha("+8801700000000");
  const same = run("tagiooTikTokEventsApiTemplateData", { event_name: "view_item", event_id: "1" }, { cookies: { tagioo_ud: cookie } }).body.data[0];
  assert.equal(same.user.phone, sha("+8801700000000"), "no phone on the hit: the remembered one");
  const other = run("tagiooTikTokEventsApiTemplateData", { event_name: "purchase", event_id: "2", phone_number: sha("15550100200") }, { cookies: { tagioo_ud: cookie } }).body.data[0];
  assert.equal(other.user.phone, undefined, "someone else's number: the old tph is not sent");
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
  assert.equal(later.body.data[0].user.phone, undefined, "a cookie only the Meta tag wrote has no tph, and its ph is not reused");
  const both = run("tagiooTikTokEventsApiTemplateData", { event_name: "page_view" }, { cookies: { tagioo_ud: Object.entries(tiktok).map(([k, v]) => k + ":" + v).join("~") } });
  assert.equal(both.body.data[0].user.phone, tiktok.tph);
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
  const script = html.replace(/^<script>|<\/script>$/g, "").replace("{{Tagioo - event_id}}", "1001").replace("{{Tagioo - tiktok_pixel_id}}", "T");
  const calls = [];
  // A Pixel the site already loaded is reused, not loaded again.
  const window = { dataLayer: [{ event: "purchase", event_id: "1001", user_data: { email_address: " A@B.co ", phone_number: "+880 1700-000000" }, ecommerce: { value: 5, currency: "BDT", items: [] } }],
    ttq: { _i: { T: [] }, load: () => calls.push("load"), identify: (p) => calls.push(["identify", p]), track: (n, p, o) => calls.push(["track", n, o]) } };
  vm.runInNewContext(script, { window, document: {}, ttq: window.ttq });
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0])), ["identify", { email: "a@b.co", phone_number: "+8801700000000" }]);
  assert.deepEqual(JSON.parse(JSON.stringify(calls[1])), ["track", "CompletePayment", { event_id: "1001" }]);
  const anon = { dataLayer: [{ event: "view_item", event_id: "v1", ecommerce: { items: [] } }], ttq: { _i: { T: [] }, load: () => {}, identify: () => calls.push("bad"), track: () => {} } };
  vm.runInNewContext(script.replace("1001", "v1"), { window: anon, document: {}, ttq: anon.ttq });
  assert.ok(!calls.includes("bad"), "no identify without customer data");
});

// ── Amolbooks review (Dec 2026): loader, event ids, ViewCart, Stape names,
// Data Client purchases, phone matching, API response ──────────────────────

const ok = { statusCode: 200, body: '{"code":0,"message":"OK","data":{}}' };

test("TikTok success needs HTTP 2xx and code 0 in the body", () => {
  const send = (response) => run("tagiooTikTokEventsApiTemplateData", { event_name: "purchase", event_id: "1" }, { response }).outcome;
  assert.deepEqual(send(ok), ["success"]);
  assert.deepEqual(send({ statusCode: 200, body: '{"code":40001,"message":"Invalid access token"}' }), ["failure"]);
  assert.deepEqual(send({ statusCode: 500, body: '{"code":0}' }), ["failure"]);
});

test("TikTok test event code goes out only in Preview", () => {
  const code = (container) => run("tagiooTikTokEventsApiTemplateData", { event_name: "purchase", event_id: "1" }, { data: { testEventCode: " TEST1 " }, container }).body.test_event_code;
  assert.equal(code({ previewMode: true }), "TEST1");
  assert.equal(code({ debugMode: true }), "TEST1");
  assert.equal(code({ previewMode: false, debugMode: false }), undefined, "live traffic never goes to Test Events");
  assert.equal(run("tagiooTikTokEventsApiTemplateData", { event_name: "purchase", event_id: "1" }, { container: { previewMode: true } }).body.test_event_code, undefined);
});

test("TikTok ViewCart, Pageview sender choice and offline orders", () => {
  const cart = run("tagiooTikTokEventsApiTemplateData", { event_name: "view_cart", event_id: "c1", value: 1560, currency: "BDT", items: [{ item_id: "1", price: 1560, quantity: 1 }] }).body.data[0];
  assert.equal(cart.event, "ViewCart");
  assert.equal(cart.event_id, "c1");
  assert.equal(run("tagiooTikTokEventsApiTemplateData", { event_name: "page_view" }).body.data[0].event, "Pageview", "no browser Pixel: the server sends Pageview");
  const skipped = run("tagiooTikTokEventsApiTemplateData", { event_name: "page_view" }, { data: { skipPageview: true } });
  assert.equal(skipped.body, undefined);
  assert.deepEqual(skipped.outcome, ["success"]);
  const manual = run("tagiooTikTokEventsApiTemplateData", { event_name: "purchase", event_id: "order_9", action_source: "phone_call" });
  assert.equal(manual.body, undefined, "a phone order is not a web CompletePayment");
  assert.equal(run("tagiooTikTokEventsApiTemplateData", { event_name: "purchase", event_id: "order_9", action_source: "website" }).body.data[0].event, "CompletePayment");
});

test("TikTok template asks for container data (Preview check)", () => {
  const start = source.indexOf("function tagiooTikTokEventsApiTemplateData()");
  const perms = JSON.parse(source.slice(start, source.indexOf("`;\n}\n", start)).split("___SERVER_PERMISSIONS___")[1].split(/\n\n___/)[0].trim());
  assert.ok(perms.some((p) => p.instance.key.publicId === "read_container_data"));
});

const tiktokWeb = (input = {}) => ctx.buildSetupAssistantTemplates({ businessType: "ecommerce", platform: "custom", destinations: ["ga4", "tiktok"], tiktokPixelId: "T", ga4MeasurementId: "G-1", ...input });
const htmlOf = (web, name) => web.tag.find((t) => t.name === name).parameter.find((p) => p.key === "html").value.replace(/^<script>|<\/script>$/g, "");

function fakeBrowser() {
  const scripts = [];
  const document = {
    createElement: () => ({}),
    getElementsByTagName: () => [{ parentNode: { insertBefore: (n) => scripts.push(n.src) } }]
  };
  return { window: { dataLayer: [] }, document, scripts };
}

test("TikTok Pixel loads with TikTok's official loader, once, from whichever tag runs first", () => {
  const web = tiktokWeb().web.containerVersion;
  const base = htmlOf(web, "Tagioo TikTok - Pixel Base").replace("{{Tagioo - tiktok_pixel_id}}", "T");
  const view = htmlOf(web, "Tagioo TikTok - ViewContent").replace("{{Tagioo - tiktok_pixel_id}}", "T").replace("{{Tagioo - event_id}}", "vi-1").replace("{{Event}}", "view_item");
  const b = fakeBrowser();
  b.window.dataLayer.push({ event: "view_item", event_id: "vi-1", ecommerce: { value: 1250, currency: "BDT", items: [{ item_id: "9", price: 1250 }] } });
  const run = (code) => vm.runInNewContext(code.replace(/\bttq\./g, "window.ttq."), { window: b.window, document: b.document, location: { href: "https://shop.example/p/9" } });
  // The product event is queued before GTM's Page View fires the base tag.
  run(view);
  run(base);
  run(view);
  assert.deepEqual([...b.scripts], ["https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=T&lib=ttq"]);
  const queued = [...b.window.ttq].filter((c) => c && typeof c.length === "number" && typeof c[0] === "string").map((c) => c[0]);
  assert.deepEqual(queued, ["track", "page"], "one ViewContent despite the repeated tag, then one Pageview");
  const track = b.window.ttq.find((c) => c[0] === "track");
  assert.equal(track[1], "ViewContent");
  assert.equal(track[2].value, 1250);
  assert.deepEqual({ ...track[3] }, { event_id: "vi-1" });
});

test("web event_id: one id per action, never repeated on the next page, never inherited from an earlier push", () => {
  const web = tiktokWeb().web.containerVersion;
  const js = web.variable.find((v) => v.name === "Tagioo - event_id").parameter[0].value;
  const eventId = ({ event, dl, merged = {}, uid }) => {
    const code = js.replace("{{Event}}", event)
      .replace("{{dlv - event_id}}", JSON.stringify(merged.event_id ?? null))
      .replace("{{dlv - ecommerce.transaction_id}}", JSON.stringify(merged.transaction_id ?? null))
      .replace("{{dlv - gtm.uniqueEventId}}", JSON.stringify(uid ?? null));
    return (window) => vm.runInNewContext(`(${code})()`, { window, location: { href: "https://shop.example/" }, Math, Date });
  };
  const page1 = { dataLayer: [{ event: "add_to_cart", event_id: "atc-1", "gtm.uniqueEventId": 6 }, { event: "add_to_cart_stape", ecommerce: {}, "gtm.uniqueEventId": 7 }] };
  // GTM's merged model still holds atc-1, but message 7 has no event_id of its own.
  const read = eventId({ event: "add_to_cart_stape", dl: page1.dataLayer, merged: { event_id: "atc-1" }, uid: 7 });
  const first = read(page1);
  assert.match(first, /^tagioo-\d+-[a-z0-9]+$/);
  assert.notEqual(first, "atc-1");
  assert.equal(read(page1), first, "every tag of the same push shares the id");
  const page2 = { dataLayer: [{ event: "add_to_cart_stape", ecommerce: {}, "gtm.uniqueEventId": 7 }] };
  assert.notEqual(read(page2), first, "gtm.uniqueEventId 7 on the next page is a new action");
  assert.equal(eventId({ event: "add_to_cart", merged: { event_id: "atc-1" }, uid: 6 })(page1), "atc-1");
  const purchase = { dataLayer: [{ event: "purchase_stape", event_id: "order_18651", ecommerce: { transaction_id: "18651" }, "gtm.uniqueEventId": 9 }] };
  assert.equal(eventId({ event: "purchase_stape", uid: 9 })(purchase), "order_18651");
  const noId = { dataLayer: [{ event: "purchase", ecommerce: { transaction_id: "77" }, "gtm.uniqueEventId": 3 }] };
  assert.equal(eventId({ event: "purchase", uid: 3 })(noId), "77", "purchase without event_id: the transaction id, as the server falls back to");
});

test("web.json: ViewCart tag, Stape event names on request", () => {
  const standard = tiktokWeb().web.containerVersion;
  const viewCart = standard.tag.find((t) => t.name === "Tagioo TikTok - ViewCart");
  assert.deepEqual([...viewCart.firingTriggerId], ["10"]);
  assert.equal(standard.trigger.find((t) => t.triggerId === "5").customEventFilter[0].parameter[1].value, "purchase");

  const stape = tiktokWeb({ dataLayerEvents: "stape" }).web.containerVersion;
  const names = Object.fromEntries(stape.trigger.filter((t) => t.customEventFilter).map((t) => [t.triggerId, t.customEventFilter[0].parameter[1].value]));
  assert.equal(names["2"], "view_item_stape");
  assert.equal(names["5"], "purchase_stape");
  assert.equal(names["10"], "view_cart_stape");
  const ga4Purchase = stape.tag.find((t) => t.name === "Tagioo GA4 - purchase");
  assert.equal(ga4Purchase.parameter.find((p) => p.key === "eventName").value, "purchase", "GA4 keeps the standard name");

  const woo = tiktokWeb({ platform: "woocommerce", dataLayerEvents: "stape" }).web.containerVersion;
  assert.equal(woo.trigger.find((t) => t.triggerId === "5").customEventFilter[0].parameter[1].value, "purchase", "the plugin pushes standard names");
});

test("browser identify: dedicated TikTok hash kept, Meta-form hash left out, local number gets +880", () => {
  const html = htmlOf(tiktokWeb({ currency: "BDT" }).web.containerVersion, "Tagioo TikTok - CompletePayment")
    .replace("{{Tagioo - tiktok_pixel_id}}", "T").replace("{{Tagioo - event_id}}", "order_1").replace("{{Event}}", "purchase");
  const identify = (userData) => {
    const calls = [];
    const window = { dataLayer: [{ event: "purchase", event_id: "order_1", user_data: userData, ecommerce: { value: 323, currency: "BDT" } }],
      ttq: { _i: { T: [] }, load() {}, identify: (p) => calls.push(p), track() {} } };
    vm.runInNewContext(html, { window, document: {}, ttq: window.ttq });
    return JSON.parse(JSON.stringify(calls[0] || null));
  };
  const tiktokHash = sha("+8801700000000");
  assert.deepEqual(identify({ phone_number: sha("8801700000000"), tiktok_sha256_phone: tiktokHash.toUpperCase() }), { phone_number: tiktokHash });
  assert.equal(identify({ phone_number: sha("8801700000000") }), null, "a lone Meta-form hash is not passed");
  assert.deepEqual(identify({ phone_number: "01700-000000" }), { phone_number: "+8801700000000" });
  assert.deepEqual(identify({ sha256_email_address: sha("a@b.co") }), { email: sha("a@b.co") });
});

test("server.json: Data Client purchases reach TikTok; Pageview, test code and calling code are set", () => {
  const server = tiktokWeb({ currency: "BDT", tiktokTestEventCode: "TEST9" }).server.containerVersion;
  const tag = server.tag.find((t) => /TikTok/.test(t.name));
  assert.deepEqual([...tag.firingTriggerId], ["1", "16"]);
  const dataClient = server.trigger.find((t) => t.triggerId === "16");
  assert.equal(dataClient.customEventFilter[0].parameter[1].value, "purchase");
  assert.equal(dataClient.filter[0].parameter[1].value, "Data Client");
  const param = (key) => tag.parameter.find((p) => p.key === key).value;
  assert.equal(param("skipPageview"), "true", "web.json's Pixel sends Pageview");
  assert.equal(param("phoneCountryCode"), "880");
  assert.equal(param("testEventCode"), "{{Tagioo - tiktok_test_event_code}}");
  assert.equal(server.variable.find((v) => v.name === "Tagioo - tiktok_test_event_code").parameter[0].value, "TEST9");
  // Built on its own (the Shopify app's server template): no browser Pixel, so the server keeps Pageview.
  const alone = ctx.buildServerGtmTemplate({ businessType: "ecommerce", platform: "shopify", destinations: ["tiktok"] }).containerVersion;
  assert.equal(alone.tag.find((t) => /TikTok/.test(t.name)).parameter.find((p) => p.key === "skipPageview").value, "false");
  const lead = ctx.buildSetupAssistantTemplates({ businessType: "lead", platform: "custom", destinations: ["tiktok"] }).server.containerVersion;
  assert.deepEqual([...lead.tag.find((t) => /TikTok/.test(t.name)).firingTriggerId], ["1"]);
});
