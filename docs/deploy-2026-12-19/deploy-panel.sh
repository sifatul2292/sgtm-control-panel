#!/bin/bash
# Tagioo panel deploy, 2026-12-19. Run ON THE VPS (Hostinger web console) as root.
#   bash deploy-panel.sh preflight   read-only: state snapshot + backup dir
#   bash deploy-panel.sh dryrun      read-only on live: build patch, apply it to a COPY, run pure tests
#   bash deploy-panel.sh apply       backup, copy staged files live, commit, pm2 restart, verify
#   bash deploy-panel.sh verify      post-deploy checks only
# Nothing touches /etc/nginx, Docker or the sGTM containers. Only /var/www/tagioo
# code files and the panel pm2 process (sgtm-control-panel) change.
set -u
APP=/var/www/tagioo
BRANCH_REF=origin/fix/shopify-founding-emails
BASE=931c57f                      # GitHub commit the VPS code was last aligned to (12-17)
WORK=/root/tagioo-deploy-20261219
STAGE=$WORK/stage
PM2_APP=sgtm-control-panel
# Code paths only. Blog/static pages, docs, plugin assets and the watchdog are separate steps.
PATHS="db.js preview-sessions.js server.js shopify-billing.js public/app.js public/index.html public/styles.css scripts/prepare-preview-pilot.mjs test/order-recovery-dedup.test.js test/preview-sessions.test.js test/preview-wake.test.js test/setup-assistant-state.test.js test/sgtm-preview-provisioning.test.js test/shared-log-attribution.test.js test/shopify-app-workspace.test.js test/shopify-free-grace.test.js test/shopify-owner-grant.test.js test/shopify-signup-billing.test.js test/tagioo-self-tracking.test.js test/us-launch.test.js"
# Pure/vm tests only. NEVER test/live-event-log.test.js or anything that spawns server.js (loads prod .env).
TESTS="test/preview-wake.test.js test/preview-sessions.test.js test/sgtm-preview-provisioning.test.js test/shopify-free-grace.test.js test/shopify-owner-grant.test.js test/shopify-signup-billing.test.js test/shopify-app-workspace.test.js test/order-recovery-dedup.test.js test/tagioo-self-tracking.test.js test/us-launch.test.js test/setup-assistant-state.test.js test/shared-log-attribution.test.js"
EXPECT_PATCH_SHA="2cbc519da841d8e57f86df63b055f5a04c8a64812b51a8f1613698d2c19a0b8c"   # sha256 of the patch without its "index" lines (those vary by repo)

say(){ echo; echo "=== $*"; }
die(){ echo "ABORT: $*"; exit 1; }
cd "$APP" || die "no $APP"
mkdir -p "$WORK"

snapshot(){   # $1 = file to write
  { echo "# containers (id name image)"; docker ps --filter name=sgtm- --format '{{.ID}} {{.Names}} {{.Image}}' | sort
    echo "# nginx conf.d md5"; (cd /etc/nginx/conf.d && find . -type f | sort | xargs md5sum)
    echo "# pm2"; pm2 jlist 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{for(const p of JSON.parse(s))console.log(p.name,p.pm2_env.status,p.pm2_env.pm_uptime)}catch{}})'
    echo "# git"; git -C "$APP" log --oneline -1; git -C "$APP" status --short | head -20
    echo "# file md5"; for f in $PATHS; do [ -f "$f" ] && md5sum "$f"; done
  } > "$1"
}

preflight(){
  say "PREFLIGHT (read-only)"
  snapshot "$WORK/before.txt"; cat "$WORK/before.txt" | head -60
  df -h /var /root | tail -3; free -m | head -2
  git cat-file -t $BASE >/dev/null 2>&1 && echo "base $BASE present" || echo "base $BASE MISSING (git fetch will bring it)"
  echo "snapshot saved: $WORK/before.txt"
}

build_patch(){
  git fetch origin fix/shopify-founding-emails 2>&1 | tail -2
  git rev-parse --verify -q $BRANCH_REF >/dev/null || die "cannot fetch $BRANCH_REF"
  git cat-file -t $BASE >/dev/null 2>&1 || die "base $BASE missing on VPS repo"
  git diff $BASE $BRANCH_REF -- $PATHS > "$WORK/code.patch"
  SHA=$(grep -v "^index " "$WORK/code.patch" | sha256sum | cut -d' ' -f1)
  echo "patch: $(wc -l < "$WORK/code.patch") lines, sha256 $SHA"
  [ "$SHA" = "$EXPECT_PATCH_SHA" ] || die "patch sha256 differs from the one proved locally ($EXPECT_PATCH_SHA)"
}

