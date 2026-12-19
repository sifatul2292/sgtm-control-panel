import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, statSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPreviewManager, parseMemAvailableMb, previewAdmission, previewContainerName } from "../preview-sessions.js";

const IMAGE = `sha256:${"b".repeat(64)}`;
const CONFIG = "aWQ9R1RNLVRFU1QmYXV0aD14";

// Minimal fake Docker: tracks containers and records every call.
function fakeDocker({ taggingEnv, taggingRunning = true, extra = [] } = {}) {
  const containers = new Map();
  const add = (c) => containers.set(c.name, { running: true, managed: "", forName: "", ...c });
  add({ name: "sgtm-shop", running: taggingRunning });
  add({ name: "sgtm-other" });
  for (const c of extra) add(c);
  const calls = [];
  const docker = async (args) => {
    calls.push(args);
    const [cmd] = args;
    if (cmd === "ps") {
      return { ok: true, stdout: [...containers.values()].map((c) => `${c.name}|${c.running ? "running" : "exited"}|${c.managed}|${c.forName}`).join("\n") };
    }
    if (cmd === "inspect") {
      const c = containers.get(args.at(-1));
      if (!c) return { ok: false, stdout: "" };
      return { ok: true, stdout: JSON.stringify([{ Image: IMAGE, State: { Running: c.running }, Config: { Env: taggingEnv ?? [
        `CONTAINER_CONFIG=${CONFIG}`, "RUN_AS_PREVIEW_SERVER=false", `PREVIEW_SERVER_URL=https://t.${args.at(-1).replace("sgtm-", "")}.com/__tagioo_preview`
      ] } }]) };
    }
    if (cmd === "run") {
      const name = args[args.indexOf("--name") + 1];
      const forLabel = args.find((a) => a.startsWith("tagioo.preview.for="));
      add({ name, managed: "panel", forName: forLabel.split("=")[1] });
      return { ok: true, stdout: "id" };
    }
    if (cmd === "rm") { containers.delete(args.at(-1)); return { ok: true }; }
    return { ok: false };
  };
  return { docker, calls, containers };
}

