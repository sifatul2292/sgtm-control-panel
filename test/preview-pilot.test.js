import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, delimiter } from "node:path";
import { fileURLToPath } from "node:url";
import { previewPilot } from "../scripts/prepare-preview-pilot.mjs";

function fixture() {
  return {
    Name: "/sgtm-test", State: { Running: true }, Image: `sha256:${"a".repeat(64)}`,
    Config: { Env: ["CONTAINER_CONFIG=aWQ9R1RNLVRFU1Q=", "RUN_AS_PREVIEW_SERVER=false"], Labels: {
      "com.docker.compose.project": "test", "com.docker.compose.service": "sgtm-test",
      "com.docker.compose.project.config_files": "/var/lib/tagioo/test/docker-compose.yml"
    } }, NetworkSettings: { Ports: { "8080/tcp": [{ HostIp: "127.0.0.1", HostPort: "8200" }] } }
  };
}
const options = { container: "sgtm-test", domain: "track.example.com", port: 18200, output: "/var/lib/tagioo/preview-test" };

test("pilot isolates preview and changes only the selected tagging service", () => {
  const inspected = fixture();
  const original = structuredClone(inspected);
  const files = previewPilot(inspected, options);
  const preview = JSON.parse(files["preview.compose.json"]).services.preview;
  assert.deepEqual(preview.ports, ["127.0.0.1:18200:8080"]);
  assert.equal(preview.image, inspected.Image);
  assert.equal(preview.mem_limit, "256m");
  assert.equal(preview.cpus, "0.5");
  assert.equal(preview.restart, "unless-stopped");
  assert.equal(files["preview.env"], "CONTAINER_CONFIG=aWQ9R1RNLVRFU1Q=\nRUN_AS_PREVIEW_SERVER=true\nPORT=8080\n");
  const apply = JSON.parse(files["tagging.preview.json"]);
  assert.deepEqual(Object.keys(apply.services), ["sgtm-test"]);
  assert.deepEqual(apply.services["sgtm-test"].environment, { PREVIEW_SERVER_URL: "https://track.example.com/__tagioo_preview" });
  assert.deepEqual(inspected, original);
  assert.match(files["OPERATIONS.md"], /--no-deps --pull never 'sgtm-test'/);
  assert.doesNotMatch(files["OPERATIONS.md"], /--remove-orphans|docker pull|systemctl restart/);
});

test("rollback preserves absent versus empty original preview setting", () => {
  for (const value of [undefined, ""]) {
    const inspected = fixture();
    if (value !== undefined) inspected.Config.Env.push(`PREVIEW_SERVER_URL=${value}`);
    const files = previewPilot(inspected, options);
    assert.equal(JSON.parse(files["tagging.rollback.json"]).services["sgtm-test"].environment.PREVIEW_SERVER_URL, value ?? null);
  }
});

test("nginx snippet strips only the reserved preview prefix and preserves long polling", () => {
  const files = previewPilot(fixture(), options);
  assert.match(files["preview-location.conf"], /location \^~ \/__tagioo_preview\/ \{/);
  assert.match(files["preview-location.conf"], /proxy_pass http:\/\/127\.0\.0\.1:18200\/;/);
  assert.match(files["preview-location.conf"], /proxy_read_timeout 60s;/);
  assert.match(files["preview-location.conf"], /proxy_buffering off;/);
  assert.doesNotMatch(files["preview-location.conf"], /listen |ssl_certificate|location \/ \{/);
  for (const [name, content] of Object.entries(files)) {
    if (name !== "preview.env") assert.ok(!content.includes("aWQ9R1RNLVRFU1Q="));
  }
});

test("invalid targets, conflicting ports and unsafe paths are rejected", () => {
  for (const changes of [
    { container: "sgtm-*" }, { container: "--all" }, { domain: "other.com; return 200" },
    { domain: "https://track.example.com" }, { port: 8200 }, { port: 0 }, { port: 1.1 },
    { port: 65536 }, { output: "relative" }, { output: "/tmp/$secret" }, { output: "/tmp/a\nb" }
  ]) assert.throws(() => previewPilot(fixture(), { ...options, ...changes }));
});

test("existing preview, stopped/wrong containers and ambiguous Compose layouts are rejected", () => {
  const mutations = [
    d => { d.Name = "/sgtm-other"; }, d => { d.State.Running = false; },
    d => { d.Config.Env.push("PREVIEW_SERVER_URL=https://existing.example.com"); },
    d => { d.Config.Env.push("RUN_AS_PREVIEW_SERVER=true"); },
    d => { d.Config.Env = []; }, d => { d.Image = "stable"; },
    d => { d.Config.Labels = {}; },
    d => { d.Config.Labels["com.docker.compose.project.config_files"] = "/one.yml,/two.yml"; }
  ];
  for (const mutate of mutations) { const d = fixture(); mutate(d); assert.throws(() => previewPilot(d, options)); }
});

test("CLI only inspects Docker, writes private files, refuses reuse and hides configuration", () => {
  const dir = mkdtempSync(join(tmpdir(), "tagioo-preview-test-"));
  try {
    const bin = join(dir, "bin");
    mkdirSync(bin);
    const snapshot = join(dir, "inspect.json");
    const calls = join(dir, "calls.json");
    writeFileSync(snapshot, JSON.stringify([fixture()]));
    writeFileSync(join(bin, "docker"), `#!${process.execPath}\nconst fs = require('node:fs'); fs.writeFileSync(process.env.PILOT_TEST_CALLS, JSON.stringify(process.argv.slice(2))); process.stdout.write(fs.readFileSync(process.env.PILOT_TEST_SNAPSHOT));\n`, { mode: 0o700 });
    const output = join(dir, "pilot");
    const script = fileURLToPath(new URL("../scripts/prepare-preview-pilot.mjs", import.meta.url));
    const run = () => spawnSync(process.execPath, [script, "sgtm-test", "track.example.com", "18200", output], {
      encoding: "utf8", env: { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}`, PILOT_TEST_CALLS: calls, PILOT_TEST_SNAPSHOT: snapshot }
    });
    const first = run();
    assert.equal(first.status, 0, first.stderr);
    assert.deepEqual(JSON.parse(readFileSync(calls, "utf8")), ["inspect", "--type", "container", "sgtm-test"]);
    assert.equal(statSync(output).mode & 0o777, 0o700);
    for (const name of readdirSync(output)) assert.equal(statSync(join(output, name)).mode & 0o777, 0o600);
    const before = readFileSync(join(output, "preview.env"), "utf8");
    const second = run();
    assert.equal(second.status, 1);
    assert.equal(readFileSync(join(output, "preview.env"), "utf8"), before);
    assert.doesNotMatch(first.stdout + first.stderr + second.stdout + second.stderr, /aWQ9R1RNLVRFU1Q=/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
