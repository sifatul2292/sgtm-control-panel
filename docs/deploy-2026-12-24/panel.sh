#!/bin/bash
# Tagioo panel deploy, 2026-12-24: skip Shopify orders that were never a browser sale.
# Run ON THE VPS as root:  bash panel.sh check | go | rollback
# Changes only server.js, public/app.js and the app.js version in public/index.html, then
# restarts the panel. server.js and app.js are merged into the live copies (they have edits
# GitHub lacks). Never touches nginx, Docker, .env, data/, the blog or the sGTM containers.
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

build(){
  [ "${NOFETCH:-}" ] || git fetch -q origin "${BRANCH#origin/}:refs/remotes/$BRANCH" || die "git fetch failed"
  git cat-file -e "$BASE^{commit}" 2>/dev/null || die "base commit $BASE is missing"
  cp package.json "$WORK/stage/package.json"   # node --check needs "type": "module"
  echo "deploying $(git log --oneline -1 "$BRANCH")"
  for f in server.js public/app.js; do
    git show "$BASE:$f" > "$WORK/base.tmp" && git show "$BRANCH:$f" > "$WORK/new.tmp" || die "cannot read $f"
    cp "$f" "$WORK/stage/$f"
    git merge-file -q "$WORK/stage/$f" "$WORK/base.tmp" "$WORK/new.tmp" || die "live edits overlap ours in $f"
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
  node -e '
    const s=require("fs").readFileSync(process.argv[1],"utf8"),i=s.indexOf("function orderRecoverySourceSkipReason(");
    const f=eval("("+s.slice(i,s.indexOf("\n}\n",i)+2)+")"),t=(n,w,src="tagioo-shopify-app")=>{if(f({source:src,sourceName:n})!==w)throw Error("wrong decision for "+n)};
    t("web","");t("","");t(undefined,"");t("755357713","");t("pos","pos_order");t("pos","","webhook");t("shopify_draft_order","draft_marked_paid");t("subscription_contract_checkout_one","subscription_renewal");
    console.log("decisions OK")' "$WORK/stage/server.js" || die "decision check"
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
