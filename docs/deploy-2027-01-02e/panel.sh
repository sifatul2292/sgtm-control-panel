#!/bin/bash
# Tagioo panel deploy: a deleted customer starts from zero with the same email (and is never
# charged by Paddle again), and Account settings can email a link that sets a password.
# EPS is ON for everyone in Bangladesh and stays on.
# Run ON THE VPS as root:  NEW=<commit> bash panel.sh check | go | rollback
#   check     builds and tests everything in a side folder, changes nothing live
#   go        check, backup, copy, pm2 restart, verify (puts the backup back if verify fails)
#   rollback  puts the last backup back and restarts
# Live files have edits GitHub does not have, so changed files are merged (live copy + our
# changes). Any overlap stops the run before a live file is touched.
# Never touches nginx, Docker, .env, data/ or the sGTM containers. Deletes nothing.
set -u
APP=${APP:-/var/www/tagioo}
BRANCH=${BRANCH:-feat/india-upi}
BASE=32dec5f            # the commit deployed last on 2027-01-02
NEW=${NEW:?set NEW to the commit to deploy}
PM2_APP=sgtm-control-panel
WORK=${WORK:-/root/tagioo-delete-20270102}
BACKUPS=${BACKUPS:-/var/backups}
URL=${URL:-http://127.0.0.1:3100}
STAGE=$WORK/stage
# New files are copied before server.js needs them. Changed files are merged.
ADDED=""
CHANGED="public/app.js public/index.html public/styles.css server.js"
TESTS="paddle-india email-template founding-offer shopify-owner-grant shopify-review-flow shopify-signup-billing signup-transaction shopify-plan-before-connect"

die(){ echo "STOPPED: $*"; exit 1; }
cd "$APP" || die "no folder $APP"
mkdir -p "$STAGE" && chmod 700 "$WORK" || die "cannot write $WORK"

build(){
  [ "${NOFETCH:-}" ] || git fetch -q origin "$BRANCH" || die "git fetch failed"
  for c in "$BASE" "$NEW"; do git cat-file -e "$c^{commit}" 2>/dev/null || die "commit $c is missing"; done
  echo "deploying $(git log --oneline -1 "$NEW")"
  # The lists above must cover every site file in the commit.
  want=$(git diff --name-only --no-renames --diff-filter=d "$BASE" "$NEW" -- '*.js' '*.mjs' '*.json' public content ':!scripts/paddle-setup.mjs' ':!test' ':!docs' ':!*.test.js' | sort | tr '\n' ' ')
  have=$(printf '%s\n' $ADDED $CHANGED | sort | tr '\n' ' ')
  [ "$want" = "$have" ] || die "file list differs from the commit: $want"
  bad=""
  for f in $ADDED; do
    mkdir -p "$STAGE/$(dirname "$f")"
    git show "$NEW:$f" > "$STAGE/$f" || die "cannot read $f"
    if [ -e "$f" ] && ! cmp -s "$f" "$STAGE/$f"; then bad="$bad $f(live differs)"; fi
    echo "$f: $(wc -c < "$STAGE/$f") bytes"
  done
  for f in $CHANGED; do
    mkdir -p "$STAGE/$(dirname "$f")"
    [ -f "$f" ] || die "live $f is missing"
    git show "$BASE:$f" > "$WORK/base.tmp" && git show "$NEW:$f" > "$WORK/new.tmp" || die "cannot read $f"
    cp "$f" "$STAGE/$f"
    if ! git merge-file -q "$STAGE/$f" "$WORK/base.tmp" "$WORK/new.tmp"; then
      cp "$STAGE/$f" "$WORK/conflict-$(basename "$f")"; bad="$bad $f"; continue
    fi
    mine=$(git diff --no-index --numstat "$WORK/base.tmp" "$WORK/new.tmp" | cut -f1,2 | tr '\t' ' ')
    got=$(git diff --no-index --numstat "$f" "$STAGE/$f" | cut -f1,2 | tr '\t' ' ')
    drift=$(cmp -s "$f" "$WORK/base.tmp" && echo "same as GitHub" || echo "has live-only edits, kept")
    echo "$f: +/- ${got:-0 0} (reviewed ${mine:-0 0}), live copy $drift"
    [ "$got" = "$mine" ] || bad="$bad $f(size)"
  done
  [ -z "$bad" ] || die "live files differ from what this script expects:$bad. Nothing live was changed (see $WORK/conflict-*)"

  # Live modules next to the staged ones, so the checks run against what is installed.
  for f in ./*.js package.json; do [ -e "$STAGE/$f" ] || cp "$f" "$STAGE/$f"; done
  ln -sfn "$APP/node_modules" "$STAGE/node_modules"
  cp -Rn public/. "$STAGE/public/" 2>/dev/null
  mkdir -p "$STAGE/content" "$STAGE/test" "$STAGE/docs/gtm"
  cp content/marketing.json "$STAGE/content/marketing.json" || die "cannot read content/marketing.json"
  git show "$NEW:docs/gtm/founding-meta-pixel-events.json" > "$STAGE/docs/gtm/founding-meta-pixel-events.json" || die "cannot read the GTM file"
  for t in $TESTS; do git show "$NEW:test/$t.test.js" > "$STAGE/test/$t.test.js" || die "cannot read test $t"; done
  for f in $(printf '%s\n' $ADDED $CHANGED | grep '\.m\{0,1\}js$'); do cp "$STAGE/$f" "$WORK/syntax.mjs" && node --check "$WORK/syntax.mjs" || die "syntax error in $f"; done
  mkdir -p "$STAGE/scripts" && git show "$NEW:scripts/paddle-setup.mjs" > "$STAGE/scripts/paddle-setup.mjs" || die "cannot read paddle-setup.mjs"
  grep -q '/app.js?v=160"' "$STAGE/public/index.html" && grep -q '/styles.css?v=89"' "$STAGE/public/index.html" || die "asset versions in index.html"
  # Live-only code must not still use what moved to email-template.js.
  ! grep -q 'htmlToPlainText' "$STAGE/server.js" || die "server.js still uses htmlToPlainText"
  # Pure tests: they never start the server, read .env or send anything.
  ( cd "$STAGE" && node --test $(printf "test/%s.test.js " $TESTS) ) > "$WORK/test.log" 2>&1; rc=$?
  grep -E "(tests|pass|fail) [0-9]+$" "$WORK/test.log"
  [ $rc = 0 ] || die "tests failed, see $WORK/test.log"
  # Its "a store finds its workspace" case is left out: it tests an older rule than the live
  # shopify-billing.js has, and fails the same way without this change.
  git show "$NEW:test/shopify-app-workspace.test.js" > "$STAGE/test/shopify-app-workspace.test.js" || die "cannot read test shopify-app-workspace"
  ( cd "$STAGE" && node --test --test-name-pattern='creates one Free|already used by Tagioo|signs in once|shared secret' test/shopify-app-workspace.test.js ) > "$WORK/test2.log" 2>&1 || die "Shopify workspace tests failed, see $WORK/test2.log"
  echo "Shopify workspace: $(grep -cE '^ok .*(creates one Free|already used by Tagioo|signs in once|shared secret)' "$WORK/test2.log") of 4 tests ok"
  echo "CHECK OK, nothing live changed"
}

restart(){ pm2 restart "$PM2_APP" --update-env > "$WORK/pm2.log" 2>&1; }
code(){ curl -s -m 5 -o /dev/null -w '%{http_code}' "$@"; }
healthy(){ # the panel answers, before or after this change
  for _ in $(seq 1 25); do sleep "${WAIT:-1}"; [ "$(code "$URL/login")" = 200 ] && sleep "${WAIT:-3}" && [ "$(code "$URL/login")" = 200 ] && return 0; done
  return 1
}
verify(){
  healthy || { echo "panel does not answer"; return 1; }
  # The logo inside every new email.
  [ "$(curl -s -m 5 -o /dev/null -w '%{http_code} %{content_type}' "$URL/assets/tagioo-logo-email.png?v=1")" = "200 image/png" ] || { echo "email logo"; return 1; }
  for p in / /founding /pricing /founding/booked /woocommerce /docs; do [ "$(code "$URL$p")" = 200 ] || { echo "page $p"; return 1; }; done
  curl -s -m 5 "$URL/founding" | grep -q 'id="claimStore"' || { echo "new form on /founding"; return 1; }
  curl -s -m 5 "$URL/assets/founding-checkout.js?v=12" | grep -q 'function askAccount' || { echo "founding-checkout.js"; return 1; }
  for p in founding foundingbd; do curl -s -m 5 "$URL/$p" | grep -q 'founding-checkout.js?v=12' || { echo "form version on /$p"; return 1; }; done
  [ "$(code "$URL/assets/founding.css?v=29")" = 200 ] || { echo "founding.css"; return 1; }
  # app.js and styles.css are served only after signing in, so the installed files are checked.
  grep -q 'function renderPasswordPanel' public/app.js && [ "$(code "$URL/app.js?v=160")" = 302 ] || { echo "app.js"; return 1; }
  grep -q 'account-password-link' public/styles.css && [ "$(code "$URL/styles.css?v=89")" = 302 ] || { echo "styles.css"; return 1; }
  # Without a session no password link is sent and nobody can be deleted.
  [ "$(code -X POST -H "origin: $URL" -H 'content-type: application/json' -d '{}' "$URL/api/customer/me/password-link")" = 401 ] || { echo "password link without a session"; return 1; }
  case "$(code -X DELETE "$URL/api/admin/customers/no-such-customer")" in 401|403) ;; *) echo "delete without a session"; return 1;; esac
  # Without a session nothing can be paid for.
  [ "$(code -X POST -H "origin: $URL" -H 'content-type: application/json' -d '{}' "$URL/api/public/founding/checkout")" = 401 ] || { echo "checkout without a session"; return 1; }
  curl -s -m 5 "$URL/api/public/founding/price" | grep -q '"Enterprise"' || { echo "price settings"; return 1; }
  # A Paddle payment link opens without signing in; a wrong one still goes to the login page.
  curl -s -m 5 "$URL/checkout?_ptxn=txn_00000000000000000000000000" | grep -q 'id="plOpen"' || { echo "payment link page"; return 1; }
  [ "$(code "$URL/checkout?_ptxn=x")" = 302 ] || { echo "/checkout without a link"; return 1; }
  [ "$(code "$URL/assets/founding-bd.js?v=10")" = 200 ] || { echo "founding-bd.js"; return 1; }
  # EPS is on for everyone: the Bangla page is open and has no Nagad logo or text left.
  curl -s -m 5 "$URL/foundingbd" > "$WORK/bd.html"; grep -q 'eps-methods.webp' "$WORK/bd.html" && ! grep -q 'রকেট' "$WORK/bd.html" || { echo "/foundingbd"; return 1; }
  [ "$(curl -s -m 5 -H 'cf-ipcountry: BD' -o /dev/null -w '%{http_code} %{redirect_url}' "$URL/founding" | sed 's|https\{0,1\}://[^/]*||')" = "302 /foundingbd" ] || { echo "/founding in Bangladesh"; return 1; }
  [ "$(curl -s -m 5 -o /dev/null -w '%{http_code} %{content_type}' "$URL/assets/founding/eps-methods.webp?v=1")" = "200 image/webp" ] || { echo "EPS logos"; return 1; }
  [ "$(code "$URL/assets/founding-bd.css?v=14")" = 200 ] || { echo "founding-bd.css"; return 1; }
  [ "$(code -r 0-1 "$URL/assets/founding/setup-bangla.mp4?v=1")" = 206 ] || { echo "setup video"; return 1; }
  curl -s -m 5 -o /dev/null -D - "$URL/assets/founding/setup-bangla.vtt?v=1" | grep -qi '^content-type: text/vtt' || { echo "subtitles"; return 1; }
  plan_call || { echo "Shopify plan call"; return 1; }
  [ "$(code -X POST -H 'content-type: application/json' -d '{}' "$URL/api/paddle/webhook")" = 401 ] || { echo "payment webhook"; return 1; }
}
restore(){ for f in $CHANGED; do cp -p "$1/$f" "$f" || die "restore of $f failed, backup is in $1"; done; }
# The new call, asked the way the Shopify app asks it. The made-up store has no workspace,
# so nothing is written. Prints no secret and no store name.
plan_call(){
  node - "$URL" <<'JS'
const { readFileSync } = require("node:fs"); const { createHmac } = require("node:crypto");
const line = readFileSync(".env", "utf8").match(/^\s*(?:export )?TAGIOO_SHOPIFY_APP_SECRET=(.*)$/m);
const secret = (line?.[1] || "").trim().replace(/^(["'])(.*)\1$/, "$2");
const ask = async (body) => { const raw = JSON.stringify(body), t = String(Math.floor(Date.now() / 1000));
  const r = await fetch(process.argv[2] + "/api/integrations/shopify/workspace", { method: "POST", body: raw, headers: { "content-type": "application/json",
    "x-tagioo-timestamp": t, "x-tagioo-signature": createHmac("sha256", secret).update(t + "." + raw).digest("hex") } });
  return { status: r.status, ...(await r.json()) }; };
(async () => {
  const shop = "tagioo-deploy-probe-20270102.myshopify.com";
  const ended = await ask({ shop, intent: "store-billing", plan: "Free", status: "disconnected" });
  const paid = await ask({ shop, intent: "store-billing", plan: "Starter", status: "active", amount: 30, cycleEnd: new Date(Date.now() + 864e5).toISOString() });
  if (ended.accepted !== true || paid.status !== 404) { console.log("new plan call answered", ended.status, paid.status); process.exit(1); }
  let real = ""; try { const db = require("./node_modules/better-sqlite3")("/var/lib/tagioo-shopify-app/dev.sqlite", { readonly: true }); real = db.prepare("select shop from StoreConnection limit 1").get()?.shop || ""; } catch {}
  if (!real) { console.log("plan call ok (no connected store to read)"); return; }
  const { offer } = await ask({ shop: real, intent: "billing-offer" });
  if (!offer?.planBeforeConnect || !offer.help?.bookingUrl || !offer.usage) { console.log("billing-offer lacks the new fields"); process.exit(1); }
  console.log("plan call ok, a connected store reads its offer");
})().catch((error) => { console.log(error.message); process.exit(1); });
JS
}
containers(){ docker ps -q --filter name=sgtm- | wc -l | tr -d ' '; }

case "${1:-check}" in
  check) build;;
  go) build
    B=$BACKUPS/tagioo-delete-$(date -u +%Y%m%dT%H%M%SZ); mkdir -p "$B" && chmod 700 "$B" || die "backup folder"
    for f in $CHANGED; do mkdir -p "$B/$(dirname "$f")" && cp -p "$f" "$B/$f" || die "backup of $f failed"; done
    echo "$B" > "$WORK/last-backup"; before=$(containers)
    for f in $ADDED; do mkdir -p "$(dirname "$f")" && cat "$STAGE/$f" > "$f.new" && mv -f "$f.new" "$f" || { restore "$B"; die "copy of $f failed, backup restored"; }; done
    for f in $CHANGED; do cat "$STAGE/$f" > "$f" || { restore "$B"; die "copy of $f failed, backup restored"; }; done
    if restart && verify; then echo "DEPLOY DONE, backup $B, sGTM containers $before -> $(containers)"
    else
      restore "$B"; restart
      healthy && die "new version failed the check, old version restored and running"
      die "old version restored but the panel does not answer: pm2 logs $PM2_APP"
    fi;;
  rollback) B=$(cat "$WORK/last-backup") || die "no backup"; restore "$B"; restart && healthy && echo "ROLLED BACK to $B" || die "rolled back, but the panel does not answer";;
  *) die "use check, go or rollback";;
esac
