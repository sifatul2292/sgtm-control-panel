// On-demand GTM server Preview containers.
//
// GTM server Preview needs a separate sGTM container started with
// RUN_AS_PREVIEW_SERVER=true. Running one per tenant around the clock wastes RAM,
// so the panel starts it only when a customer asks, stops it after a session
// limit, and caps how many run at once on this worker (plus a free-RAM guard).
//
// What this module never does: touch the tagging container, nginx or
// PREVIEW_SERVER_URL. Those are a one-time per-tenant enablement (operator,
// docs/sgtm-preview-pilot.md). If the preview container is down, only preview
// traffic fails; normal collection is unaffected (verified in the Oct 2026 pilot).
//
// Docker is injected (`docker(args) -> {ok, stdout, stderr}`) so tests can fake it.
//
// Auto-start (December 18, 2026): when the preview container is down, nginx
// cannot connect to it and raises 502 for /__tagioo_preview/. With the wake
// fallback in the vhost (error_page 502 → @tagioo_preview_wake), nginx hands that
// request to the panel instead. The panel checks it is GTM Preview traffic,
// starts the preview through the same start() as the dashboard button, and
// answers the request from the new container. So clicking Preview in GTM is
// enough; the session still expires and the reaper still removes it.

import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { request as httpRequest } from "node:http";
import { join } from "node:path";

const TAGGING_RE = /^sgtm-[a-z0-9][a-z0-9-]*$/;
const MANAGED_LABEL = "tagioo.preview.managed";
const FOR_LABEL = "tagioo.preview.for";

export const PREVIEW_PATH = "/__tagioo_preview";
// Panel path nginx's @tagioo_preview_wake location rewrites to (+ "/<requestId>").
export const PREVIEW_WAKE_PATH = "/__tagioo/preview-wake";
export const PREVIEW_WAKE_ID_RE = /^[A-Za-z0-9_-]{1,80}$/;

// Shared secret per container, written into that container's vhost only, so a
// visitor on the panel's public host cannot ask the panel to start previews.
export function previewWakeToken(secret, requestId) {
  return createHmac("sha256", String(secret)).update(`tagioo-preview-wake:${requestId}`).digest("hex").slice(0, 40);
}