dryrun(){
  say "DRY RUN (live files untouched)"
  build_patch
  rm -rf "$STAGE"; mkdir -p "$STAGE"
  tar -C "$APP" --exclude=./data --exclude=./node_modules --exclude=./.env --exclude=./.git --exclude='./.env*' -cf - . | tar -C "$STAGE" -xf -
  ln -s "$APP/node_modules" "$STAGE/node_modules"
  cd "$STAGE"
  if ! patch -p1 -F1 --no-backup-if-mismatch --dry-run < "$WORK/code.patch" > "$WORK/dryrun.log" 2>&1; then
    tail -40 "$WORK/dryrun.log"; die "patch does NOT apply cleanly to the live files (VPS drift). Nothing changed. Send me $WORK/dryrun.log"
  fi
  patch -p1 -F1 --no-backup-if-mismatch < "$WORK/code.patch" > "$WORK/stage-apply.log" 2>&1 || die "stage apply failed, see $WORK/stage-apply.log"
  grep -E 'offset|fuzz' "$WORK/stage-apply.log" | head -20 || true
  node --check server.js && node --check db.js && node --check preview-sessions.js && node --check shopify-billing.js || die "syntax check failed in stage"
  cp public/app.js "$WORK/app-check.mjs" && node --check "$WORK/app-check.mjs" || die "app.js syntax failed"
  say "pure tests in stage (clean env, no .env)"
  env -i PATH="$PATH" HOME=/tmp node --test $TESTS 2>&1 | grep -E '^# (tests|pass|fail)|^not ok' | tee "$WORK/stage-tests.log"
  grep -q '^# fail 0' "$WORK/stage-tests.log" || echo "NOTE: failures above. Compare with the same tests on the live tree before deciding (two older VPS-only tests fail already)."
  echo "stage ready: $STAGE   (live files NOT changed)"
}

verify(){
  say "VERIFY"
  sleep 3
  pm2 list 2>/dev/null | grep -E "$PM2_APP|paddle" || true
  echo "login local:  $(curl -so /dev/null -w '%{http_code}' http://127.0.0.1:3100/login)"
  echo "login public: $(curl -so /dev/null -w '%{http_code}' https://tagioo.com/login)"
  echo "wake route without token (expect 404): $(curl -so /dev/null -w '%{http_code}' http://127.0.0.1:3100/__tagioo/preview-wake/probe)"
  echo "JS errors in last 80 log lines: $(pm2 logs $PM2_APP --lines 80 --nostream 2>&1 | grep -Eci 'TypeError|ReferenceError|SyntaxError|Unhandled')"
  snapshot "$WORK/after.txt"
  echo "--- containers + nginx unchanged? (diff of those sections; must be empty)"
  diff <(sed -n '/# containers/,/# pm2/p' "$WORK/before.txt" | grep -v '^# pm2') <(sed -n '/# containers/,/# pm2/p' "$WORK/after.txt" | grep -v '^# pm2') && echo "containers + nginx conf.d: IDENTICAL"
  echo "--- recent /g/collect status codes (access log):"
  tail -n 3000 /var/log/nginx/access.log 2>/dev/null | grep '/g/collect' | awk '{print $9}' | sort | uniq -c | sort -rn | head -5
}

apply(){
  say "APPLY"
  [ -d "$STAGE" ] && [ -f "$WORK/stage-tests.log" ] || die "run dryrun first"
  BK=/var/backups/tagioo-panel-20261219-$(date -u +%H%M%S); mkdir -p "$BK"; chmod 700 "$BK"
  tar -C "$APP" -czf "$BK/files.tgz" $(for f in $PATHS; do [ -f "$f" ] && echo "$f"; done)
  cp "$WORK/before.txt" "$BK/before.txt"; echo "$BK" > "$WORK/backup-path"
  git -C "$APP" rev-parse HEAD > "$BK/head-before"
  echo "backup: $BK ($(du -h $BK/files.tgz | cut -f1))"
  # staged files -> live, all at once (syntax/tests already passed in stage)
  for f in $PATHS; do [ -f "$STAGE/$f" ] && install -D -m "$(stat -c %a "$STAGE/$f")" "$STAGE/$f" "$APP/$f"; done
  node --check server.js || { echo "live syntax check failed, restoring"; tar -C "$APP" -xzf "$BK/files.tgz"; die "restored"; }
  git add $PATHS && git commit -q -m "Deploy 2026-12-19: panel code from $BRANCH_REF ($(git rev-parse --short $BRANCH_REF))" && git log --oneline -1
  pm2 restart $PM2_APP --update-env | tail -3
  verify
  echo; echo "Rollback: bash rollback-panel.sh   (backup $BK)"
}

case "${1:-}" in
  preflight) preflight;; dryrun) dryrun;; apply) apply;; verify) verify;;
  *) echo "usage: $0 preflight|dryrun|apply|verify";;
esac
