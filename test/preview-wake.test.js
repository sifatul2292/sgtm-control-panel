import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import {
  gtmIdFromContainerConfig, previewWakePage, previewWakeTarget, previewWakeToken, proxyToPreview, verifyPreviewWakeToken
} from "../preview-sessions.js";

const CONFIG = "aWQ9R1RNLVRFU1QmYXV0aD14"; // id=GTM-TEST&auth=x

test("wake token is per container and per secret, and verified in constant time", () => {
  const token = previewWakeToken("s3cret", "req_abc");
  assert.match(token, /^[a-f0-9]{40}$/);
  assert.equal(previewWakeToken("s3cret", "req_abc"), token);
  assert.notEqual(previewWakeToken("s3cret", "req_other"), token);
  assert.notEqual(previewWakeToken("other", "req_abc"), token);
  assert.equal(verifyPreviewWakeToken("s3cret", "req_abc", token), true);
  assert.equal(verifyPreviewWakeToken("s3cret", "req_other", token), false);
  assert.equal(verifyPreviewWakeToken("s3cret", "req_abc", token.slice(0, 39)), false);
  assert.equal(verifyPreviewWakeToken("s3cret", "req_abc", ""), false);
  assert.equal(verifyPreviewWakeToken("s3cret", "req_abc", undefined), false);
  assert.equal(verifyPreviewWakeToken("", "req_abc", previewWakeToken("", "req_abc")), false, "no secret, no wake");
  assert.equal(verifyPreviewWakeToken("s3cret", "../x", previewWakeToken("s3cret", "../x")), false, "odd ids refused");
});

test("GTM id is read from CONTAINER_CONFIG", () => {
  assert.equal(gtmIdFromContainerConfig(CONFIG), "GTM-TEST");
  assert.equal(gtmIdFromContainerConfig(""), "");
  assert.equal(gtmIdFromContainerConfig("not base64 at all"), "");
});

test("only GTM Preview traffic on the preview path may start a preview", () => {
  const ok = (uri, headers = {}) => previewWakeTarget({ uri, headers, containerConfig: CONFIG });
  assert.deepEqual({ ...ok("/__tagioo_preview/gtm/debug?id=GTM-TEST&gtm_auth=a&gtm_preview=env-3") },
    { ok: true, path: "/gtm/debug?id=GTM-TEST&gtm_auth=a&gtm_preview=env-3" });
  assert.equal(ok("/__tagioo_preview/gtm/debug?id=gtm-test").ok, true, "id compared case-insensitively");
  assert.equal(ok("/__tagioo_preview/gtm/debug").ok, true, "no id: allowed");
  assert.equal(ok("/__tagioo_preview/g/collect?v=2&en=page_view", { "x-gtm-server-preview": "ZW52LTM=" }).ok, true);
  assert.equal(ok("/__tagioo_preview/g/collect?v=2", { cookie: "_ga=1; gtm_preview=env-3" }).ok, true);
  assert.equal(ok("/__tagioo_preview/anything?gtm_debug=1").ok, true);
  // Not preview traffic: health probes, scanners, other containers, other paths.
  assert.equal(ok("/__tagioo_preview/healthy").reason, "not_preview");
  assert.equal(ok("/__tagioo_preview/wp-login.php").reason, "not_preview");
  assert.equal(ok("/__tagioo_preview/g/collect?v=2", { cookie: "my_gtm_preview=1" }).reason, "not_preview");
  assert.equal(ok("/__tagioo_preview/gtm/debug?id=GTM-OTHER").reason, "other_container");
  assert.equal(ok("/__tagioo_preview_probe").reason, "path");
  assert.equal(ok("/gtm/debug?id=GTM-TEST").reason, "path");
  assert.equal(ok(undefined).reason, "path");
  // Dot segments cannot escape the preview server's own path space.
  assert.equal(ok("/__tagioo_preview/../gtm/debug").path, "/gtm/debug");
});

test("wake page escapes text and only auto-reloads when asked", () => {
  const html = previewWakePage({ title: "Starting <x>", message: "a \"b\" & c", retrySeconds: 3 });
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<meta http-equiv="refresh" content="3">/);
  assert.match(html, /Starting &lt;x&gt;/);
  assert.match(html, /a &quot;b&quot; &amp; c/);
  assert.doesNotMatch(previewWakePage({ title: "t", message: "m" }), /refresh/);
});

