// Phone numbers, addresses and currencies must work for stores and buyers in
// every country, the same way in the panel, Server GTM and the browser.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("./server.js", import.meta.url), "utf8");
const H = (value) => createHash("sha256").update(value).digest("hex");
const sharedStart = source.indexOf("// ── Country data for matching keys");
const sharedEnd = source.indexOf("function tagiooGooglePhoneTemplateData() {", sharedStart);
const node = vm.createContext({ Object, String, Number, Array, JSON });
vm.runInContext(`${source.slice(sharedStart, sharedEnd)}\nglobalThis.api = { phoneE164Digits, normalizeMatchField, storeCountry, js: sgtmMatchNormalizerJs() };`, node);
const { phoneE164Digits, normalizeMatchField, storeCountry } = node.api;
const sandbox = vm.createContext({ makeString: (v) => String(v), sha256Sync: (v) => H(v) });
vm.runInContext(`${node.api.js}\nglobalThis.sb = { tgPhoneDigits, tgNormalize };`, sandbox);

// [typed, buyer country, store country, digits with country code]
const PHONES = [
  ["+880 1712-345678", "BD", "", "8801712345678"], ["01712345678", "BD", "", "8801712345678"], ["1712345678", "BD", "", "8801712345678"],
  ["8801712345678", "BD", "", "8801712345678"], ["00880 1712345678", "US", "", "8801712345678"], ["07911 123456", "GB", "BD", "447911123456"],
  ["447911123456", "GB", "", "447911123456"], ["(212) 555-1234", "US", "", "12125551234"], ["1 212 555 1234", "US", "", "12125551234"],
  ["416-555-0199", "CA", "", "14165550199"], ["876 555 0100", "JM", "", "18765550100"], ["9123456789", "IN", "", "919123456789"],
  ["9123456789", "", "IN", "919123456789"], ["919123456789", "IN", "", "919123456789"], ["0151 12345678", "DE", "GB", "4915112345678"],
  ["06 12 34 56 78", "FR", "", "33612345678"], ["0412 345 678", "AU", "", "61412345678"], ["9123 4567", "SG", "", "6591234567"],
  ["6591234567", "SG", "", "6591234567"], ["050 123 4567", "AE", "", "971501234567"], ["0300 1234567", "PK", "", "923001234567"],
  ["8 912 345 67 89", "RU", "", "79123456789"], ["06 1234 5678", "IT", "", "390612345678"], ["0812-3456-7890", "ID", "", "6281234567890"],
  ["(11) 91234-5678", "BR", "", "5511912345678"], ["090-1234-5678", "JP", "", "819012345678"], ["024 123 4567", "GH", "", "233241234567"],
  ["011 234 5678", "ZA", "", "27112345678"], ["7771234", "MV", "", "9607771234"], ["0171234567", "", "", "0171234567"]
];

test("phone numbers get their own country's code, in the panel and in Server GTM", () => {
  for (const [typed, country, home, want] of PHONES) {
    assert.equal(phoneE164Digits(typed, country, home), want, `panel ${typed} ${country}/${home}`);
    assert.equal(sandbox.sb.tgPhoneDigits(typed, country, home, ""), want, `sGTM ${typed} ${country}/${home}`);
  }
  assert.equal(sandbox.sb.tgPhoneDigits("01712345678", "", "", "880"), "8801712345678", "calling code alone");
});

test("names, city, state, zip and country use Meta's match form the same way everywhere", () => {
  const cases = [["fn", " Mary-Jane ", "US", "maryjane"], ["fn", "O'Brien", "IE", "obrien"], ["fn", "José", "ES", "josé"], ["fn", "محمد", "SA", "محمد"],
    ["ln", "van der Berg", "NL", "vanderberg"], ["ct", "New York", "US", "newyork"], ["ct", "São Paulo", "BR", "sãopaulo"], ["st", "BD-13", "BD", "bd13"],
    ["zp", "94103-1234", "US", "94103"], ["zp", "SW1A 1AA", "GB", "sw1a1aa"], ["country", "BD", "", "bd"], ["country", "Bangladesh", "", ""],
    ["em", " Buyer@Example.COM ", "", "buyer@example.com"], ["ph", H("447911123456"), "", H("447911123456")]];
  for (const [key, value, country, want] of cases) {
    assert.equal(normalizeMatchField(key, value, country), want, `panel ${key} ${value}`);
    assert.equal(sandbox.sb.tgNormalize(key, value, country, "", ""), want, `sGTM ${key} ${value}`);
  }
});

test("store country comes from Setup, else only from a single-country currency", () => {
  assert.equal(storeCountry({ currency: "BDT" }), "BD");
  assert.equal(storeCountry({ currency: "GBP" }), "GB");
  assert.equal(storeCountry({ currency: "USD" }), "");
  assert.equal(storeCountry({ currency: "EUR" }), "");
  assert.equal(storeCountry({ defaultCountry: "de", currency: "USD" }), "DE");
});

