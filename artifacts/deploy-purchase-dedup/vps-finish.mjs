// Run on the VPS in /var/www/tagioo AFTER `patch -p1 -F3` applied the hunks that
// fit. Adds what the VPS-only Shopify code needs. Usage:
//   node vps-finish.mjs <path to branch server.js>
// Every replacement must match exactly once, else nothing is written.
import { readFileSync, writeFileSync } from "node:fs";

const branch = readFileSync(process.argv[2], "utf8");
let server = readFileSync("server.js", "utf8");
let html = readFileSync("public/index.html", "utf8");

function once(text, find, replace, label) {
  const count = text.split(find).length - 1;
  if (count !== 1) throw new Error(`${label}: expected 1 match, found ${count}`);
  return text.replace(find, replace);
}

// 1. Recovery helpers (delay, pixel lookup, one Meta server event, timer body).
const start = branch.indexOf("// Purchase recovery used to fire the moment");
const endMarker = "  return { sent: toSend.length, skipped };\n}\n";
const end = branch.indexOf(endMarker, start) + endMarker.length;
if (start < 0 || end < endMarker.length) throw new Error("helper block not found in branch file");
let helpers = branch.slice(start, end);
if (server.includes("function escapeRegExp(")) {
  helpers = helpers.replace(/function escapeRegExp\(value\) \{\n[^\n]*\n\}\n\n/, "");
}
if (!server.includes("function runOrderRecovery(")) {
  server = once(server, "// Woo / generic statuses that represent a paid conversion.",
    helpers + "\n// Woo / generic statuses that represent a paid conversion.", "helpers");
}

// 2. forwardOrderToSgtm options (legacy = old hit format, the default).
server = once(server,
  "async function forwardOrderToSgtm(order, tracking, { requireSuccess = false } = {}) {",
  "async function forwardOrderToSgtm(order, tracking, { requireSuccess = false, metaDirect = false, legacy = true } = {}) {",
  "forward signature");

// 3. Shopify webhook path: rollout tenants wait for runOrderRecovery instead of
// forwarding at once. Everyone else continues to the unchanged code below.
server = once(server, "  if (!shopifyForward) return result;\n",
`  if (!shopifyForward) return result;
  // Rollout (ORDER_RECOVERY_DEDUP_TENANTS): wait, then skip when the app pixel's
  // purchase already reached sGTM (runOrderRecovery). Others: unchanged below.
  if (orderRecoveryDedupEnabled(result.order.tenantId) && eventStore && ORDER_RECOVERY_DELAY_MS > 0) {
    await withDbLock(async () => {
      const loaded = await readDatabase();
      if (!loaded.available) throw new Error("Could not schedule purchase recovery.");
      const stored = (loaded.data.orders || []).find((item) =>
        item.id === result.order.id && item.tenantId === result.order.tenantId && String(item.containerId || "") === String(result.order.containerId || "")
      );
      if (stored && !stored.forwardedToSgtmAt && !stored.recoverySkippedAt && !stored.recoveryDueAt) {
        stored.recoveryDueAt = new Date(Date.now() + ORDER_RECOVERY_DELAY_MS).toISOString();
        await writeDatabase(loaded.data);
      }
    });
    return result;
  }
`, "shopify wrapper");

// 4. Container created in the Shopify app: keep the store currency.
server = once(server,
  '    platform: "shopify",\n    businessType: "ecommerce"\n  }, containerId);',
  '    platform: "shopify",\n    businessType: "ecommerce",\n    currency: input.currency\n  }, containerId);',
  "create-container currency");

// 5. Setup guide wording for Shopify stores (web container not needed).
html = once(html,
  "Don't import <strong>web.json</strong> or add another Tagioo pixel for a Shopify store. The app pixel already sends the browser events, so extra tags would count them twice.",
  "You don't need a web GTM container or <strong>web.json</strong>: the app pixel already sends page views, product views, cart, checkout and purchase to your server container. If you already run GTM in your theme for other tools (heatmaps, chat, consent banner), you can keep it, but remove its GA4 and Meta tags and don't add another Tagioo pixel, or those events count twice.",
  "shopify card wording");

writeFileSync("server.js", server);
writeFileSync("public/index.html", html);
console.log("VPS_FINISH_OK");
