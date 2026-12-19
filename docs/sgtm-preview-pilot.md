# Server GTM Preview: one-tenant pilot

Status: live pilot enabled only for `alukohv-happy` on October 16, 2026.
Tracking domain: `happy.alurkohv.com`; server GTM: `GTM-MP3KJB4L`.
No default provisioning, billing, dashboard, ingestion or customer routing changes.

Google's [manual setup guide](https://developers.google.com/tag-platform/tag-manager/server-side/manual-setup-guide)
requires a separate preview server with the same container configuration, a single
preview instance, an HTTPS preview URL and proxy timeouts longer than 20 seconds.
The tagging server forwards preview requests to `PREVIEW_SERVER_URL`.

## Why Preview fails on other tenants (diagnosis, December 7, 2026)

GTM server Preview needs three things. Panel provisioning supplies none of them:

1. **No preview server.** `provisioningPlan()` in `server.js` generates one Compose
   service per tenant, with `RUN_AS_PREVIEW_SERVER=false`. No container ever runs
   with `RUN_AS_PREVIEW_SERVER=true`.
2. **No `PREVIEW_SERVER_URL`.** The `.env` gets that line only when
   `request.previewUrl` is set. Customer-created containers hardcode
   `previewUrl: ""`, so the tagging container has nowhere to forward preview
   traffic and answers the GTM debugger with HTTP 400.
3. **No HTTPS route to a preview server.** The generated vhost has `location /`
   (tagging) and, with Power-Ups, `/tagioo-loader/`. `location /` already
   forwards `/gtm/debug` and the `x-gtm-server-preview` header to the tagging
   container, and nginx's default 60s read timeout exceeds GTM's 20s need. So the
   main route is fine. What is missing is a route to a preview server, which must
   be HTTPS (Google rejected an `http://` `PREVIEW_SERVER_URL` in the pilot).

Also customer-side: GTM > Admin > Container Settings > **Server container URL**
must be the tracking domain. The pilot tenant had it empty.

Pilot fragility: `regenNginxForContainer()` (Power-Ups "regen nginx", bulk or per
container) rewrites every live vhost from `buildNginxConfig()`, and prepare/launch
rewrite `.env`/Compose from the template. Before this change both silently dropped
the pilot's `/__tagioo_preview/` location and `PREVIEW_SERVER_URL`.

## Panel support (record-only, December 7, 2026)

A provisioning record can now carry `preview.port`, the loopback port of that
container's separate preview server:

- `buildNginxConfig()` adds the same `/__tagioo_preview/` location as the pilot
  snippet when the port is set. Vhosts without it are byte-identical to before.
- `provisioningPlan()` writes `PREVIEW_SERVER_URL=https://<domain>/__tagioo_preview`
  into `.env` when the port is set (else the manual `previewUrl`, now https-only).
- Owner-only `POST /api/provisioning/requests/:id/preview` with `{"port": 18200}`
  records it; `{"port": null}` clears it. The port must be outside the tagging
  range and unused by any other record on the same worker. **It changes no nginx
  file, `.env` or container.** Nginx follows on the next regen-nginx; the env
  follows on the next prepare/launch.

## On-demand preview containers (December 7, 2026)

Running one preview server per tenant all day wastes RAM, so the panel now starts
it only when asked (`preview-sessions.js`, routes in `server.js`):

- Customer (own container) or owner: `GET /api/preview/:requestId` (status),
  `POST /api/preview/:requestId/start` (start, or extend if running),
  `POST /api/preview/:requestId/stop`. Customer UI: "Server Preview" block in the
  container's Container Settings card, shown only when preview is enabled.
- Start requires: `preview.port` recorded, the tagging container running, and its
  `PREVIEW_SERVER_URL` already equal to `https://<domain>/__tagioo_preview`. It
  never touches the tagging container, nginx or `.env`.
- The preview container is `tagioo-pv-<name>` (no `sgtm-` → the watchdog ignores
  it), same image ID as tagging, `--restart no`, 256MB / 0.5 CPU, loopback port
  only, labelled `tagioo.preview.managed=panel`. Its env file (`CONTAINER_CONFIG`)
  is written 0600 under `DATA_DIR/preview/`.
- Limits per worker: at most `PREVIEW_MAX_CONCURRENT` (default 3) running preview
  containers, counting the operator pilot too; refused with "busy" (429) beyond
  that. Refused with "low_memory" (503) if `/proc/meminfo` MemAvailable is below
  `PREVIEW_MEMORY_MB` + `PREVIEW_MIN_FREE_MB` (defaults 256 + 768).
- Sessions last `PREVIEW_SESSION_MINUTES` (default 60); Start again extends. A
  reaper every minute removes panel-labelled previews that expired, exited, lost
  their tagging container or have no session in `DATA_DIR/preview-sessions.json`.
  It never touches unlabelled containers, so the Oct 2026 pilot
  (`tagioo-preview-sgtm-alukohv-happy`) is reported as running and left alone.