function serverTemplate(extra) {
  const a = source.indexOf("function cleanTemplateValue(");
  const b0 = source.indexOf("function buildServerGtmTemplate(");
  const b = source.indexOf("\nfunction ", b0 + 10);
  const c0 = source.indexOf("const COOKIE_DAYS_DEFAULT");
  const c1 = source.indexOf("\nfunction ", source.indexOf("function clampCookieDays(") + 5);
  const ctx = vm.createContext({ console, Date, JSON, String, Number, Array, Object, Set, Math, RegExp, Buffer });
  vm.runInContext(source.slice(a, b) + "\n" + source.slice(c0, c1), ctx);
  return ctx.buildServerGtmTemplate({ businessType: "ecommerce", platform: "woocommerce", destinations: ["ga4", "meta", "googleAds", "tiktok"],
    trackingDomain: "https://t.example", ga4MeasurementId: "G-X", googleAdsConversionId: "1", googleAdsPurchaseLabel: "p", metaPixelId: "1",
    metaAccessToken: "t", tiktokPixelId: "C", tiktokAccessToken: "t", ...extra }).containerVersion;
}

function runTag(cv, type, eventData) {
  const tag = cv.tag.find((t) => t.type === type);
  const template = cv.customTemplate.find((t) => t.templateData.includes(`"id": "${type}"`)).templateData;
  const js = template.split("___SANDBOXED_JS_FOR_SERVER___")[1].split("___SERVER_PERMISSIONS___")[0];
  const data = Object.fromEntries(tag.parameter.map((p) => [p.key, p.type === "BOOLEAN" ? p.value === "true" : p.value]));
  data.gtmOnSuccess = () => {}; data.gtmOnFailure = () => {};
  let body;
  const api = { getAllEventData: () => eventData, getCookieValues: () => [], getRequestHeader: () => undefined, getTimestampMillis: () => Date.now(),
    getType: (v) => (Array.isArray(v) ? "array" : v === null ? "null" : typeof v), JSON, logToConsole: () => {}, Math, makeString: (v) => String(v),
    makeNumber: (v) => Number(v), setCookie: () => {}, sha256Sync: (v) => H(v), getContainerVersion: () => ({}),
    parseUrl: () => undefined, encodeUriComponent: encodeURIComponent,
    sendHttpRequest: (url, options, payload) => { body = JSON.parse(payload); return { then: () => ({ catch: () => {} }) }; } };
  new Function("require", "data", js)((name) => api[name], data);
  return body;
}

test("Meta and TikTok send plain WooCommerce/custom-site data in each buyer's country form", () => {
  const cv = serverTemplate({ currency: "BDT" });
  const uk = { event_name: "purchase", transaction_id: "1", value: 10, currency: "GBP",
    user_data: { email_address: "Buyer@Example.com", phone_number: "07911 123456", first_name: "O'Brien", city: "New York", postal_code: "10001-1234", country: "us" } };
  uk.user_data.country = "gb";
  const meta = runTag(cv, "cvt_0_101", uk).data[0].user_data;
  assert.equal(meta.ph, H("447911123456"), "UK buyer in a Bangladesh store");
  assert.equal(meta.fn, H("obrien"));
  assert.equal(meta.ct, H("newyork"));
  assert.equal(meta.country, H("gb"));
  const tiktok = runTag(cv, "cvt_0_102", uk).data[0].user;
  assert.equal(tiktok.phone, H("+447911123456"));
  const indian = serverTemplate({ defaultCountry: "IN", currency: "USD" });
  const local = { event_name: "purchase", transaction_id: "2", value: 1, currency: "USD", user_data: { phone_number: "9123456789" } };
  assert.equal(runTag(indian, "cvt_0_101", local).data[0].user_data.ph, H("919123456789"), "store country stands in");
  assert.equal(runTag(indian, "cvt_0_102", local).data[0].user.phone, H("+919123456789"));
});

test("Google Ads gets an E.164 phone hash from any source", () => {
  const cv = serverTemplate({ defaultCountry: "GB" });
  const variable = cv.variable.find((v) => v.type === "cvt_0_103");
  const transformation = cv.transformation[0];
  assert.match(JSON.stringify(transformation), new RegExp(`\\{\\{${variable.name.replace(/[()]/g, "\\$&")}\\}\\}`));
  const js = cv.customTemplate.find((t) => t.templateData.includes('"id": "cvt_0_103"')).templateData.split("___SANDBOXED_JS_FOR_SERVER___")[1].split("___SERVER_PERMISSIONS___")[0];
  const data = Object.fromEntries(variable.parameter.map((p) => [p.key, p.value]));
  const run = (eventData) => new Function("require", "data", js)((name) => ({ getAllEventData: () => eventData, makeString: (v) => String(v), sha256Sync: (v) => H(v) })[name], data);
  assert.equal(run({ user_data: { phone_number: "07911 123456" } }), H("+447911123456"), "store country");
  assert.equal(run({ user_data: { phone_number: "01712345678", country: "BD" } }), H("+8801712345678"), "buyer country");
  assert.equal(run({ user_data: { phone_e164: H("+15550100200") } }), H("+15550100200"), "pixel hash");
  assert.equal(run({ user_data: { phone_number: H("15550100200") } }), undefined, "Meta-form hash is not Google's");
});

test("no tracking path guesses BDT for a missing currency", () => {
  assert.doesNotMatch(source, /"currency", "currencyCode", "currency_code"\]\) \|\| "BDT"/);
  assert.doesNotMatch(source, /cu: order\.currency \|\| "BDT"/);
  assert.doesNotMatch(source, /currency: order\.currency \|\| "BDT"/);
});
