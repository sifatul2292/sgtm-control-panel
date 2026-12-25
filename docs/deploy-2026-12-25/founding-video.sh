#!/bin/bash
# Tagioo panel deploy: new /founding explainer video with a silent glimpse behind the play button.
# Run ON THE VPS as root:  NEW=<commit> bash founding-video.sh check | go | rollback
#   check     builds and tests everything in a side folder, changes nothing live
#   go        check, backup, copy, pm2 restart, verify (puts the backup back if verify fails)
#   rollback  puts the last backup back and restarts
# Live files have edits GitHub does not have, so changed files are merged (live copy + our
# changes). Any overlap stops the run before a live file is touched.
# Never touches nginx, Docker, .env, data/ or the sGTM containers. Deletes nothing.
set -u
APP=${APP:-/var/www/tagioo}
BRANCH=${BRANCH:-fix/shopify-founding-emails}
BASE=860b760            # last commit before this work
NEW=${NEW:?set NEW to the commit to deploy}
PM2_APP=sgtm-control-panel
WORK=${WORK:-/root/tagioo-video-20261225}
BACKUPS=${BACKUPS:-/var/backups}
URL=${URL:-http://127.0.0.1:3100}
STAGE=$WORK/stage
# Video files are replaced whole, and only if the live copy is the one from BASE. Text files are merged.
ADDED="public/assets/founding/explainer-glimpse.mp4"
MEDIA="public/assets/founding/explainer.mp4 public/assets/founding/explainer-poster.webp"
CHANGED="public/assets/founding.css public/assets/founding-checkout.js public/founding-booked.html public/founding.html content/marketing.json marketing-content.js"

die(){ echo "STOPPED: $*"; exit 1; }
cd "$APP" || die "no folder $APP"
mkdir -p "$STAGE" && chmod 700 "$WORK" || die "cannot write $WORK"

build(){
  [ "${NOFETCH:-}" ] || git fetch -q origin "$BRANCH" || die "git fetch failed"
  for c in "$BASE" "$NEW"; do git cat-file -e "$c^{commit}" 2>/dev/null || die "commit $c is missing"; done
  echo "deploying $(git log --oneline -1 "$NEW")"
  # The lists above must cover every site file in the commit.
  want=$(git diff --name-only --no-renames "$BASE" "$NEW" -- '*.js' '*.json' public content ':!test' ':!docs' ':!*.test.js' | sort | tr '\n' ' ')
  have=$(printf '%s\n' $ADDED $MEDIA $CHANGED | sort | tr '\n' ' ')
  [ "$want" = "$have" ] || die "file list differs from the commit: $want"
  bad=""
  for f in $ADDED $MEDIA; do
    mkdir -p "$STAGE/$(dirname "$f")"
    git show "$NEW:$f" > "$STAGE/$f" || die "cannot read $f"
    if [ -e "$f" ] && ! cmp -s "$f" "$STAGE/$f" && ! git show "$BASE:$f" 2>/dev/null | cmp -s - "$f"; then bad="$bad $f(live differs)"; fi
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
  for f in public/pricing.html public/landing.html public/assets/founding.js; do cp "$f" "$STAGE/$f" || die "cannot copy $f"; done
  mkdir -p "$STAGE/test" "$STAGE/docs/gtm"
  git show "$NEW:docs/gtm/founding-meta-pixel-events.json" > "$STAGE/docs/gtm/founding-meta-pixel-events.json" || die "cannot read the GTM file"
  for t in founding-offer founding-bar; do git show "$NEW:test/$t.test.js" > "$STAGE/test/$t.test.js" || die "cannot read test $t"; done
  for f in marketing-content.js public/assets/founding-checkout.js; do node --check "$STAGE/$f" || die "syntax error in $f"; done
  # Pure tests: they never start the server, read .env or send anything.
  ( cd "$STAGE" && node --test test/founding-offer.test.js test/founding-bar.test.js ) > "$WORK/test.log" 2>&1; rc=$?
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
  grep -q 'explainer.mp4?v=2' "$WORK/page.tmp" && grep -q 'data-glimpse=' "$WORK/page.tmp" || { echo "/founding is not the new page"; return 1; }
  [ "$(code "$URL/")" = 200 ] || { echo "home page"; return 1; }
  [ "$(code "$URL/founding/booked")" = 200 ] || { echo "/founding/booked"; return 1; }
  for v in "explainer.mp4?v=2" "explainer-glimpse.mp4?v=1"; do [ "$(code -r 0-1 "$URL/assets/founding/$v")" = 206 ] || { echo "video $v"; return 1; }; done
}
restore(){ for f in $MEDIA $CHANGED; do cp -p "$1/$f" "$f" || die "restore of $f failed, backup is in $1"; done; }
containers(){ docker ps -q --filter name=sgtm- | wc -l | tr -d ' '; }

case "${1:-check}" in
  check) build;;
  go) build
    B=$BACKUPS/tagioo-video-$(date -u +%Y%m%dT%H%M%SZ); mkdir -p "$B" && chmod 700 "$B" || die "backup folder"
    for f in $MEDIA $CHANGED; do mkdir -p "$B/$(dirname "$f")" && cp -p "$f" "$B/$f" || die "backup of $f failed"; done
    echo "$B" > "$WORK/last-backup"; before=$(containers)
    # Rename, not overwrite: a visitor watching the old video keeps it.
    for f in $ADDED $MEDIA; do cat "$STAGE/$f" > "$f.new" && mv -f "$f.new" "$f" || { restore "$B"; die "copy of $f failed, backup restored"; }; done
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