function listen(handler) {
  return new Promise((resolve) => {
    const server = createServer(handler);
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

test("proxyToPreview relays method, path, body and headers, and drops the wake headers", async () => {
  const seen = [];
  const preview = await listen((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      seen.push({ method: req.method, url: req.url, headers: req.headers, body: Buffer.concat(chunks).toString() });
      res.writeHead(200, { "content-type": "text/html", "set-cookie": "gtm_preview=env-3; Path=/", "x-preview": "1" });
      res.end("<html>debugger</html>");
    });
  });
  const front = await listen(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    await proxyToPreview({ port: preview.port, path: "/gtm/debug?id=GTM-TEST", method: req.method, headers: req.headers, body: Buffer.concat(chunks), res });
  });
  try {
    const get = await fetch(`http://127.0.0.1:${front.port}/__tagioo/preview-wake/req_1`, {
      headers: { "x-tagioo-preview-key": "secret-token", "x-tagioo-preview-uri": "/__tagioo_preview/gtm/debug", "x-forwarded-proto": "https", cookie: "a=1" }
    });
    assert.equal(get.status, 200);
    assert.equal(await get.text(), "<html>debugger</html>");
    assert.equal(get.headers.get("x-preview"), "1");
    assert.match(get.headers.get("set-cookie"), /gtm_preview=env-3/);
    assert.equal(seen[0].method, "GET");
    assert.equal(seen[0].url, "/gtm/debug?id=GTM-TEST");
    assert.equal(seen[0].headers["x-forwarded-proto"], "https");
    assert.equal(seen[0].headers.cookie, "a=1");
    assert.equal(seen[0].headers["x-tagioo-preview-key"], undefined, "token never reaches the preview server");
    assert.equal(seen[0].headers["x-tagioo-preview-uri"], undefined);

    const post = await fetch(`http://127.0.0.1:${front.port}/x`, { method: "POST", body: "payload=1", headers: { "content-type": "text/plain" } });
    assert.equal(post.status, 200);
    assert.equal(seen[1].method, "POST");
    assert.equal(seen[1].body, "payload=1");
  } finally {
    front.server.close();
    preview.server.close();
  }
});

test("proxyToPreview reports a dead preview server without sending anything", async () => {
  const dead = await listen(() => {});
  const port = dead.port;
  await new Promise((resolve) => dead.server.close(resolve));
  let result;
  const front = await listen(async (req, res) => {
    result = await proxyToPreview({ port, path: "/gtm/debug", method: "GET", headers: req.headers, res });
    res.writeHead(503);
    res.end("fallback");
  });
  try {
    const response = await fetch(`http://127.0.0.1:${front.port}/`);
    assert.equal(response.status, 503);
    assert.deepEqual({ ...result }, { ok: false, sent: false });
  } finally {
    front.server.close();
  }
});

test("server wires the wake route before auth, token first, through the shared manager", () => {
  const source = readFileSync(new URL("../server.js", import.meta.url), "utf8");
  const route = source.indexOf("if (pathname.startsWith(`${PREVIEW_WAKE_PATH}/`)) {");
  assert.ok(route > 0, "wake route present");
  assert.ok(route < source.indexOf("// Marketing discovery must work before customer authentication."), "before any auth/marketing routing");
  const handler = source.slice(source.indexOf("async function handlePreviewWake("), source.indexOf("async function previewAutoStartLive("));
  const order = ["verifyPreviewWakeToken(config.previewWakeSecret", "readRawBody(req, 1024 * 1024)", "previewWakeTarget(", "previewManager.wake(record)", "proxyToPreview("]
    .map((needle) => handler.indexOf(needle));
  assert.ok(order.every((i) => i > 0), "all steps present");
  assert.deepEqual([...order].sort((a, b) => a - b), order, "token → body → gate → wake → proxy");
  assert.match(handler, /config\.localWorkerId/);
  assert.match(source, /previewWakeEnabled: process\.env\.PREVIEW_WAKE !== "off"/);
  assert.match(source, /previewWake: previewWakeNginx\(request\)/);
});
