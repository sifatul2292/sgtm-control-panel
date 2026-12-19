import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../server.js", import.meta.url), "utf8");
function extractFunction(name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, name);
  // Template literals inside (nginx config) contain "\n}\n", so end at the next top-level declaration.
  const end = source.slice(start).search(/\n}\n\n(?:\/\/|async |function |const |let )/);
  assert.ok(end > 0, name);
  return source.slice(start, start + end + 3);
}

function load(powerUpsActive = false) {
  const ctx = vm.createContext({ powerUpsActive });
  vm.runInContext(["previewServerPort", "previewServerUrl", "buildPreviewLocation", "validatePreviewPortChange", "allocatePreviewPort", "buildNginxConfig"]
    .map(extractFunction).join("\n"), ctx);
  return ctx;
}
const base = { domain: "track.example.com", port: 8203, accessLogLine: "    access_log /var/log/nginx/x.log;", errorLog: "/var/log/nginx/x-error.log" };
const range = { start: 8200, end: 8999, localWorkerId: "local-bdix-1" };

test("vhost without a preview port is unchanged and has no preview route", () => {
  for (const powerUps of [false, true]) {
    const ctx = load(powerUps);
    const plain = ctx.buildNginxConfig(base);
    assert.equal(ctx.buildNginxConfig({ ...base, previewPort: null }), plain);
    assert.doesNotMatch(plain, /__tagioo_preview/);
  }
});

