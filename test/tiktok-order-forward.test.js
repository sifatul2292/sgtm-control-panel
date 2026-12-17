import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import vm from "node:vm";

// The panel's order webhook and purchase forward (Shopify/Woo order -> sGTM
// /g/collect), checked for what the container's TikTok tag needs.
const source = readFileSync(new URL("../server.js", import.meta.url), "utf8");
const fn = (name, prefix = "function") => {
  const start = source.indexOf(`${prefix} ${name}(`);
  assert.ok(start !== -1, `${name} not found`);
  return source.slice(start, source.indexOf("\n}\n", start) + 3);
};
const sha = (v) => createHash("sha256").update(v).digest("hex");

function forwarder() {
  const requests = [];
  const ctx = vm.createContext({
    URL, URLSearchParams, console, createHash, String,
    mpClientId: () => "1.2",
    fetch: async (url) => { requests.push(url); return { ok: true, status: 200 }; }
  });
  vm.runInContext([fn("sha256Hex"), fn("sha256PhoneE164"), fn("phoneCallingCode"), fn("forwardOrderToSgtm", "async function")].join("\n"), ctx);
  return { forward: vm.runInContext("forwardOrderToSgtm", ctx), requests };
}

test("purchase forward carries hashed shopper ids and TikTok click ids for the container tags", async () => {
  const { forward, requests } = forwarder();
  const tracking = { domain: "https://t.example.com", measurementId: "G-X" };
  await forward({ id: "11", amount: 5, currency: "USD", items: [], email: " Buyer@Example.com ", phone: "+880 1712-345678", ttclid: "E.C.P.x1", ttp: "ttp-1" }, tracking);
  const params = new URL(requests[0]).searchParams;
  assert.equal(params.get("ep.user_data.email_address"), sha("buyer@example.com"));
  assert.equal(params.get("ep.user_data.phone_number"), sha("8801712345678"), "Meta's digits-only form");
  assert.equal(params.get("ep.user_data.phone_e164"), sha("+8801712345678"), "TikTok's E.164 form");
  assert.equal(params.get("ep.ttclid"), "E.C.P.x1");
  assert.equal(params.get("ep.ttp"), "ttp-1");
  assert.ok(!requests[0].toLowerCase().includes("buyer"), "no plain email in the hit");

  await forward({ id: "12", amount: 1, currency: "USD", items: [] }, tracking);
  const bare = new URL(requests[1]).searchParams;
  for (const key of ["ep.user_data.email_address", "ep.user_data.phone_number", "ep.user_data.phone_e164", "ep.ttclid", "ep.ttp"]) assert.equal(bare.get(key), null, key);
});

test("E.164 phone hash: 00 prefix becomes +, empty stays empty", () => {
  const ctx = vm.createContext({ createHash, String });
  vm.runInContext(fn("sha256PhoneE164"), ctx);
  const hash = vm.runInContext("sha256PhoneE164", ctx);
  assert.equal(hash("00880 1712 345678"), sha("+8801712345678"));
  assert.equal(hash("8801712345678"), sha("+8801712345678"));
  assert.equal(hash(""), undefined);
  assert.equal(hash("01712-345678", "880"), sha("+8801712345678"), "local number gets the store's calling code");
  assert.equal(hash("1712345678", "880"), sha("+8801712345678"));
  assert.equal(hash("+1 555 010 0200", "880"), sha("+15550100200"), "an international number is left alone");
});

test("purchase forward: a BDT store's local phone becomes +880 for TikTok", async () => {
  const { forward, requests } = forwarder();
  await forward({ id: "13", amount: 323, currency: "BDT", items: [], phone: "01712-345678" }, { domain: "https://t.example.com", measurementId: "G-X" });
  const params = new URL(requests[0]).searchParams;
  assert.equal(params.get("ep.user_data.phone_e164"), sha("+8801712345678"));
  assert.equal(params.get("ep.user_data.phone_number"), sha("01712345678"), "Meta's form unchanged");
});

test("order webhook keeps the TikTok click id and _ttp the Shopify app sends", () => {
  const ctx = vm.createContext({
    Math, Number, String, Array,
    parseMoney: Number, orderDate: () => new Date(0), sanitizeId: String, normalizeContainerId: String, config: { tenantId: "t" }
  });
  // The panel's own firstValue(source, keys); the name also appears inside the GTM template text.
  const at = source.indexOf("function firstValue(source, keys)");
  vm.runInContext([source.slice(at, source.indexOf("\n}\n", at) + 3), fn("normalizeOrderPayload")].join("\n"), ctx);
  const normalize = vm.runInContext("normalizeOrderPayload", ctx);
  const order = normalize({ order_id: "5", total: "1", ttclid: " E.C.P.x1 ", ttp: "ttp-1" });
  assert.equal(order.ttclid, "E.C.P.x1");
  assert.equal(order.ttp, "ttp-1");
  assert.equal(normalize({ order_id: "6", total: "1" }).ttclid, "");
});
