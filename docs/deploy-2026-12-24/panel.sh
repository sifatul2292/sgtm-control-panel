#!/bin/bash
# Tagioo panel deploy, 2026-12-24: skip Shopify orders that were never a browser sale.
# Run ON THE VPS as root:  bash panel.sh check | go | rollback
# Changes only server.js, public/app.js and the app.js version in public/index.html, then
# restarts the panel. Live server.js and app.js have code this branch lacks (Shopify retries,
# the "Sent from" column), so both get exact edits that must each match once. Never touches nginx, Docker, .env, data/, the blog or the sGTM containers.
set -u
APP=${APP:-/var/www/tagioo}
BRANCH=${BRANCH:-origin/fix/shopify-founding-emails}
BASE=f1e75ca            # last commit before this change
PM2_APP=sgtm-control-panel
WORK=${WORK:-/root/tagioo-deploy-20261224}
URL=${URL:-http://127.0.0.1:3100}
FILES="server.js public/app.js public/index.html"

die(){ echo "STOPPED: $*"; exit 1; }
cd "$APP" || die "no folder $APP"
mkdir -p "$WORK/stage/public" && chmod 700 "$WORK" || die "cannot write $WORK"

cat > "$WORK/edit.cjs" <<'JS'
const fs = require("fs"), [mine, live, file] = process.argv.slice(2);
const m = fs.readFileSync(mine, "utf8"); let s = fs.readFileSync(live, "utf8");
const cut = (from, to) => { const i = m.indexOf(from), j = m.indexOf(to, i); if (i < 0 || j < 0) throw Error("missing in new code: " + from); return m.slice(i, j); };
const once = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw Error(n + " matches for: " + a); s = s.replace(a, () => b); };
if (s.includes("orderRecoverySourceSkipReason")) throw Error("already applied");
if (file === "public/app.js") {
  const head = "function renderPurchaseInspector(data) {\n";
  once(head, cut("// Paid Shopify orders the server left out", head) + head);
  const badge = '  els.purchaseInspectorBadge.className = "badge";\n';
  once(badge, cut("  // Orders skipped on purpose are not", badge) + badge);
  once("rows.length >= realOrders) ?", "rows.length >= realOrders - skipped.count) ?");
  const empty = '<div class="empty-log">No purchase, registration or trial requests matched.</div>';
  once("els.purchaseInspector.innerHTML = '" + empty + "';", "els.purchaseInspector.innerHTML = `${skippedNote}" + empty + "`;");
  once("  els.purchaseInspector.innerHTML = `\n", "  els.purchaseInspector.innerHTML = `${skippedNote}\n");
  fs.writeFileSync(live, s);
  process.exit(0);
}
once('    source: String(body.source || "webhook"),\n', cut('    source: String(body.source || "webhook"),\n', "    // Customer identifiers"));
once("  const shouldForward =\n    (index === -1 || retryableShopify) &&\n", "  const forwardable =\n    (index === -1 || retryableShopify) &&\n");
once("    tracking.domain;\n  if (shouldForward && !retryableShopify) {\n",
  "    tracking.domain;\n" + cut("  // Decided here, not in runOrderRecovery", "  // With the event store available, recovery waits") + "  if (shouldForward && !retryableShopify) {\n");
once("function escapeRegExp(value) {\n", cut("// Shopify orders that never had a shopper", "function escapeRegExp(value) {\n") + "function escapeRegExp(value) {\n");
fs.writeFileSync(live, s);
JS

build(){
  [ "${NOFETCH:-}" ] || git fetch -q origin "${BRANCH#origin/}:refs/remotes/$BRANCH" || die "git fetch failed"
  git cat-file -e "$BASE^{commit}" 2>/dev/null || die "base commit $BASE is missing"
  cp package.json "$WORK/stage/package.json"   # node --check needs "type": "module"
  echo "deploying $(git log --oneline -1 "$BRANCH")"
  for f in server.js public/app.js; do
    git show "$BRANCH:$f" > "$WORK/new.tmp" || die "cannot read $f"
    cp "$f" "$WORK/stage/$f"
    node "$WORK/edit.cjs" "$WORK/new.tmp" "$WORK/stage/$f" "$f" || die "$f edits"
    node --check "$WORK/stage/$f" || die "syntax error in $f"
    # Exactly our lines must change, nothing else.
    want=$(git diff --numstat "$BASE" "$BRANCH" -- "$f" | cut -f1,2 | tr '\t' ' ')
    got=$(git diff --no-index --numstat "$f" "$WORK/stage/$f" | cut -f1,2 | tr '\t' ' ')
    echo "$f: +/- $got (expected $want)"
    [ "$want" = "$got" ] || die "$f changes differ from the reviewed ones"
  done
  node -e '
    const fs=require("fs"),[live,out]=process.argv.slice(1);const h=fs.readFileSync(live,"utf8"),re=/\/app\.js\?v=(\d+)/g,m=[...h.matchAll(re)];
    if(m.length!==1)throw Error("app.js version found "+m.length+" times");const v=Math.max(+m[0][1]+1,152);
    fs.writeFileSync(out,h.replace(re,"/app.js?v="+v));console.log("app.js version "+m[0][1]+" -> "+v)' public/index.html "$WORK/stage/public/index.html" || die "index.html"
  # vm-only tests: they never start the server or read .env.
  git show "$BRANCH:test/order-recovery-source.test.js" > "$WORK/stage/source.test.js"
  git show "$BRANCH:test/purchase-inspector.test.js" > "$WORK/stage/inspector.test.js"
  SERVER_JS="$WORK/stage/server.js" APP_JS="$WORK/stage/public/app.js" node --test "$WORK/stage/source.test.js" "$WORK/stage/inspector.test.js" > "$WORK/test.log" 2>&1; rc=$?
  grep -E "(tests|pass|fail) [0-9]+$" "$WORK/test.log"; [ $rc = 0 ] || die "decision tests failed, see $WORK/test.log"
  echo "CHECK OK, nothing live changed"
}
restart(){ pm2 restart "$PM2_APP" --update-env > "$WORK/pm2.log" 2>&1; }
verify(){ for i in $(seq 1 25); do sleep 1; [ "$(curl -s -m 5 -o /dev/null -w '%{http_code}' "$URL/login")" = 200 ] && sleep 3 && [ "$(curl -s -m 5 -o /dev/null -w '%{http_code}' "$URL/login")" = 200 ] && return 0; done; return 1; }
restore(){ for f in $FILES; do cp "$1/$f" "$f" || die "restore of $f failed, backup is in $1"; done; }
containers(){ docker ps -q --filter name=sgtm- | wc -l | tr -d ' '; }

case "${1:-check}" in
  check) build;;
  go) build
    B=/var/backups/tagioo-panel-$(date -u +%Y%m%dT%H%M%SZ); mkdir -p "$B/public" && chmod 700 "$B" || die "backup folder"
    for f in $FILES; do cp -p "$f" "$B/$f" || die "backup of $f failed"; done
    echo "$B" > "$WORK/last-backup"; before=$(containers)
    for f in $FILES; do cat "$WORK/stage/$f" > "$f" || { restore "$B"; die "copy failed, backup restored"; }; done
    if restart && verify; then echo "DEPLOY DONE, backup $B, sGTM containers $before -> $(containers)"
    else restore "$B"; restart; die "panel did not answer, old version restored"; fi;;
  rollback) B=$(cat "$WORK/last-backup") || die "no backup"; restore "$B"; restart && verify && echo "ROLLED BACK to $B";;
  *) die "use check, go or rollback";;
esac
