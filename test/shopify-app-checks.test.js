import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { scopedTrackingEntries } from "../container-scope.js";

const source = readFileSync(new URL("../server.js", import.meta.url), "utf8");
function extract(name) {
  const start = source.search(new RegExp("(?:async )?function " + name + "\\("));
  return source.slice(start, source.indexOf("\n}\n", start) + 3);
}
const ctx = vm.createContext({ COOKIE_DAYS_DEFAULT: 730, clampCookieDays: Number, scopedTrackingEntries });
vm.runInContext(source.slice(source.indexOf("function cleanTemplateValue("), source.indexOf("function loginPage(")), ctx);
vm.runInContext(extract("shopifyTrackingEntry") + extract("shopifyWebTemplateInput"), ctx);

test("Shopify app checks use the container the store is connected to", () => {
  const tenant = {
    id: "t1",
    tracking: {
      domain: "https://track.main.example", measurementId: "G-MAIN",
      containerConfigs: { setup_b: { domain: "https://track.shop.example", measurementId: "G-SHOP", shopify: { shop: "shop.myshopify.com" } } },
    },
  };
  const requests = [{ id: "setup_b", tenantId: "t1", status: "live" }];
  assert.equal(ctx.shopifyTrackingEntry(tenant, requests, "shop.myshopify.com").tracking.measurementId, "G-SHOP");
  assert.equal(ctx.shopifyTrackingEntry(tenant, requests, "other.myshopify.com").tracking.measurementId, "G-MAIN");
});

test("web template from the app is the Shopify variant with GA4, plus Meta only when a pixel is set", () => {
  const tracking = { domain: "https://track.shop.example", measurementId: "G-SHOP", currency: "EUR", meta: { pixelId: "123", capiToken: "SECRET" }, apiSecret: "API_SECRET" };
  const web = ctx.buildWebGtmTemplate(ctx.shopifyWebTemplateInput(tracking));
  const text = JSON.stringify(web);
  const version = web.containerVersion;
  const pageView = version.trigger.find((trigger) => trigger.triggerId === "1");
  assert.equal(pageView.type, "CUSTOM_EVENT");
  assert.match(JSON.stringify(pageView), /page_view/);
  assert.ok(text.includes("https://track.shop.example"));
  assert.ok(text.includes("G-SHOP"));
  assert.ok(version.tag.some((tag) => /Meta/.test(tag.name)));
  assert.equal(text.includes("SECRET"), false);

  const gaOnly = JSON.stringify(ctx.buildWebGtmTemplate(ctx.shopifyWebTemplateInput({ domain: "https://t.example", measurementId: "G-1" })));
  assert.equal(/Tagioo Meta/.test(gaOnly), false);
});

test("signed Shopify endpoint answers web-template and verify-tracking for the store's workspace only", () => {
  const handler = source.slice(source.indexOf('pathname === "/api/integrations/shopify/workspace"'), source.indexOf('pathname === "/api/integrations/shopify/connect"'));
  assert.ok(handler.indexOf("isShopifyIntegrationAuthorized") < handler.indexOf('payload.intent === "web-template"'));
  assert.match(handler, /findShopifyWorkspace\(loaded\.data, shop/);
  assert.match(handler, /verifyTenantTracking\(\{ \.\.\.tenant, tracking: entry\.tracking \}\)/);
  assert.match(handler, /hasApiSecret: Boolean/);
  assert.equal(/capiToken|apiSecret:/.test(handler.slice(handler.indexOf('payload.intent === "web-template"'), handler.indexOf('payload.intent === "billing-offer"'))), false);
});

test("checkout-pixel returns only the Meta Pixel ID of the store's container", () => {
  const handler = source.slice(source.indexOf('pathname === "/api/integrations/shopify/workspace"'), source.indexOf('pathname === "/api/integrations/shopify/connect"'));
  const branch = handler.slice(handler.indexOf('payload.intent === "checkout-pixel") {'), handler.indexOf('payload.intent === "web-template") {'));
  assert.match(branch, /jsonResponse\(res, 200, \{ metaPixelId \}\)/);
  assert.equal(/capiToken|apiSecret/.test(branch), false);
});
