#!/bin/bash
# Roll the panel code back to the pre-deploy files. Run on the VPS as root.
set -u
APP=/var/www/tagioo; WORK=/root/tagioo-deploy-20261219
BK=${1:-$(cat $WORK/backup-path 2>/dev/null)}
[ -f "$BK/files.tgz" ] || { echo "no backup at '$BK' (pass the dir: bash rollback-panel.sh /var/backups/tagioo-panel-20261219-HHMMSS)"; exit 1; }
cd $APP
# new files the deploy added are not in the backup: remove them
for f in preview-sessions.js scripts/prepare-preview-pilot.mjs test/order-recovery-dedup.test.js test/preview-sessions.test.js test/preview-wake.test.js test/sgtm-preview-provisioning.test.js test/shared-log-attribution.test.js test/shopify-free-grace.test.js test/shopify-owner-grant.test.js; do
  tar -tzf "$BK/files.tgz" | grep -qx "$f" || rm -f "$f"
done
tar -C $APP -xzf "$BK/files.tgz" && node --check server.js || { echo "restore or syntax FAILED"; exit 1; }
git add -A db.js server.js shopify-billing.js public/app.js public/index.html public/styles.css test scripts preview-sessions.js 2>/dev/null
git commit -q -m "Roll back 2026-12-19 panel deploy (restored from $BK)" || true
pm2 restart sgtm-control-panel --update-env | tail -3
sleep 3
echo "login local: $(curl -so /dev/null -w '%{http_code}' http://127.0.0.1:3100/login)  public: $(curl -so /dev/null -w '%{http_code}' https://tagioo.com/login)"
pm2 logs sgtm-control-panel --lines 30 --nostream 2>&1 | grep -Ei 'TypeError|ReferenceError|SyntaxError|Unhandled' | head -3
echo "rolled back from $BK. sGTM containers and nginx were never touched."
