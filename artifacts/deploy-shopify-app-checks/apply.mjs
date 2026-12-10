// Adds the Shopify app's in-app setup helpers to server.js (run in the repo
// root: node artifacts/deploy-shopify-app-checks/apply.mjs). Anchors exist in
// both the GitHub branches and the VPS copy; each must match exactly once.
import { readFileSync, writeFileSync } from "node:fs";

let server = readFileSync("server.js", "utf8");
if (server.includes("function shopifyTrackingEntry(")) {
  console.log("ALREADY_APPLIED");
  process.exit(0);
}
function once(find, replace, label) {
  const count = server.split(find).length - 1;
  if (count !== 1) throw new Error(`${label}: expected 1 match, found ${count}`);
  server = server.replace(find, replace);
}

once("// Persist the latest verification result so the Setup Assistant can show it on load.",
`// The tracking config of the container a Shopify store is connected to (the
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

// Persist the latest verification result so the Setup Assistant can show it on load.`, "helpers");

once(`      if (payload.intent === "billing-offer") {`,
`      if (payload.intent === "web-template" || payload.intent === "verify-tracking") {
        if (!tenant) {
          jsonResponse(res, 404, { error: "This store has no Tagioo workspace yet." });
          return;
        }
        const entry = shopifyTrackingEntry(tenant, loaded.data.customerSetupRequests || [], shop);
        if (!entry?.tracking?.domain || !entry.tracking.measurementId) {
          jsonResponse(res, 409, { error: "Connect a Tagioo container with a GA4 Measurement ID first." });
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
      if (payload.intent === "billing-offer") {`, "intents");

writeFileSync("server.js", server);
console.log("APPLY_OK");
