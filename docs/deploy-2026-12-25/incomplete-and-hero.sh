#!/bin/bash
# Tagioo panel deploy: /founding desktop hero, "Incomplete registration" in the owner dashboard and
# the fix for card payments matched to the wrong workspace.
# Run ON THE VPS as root:  NEW=<commit> bash incomplete-and-hero.sh check | go | rollback
#   check     builds and tests everything in a side folder, changes nothing live
#   go        check, backup, copy, pm2 restart, verify (puts the backup back if verify fails)
#   rollback  puts the last backup back and restarts
# Live files have edits GitHub does not have, so changed files are merged (live copy + our
# changes). Any overlap stops the run before a live file is touched.
# Never touches nginx, Docker, .env, data/ or the sGTM containers. Deletes nothing.
set -u
APP=${APP:-/var/www/tagioo}
BRANCH=${BRANCH:-fix/shopify-founding-emails}
BASE=df29073            # last commit before this work (site files as deployed in 7b5077e)
NEW=${NEW:?set NEW to the commit to deploy}
PM2_APP=sgtm-control-panel
WORK=${WORK:-/root/tagioo-hero-20261225}
BACKUPS=${BACKUPS:-/var/backups}
URL=${URL:-http://127.0.0.1:3100}
STAGE=$WORK/stage
# paddle-billing.js comes before server.js, which imports a new function from it.
CHANGED="paddle-billing.js public/app.js public/assets/founding.css public/founding-booked.html public/founding.html public/index.html public/styles.css server.js"

die(){ echo "STOPPED: $*"; exit 1; }
cd "$APP" || die "no folder $APP"
mkdir -p "$STAGE" && chmod 700 "$WORK" || die "cannot write $WORK"

build(){
  [ "${NOFETCH:-}" ] || git fetch -q origin "$BRANCH" || die "git fetch failed"
  for c in "$BASE" "$NEW"; do git cat-file -e "$c^{commit}" 2>/dev/null || die "commit $c is missing"; done
  echo "deploying $(git log --oneline -1 "$NEW")"
  # The lists above must cover every site file in the commit.
  want=$(git diff --name-only --no-renames "$BASE" "$NEW" -- '*.js' '*.json' public content ':!test' ':!docs' ':!*.test.js' | sort | tr '\n' ' ')
  have=$(printf '%s\n' $CHANGED | sort | tr '\n' ' ')
  [ "$want" = "$have" ] || die "file list differs from the commit: $want"
  bad=""
  for f in $CHANGED; do
    mkdir -p "$STAGE/$(dirname "$f")"
    [ -f "$f" ] || die "live $f is missing"
    git show "$BASE:$f" > "$WORK/base.tmp" && git show "$NEW:$f" > "$WORK/new.tmp" || die "cannot read $f"
    cp "$f" "$STAGE/$f"
    # The live panel already serves its own app.js as v=153, GitHub was at 152 and this work is 154.
    [ "$f" != public/index.html ] || sed -i.orig 's|/app\.js?v=153"|/app.js?v=152"|' "$STAGE/$f"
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
  mkdir -p "$STAGE/content"
  for f in content/marketing.json public/pricing.html public/landing.html public/assets/founding.js public/assets/founding-checkout.js; do cp "$f" "$STAGE/$f" || die "cannot copy $f"; done
  mkdir -p "$STAGE/test" "$STAGE/docs/gtm"
  git show "$NEW:docs/gtm/founding-meta-pixel-events.json" > "$STAGE/docs/gtm/founding-meta-pixel-events.json" || die "cannot read the GTM file"
  for t in founding-offer founding-bar incomplete-registration shopify-payment-boundary; do git show "$NEW:test/$t.test.js" > "$STAGE/test/$t.test.js" || die "cannot read test $t"; done
  git show "$NEW:paddle-billing.test.js" > "$STAGE/paddle-billing.test.js" || die "cannot read the payment test"
  grep -q '/app.js?v=154"' "$STAGE/public/index.html" && grep -q '/styles.css?v=88"' "$STAGE/public/index.html" || die "file versions in index.html"
  for f in server.js paddle-billing.js; do node --check "$STAGE/$f" || die "syntax error in $f"; done
  cp "$STAGE/public/app.js" "$WORK/app.mjs" && node --check "$WORK/app.mjs" || die "syntax error in app.js"
  # Pure tests: they never start the server, read .env or send anything.
  ( cd "$STAGE" && node --test test/*.test.js paddle-billing.test.js ) > "$WORK/test.log" 2>&1; rc=$?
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
  curl -s -m 10 -b tg_internal=1 "$URL/founding" > "$WORK/page.tmp"
  grep -q 'class="fo-hero"' "$WORK/page.tmp" && grep -q 'explainer.mp4' "$WORK/page.tmp" || { echo "/founding is not the new page"; return 1; }
  [ "$(code "$URL/")" = 200 ] || { echo "home page"; return 1; }
  [ "$(code "$URL/founding/booked")" = 200 ] || { echo "/founding/booked"; return 1; }
  curl -s -m 10 "$URL/assets/founding.css?v=24" | grep -q 'fo-hero' || { echo "founding.css is not new"; return 1; }
  [ "$(code -X POST -H 'content-type: application/json' -d '{}' "$URL/api/paddle/webhook")" = 401 ] || { echo "payment webhook"; return 1; }
}
restore(){ for f in $CHANGED; do cp -p "$1/$f" "$f" || die "restore of $f failed, backup is in $1"; done; }
containers(){ docker ps -q --filter name=sgtm- | wc -l | tr -d ' '; }

case "${1:-check}" in
  check) build;;
  go) build
    B=$BACKUPS/tagioo-hero-$(date -u +%Y%m%dT%H%M%SZ); mkdir -p "$B" && chmod 700 "$B" || die "backup folder"
    for f in $CHANGED; do mkdir -p "$B/$(dirname "$f")" && cp -p "$f" "$B/$f" || die "backup of $f failed"; done
    echo "$B" > "$WORK/last-backup"; before=$(containers)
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
