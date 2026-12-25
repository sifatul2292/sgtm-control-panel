#!/bin/bash
# Tagioo panel deploy: new /founding page (signup, $3 checkout and explainer video on one page).
# Run ON THE VPS as root:  bash founding.sh check | go | rollback
#   check     builds and tests everything in a side folder, changes nothing live
#   go        check, backup, copy, pm2 restart, verify (puts the backup back if verify fails)
#   rollback  puts the last backup back and restarts
# Live files have edits GitHub does not have, so changed files are merged (live copy + our
# changes). Any overlap stops the run before a live file is touched.
# Never touches nginx, Docker, .env, data/ or the sGTM containers. Deletes nothing.
set -u
APP=${APP:-/var/www/tagioo}
BRANCH=${BRANCH:-fix/shopify-founding-emails}
BASE=0c11751            # last commit before this work
NEW=${NEW:?set NEW to the commit to deploy}
PM2_APP=sgtm-control-panel
WORK=${WORK:-/root/tagioo-founding-20261225}
BACKUPS=${BACKUPS:-/var/backups}
URL=${URL:-http://127.0.0.1:3100}
STAGE=$WORK/stage
# New modules come first: the new server.js imports them, the old one ignores them.
ADDED="founding-funnel.js public/founding-booked.html public/assets/founding-checkout.js public/assets/founding/explainer.mp4 public/assets/founding/explainer-poster.webp"
CHANGED="marketing-content.js founding-bar.js content/marketing.json public/assets/founding.css public/assets/founding.js public/founding.html public/landing.html server.js"

die(){ echo "STOPPED: $*"; exit 1; }
cd "$APP" || die "no folder $APP"
mkdir -p "$STAGE" && chmod 700 "$WORK" || die "cannot write $WORK"

build(){
  [ "${NOFETCH:-}" ] || git fetch -q origin "$BRANCH" || die "git fetch failed"
  for c in "$BASE" "$NEW"; do git cat-file -e "$c^{commit}" 2>/dev/null || die "commit $c is missing"; done
  echo "deploying $(git log --oneline -1 "$NEW")"
  # The lists above must cover every site file in the commit.
  want=$(git diff --name-only --no-renames "$BASE" "$NEW" -- '*.js' '*.json' public content ':!test' ':!docs' | sort | tr '\n' ' ')
  have=$(printf '%s\n' $ADDED $CHANGED | sort | tr '\n' ' ')
  [ "$want" = "$have" ] || die "file list differs from the commit: $want"
  bad=""
  for f in $ADDED; do
    mkdir -p "$STAGE/$(dirname "$f")"
    git show "$NEW:$f" > "$STAGE/$f" || die "cannot read $f"
    if [ -e "$f" ] && ! cmp -s "$f" "$STAGE/$f"; then bad="$bad $f(exists)"; fi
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
  cp public/pricing.html "$STAGE/public/pricing.html"
  mkdir -p "$STAGE/test" "$STAGE/docs/gtm"
  git show "$NEW:docs/gtm/founding-meta-pixel-events.json" > "$STAGE/docs/gtm/founding-meta-pixel-events.json" || die "cannot read the GTM file"
  for t in founding-offer founding-bar; do git show "$NEW:test/$t.test.js" > "$STAGE/test/$t.test.js" || die "cannot read test $t"; done
  for f in server.js founding-funnel.js marketing-content.js founding-bar.js public/assets/founding.js public/assets/founding-checkout.js; do
    node --check "$STAGE/$f" || die "syntax error in $f"
  done
  node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))' "$STAGE/content/marketing.json" || die "marketing.json"
  # Pure tests: they never start the server, read .env or send anything.
  ( cd "$STAGE" && node --test test/founding-offer.test.js test/founding-bar.test.js ) > "$WORK/test.log" 2>&1; rc=$?
  grep -E "(tests|pass|fail) [0-9]+$" "$WORK/test.log"
  [ $rc = 0 ] || die "tests failed, see $WORK/test.log"
  # Names only, never values.
  for k in PADDLE_FOUNDING_PRICE_ID_STARTER PADDLE_FOUNDING_PRICE_ID_PRO PADDLE_FOUNDING_PRICE_ID_ENTERPRISE PADDLE_FOUNDING_DISCOUNT_STARTER PADDLE_FOUNDING_DISCOUNT_PRO PADDLE_FOUNDING_DISCOUNT_ENTERPRISE PADDLE_CLIENT_TOKEN; do
    grep -qE "^[[:space:]]*(export )?$k=.+" .env 2>/dev/null || echo "NOTE: $k is not set in .env"
  done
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
  grep -q 'id="claim-form"' "$WORK/page.tmp" && grep -q 'explainer.mp4' "$WORK/page.tmp" || { echo "/founding is not the new page"; return 1; }
  [ "$(code "$URL/")" = 200 ] || { echo "home page"; return 1; }
  [ "$(code "$URL/founding/booked")" = 200 ] || { echo "/founding/booked"; return 1; }
  [ "$(code -r 0-1 "$URL/assets/founding/explainer.mp4")" = 206 ] || { echo "video byte ranges"; return 1; }
}
restore(){ for f in $CHANGED; do cp -p "$1/$f" "$f" || die "restore of $f failed, backup is in $1"; done; }
containers(){ docker ps -q --filter name=sgtm- | wc -l | tr -d ' '; }

case "${1:-check}" in
  check) build;;
  go) build
    B=$BACKUPS/tagioo-founding-$(date -u +%Y%m%dT%H%M%SZ); mkdir -p "$B" && chmod 700 "$B" || die "backup folder"
    for f in $CHANGED; do mkdir -p "$B/$(dirname "$f")" && cp -p "$f" "$B/$f" || die "backup of $f failed"; done
    echo "$B" > "$WORK/last-backup"; before=$(containers)
    for f in $ADDED; do mkdir -p "$(dirname "$f")" && cat "$STAGE/$f" > "$f" || die "copy of $f failed, no existing file was changed"; done
    for f in $CHANGED; do cat "$STAGE/$f" > "$f" || { restore "$B"; die "copy of $f failed, backup restored"; }; done
    if restart && verify; then echo "DEPLOY DONE, backup $B, sGTM containers $before -> $(containers)"
    else
      restore "$B"; restart
      healthy && die "new version failed the check, old version restored and running"
      die "old version restored but the panel does not answer: pm2 logs $PM2_APP"
    fi;;
  # The added files stay in place: the old server.js does not use them.
  rollback) B=$(cat "$WORK/last-backup") || die "no backup"; restore "$B"; restart && healthy && echo "ROLLED BACK to $B" || die "rolled back, but the panel does not answer";;
  *) die "use check, go or rollback";;
esac