export function verifyPreviewWakeToken(secret, requestId, token) {
  if (!secret || !PREVIEW_WAKE_ID_RE.test(String(requestId || "")) || typeof token !== "string") return false;
  const expected = Buffer.from(previewWakeToken(secret, requestId));
  const given = Buffer.from(token);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

// GTM container ID inside CONTAINER_CONFIG (base64 of "id=GTM-…&env=…&auth=…").
export function gtmIdFromContainerConfig(containerConfig) {
  const decoded = Buffer.from(String(containerConfig || ""), "base64").toString("utf8");
  const match = /(?:^|&)id=(GTM-[A-Z0-9]+)(?:&|$)/i.exec(decoded);
  return match ? match[1].toUpperCase() : "";
}

// Decides whether a request that hit a stopped preview server may start it, and
// which path to forward once it runs. Only GTM Preview traffic qualifies: the
// debugger's /gtm/* paths, or a request carrying the preview header, query or
// cookies. Health probes (/healthy) and stray scanners never start a container.
// A request naming another GTM container is refused.
export function previewWakeTarget({ uri, headers = {}, containerConfig = "" }) {
  const raw = String(uri || "");
  if (!raw.startsWith(`${PREVIEW_PATH}/`)) return { ok: false, reason: "path" };
  let url;
  try {
    url = new URL(raw.slice(PREVIEW_PATH.length), "http://preview.invalid");
  } catch {
    return { ok: false, reason: "path" };
  }
  const cookie = String(headers.cookie || "");
  const isPreview = url.pathname.startsWith("/gtm/")
    || Boolean(headers["x-gtm-server-preview"])
    || /[?&]gtm_(?:auth|debug|preview)=/i.test(url.search)
    || /(?:^|;\s*)gtm_(?:auth|debug|preview)=/i.test(cookie);
  if (!isPreview) return { ok: false, reason: "not_preview" };
  const asked = String(url.searchParams.get("id") || "").toUpperCase();
  const own = gtmIdFromContainerConfig(containerConfig);
  if (/^GTM-[A-Z0-9]+$/.test(asked) && own && asked !== own) return { ok: false, reason: "other_container" };
  return { ok: true, path: `${url.pathname}${url.search}` };
}

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Small page shown while the preview server boots (retrySeconds > 0 reloads the
// same URL, so GTM's debugger opens once it is ready) or when it cannot start.
export function previewWakePage({ title, message, retrySeconds = 0 }) {
  const refresh = retrySeconds > 0 ? `<meta http-equiv="refresh" content="${Number(retrySeconds)}">` : "";
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex">${refresh}<title>${escapeHtml(title)}</title>`
    + `<style>body{font:16px/1.5 system-ui,sans-serif;max-width:34rem;margin:15vh auto;padding:0 1.5rem;color:#1f2937}h1{font-size:1.25rem;margin:0 0 .5rem}p{margin:0;color:#4b5563}</style></head>`
    + `<body><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p></body></html>`;
}

const HOP_HEADERS = ["connection", "keep-alive", "proxy-connection", "transfer-encoding", "te", "trailer", "upgrade", "content-length"];

// Forwards the one request that woke the preview server to it and streams the
// answer back. Later requests go straight from nginx to the container.
// Resolves { ok, status } once the response is relayed; { ok: false, sent } if
// the container failed (sent = headers already went out).
export function proxyToPreview({ port, path, method = "GET", headers = {}, body = Buffer.alloc(0), res, timeoutMs = 30000 }) {
  return new Promise((resolve) => {
    const forward = {};
    for (const [key, value] of Object.entries(headers)) {
      const name = key.toLowerCase();
      if (HOP_HEADERS.includes(name) || name.startsWith("x-tagioo-preview-")) continue;
      forward[name] = value;
    }
    if (body.length || !["GET", "HEAD"].includes(method)) forward["content-length"] = String(body.length);
    let settled = false;
    const done = (result) => { if (!settled) { settled = true; resolve(result); } };
    const upstream = httpRequest({ host: "127.0.0.1", port, method, path, headers: forward }, (response) => {
      const out = {};
      for (const [key, value] of Object.entries(response.headers)) {
        if (!HOP_HEADERS.includes(key.toLowerCase()) || key.toLowerCase() === "content-length") out[key] = value;
      }
      res.writeHead(response.statusCode || 502, out);
      response.pipe(res);
      response.on("end", () => done({ ok: true, status: response.statusCode }));
      response.on("error", () => done({ ok: false, sent: true }));
    });
    upstream.setTimeout(timeoutMs, () => upstream.destroy(new Error("timeout")));
    upstream.on("error", () => done({ ok: false, sent: res.headersSent }));
    upstream.end(body);
  });
}

// "tagioo-pv-" (not "sgtm-") so the host watchdog's `name=sgtm-` filter does not
// probe or resurrect on-demand previews. The Oct 2026 pilot used the legacy name.
export function previewContainerName(taggingName) {
  return `tagioo-pv-${String(taggingName).replace(/^sgtm-/, "")}`;
}
export function legacyPreviewContainerName(taggingName) {
  return `tagioo-preview-${taggingName}`;
}
const isPreviewName = (name) => name.startsWith("tagioo-pv-") || name.startsWith("tagioo-preview-");

export function parseMemAvailableMb(meminfo) {
  const match = /^MemAvailable:\s+(\d+)\s+kB/m.exec(String(meminfo || ""));
  return match ? Math.floor(Number(match[1]) / 1024) : null;
}

// Pure admission check for a NEW preview container.
export function previewAdmission({ runningPreviews, maxConcurrent, memAvailableMb, memoryMb, minFreeMb }) {
  if (runningPreviews >= maxConcurrent) {
    return { ok: false, code: "busy", status: 429, error: `All ${maxConcurrent} preview slots on this server are in use. Try again in a few minutes.` };
  }
  if (memAvailableMb !== null && memAvailableMb !== undefined && memAvailableMb < memoryMb + minFreeMb) {
    return { ok: false, code: "low_memory", status: 503, error: "This server is short on free memory right now. Try Preview again in a few minutes." };
  }
  return { ok: true };
}

function parseEnv(list) {
  return Object.fromEntries((list || []).map((entry) => {
    const i = entry.indexOf("=");
    return i < 0 ? [entry, ""] : [entry.slice(0, i), entry.slice(i + 1)];
  }));
}

export function createPreviewManager({
  docker,
  stateFile,
  envDir,
  settings,
  readMeminfo = () => readFile("/proc/meminfo", "utf8"),
  healthCheck = async () => null,
  now = () => Date.now()
}) {
  const cfg = {
    maxConcurrent: 3, memoryMb: 256, cpus: "0.5", sessionMinutes: 60, minFreeMb: 768, wakeCooldownMs: 15000,
    ...settings
  };
  let chain = Promise.resolve();
  // Serialize start/stop/reap so two clicks cannot both take the last slot.
  const locked = (fn) => {
    const run = chain.then(fn, fn);
    chain = run.catch(() => {});
    return run;
  };

  async function readState() {
    try {
      const parsed = JSON.parse(await readFile(stateFile, "utf8"));
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  async function writeState(state) {
    const tmp = `${stateFile}.tmp`;
    await writeFile(tmp, JSON.stringify(state), { mode: 0o600 });
    await rename(tmp, stateFile);
  }

  // All containers Docker knows about, with state and our labels.
  async function listContainers() {
    const result = await docker(["ps", "-a", "--format", `{{.Names}}|{{.State}}|{{.Label "${MANAGED_LABEL}"}}|{{.Label "${FOR_LABEL}"}}`]);
    if (!result.ok) throw Object.assign(new Error("Docker is not reachable from the panel."), { status: 503 });
    return String(result.stdout || "").split("\n").filter(Boolean).map((line) => {
      const [name, state, managed, forName] = line.split("|");
      return { name, running: state === "running", managed: managed === "panel", forName: forName || "" };
    });
  }

  function validate(record) {
    const port = Number(record?.preview?.port);
    if (!record || !TAGGING_RE.test(record.containerName || "")) return { status: 400, code: "invalid", error: "Unknown container." };
    if (!Number.isInteger(port) || port < 1024 || port > 65535 || !record.domain) {
      return { status: 409, code: "not_enabled", error: "Server Preview is not enabled for this container yet. Ask Tagioo support to enable it." };
    }
    return null;
  }

  function describe(record, containers, state) {
    const tagging = record.containerName;
    const own = containers.find((c) => c.name === previewContainerName(tagging))
      || containers.find((c) => c.name === legacyPreviewContainerName(tagging));
    const used = containers.filter((c) => c.running && isPreviewName(c.name)).length;
    const running = Boolean(own?.running);
    const expiresAt = running && own.managed ? state[own.name]?.expiresAt || null : null;
    return {
      enabled: true,
      running,
      managed: own ? own.managed : true,
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
      slots: { used, max: cfg.maxConcurrent },
      previewUrl: `https://${record.domain}${PREVIEW_PATH}`
    };
  }

  async function status(record) {
    const invalid = validate(record);
    if (invalid) return invalid.code === "not_enabled" ? { ok: true, enabled: false } : { ok: false, ...invalid };
    const [containers, state] = await Promise.all([listContainers(), readState()]);
    return { ok: true, ...describe(record, containers, state) };
  }

  function start(record) {
    return locked(async () => {
      const invalid = validate(record);
      if (invalid) return { ok: false, ...invalid };
      const tagging = record.containerName;
      const name = previewContainerName(tagging);
      const port = Number(record.preview.port);
      const expectedUrl = `https://${record.domain}${PREVIEW_PATH}`;

      const inspect = await docker(["inspect", "--type", "container", tagging]);
      let info = null;
      try { info = inspect.ok ? JSON.parse(inspect.stdout)[0] : null; } catch { info = null; }
      if (!info?.State?.Running) {
        return { ok: false, status: 409, code: "tagging_down", error: "Your tracking container is not running, so Preview cannot start." };
      }
      const env = parseEnv(info.Config?.Env);
      // The tagging container must already forward preview traffic here; otherwise
      // a preview server would run for nothing. Never print env (it holds secrets).
      if (env.PREVIEW_SERVER_URL !== expectedUrl || !env.CONTAINER_CONFIG) {
        return { ok: false, status: 409, code: "not_enabled", error: "Server Preview is not connected for this container yet. Ask Tagioo support to enable it." };
      }
      if (!/^sha256:[a-f0-9]{64}$/.test(info.Image || "")) {
        return { ok: false, status: 500, code: "image", error: "Could not determine the tracking container's image." };
      }

      const [containers, state] = await Promise.all([listContainers(), readState()]);
      const legacy = containers.find((c) => c.name === legacyPreviewContainerName(tagging));
      if (legacy?.running) {
        // Operator-managed pilot container: leave it alone, report it as running.
        return { ok: true, ...describe(record, containers, state) };
      }
      const own = containers.find((c) => c.name === name);
      const expiresAt = now() + cfg.sessionMinutes * 60 * 1000;
      if (own?.running && own.managed) {
        state[name] = { ...(state[name] || {}), expiresAt };
        await writeState(state);
        return { ok: true, extended: true, ...describe(record, containers, state) };
      }
      if (own && !own.managed) {
        return { ok: false, status: 409, code: "conflict", error: "A preview container with this name is managed outside the panel." };
      }

      const used = containers.filter((c) => c.running && isPreviewName(c.name)).length;
      let memAvailableMb = null;
      try { memAvailableMb = parseMemAvailableMb(await readMeminfo()); } catch { memAvailableMb = null; }
      const admission = previewAdmission({ runningPreviews: used, maxConcurrent: cfg.maxConcurrent, memAvailableMb, memoryMb: cfg.memoryMb, minFreeMb: cfg.minFreeMb });
      if (!admission.ok) return { ...admission, slots: { used, max: cfg.maxConcurrent } };

      if (own) await docker(["rm", "-f", name]); // stale exited managed container
      await mkdir(envDir, { recursive: true, mode: 0o700 });
      const envFile = join(envDir, `${name}.env`);
      await writeFile(envFile, `CONTAINER_CONFIG=${env.CONTAINER_CONFIG}\nRUN_AS_PREVIEW_SERVER=true\nPORT=8080\n`, { mode: 0o600 });

      const run = await docker([
        "run", "-d", "--name", name,
        "--restart", "no",
        "--memory", `${cfg.memoryMb}m`, "--memory-swap", `${cfg.memoryMb}m`, "--cpus", String(cfg.cpus),
        "--log-driver", "json-file", "--log-opt", "max-size=10m", "--log-opt", "max-file=2",
        "--label", `${MANAGED_LABEL}=panel`, "--label", `${FOR_LABEL}=${tagging}`,
        "--env-file", envFile,
        "-p", `127.0.0.1:${port}:8080`,
        info.Image
      ]);
      if (!run.ok) {
        await docker(["rm", "-f", name]);
        return { ok: false, status: 500, code: "start_failed", error: "Preview server failed to start. Try again, or contact support." };
      }
      state[name] = { expiresAt, startedAt: now(), for: tagging };
      await writeState(state);
      const healthy = await healthCheck(port);
      const after = await listContainers();
      return { ok: true, started: true, healthy, ...describe(record, after, state) };
    });
  }

  function stop(record) {
    return locked(async () => {
      const invalid = validate(record);
      if (invalid) return { ok: false, ...invalid };
      const name = previewContainerName(record.containerName);
      const [containers, state] = await Promise.all([listContainers(), readState()]);
      const own = containers.find((c) => c.name === name);
      if (!own) {
        const legacy = containers.find((c) => c.name === legacyPreviewContainerName(record.containerName));
        if (legacy?.running) return { ok: false, status: 409, code: "conflict", error: "This preview server is managed by Tagioo support and cannot be stopped here." };
      } else if (!own.managed) {
        return { ok: false, status: 409, code: "conflict", error: "A preview container with this name is managed outside the panel." };
      } else {
        await docker(["rm", "-f", name]);
      }
      delete state[name];
      await writeState(state);
      return { ok: true, ...describe(record, await listContainers(), state) };
    });
  }

  // Remove managed previews that expired, exited, lost their tagging container,
  // or have no session record (panel restarted mid-session and lost nothing:
  // state is on disk, so a missing entry means an orphan). Never touches
  // unlabelled containers.
  function reap() {
    return locked(async () => {
      const [containers, state] = await Promise.all([listContainers(), readState()]);
      const running = new Set(containers.filter((c) => c.running).map((c) => c.name));
      const removed = [];
      for (const c of containers.filter((item) => item.managed)) {
        const expiresAt = Number(state[c.name]?.expiresAt || 0);
        if (!c.running || !expiresAt || expiresAt <= now() || !running.has(c.forName)) {
          const result = await docker(["rm", "-f", c.name]);
          if (result.ok) removed.push(c.name);
          delete state[c.name];
        }
      }
      for (const key of Object.keys(state)) {
        if (!containers.some((c) => c.name === key && c.managed)) delete state[key];
      }
      await writeState(state);
      return removed;
    });
  }

  // Auto-start for a GTM Preview request that reached nginx while the preview
  // server was down. Same checks and limits as start() (which also extends a
  // running session), then waits until the container answers. Concurrent wakes
  // for one container share one attempt: the debugger fires several requests at
  // once. A refusal (busy, low memory, not enabled) is remembered for
  // wakeCooldownMs so a retrying debugger does not run Docker on every request.
  const wakes = new Map();
  function wake(record) {
    const key = String(record?.containerName || "");
    const current = wakes.get(key);
    if (current && (current.pending || current.until > now())) return current.promise;
    const entry = { pending: true, until: 0 };
    entry.promise = (async () => {
      try {
        const result = await start(record);
        if (!result.ok) return result;
        const healthy = typeof result.healthy === "boolean" ? result.healthy : Boolean(await healthCheck(Number(record.preview.port)));
        return { ...result, healthy };
      } catch (error) {
        return { ok: false, status: error.status || 500, code: "error", error: error.status ? error.message : "Preview could not start." };
      }
    })();
    wakes.set(key, entry);
    entry.promise.then((result) => {
      entry.pending = false;
      if (result.ok) {
        if (wakes.get(key) === entry) wakes.delete(key);
      } else {
        entry.until = now() + cfg.wakeCooldownMs;
      }
    });
    return entry.promise;
  }

  return { status, start, stop, reap, wake, settings: cfg };
}