- Local worker only (remote workers answer 409).

**New containers (December 7, 2026):** containers created on the local worker
get `preview.port` automatically at creation (first free port from
`PREVIEW_PORT_START`=18210 to `PREVIEW_PORT_END`=18999, skipping every tagging
and preview port on the worker). Their first launch already writes the
`/__tagioo_preview/` route and `PREVIEW_SERVER_URL`, so the customer's Start
button works with no later tracking restart. Customers still set "Server
container URL" in GTM. Turn off with `PREVIEW_AUTO_ENABLE=false`. Existing
containers are unchanged.

**Auto-start (December 18, 2026, not deployed):** with the wake fallback in the
vhost, clicking Preview in GTM starts the preview container by itself (nginx
sends the stopped preview's 502 to the panel). See docs/sgtm-preview-autostart.md.

One-time enablement per EXISTING tenant stays operator work (it recreates the tagging
container): record the port, regen nginx for that tenant, set
`PREVIEW_SERVER_URL` on the tagging container. No need to start a preview
container yourself after that; the customer's Start button does it.

## Scope and preflight

Start with a disposable test tenant chosen by the owner. Never repurpose a live
tagging container into preview mode. All other tenants retain their current setup.
This pilot is operator-managed; automatic provisioning/lifecycle integration is
deliberately deferred until this deployment is proven.

On the selected tenant's worker:

1. Confirm panel tenant/domain, nginx HTTPS upstream/port and Docker name all refer
   to the same container. Inspect the existing vhost, Compose file, env file and
   running Docker settings privately; never paste config values into chat.
2. Record selected and neighboring tenant health, ordinary request/error rates,
   image IDs, container IDs/start times and worker RAM/CPU. Check actual `/healthy`
   on the tagging upstream as well as HTTPS routing; a proxy-only health response
   does not prove the upstream is healthy.
3. Back up this tenant's original Compose/env files, resolved Compose config,
   Docker inspect and active vhost into a fresh root-only directory. These contain
   secrets. Keep them outside the repository. Verify backups can be read privately.
4. Compare resolved Compose against runtime settings. Stop if they differ in
   configuration, resource limits, ports, mounts, networking or environment. A
   Compose recreation can otherwise discard live configuration drift. Do not
   change image versions as part of preview enablement.
5. Check a dedicated preview host port is unused with `ss -ltnp` and `docker ps -a`,
   and outside the panel allocation range (including stopped/reserved containers).
   Check worker capacity for the initial 256MB / 0.5 CPU preview limit. Measure
   actual use before deciding production sizing.
6. Confirm Docker Compose v2 supports `--pull never`; the preparation tool refuses
   containers without Compose labels or with multiple source Compose files.

## Prepare only

Copy the reviewed script to the worker without deploying/restarting the panel.
Example placeholders (replace with the selected test tenant):

```sh
node scripts/prepare-preview-pilot.mjs sgtm-test track.example.com 18200 /var/lib/tagioo/preview-test
```

The script performs one read-only Docker inspect and creates a **new** private
directory (0700) with files (0600). It does not execute its generated instructions.
Use a root-owned parent directory. It refuses existing preview configuration,
wrong/stopped containers, wildcard targets and reused output directories. It
cannot verify domain ownership, other port reservations or Compose drift itself;
the preflight above is required. Incomplete output after a write error must not be
used; prepare again into another new directory.

Generated files:

- `preview.env`: private GTM configuration; do not publish, commit or display it.
- `preview.compose.json`: one separate Compose project with loopback-only port,
  bounded log size, explicit resource limits and the currently running image ID.
- `preview-location.conf`: one reserved path location for this tenant's existing
  HTTPS server block. Its trailing-slash upstream strips the reserved path prefix.
- `tagging.preview.json`: override for exactly the existing tagging service,
  adding its HTTPS preview URL and pinning the existing image.
- `tagging.rollback.json`: same service/image, restoring the original empty or
  absent preview environment variable.
- `OPERATIONS.md`: commands scoped to the selected service/project, with rollback.

JSON is accepted as a Compose file. Validate with `docker compose ... config
--quiet`; do not print full resolved environments to chat or shared logs.

## Apply in stages

1. Start **only** the preview project. Verify its loopback `/healthy` returns 200,
   Docker health settles, and there are no OOM/restart loops. Check worker impact.
2. Add the reviewed snippet only inside this domain's existing HTTPS vhost. Keep
   its certificates, loader, power-ups and main collection location intact. Check
   that the reserved path was unused and that neither CDN/WAF caching nor a short
   timeout interferes. Check main proxy read/send timeouts also exceed 20 seconds.
3. Run `nginx -t` **before** graceful reload. On failure restore the vhost backup
   before any reload. Verify main HTTPS health and preview-path health externally
   and from the worker, using normal TLS verification. Recheck other tenants.
4. Only after these checks, apply the generated tagging override using its
   original Compose project and source file, `--no-deps --pull never`, and the
   **single selected service**. Brief collection interruption is possible during
   recreation. Do not use global `up`, `down`, `--remove-orphans` or Docker/worker
   restarts. Keep the original working directory and Compose interpolation env.
5. Check selected tagging health and normal traffic immediately. Roll back if
   collection errors increase, preview fails, or worker resources become strained.

## Acceptance and rollback proof

- Open GTM Preview using the selected server container's existing tracking URL;
  it must load the debugger instead of HTTP 400.
- Use a harmless test event in the disposable tenant. Verify incoming request,
  client claim, event data and expected tag behavior. Do not send fake purchases
  into real GA4/Meta destinations or publish GTM workspace changes.
- From a clean browser with no preview session/header, verify normal published
  collection still works and destination test evidence is consistent with baseline.
- Stop only the preview project and verify ordinary collection still works; then
  start it and verify a fresh preview session recovers. This failure test must use
  the disposable tenant, not a paying customer's live traffic.
- Exercise tagging rollback, verify ordinary tracking, then reapply and retest.
- Check neighboring tenant container IDs/start times, health and error rates are
  unchanged. Observe resources and errors during active preview before extending
  the pilot. Health 200 alone is not end-to-end delivery proof.

To roll back, use generated tagging rollback first and confirm collection. Restore
the selected vhost backup, `nginx -t`, gracefully reload, then take down **only**
the preview project. Retain private backups until verification finishes.

## Pilot operating limits

The panel does not yet own this preview service. Freeze panel reprovisioning,
power-up regeneration, configuration changes and deletion for the pilot tenant;
those operations can discard the override/path. Stop/delete the preview project
manually when the tenant is stopped/deleted or the pilot ends. Correction
(December 7, 2026): Docker's `--filter name=sgtm-` is a substring match, so the
watchdog DOES match `tagioo-preview-sgtm-…`. It probes it on its loopback port
and restarts it if it exits with a restart policy other than `no`. Remove it with
`docker compose … down` (not `docker stop`) when it should stay off.
Docker's restart policy handles process crashes; monitor health/OOM separately.

After a successful pilot, a separate change must integrate preview resource/port
allocation, capacity accounting, secure routes, start/stop/delete, config changes,
monitoring and rollback into provisioning. Do not enable other tenants yet.

## Deployment record — October 16, 2026

Worker: `srv1736566` (`147.79.67.213`). Owner selected this existing tenant;
first exercised the new behavior using a separate disposable tagging clone.

- Original tagging service/project: `sgtm-alukohv-happy` / `alukohv-happy`,
  loopback 8203; original 320MB / 0.25 CPU limits retained. Running image pinned;
  no pull or version upgrade. Connected at 09:03:33 UTC (15:03:33 Asia/Dhaka).
- Separate preview project/container: `tagioo-preview-sgtm-alukohv-happy`,
  loopback 18200, 256MB / 0.5 CPU. Same GTM configuration as tagging.
- Root-only worker backup and operating files:
  `/var/backups/tagioo-preview-alukohv-happy-20261016/`; generated overrides and
  `OPERATIONS.md` live in its `pilot/` directory. Original Compose/env files remain
  unchanged at `/var/www/tagioo/data/provisioning/alukohv-happy/`.
- Added only the reserved preview location to
  `/etc/nginx/sites-available/happy.alurkohv.com`; syntax checked before graceful
  reload. Existing certificates, loader, power-ups and collection location retained.
- Saved `https://happy.alurkohv.com` as the Server container URL in GTM container
  settings, which previously had no URL. No tags edited or workspace published.
- Disposable clone first rejected an HTTP preview URL (Google requires HTTPS).
  Corrected to the actual HTTPS route; clone health and real generated debug URL
  returned 200. Stopping preview left clone health 200 and ordinary unclaimed
  request behavior unchanged; preview restarted successfully.
- Live GTM Preview now loads the debugger. A GET to
  `/__tagioo_preview_probe` with its session header appeared in Request view:
  status 400, client None, outgoing requests None. This is an intentionally
  unclaimed request; no fake conversion or destination event was sent.
- Selected main and preview HTTPS health, Amolbooks health and Ovoniia health
  returned 200. No OOM/restart loop observed. Health/debugger proof does not verify
  GA4/Meta destination delivery; that remains outside this pilot's test evidence.

Do not use panel reprovisioning/configuration/power-up regeneration/deletion for
this tenant until lifecycle integration is implemented or this pilot is rolled
back. Normal process restarts retain the existing Docker configuration; Compose
recreation from the base file alone can remove its preview URL. No other tenant
is enabled. No platform-wide automatic rollout is included.

Final checks at 09:05 UTC: all 15 other pre-existing containers retained their IDs
and start times and remained running. One real `/g/collect` request since connection
returned 200; this is ingress evidence only. Main used about 37MiB and preview
15MiB at the sampled idle instant; these are not load capacity measurements.
Disposable tagging clone and standalone test Nginx were stopped; live preview
remains running. Private `pilot/verification.json` records the check results.
