#!/bin/bash
# Tagioo panel deploy: Bangla founding page, EPS payments (stay OFF), Bangla free check and setup video.
# Run ON THE VPS as root, AFTER app.sh:  NEW=<commit> bash panel.sh check | go | rollback
#   check     builds and tests everything in a side folder, changes nothing live
#   go        check, backup, copy, pm2 restart, verify (puts the backup back if verify fails)
#   rollback  puts the last backup back and restarts
# Live files have edits GitHub does not have, so changed files are merged (live copy + our
# changes). Any overlap stops the run before a live file is touched.
# Never touches nginx, Docker, .env, data/ or the sGTM containers. Deletes nothing.
# Stops if EPS is already switched on in .env: opening it to customers is a separate step.
set -u
APP=${APP:-/var/www/tagioo}
BRANCH=${BRANCH:-fix/shopify-founding-emails}
BASE=00f2ce6            # last commit before this work
NEW=${NEW:?set NEW to the commit to deploy}
PM2_APP=sgtm-control-panel
WORK=${WORK:-/root/tagioo-bangla-20261231}
BACKUPS=${BACKUPS:-/var/backups}
URL=${URL:-http://127.0.0.1:3100}
STAGE=$WORK/stage
# New files must not exist on the server yet, or must be identical. Changed files are merged.
# eps-billing.js and the other modules come before server.js, which imports them.
ADDED="eps-billing.js public/assets/fonts/OFL-AnekBangla.txt public/assets/fonts/anek-bangla-bengali.woff2 public/assets/fonts/anek-bangla-latin.woff2 public/assets/founding-bd.css public/assets/founding-bd.js public/assets/founding/capi-chart.webp public/assets/founding/capi-full.webp public/assets/founding/capi-number.webp public/assets/founding/plugin-shopify.webp public/assets/founding/plugin-woocommerce.webp public/assets/founding/setup-bangla.mp4 public/assets/founding/setup-bangla.vtt public/assets/founding/setup-bangla.webp public/assets/founding/shopify.svg public/assets/founding/stape-logo-light.webp public/assets/founding/stape-logo.webp public/assets/founding/store-1-lift.webp public/assets/founding/store-1-match.webp public/assets/founding/store-1-meta.webp public/assets/founding/store-1-roas.webp public/assets/founding/store-2-lift.webp public/assets/founding/store-2-match.webp public/assets/founding/store-2-meta.webp public/assets/founding/store-2-roas.webp public/assets/founding/wordpress.svg public/founding-bd.html"
CHANGED="auth-chrome.js content/marketing.json founding-bar.js founding-funnel.js marketing-content.js marketing-region.js public/app.js public/assets/founding-checkout.js public/assets/founding.css public/assets/founding.js public/compare.html public/docs.html public/founding-booked.html public/founding.html public/index.html public/landing.html public/pricing.html public/privacy.html public/woocommerce.html shopify-billing.js tracking-checker.js server.js"
TESTS="founding-offer founding-bar marketing-region checkout-payment-options shopify-signup-billing signup-transaction"

die(){ echo "STOPPED: $*"; exit 1; }
cd "$APP" || die "no folder $APP"
mkdir -p "$STAGE" && chmod 700 "$WORK" || die "cannot write $WORK"

build(){
  [ "${NOFETCH:-}" ] || git fetch -q origin "$BRANCH" || die "git fetch failed"
  for c in "$BASE" "$NEW"; do git cat-file -e "$c^{commit}" 2>/dev/null || die "commit $c is missing"; done
  echo "deploying $(git log --oneline -1 "$NEW")"
  # The lists above must cover every site file in the commit.
  want=$(git diff --name-only --no-renames "$BASE" "$NEW" -- '*.js' '*.json' public content ':!test' ':!docs' ':!*.test.js' | sort | tr '\n' ' ')
  have=$(printf '%s\n' $ADDED $CHANGED | sort | tr '\n' ' ')
  [ "$want" = "$have" ] || die "file list differs from the commit: $want"
  bad=""
  ! grep -qE '^[[:space:]]*(export )?EPS_ENABLED=["'\'']?(true|1)' .env || die 'EPS is on in .env'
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
    # The live server.js has two extra pieces right beside lines changed here (live-events.js import,
    # "paused" in the Shopify billing offer). Put them in both GitHub copies, so the merge keeps them.
    if [ "$f" = server.js ]; then
      LIVE_IMPORT=$(grep -F 'import { createLiveEventTails }' "$f"); export LIVE_IMPORT
      LIVE_PAUSED=$(grep -B2 'founding: foundingEligible ? {' "$f" | grep -A1 '"cancelled": a paid Shopify plan ended'); export LIVE_PAUSED
      for t in base new; do
        [ "$(grep -c '^import { applyMarketingContent' "$WORK/$t.tmp") $(grep -c 'founding: foundingEligible ? {' "$WORK/$t.tmp")" = "1 1" ] || die "anchor lines in server.js"
        awk '/founding: foundingEligible \? \{/ && ENVIRON["LIVE_PAUSED"]!=""{print ENVIRON["LIVE_PAUSED"]} {print} /^import \{ applyMarketingContent/ && ENVIRON["LIVE_IMPORT"]!=""{print ENVIRON["LIVE_IMPORT"]}' "$WORK/$t.tmp" > "$WORK/$t.awk" && mv "$WORK/$t.awk" "$WORK/$t.tmp" || die "cannot prepare server.js"
      done
    fi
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
  git show "$NEW:docs/gtm/founding-meta-pixel-events.json" > "$STAGE/docs/gtm/founding-meta-pixel-events.json" || die "cannot read the GTM file"
  for t in $TESTS; do git show "$NEW:test/$t.test.js" > "$STAGE/test/$t.test.js" || die "cannot read test $t"; done
  for f in $(printf '%s\n' $ADDED $CHANGED | grep '\.js$'); do cp "$STAGE/$f" "$WORK/syntax.mjs" && node --check "$WORK/syntax.mjs" || die "syntax error in $f"; done
  grep -q '/app.js?v=155"' "$STAGE/public/index.html" || die "app.js version in index.html"
  # Pure tests: they never start the server, read .env or send anything.
  ( cd "$STAGE" && node --test $(printf "test/%s.test.js " $TESTS) ) > "$WORK/test.log" 2>&1; rc=$?
  grep -E "(tests|pass|fail) [0-9]+$" "$WORK/test.log"
  [ $rc = 0 ] || die "tests failed, see $WORK/test.log"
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
  for p in / /founding /pricing /founding/booked /woocommerce /docs; do [ "$(code "$URL$p")" = 200 ] || { echo "page $p"; return 1; }; done
  # EPS is off, so the Bangla page still sends visitors to /founding.
  [ "$(curl -s -m 5 -o /dev/null -w '%{http_code} %{redirect_url}' "$URL/foundingbd" | sed 's|https\{0,1\}://[^/]*||')" = "302 /founding" ] || { echo "/foundingbd"; return 1; }
  [ "$(code -r 0-1 "$URL/assets/founding/setup-bangla.mp4?v=1")" = 206 ] || { echo "setup video"; return 1; }
  curl -s -m 5 -o /dev/null -D - "$URL/assets/founding/setup-bangla.vtt?v=1" | grep -qi '^content-type: text/vtt' || { echo "subtitles"; return 1; }
  [ "$(code -X POST -H 'content-type: application/json' -d '{}' "$URL/api/paddle/webhook")" = 401 ] || { echo "payment webhook"; return 1; }
}
restore(){ for f in $CHANGED; do cp -p "$1/$f" "$f" || die "restore of $f failed, backup is in $1"; done; }
containers(){ docker ps -q --filter name=sgtm- | wc -l | tr -d ' '; }

case "${1:-check}" in
  check) build;;
  go) build
    B=$BACKUPS/tagioo-bangla-$(date -u +%Y%m%dT%H%M%SZ); mkdir -p "$B" && chmod 700 "$B" || die "backup folder"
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
