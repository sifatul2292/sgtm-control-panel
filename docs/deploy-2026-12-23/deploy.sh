#!/bin/bash
# Tagioo panel + website deploy, 2026-12-23. Run ON THE VPS as root.
#   bash deploy.sh check      builds everything in a side folder, changes nothing live
#   bash deploy.sh go         check, backup, copy, pm2 restart, verify (restores the backup if verify fails)
#   bash deploy.sh rollback   puts the last backup back and restarts
# server.js, app.js and styles.css on the VPS have edits GitHub does not have, so those are
# merged (live copy + our changes). Any overlap stops the run before a live file is touched.
# Nothing here touches nginx, Docker, .env, data/ or the sGTM containers. Nothing is deleted.
set -u
APP=${APP:-/var/www/tagioo}
BRANCH=fix/shopify-founding-emails
BASE=b58b9aa            # last commit before this work; the merge base for the VPS copies
PM2_APP=sgtm-control-panel
WORK=${WORK:-/root/tagioo-deploy-20261223}
BACKUPS=${BACKUPS:-/var/backups}
URL=${URL:-http://127.0.0.1:3100}
STAGE=$WORK/stage
MERGE=" server.js founding-bar.js public/app.js public/styles.css "

say(){ echo; echo "=== $*"; }
die(){ echo "STOPPED: $*"; exit 1; }
cd "$APP" 2>/dev/null || die "no folder $APP"
mkdir -p "$WORK" || die "cannot write $WORK"

build(){
  say "Fetch $BRANCH"
  git fetch -q origin "$BRANCH" || die "git fetch failed"
  NEW=$(git rev-parse FETCH_HEAD)
  git cat-file -e "$BASE^{commit}" 2>/dev/null || die "base commit $BASE is missing"
  echo "deploying $(git log --oneline -1 "$NEW")"
  STAGE=$WORK/stage-$(date +%s)
  mkdir -p "$STAGE"
  git diff --name-only --no-renames --diff-filter=AM "$BASE" "$NEW" -- \
    server.js auth-chrome.js founding-bar.js public scripts docs/marketing/blog docs/marketing/blog-writing-brief.md > "$WORK/files"
  say "Build $(wc -l < "$WORK/files" | tr -d ' ') files in $STAGE"
  bad=""
  while read -r f; do
    mkdir -p "$STAGE/$(dirname "$f")"
    git show "$NEW:$f" > "$STAGE/$f" || die "cannot read $f"
    case "$MERGE" in *" $f "*)
      [ -f "$f" ] || die "live $f is missing"
      git show "$BASE:$f" > "$WORK/base.tmp"
      cp "$f" "$WORK/live.tmp"
      if git merge-file -q "$WORK/live.tmp" "$WORK/base.tmp" "$STAGE/$f"; then
        cp "$WORK/live.tmp" "$STAGE/$f"; echo "merged    $f"
      else
        cp "$WORK/live.tmp" "$WORK/conflict-$(basename "$f")"; bad="$bad $f"
      fi;;
    esac
  done < "$WORK/files"
  [ -z "$bad" ] || die "live edits overlap ours in:$bad (see $WORK/conflict-*). Nothing live was changed."

  # index.html: keep the live page, only raise the two asset versions
  cp public/index.html "$STAGE/public/index.html"
  git show "$NEW:public/index.html" > "$WORK/index.new"
  node -e '
    const fs=require("fs"),[live,mine]=process.argv.slice(1);let h=fs.readFileSync(live,"utf8");const m=fs.readFileSync(mine,"utf8");
    for(const a of ["app.js","styles.css"]){const re=new RegExp("/"+a.replace(".","\\.")+"\\?v=(\\d+)","g");
      const l=[...h.matchAll(re)],n=[...m.matchAll(re)];if(!l.length||!n.length)throw Error("no version for "+a);
      const v=Math.max(+l[0][1]+1,+n[0][1]);h=h.replace(re,"/"+a+"?v="+v);console.log("version   "+a+" "+l[0][1]+" -> "+v)}
    fs.writeFileSync(live,h)' "$STAGE/public/index.html" "$WORK/index.new" || die "index.html versions"

  say "Check"
  cp package.json "$STAGE/package.json"
  for f in server.js auth-chrome.js founding-bar.js public/app.js; do node --check "$STAGE/$f" || die "syntax error in $f"; done
  if grep -qE '^(<<<<<<<|>>>>>>>) ' "$STAGE/server.js" "$STAGE/public/app.js" "$STAGE/public/styles.css" "$STAGE/founding-bar.js"; then die "merge markers left"; fi
  grep -q 'withSiteChrome(body' "$STAGE/server.js" || die "server.js misses the new header code"
  (cd "$STAGE" && git -C "$APP" diff --no-index --stat "$APP/server.js" "$STAGE/server.js" | tail -1)
  echo "OK: ready, nothing live changed yet"
}

restart(){ pm2 restart "$PM2_APP" --update-env > "$WORK/pm2.log" 2>&1 || { tail -5 "$WORK/pm2.log"; return 1; }; }
verify(){
  for i in $(seq 1 20); do
    sleep 1
    ok=1
    for p in /login /founding /blog /docs; do
      curl -s -m 10 -b tg_internal=1 "$URL$p" > "$WORK/page.tmp" 2>/dev/null
      grep -q 'class="bar"' "$WORK/page.tmp" || ok=0
    done
    [ $ok = 1 ] && return 0
  done
  return 1
}
restore(){
  [ -f "$1/files" ] || die "no backup in $1"
  while read -r f; do [ -f "$1/$f" ] && cp "$1/$f" "$f"; done < "$1/files"
}

go(){
  build
  B=$BACKUPS/tagioo-site-$(date -u +%Y%m%dT%H%M%SZ)
  say "Backup to $B"
  mkdir -p "$B" && chmod 700 "$B" || die "cannot create backup"
  { cat "$WORK/files"; echo public/index.html; } | sort -u > "$B/files"
  while read -r f; do
    [ -f "$f" ] || continue
    mkdir -p "$B/$(dirname "$f")" && cp -p "$f" "$B/$f" || die "backup of $f failed"
  done < "$B/files"
  echo "$B" > "$WORK/last-backup"
  before=$(docker ps -q --filter name=sgtm- 2>/dev/null | wc -l | tr -d ' ')

  say "Copy and restart the panel"
  while read -r f; do
    mkdir -p "$(dirname "$f")" && cp "$STAGE/$f" "$f" || { restore "$B"; die "copy of $f failed, backup restored"; }
  done < "$B/files"
  if restart && verify; then
    say "DONE"
    echo "pages answer with the new design; sGTM containers $before before, $(docker ps -q --filter name=sgtm- 2>/dev/null | wc -l | tr -d ' ') now"
    echo "undo: bash $0 rollback"
  else
    say "VERIFY FAILED, restoring the backup"
    restore "$B"; restart; tail -20 "$WORK/pm2.log"
    die "old version is back. Logs: pm2 logs $PM2_APP --lines 40 --nostream"
  fi
}

case "${1:-check}" in
  check) build;;
  go) go;;
  rollback) B=$(cat "$WORK/last-backup" 2>/dev/null) || die "no backup recorded"; restore "$B"; restart && echo "restored $B";;
  *) die "use check, go or rollback";;
esac
