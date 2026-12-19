# Server GTM Preview: start automatically when Preview is clicked in GTM

Status (December 18, 2026): code ready on the working tree, **not deployed**. Panel
code is safe to deploy; the nginx part needs the owner's go-ahead per tenant.

## The problem

Clicking **Preview** on a server container in Google Tag Manager shows
`502 Bad Gateway` (nginx/1.24.0 Ubuntu) until someone presses **Start Server
Preview** in Tagioo (Container Settings → Server Preview).

## Why it happens (current flow)

1. GTM opens `https://<tracking domain>/gtm/debug?id=GTM-…&gtm_auth=…&gtm_preview=env-…`.
2. nginx `location /` sends it to the tagging container (`sgtm-<name>`).
3. The tagging container proxies Preview traffic to its `PREVIEW_SERVER_URL`,
   `https://<tracking domain>/__tagioo_preview` (Google: "the tagging server
   proxies preview requests to the preview server").
4. That request comes back to the same nginx: `location ^~ /__tagioo_preview/`
   → `proxy_pass http://127.0.0.1:<preview port>/` (18202 for Amolbooks).
5. The preview container (`tagioo-pv-<name>`, `RUN_AS_PREVIEW_SERVER=true`) is
   **on-demand**: it runs only after Start in the dashboard, for 60 minutes, and
   the reaper removes it after that. When it is not running, nothing listens on
   the port, nginx gets "connection refused" and generates its own **502 Bad
   Gateway** page. The tagging container passes that page back to the browser.
6. The dashboard toggle (`POST /api/preview/:id/start` → `previewManager.start`)
   runs `docker run tagioo-pv-<name>` on that port, so the same Preview click then
   works until the session expires.

Normal collection is not affected: only the preview route fails.

## The fix: nginx falls back to the panel, the panel starts Preview

```
GTM Preview → tagging → nginx /__tagioo_preview/ → 127.0.0.1:<port>  (refused)
                                     │  nginx's own 502
                                     ▼  error_page 502 = @tagioo_preview_wake
                        panel /__tagioo/preview-wake/<requestId>
                          1. token check (per container, only in that vhost)
                          2. is it GTM Preview traffic? (/gtm/*, preview header,
                             gtm_auth/gtm_debug/gtm_preview query or cookie;
                             a different GTM-ID in ?id= is refused)
                          3. previewManager.wake(): same start() as the button
                             (slot cap, RAM guard, tagging must be running and
                             wired), concurrent requests share one start,
                             refusals cached 15 s
                          4. waits for /healthy, then answers THIS request
                             from the new container (GTM debugger opens)
                          - still booting → "Starting Server Preview…" page
                            that reloads itself after 3 s
```

After that, nginx reaches the container directly again; the panel only sees
requests while the container is down. **Idle shutdown is unchanged:** the session
lasts `PREVIEW_SESSION_MINUTES` (60) from the last start/wake, the reaper removes
it, and the next Preview click starts it again.

Only nginx-generated 502s go to the panel (no `proxy_intercept_errors`), so
responses the preview server itself sends pass through untouched. The collection
route `location /` is not changed.

### Code (all in this repo)

- `preview-sessions.js`: `previewWakeToken` / `verifyPreviewWakeToken`,
  `previewWakeTarget` (the gate), `previewWakePage`, `proxyToPreview`, and
  `manager.wake(record)`.
- `server.js`:
  - `handlePreviewWake` + route `/__tagioo/preview-wake/<requestId>` (first in the
    request handler, before auth; 404 without the right token).
  - `previewWakeNginx(request)` + `buildPreviewLocation(port, wake)`: generated
    vhosts of local-worker containers with a preview port now carry the fallback.
    Remote workers never get it (their nginx cannot reach this panel's loopback).
  - Owner-only `GET /api/provisioning/requests/<id>/preview-wake`: the exact lines
    for one container (with its token) for a hand edit, plus `live` = whether the
    live vhost already has them. Changes nothing.
  - `GET /api/preview/<id>` now returns `autoStart` (true only when the live vhost
    has this container's wake location).
- `public/app.js` (v147): with `autoStart`, the Server Preview card says it
  starts by itself when Preview is clicked in GTM. The Start button stays.
- Settings: `PREVIEW_WAKE=off` disables the fallback in new vhosts and the route;
  `PREVIEW_WAKE_UPSTREAM` (default `http://127.0.0.1:<PORT>`);
  `PREVIEW_WAKE_SECRET` (default `AUTH_SECRET`; rotating `AUTH_SECRET` without
  pinning this breaks wake in existing vhosts until they are updated).
- Tests: `test/preview-wake.test.js`, wake cases in
  `test/preview-sessions.test.js`, nginx cases in
  `test/sgtm-preview-provisioning.test.js`.

## Proposed nginx change (per tenant, owner go-ahead needed)

Inside the HTTPS server block of the tenant vhost
(`/etc/nginx/sites-available/<domain>`), two additions. Get the exact text, with
the container's token, from
`https://tagioo.com/api/provisioning/requests/<requestId>/preview-wake` (owner
login) — never type the token into chat.

1. Last line inside the existing `location ^~ /__tagioo_preview/ { … }`:

   ```nginx
           # Preview container stopped: the panel starts it and answers this request.
           error_page 502 = @tagioo_preview_wake;
   ```

2. Right after that location, in the same server block:

   ```nginx
       location @tagioo_preview_wake {
           rewrite ^ /__tagioo/preview-wake/<requestId> break;
           proxy_pass http://127.0.0.1:3100;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_set_header X-Tagioo-Preview-Uri $request_uri;
           proxy_set_header X-Tagioo-Preview-Key <token from the endpoint>;
           proxy_read_timeout 60s;
           proxy_send_timeout 60s;
           proxy_buffering off;
           access_log off;
       }
   ```

New containers get this automatically at first launch, and a regen-nginx of a
preview-enabled container writes it too (regen rewrites the whole vhost and
reruns certbot, so prefer the scoped hand edit for live tenants).

## Rollout plan (each step on the owner's OK)

1. **Deploy panel code** (safe layer): `preview-sessions.js`, `server.js`,
   `public/app.js`, `public/index.html` (keep `?v=` above the VPS number). No
   nginx, Docker or tracking change. The wake route stays idle until a vhost calls
   it. Check: `npm run check`, the three preview test files, pm2 online, login 200.
2. **Test store first** (`track-demo.tagioo.com`, preview port 18201): Stop its
   preview in the dashboard. Back up the vhost, add the two pieces, `nginx -t`,
   graceful reload. Then:
   - `curl -s -o /dev/null -w '%{http_code}' https://track-demo.tagioo.com/__tagioo_preview/healthy`
     → 502 from the panel ("not running"), and **no** container started (gate).
   - Click Preview in GTM-TZHVBPH9 → debugger opens after a few seconds (or the
     "Starting…" page reloads into it). pm2 log shows
     `[preview] auto-started sgtm-test-app-dec-6`.
   - `/g/collect` on the tagging route still 200; other containers unchanged.
   - Wait for expiry (or Stop), click Preview again → starts again.
3. **Amolbooks** (`sgtm-amolbooks`, port 18202): same edit and checks.
4. Leave the remaining preview-enabled tenants for regen or the same hand edit.

Rollback: restore the vhost backup, `nginx -t`, reload. Panel code can stay (the
route is unused without the vhost lines), or set `PREVIEW_WAKE=off`.

## Not verified yet

- nginx itself was not run locally (not installed), so the `error_page` →
  named-location behaviour is proven by nginx docs and generated-text tests only.
  Step 2 on the test store is the real test.
- How long the tagging container waits for the preview server is not documented
  by Google. If it gives up before the container is healthy (~3 s on the test
  store), the first click shows an error and a reload works.
- Sessions still end after 60 minutes even while the debugger is in use; the next
  request restarts the container but the debugger loses earlier hits. Extending on
  activity would need an activity signal from nginx (e.g. `mirror` to a panel
  touch endpoint); not built.

## Security notes

- The wake route answers 404 without the per-container token, which exists only
  in that container's vhost (root-owned nginx file). Visitors on the panel's own
  host cannot start previews.
- On the tenant domain, only GTM Preview–shaped requests start a container, and
  the existing limits apply (`PREVIEW_MAX_CONCURRENT` 3, RAM guard, 60 minutes).
  Someone who knows a tenant's domain and GTM ID could still start that tenant's
  preview, which costs at most one slot for an hour and never touches collection.
- The token header is stripped before the request reaches the preview server.
