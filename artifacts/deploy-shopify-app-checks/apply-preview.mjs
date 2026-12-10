// Adds "preview-status" / "preview-start" intents to the signed Shopify
// workspace API, so the Tagioo Shopify app can start the on-demand GTM server
// Preview (preview-sessions.js) for the store's own container. Run in the repo
// root; anchors exist in the local checkout and the VPS copy.
import { readFileSync, writeFileSync } from "node:fs";
let server = readFileSync("server.js", "utf8");
if (server.includes('payload.intent === "preview-start"')) { console.log("ALREADY_APPLIED"); process.exit(0); }
function once(find, replace, label) {
  const count = server.split(find).length - 1;
  if (count !== 1) throw new Error(`${label}: expected 1 match, found ${count}`);
  server = server.replace(find, replace);
}
once(`if (payload.intent === "web-template" || payload.intent === "verify-tracking" || payload.intent === "checkout-pixel") {`,
  `if (payload.intent === "web-template" || payload.intent === "verify-tracking" || payload.intent === "checkout-pixel" || payload.intent === "preview-status" || payload.intent === "preview-start") {`, "condition");
once(`        if (payload.intent === "checkout-pixel") {`,
`        if (payload.intent === "preview-status" || payload.intent === "preview-start") {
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
        if (payload.intent === "checkout-pixel") {`, "intent");
writeFileSync("server.js", server);
console.log("APPLY_OK");
