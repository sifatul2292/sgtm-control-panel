// Adds the "checkout-pixel" intent to the signed Shopify workspace API: the
// Tagioo app asks for the store's Meta Pixel ID to build the checkout browser
// pixel. Run in the repo root; anchors exist in the branch and the VPS copy.
import { readFileSync, writeFileSync } from "node:fs";
let server = readFileSync("server.js", "utf8");
if (server.includes('payload.intent === "checkout-pixel"')) { console.log("ALREADY_APPLIED"); process.exit(0); }
function once(find, replace, label) {
  const count = server.split(find).length - 1;
  if (count !== 1) throw new Error(`${label}: expected 1 match, found ${count}`);
  server = server.replace(find, replace);
}
once(`if (payload.intent === "web-template" || payload.intent === "verify-tracking") {`,
  `if (payload.intent === "web-template" || payload.intent === "verify-tracking" || payload.intent === "checkout-pixel") {`, "condition");
once(`        if (payload.intent === "web-template") {`,
`        if (payload.intent === "checkout-pixel") {
          const metaPixelId = String(entry.tracking.meta?.pixelId || "");
          if (!/^\\d{6,20}$/.test(metaPixelId)) {
            jsonResponse(res, 409, { error: "Add your Meta Pixel ID in Tagioo first." });
            return;
          }
          jsonResponse(res, 200, { metaPixelId });
          return;
        }
        if (payload.intent === "web-template") {`, "intent");
writeFileSync("server.js", server);
console.log("APPLY_OK");
