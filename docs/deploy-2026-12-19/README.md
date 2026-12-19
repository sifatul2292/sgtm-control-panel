# Panel deploy 2026-12-19 (not run yet)

Source: GitHub branch `fix/shopify-founding-emails` (8 commits on top of 931c57f, the commit the VPS code
was aligned to on 12-17). Scope: panel code only. No nginx, Docker or sGTM container changes.

## Run (Hostinger web console, root)
1. `cd /var/www/tagioo && git fetch origin fix/shopify-founding-emails && git show origin/fix/shopify-founding-emails:docs/deploy-2026-12-19/deploy-panel.sh > /root/deploy-panel.sh` (needs the scripts on GitHub: see "Getting the scripts there")
2. `bash /root/deploy-panel.sh preflight`   read-only snapshot
3. `bash /root/deploy-panel.sh dryrun`      builds the patch, applies it to a COPY, syntax check, 12 pure test files
4. Stop here if dryrun says the patch does not apply (VPS drift). Nothing was changed.
5. `bash /root/deploy-panel.sh apply`       backup, install staged files, commit on VPS, `pm2 restart`, verify
6. Rollback any time: `bash rollback-panel.sh` (restores the backed-up files, restarts the panel).

## Proved locally
- The patch (5,426 lines, 20 files) applies to a pristine 931c57f with no offsets or fuzz, and the result is
  byte-identical to the branch for every file.
- The 12 pure test files: 94/94 pass in that tree with a clean environment.
- Script syntax (`bash -n`). The script itself was NOT run end to end (no pm2/docker here).

## Not proved
- The VPS files drift from GitHub (server.js, index.html). `dryrun` is the real test; it aborts before any live change.
- The panel under real traffic after restart. `verify` checks login 200, no JS errors, containers and nginx identical.

## Behaviour after deploy (no env changes needed)
- Existing tenants: tracking and nginx vhosts unchanged. The Preview nginx fallback only appears in vhosts the
  panel generates after this (new containers, or an owner "regen nginx"). Existing Preview setups are untouched.
- Purchase recovery: legacy immediate behaviour stays for every tenant not in ORDER_RECOVERY_DEDUP_TENANTS.
- New Shopify stores get the founding $3 email; Free-cap grace and owner grants apply to Shopify-billed stores.
- Owner dashboard becomes the customer hub (Event Logs / Docker log tails removed from the owner build).
- Customer containers created from now get an auto-assigned preview port (PREVIEW_AUTO_ENABLE default on;
  set `PREVIEW_AUTO_ENABLE=false` in .env before restart to avoid that).

## Separate, optional steps (not in the script)
- Blog/sitemap/llms.txt: static files, copy from the branch when wanted.
- Watchdog: compare the installed copy (`crontab -l` shows its path) with `tagioo-watchdog.sh` on the branch,
  then replace it. The live one already probes `/`; the new one adds a two-probe check and restart cooldown.
- Shopify app banner (`feat/free-limit-banner`) only after this deploy: it reads `usage` from the new panel API.