function setup(opts = {}, settings = {}) {
  const dir = mkdtempSync(join(tmpdir(), "tagioo-preview-sessions-"));
  const fake = fakeDocker(opts);
  let clock = 1_000_000;
  const manager = createPreviewManager({
    docker: fake.docker,
    stateFile: join(dir, "state.json"),
    envDir: join(dir, "env"),
    settings: { maxConcurrent: 2, memoryMb: 256, cpus: "0.5", sessionMinutes: 60, minFreeMb: 768, ...settings },
    readMeminfo: async () => opts.meminfo ?? "MemAvailable:    4194304 kB\n",
    healthCheck: opts.healthCheck,
    now: () => clock
  });
  return { ...fake, manager, dir, advance: (ms) => { clock += ms; }, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}
const record = (overrides = {}) => ({ id: "req_1", tenantId: "t1", containerName: "sgtm-shop", domain: "t.shop.com", preview: { port: 18200 }, ...overrides });

test("helpers: watchdog-safe name, meminfo parsing, admission", () => {
  assert.equal(previewContainerName("sgtm-shop"), "tagioo-pv-shop");
  assert.doesNotMatch(previewContainerName("sgtm-shop"), /sgtm-/);
  assert.equal(parseMemAvailableMb("MemTotal: 1 kB\nMemAvailable:    2097152 kB\n"), 2048);
  assert.equal(parseMemAvailableMb("nope"), null);
  assert.equal(previewAdmission({ runningPreviews: 3, maxConcurrent: 3, memAvailableMb: 9999, memoryMb: 256, minFreeMb: 768 }).code, "busy");
  assert.equal(previewAdmission({ runningPreviews: 0, maxConcurrent: 3, memAvailableMb: 1000, memoryMb: 256, minFreeMb: 768 }).code, "low_memory");
  assert.equal(previewAdmission({ runningPreviews: 0, maxConcurrent: 3, memAvailableMb: null, memoryMb: 256, minFreeMb: 768 }).ok, true);
  assert.equal(previewAdmission({ runningPreviews: 0, maxConcurrent: 0, memAvailableMb: null, memoryMb: 256, minFreeMb: 768 }).code, "busy");
});

test("start runs a capped, loopback-only, non-restarting preview and never touches tagging", async () => {
  const t = setup();
  try {
    const result = await t.manager.start(record());
    assert.equal(result.ok, true);
    assert.equal(result.running, true);
    assert.equal(result.slots.used, 1);
    const run = t.calls.find((c) => c[0] === "run");
    assert.ok(run, "docker run called");
    for (const pair of [["--restart", "no"], ["--memory", "256m"], ["--memory-swap", "256m"], ["--cpus", "0.5"], ["-p", "127.0.0.1:18200:8080"], ["--name", "tagioo-pv-shop"]]) {
      assert.equal(run[run.indexOf(pair[0]) + 1], pair[1], pair[0]);
    }
    assert.equal(run.at(-1), IMAGE, "same pinned image as tagging");
    assert.ok(!run.join(" ").includes(CONFIG), "secret config not on the command line");
    const envFile = run[run.indexOf("--env-file") + 1];
    assert.equal(readFileSync(envFile, "utf8"), `CONTAINER_CONFIG=${CONFIG}\nRUN_AS_PREVIEW_SERVER=true\nPORT=8080\n`);
    assert.equal(statSync(envFile).mode & 0o777, 0o600);
    // Only read-only calls and the preview's own container were touched.
    for (const c of t.calls) {
      if (["run", "rm"].includes(c[0])) assert.ok(c.includes("tagioo-pv-shop") || c[0] === "run");
      assert.ok(!["stop", "restart", "update", "start"].includes(c[0]));
    }
    assert.equal(t.containers.get("sgtm-shop").running, true);
  } finally { t.cleanup(); }
});

test("second start extends the session instead of starting another container", async () => {
  const t = setup();
  try {
    const first = await t.manager.start(record());
    t.advance(30 * 60 * 1000);
    const second = await t.manager.start(record());
    assert.equal(second.extended, true);
    assert.ok(Date.parse(second.expiresAt) > Date.parse(first.expiresAt));
    assert.equal(t.calls.filter((c) => c[0] === "run").length, 1);
  } finally { t.cleanup(); }
});

test("concurrency limit and low memory refuse new previews without starting anything", async () => {
  const busy = setup({ extra: [{ name: "tagioo-pv-a", managed: "panel", forName: "sgtm-other" }, { name: "tagioo-preview-sgtm-pilot" }] });
  try {
    const result = await busy.manager.start(record());
    assert.equal(result.ok, false);
    assert.equal(result.code, "busy");
    assert.equal(result.status, 429);
    assert.ok(!busy.calls.some((c) => c[0] === "run"));
  } finally { busy.cleanup(); }
  const low = setup({ meminfo: "MemAvailable:    819200 kB\n" }); // 800MB < 256 + 768
  try {
    const result = await low.manager.start(record());
    assert.equal(result.code, "low_memory");
    assert.ok(!low.calls.some((c) => c[0] === "run"));
  } finally { low.cleanup(); }
});

test("start refuses when preview is not enabled or tagging is down", async () => {
  const cases = [
    [{}, record({ preview: undefined }), "not_enabled"],
    [{ taggingEnv: [`CONTAINER_CONFIG=${CONFIG}`] }, record(), "not_enabled"],
    [{ taggingEnv: [`CONTAINER_CONFIG=${CONFIG}`, "PREVIEW_SERVER_URL=https://evil.example/__tagioo_preview"] }, record(), "not_enabled"],
    [{ taggingRunning: false }, record(), "tagging_down"],
    [{}, record({ containerName: "postgres" }), "invalid"]
  ];
  for (const [opts, rec, code] of cases) {
    const t = setup(opts);
    try {
      const result = await t.manager.start(rec);
      assert.equal(result.ok, false);
      assert.equal(result.code, code);
      assert.ok(!t.calls.some((c) => c[0] === "run"));
    } finally { t.cleanup(); }
  }
});

test("operator-managed pilot container is reported but never stopped or replaced", async () => {
  const t = setup({ extra: [{ name: "tagioo-preview-sgtm-shop" }] });
  try {
    const started = await t.manager.start(record());
    assert.equal(started.ok, true);
    assert.equal(started.running, true);
    assert.equal(started.managed, false);
    const stopped = await t.manager.stop(record());
    assert.equal(stopped.code, "conflict");
    await t.manager.reap();
    assert.ok(t.containers.has("tagioo-preview-sgtm-shop"));
    assert.ok(!t.calls.some((c) => c[0] === "run" || c[0] === "rm"));
  } finally { t.cleanup(); }
});

test("stop removes only the preview; reaper removes expired, exited and orphaned previews", async () => {
  const t = setup();
  try {
    await t.manager.start(record());
    const stopped = await t.manager.stop(record());
    assert.equal(stopped.running, false);
    assert.ok(!t.containers.has("tagioo-pv-shop"));
    assert.ok(t.containers.has("sgtm-shop"));

    await t.manager.start(record());
    t.advance(59 * 60 * 1000);
    assert.deepEqual(await t.manager.reap(), []);
    t.advance(2 * 60 * 1000);
    assert.deepEqual(await t.manager.reap(), ["tagioo-pv-shop"]);

    await t.manager.start(record());
    t.containers.get("sgtm-shop").running = false; // tagging stopped (e.g. Free cap)
    assert.deepEqual(await t.manager.reap(), ["tagioo-pv-shop"]);
  } finally { t.cleanup(); }
  const orphan = setup({ extra: [{ name: "tagioo-pv-ghost", managed: "panel", forName: "sgtm-other" }, { name: "unrelated-db" }] });
  try {
    assert.deepEqual(await orphan.manager.reap(), ["tagioo-pv-ghost"]);
    assert.ok(orphan.containers.has("unrelated-db"));
    assert.ok(existsSync(join(orphan.dir, "state.json")));
  } finally { orphan.cleanup(); }
});

test("status is read-only and reports disabled containers", async () => {
  const t = setup();
  try {
    assert.deepEqual({ ...(await t.manager.status(record({ preview: undefined }))) }, { ok: true, enabled: false });
    const status = await t.manager.status(record());
    assert.equal(status.enabled, true);
    assert.equal(status.running, false);
    assert.deepEqual(status.slots, { used: 0, max: 2 });
    assert.ok(t.calls.every((c) => c[0] === "ps"));
  } finally { t.cleanup(); }
});

test("concurrent starts cannot exceed the limit", async () => {
  const t = setup({}, { maxConcurrent: 1 });
  try {
    const results = await Promise.all([
      t.manager.start(record()),
      t.manager.start(record({ id: "req_2", containerName: "sgtm-other", domain: "t.other.com", preview: { port: 18201 } }))
    ]);
    assert.equal(t.calls.filter((c) => c[0] === "run").length, 1);
    assert.deepEqual(results.map((r) => r.ok ? "ok" : r.code), ["ok", "busy"]);
  } finally { t.cleanup(); }
});

test("wake: concurrent GTM requests share one start, then a running preview is only health-checked", async () => {
  const checks = [];
  const t = setup({ healthCheck: async (port) => { checks.push(port); return true; } });
  try {
    const results = await Promise.all([t.manager.wake(record()), t.manager.wake(record()), t.manager.wake(record())]);
    assert.equal(t.calls.filter((c) => c[0] === "run").length, 1);
    assert.ok(results.every((r) => r.ok && r.healthy && r.running));
    assert.equal(results[0], results[2], "same attempt shared");
    assert.deepEqual(checks, [18200]);
    // A later wake (e.g. session expired between reaps) extends and re-checks health.
    t.advance(10 * 60 * 1000);
    const again = await t.manager.wake(record());
    assert.equal(again.extended, true);
    assert.equal(again.healthy, true);
    assert.equal(t.calls.filter((c) => c[0] === "run").length, 1);
    assert.deepEqual(checks, [18200, 18200]);
    assert.ok(!t.calls.some((c) => ["stop", "restart", "update", "start"].includes(c[0])), "tagging untouched");
  } finally { t.cleanup(); }
});

test("wake: a preview that is not healthy yet is retried on the next request", async () => {
  let healthy = false;
  const t = setup({ healthCheck: async () => healthy });
  try {
    const first = await t.manager.wake(record());
    assert.equal(first.ok, true);
    assert.equal(first.healthy, false);
    healthy = true;
    const second = await t.manager.wake(record());
    assert.equal(second.healthy, true);
    assert.equal(t.calls.filter((c) => c[0] === "run").length, 1);
  } finally { t.cleanup(); }
});

test("wake: a refusal is remembered briefly so a retrying debugger does not hammer Docker", async () => {
  const t = setup({ extra: [{ name: "tagioo-pv-a", managed: "panel", forName: "sgtm-other" }, { name: "tagioo-preview-sgtm-pilot" }] }, { wakeCooldownMs: 15000 });
  try {
    const first = await t.manager.wake(record());
    assert.equal(first.code, "busy");
    const callsAfterFirst = t.calls.length;
    assert.equal((await t.manager.wake(record())).code, "busy");
    assert.equal(t.calls.length, callsAfterFirst, "cached refusal, no Docker calls");
    t.advance(16000);
    t.containers.delete("tagioo-pv-a"); // a slot freed up
    const later = await t.manager.wake(record());
    assert.equal(later.ok, true);
    assert.equal(t.calls.filter((c) => c[0] === "run").length, 1);
  } finally { t.cleanup(); }
  const disabled = setup();
  try {
    assert.equal((await disabled.manager.wake(record({ preview: undefined }))).code, "not_enabled");
    assert.ok(!disabled.calls.some((c) => c[0] === "run"));
  } finally { disabled.cleanup(); }
});