test("vhost with a preview port only adds the reserved location", () => {
  for (const powerUps of [false, true]) {
    const ctx = load(powerUps);
    const plain = ctx.buildNginxConfig(base);
    const withPreview = ctx.buildNginxConfig({ ...base, previewPort: 18200 });
    const location = ctx.buildPreviewLocation(18200);
    assert.equal(withPreview, plain.replace(/\n}\n$/, `${location}\n}\n`));
    assert.match(location, /location \^~ \/__tagioo_preview\/ \{/);
    assert.match(location, /proxy_pass http:\/\/127\.0\.0\.1:18200\/;/);
    assert.match(location, /proxy_read_timeout 60s;/);
    assert.match(location, /proxy_buffering off;/);
    // main collection location still proxies everything else (incl. /gtm/debug) to tagging
    assert.match(withPreview, /location \/ \{\n        proxy_pass http:\/\/127\.0\.0\.1:8203;/);
  }
});

test("preview URL is https on the tracking domain, else falls back to the manual URL", () => {
  const ctx = load();
  assert.equal(ctx.previewServerUrl({ domain: "track.example.com", preview: { port: 18200 } }), "https://track.example.com/__tagioo_preview");
  assert.equal(ctx.previewServerUrl({ domain: "track.example.com", previewUrl: " https://p.example.com " }), "https://p.example.com");
  assert.equal(ctx.previewServerUrl({ domain: "track.example.com", previewUrl: "" }), "");
  for (const port of [0, 80, 1.5, "abc", 70000, null]) assert.equal(ctx.previewServerPort({ preview: { port } }), null);
  assert.equal(ctx.previewServerPort({}), null);
});

test("preview port changes reject range overlap and collisions on the same worker", () => {
  const ctx = load();
  const requests = [
    { id: "a", workerId: "w1", port: 8203 },
    { id: "b", workerId: "w1", port: 8204, preview: { port: 18200 } },
    { id: "c", workerId: "w2", port: 8203, preview: { port: 18201 } }
  ];
  const [a, b] = requests;
  assert.deepEqual({ ...ctx.validatePreviewPortChange(requests, a, null, range) }, { port: null });
  assert.deepEqual({ ...ctx.validatePreviewPortChange(requests, a, 18201, range) }, { port: 18201 }); // other worker
  assert.deepEqual({ ...ctx.validatePreviewPortChange(requests, b, 18200, range) }, { port: 18200 }); // own port
  assert.ok(ctx.validatePreviewPortChange(requests, a, 18200, range).error);
  assert.ok(ctx.validatePreviewPortChange(requests, a, 8500, range).error);
  assert.ok(ctx.validatePreviewPortChange(requests, a, 80, range).error);
  assert.ok(ctx.validatePreviewPortChange(requests, a, "18200; x", range).error);
});

test("provisioning plan wires PREVIEW_SERVER_URL and the preview route from one record field", () => {
  const plan = extractFunction("provisioningPlan");
  assert.match(plan, /const previewUrl = previewServerUrl\(request\);/);
  assert.match(plan, /PREVIEW_SERVER_URL=\$\{previewUrl\}/);
  assert.match(plan, /RUN_AS_PREVIEW_SERVER=false/);
  assert.match(plan, /previewPort: previewServerPort\(request\)/);
});

test("new containers on the local worker get the first free preview port", () => {
  const ctx = load();
  const r = { enabled: true, start: 18210, end: 18213, tagStart: 8200, tagEnd: 8999, localWorkerId: "local" };
  const requests = [
    { workerId: "local", port: 8203, preview: { port: 18210 } },
    { workerId: "", port: 18211 }, // empty workerId = local worker
    { workerId: "remote", port: 8204, preview: { port: 18212 } }
  ];
  assert.equal(ctx.allocatePreviewPort(requests, "local", r), 18212); // remote worker's port does not block
  assert.equal(ctx.allocatePreviewPort(requests, "remote", r), null); // on-demand runs on the local worker only
  assert.equal(ctx.allocatePreviewPort(requests, "local", { ...r, enabled: false }), null);
  assert.equal(ctx.allocatePreviewPort([...requests, { workerId: "local", port: 1, preview: { port: 18212 } }, { workerId: "local", port: 18213 }], "local", r), null);
  assert.equal(ctx.allocatePreviewPort([], "local", { ...r, start: 8998, end: 9001 }), 9000); // never inside the tagging range
});

test("both container creation paths record an auto-assigned preview port", () => {
  assert.equal((source.match(/allocatePreviewPort\(data\.provisioning\.requests, worker\.id, previewPortRange\(\)\)/g) || []).length, 2);
  assert.match(source, /\.\.\.\(previewPort \? \{ preview: \{ port: previewPort, autoAssigned: true \} \} : \{\}\)/);
  assert.match(source, /if \(previewPort\) request\.preview = \{ port: previewPort, autoAssigned: true \};/);
  assert.match(source, /previewAutoEnable: process\.env\.PREVIEW_AUTO_ENABLE !== "false"/);
});

test("wake fallback: only nginx's own 502 on the preview route goes to the panel", () => {
  const wake = { path: "/__tagioo/preview-wake/req_abc", upstream: "http://127.0.0.1:3100", token: "a".repeat(40) };
  for (const powerUps of [false, true]) {
    const ctx = load(powerUps);
    const withPreview = ctx.buildNginxConfig({ ...base, previewPort: 18200 });
    const withWake = ctx.buildNginxConfig({ ...base, previewPort: 18200, previewWake: wake });
    // Without wake the vhost is byte-identical to before; wake only adds lines.
    assert.equal(ctx.buildPreviewLocation(18200, null), ctx.buildPreviewLocation(18200));
    assert.equal(withWake.replace(/\n        # Preview container stopped[^\n]*\n        error_page 502 = @tagioo_preview_wake;/, "").replace(/\n    location @tagioo_preview_wake \{[\s\S]*?\n    \}(?=\n\}\n$)/, ""), withPreview);
    const preview = withWake.slice(withWake.indexOf("location ^~ /__tagioo_preview/ {"), withWake.indexOf("location @tagioo_preview_wake"));
    assert.match(preview, /error_page 502 = @tagioo_preview_wake;/);
    assert.doesNotMatch(withWake, /proxy_intercept_errors/, "preview server's own 5xx pass through");
    const main = withWake.slice(withWake.indexOf("location / {"), withWake.indexOf("location ^~ /__tagioo_preview/"));
    assert.doesNotMatch(main, /error_page|tagioo_preview_wake/, "collection route untouched");
    const named = withWake.slice(withWake.indexOf("location @tagioo_preview_wake {"));
    assert.match(named, /rewrite \^ \/__tagioo\/preview-wake\/req_abc break;/);
    assert.match(named, /proxy_pass http:\/\/127\.0\.0\.1:3100;/, "no URI part: allowed in a named location");
    assert.match(named, /proxy_set_header X-Tagioo-Preview-Uri \$request_uri;/);
    assert.match(named, new RegExp(`proxy_set_header X-Tagioo-Preview-Key ${"a".repeat(40)};`));
    assert.match(named, /proxy_read_timeout 60s;/);
    assert.ok(withWake.endsWith("    }\n}\n"), "named location sits inside the same server block");
  }
  // Vhosts without a preview port never get a wake location.
  assert.doesNotMatch(load().buildNginxConfig({ ...base, previewWake: wake }), /tagioo_preview/);
});
