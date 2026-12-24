#!/bin/bash
# Tagioo Shopify app deploy: review banner on Home, "Leave a review" links, ReviewPrompt table.
# Run ON THE VPS as root, AFTER review-panel.sh:  bash review-app.sh check | go | rollback
# Same steps as shopify-app.sh (2026-12-24): build, tests in the image, test container, swap.
# The test container has no network, so its order worker and billing checks cannot send
# anything. It runs the new migration on a copy of the database first.
# Replaces only the tagioo-shopify-app container. No Shopify "app deploy" is needed.
set -euo pipefail
MODE=${1:-check}
FULL=856be48; SHA=856be48; BRANCH=fix/recovery-order-source
ROOT=${ROOT:-}          # only for rehearsals
REPO=$ROOT/var/www/tagioo-shopify-app
PANEL=$ROOT/var/www/tagioo
NAME=tagioo-shopify-app; OLD=$NAME-before-$SHA; IMAGE=$NAME:release-$SHA
ENVFILE=$ROOT/etc/tagioo-shopify-app/runtime-d9fa904.env
DB=$ROOT/var/lib/tagioo-shopify-app/dev.sqlite
SQLITE_MOD=$PANEL/node_modules/better-sqlite3
PAUSE=${PAUSE:-2}
MIGRATION=20261224000000_add_review_prompt
FILES="app/app-connect.test.js app/review-prompt.js app/routes/app._index.jsx app/routes/webhooks.shop.redact.jsx app/tagioo.server.js prisma/migrations/$MIGRATION/migration.sql prisma/schema.prisma"
say(){ echo "== $*"; }
die(){ echo "STOPPED: $*"; exit 1; }
code(){ curl -s -o /dev/null -w '%{http_code}' --max-time 10 "http://127.0.0.1:3200$1" || true; }
live(){ echo "root=$(code /) app=$(code '/app?shop=probe.myshopify.com') plan=$(code '/app/plan?shop=probe.myshopify.com')"; }
wait_up(){ for _ in $(seq 1 45); do [ "$(code /)" = 200 ] && return 0; sleep "$PAUSE"; done; return 1; }
restore(){ docker rm -f "$NAME" >/dev/null 2>&1 || true; docker rename "$OLD" "$NAME"; docker start "$NAME" >/dev/null; }
# 1 when the migration has finished in that database file, else 0.
migrated(){ node -e "const D=require('$SQLITE_MOD');const d=new D(process.argv[1],{readonly:true});
  const t=d.prepare(\"select count(*) n from sqlite_master where type='table' and name='ReviewPrompt'\").get().n;
  const m=d.prepare('select count(*) n from _prisma_migrations where migration_name=? and finished_at is not null').get('$MIGRATION').n;
  console.log(t&&m?1:0)" "$1"; }

if [ "$MODE" = rollback ]; then
  # The new table stays: the old version ignores it, and the merchants' answers are kept.
  docker inspect "$OLD" >/dev/null 2>&1 || die "no $OLD container"
  docker stop "$NAME" >/dev/null; restore; wait_up || die "old container did not answer"
  say "ROLLED BACK: $(live)"; exit 0
fi

cd "$REPO"
[ "${NOFETCH:-}" ] || git fetch -q origin "$BRANCH:refs/remotes/origin/$BRANCH"
FULL=$(git rev-parse "$FULL^{commit}")
[ -z "$(git status --porcelain --untracked-files=no)" ] || die "repo has local changes"
[ "$(git diff --name-only "$FULL~1" "$FULL" | tr '\n' ' ')" = "$FILES " ] || die "commit touches other files"
# The live repo may lack only the pixel extension commits, which ship through Shopify.
git diff --quiet "$FULL~1" HEAD -- . ':!app/web-pixel.test.js' ':!extensions' || die "live repo differs from the tested base"
grep -q '"review-status"' "$PANEL/server.js" || die "deploy the panel first: bash review-panel.sh go"
for f in app/routes/app._index.jsx app/routes/webhooks.shop.redact.jsx app/tagioo.server.js prisma/schema.prisma package.json pnpm-lock.yaml; do
  [ "$(docker exec "$NAME" sha1sum "/app/$f" | cut -d' ' -f1)" = "$(git show "HEAD:$f" | sha1sum | cut -d' ' -f1)" ] || die "running $f differs from the repo"
done
[ "$(docker port "$NAME")" = "3000/tcp -> 127.0.0.1:3200" ] || die "unexpected port"
[ "$(docker inspect -f '{{range .Mounts}}{{.Source}}:{{.Destination}} {{end}}' "$NAME")" = "$DB:/app/prisma/dev.sqlite " ] || die "unexpected mounts"
[ "$(docker inspect -f '{{.HostConfig.RestartPolicy.Name}}' "$NAME")" = unless-stopped ] || die "unexpected restart policy"
diff <(docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$NAME" | grep -vE '^(PATH|NODE_VERSION|YARN_VERSION|NODE_ENV|HOSTNAME)=' | grep -v '^$' | sort) \
     <(grep -vE '^\s*(#|$)' "$ENVFILE" | grep -vE '^NODE_ENV=' | sort) >/dev/null || die "running env differs from $ENVFILE"
docker inspect "$OLD" >/dev/null 2>&1 && die "$OLD already exists"
CUR=$(docker inspect -f '{{.Config.Image}}' "$NAME"); BEFORE=$(live)
echo "running $CUR, $BEFORE, migration applied: $(migrated "$DB")"
[ "$MODE" = check ] && { say "CHECK OK, nothing changed"; exit 0; }
[ "$MODE" = go ] || die "use check, go or rollback"

BK=$ROOT/var/backups/tagioo-app-$(date -u +%Y%m%dT%H%M%SZ); mkdir -p "$BK"; chmod 700 "$BK"
node -e "const D=require('$SQLITE_MOD');new D('$DB',{readonly:true}).backup('$BK/dev.sqlite').then(()=>console.log('database copy ok'))"
[ -s "$BK/dev.sqlite" ] || die "database copy failed, live untouched"
echo "$CUR" > "$BK/previous-image.txt"; git rev-parse HEAD > "$BK/previous-head.txt"
say "build $IMAGE"
B=$BK/src; mkdir "$B"; git archive HEAD | tar -x -C "$B"
git diff "$FULL~1" "$FULL" | (cd "$B" && patch -p1 -s) || die "patch failed"
docker build -q -t "$IMAGE" "$B" > "$BK/build.log" 2>&1 || { tail -20 "$BK/build.log"; die "build failed, live untouched"; }
docker run --rm --network none "$IMAGE" sh -c 'node --test app/*.test.js' > "$BK/test.log" 2>&1 || { grep -E '^not ok' "$BK/test.log"; die "tests failed, live untouched"; }
grep -E '^# (pass|fail)' "$BK/test.log"

say "test container, no network, copy of the database"
cp "$BK/dev.sqlite" "$BK/canary.sqlite"
docker rm -f "$NAME-canary" >/dev/null 2>&1 || true
docker run -d --name "$NAME-canary" --network none --env-file "$ENVFILE" -v "$BK/canary.sqlite:/app/prisma/dev.sqlite" "$IMAGE" >/dev/null
CAN=""
for _ in $(seq 1 30); do sleep "$PAUSE"
  CAN=$(docker exec "$NAME-canary" node -e '
    const s=async p=>(await fetch("http://127.0.0.1:3000"+p,{redirect:"manual",headers:{"user-agent":"curl/8"}})).status;
    (async()=>console.log(`root=${await s("/")} app=${await s("/app?shop=probe.myshopify.com")} plan=${await s("/app/plan?shop=probe.myshopify.com")}`))().catch(()=>process.exit(1))' 2>/dev/null) && break
done
[ "$CAN" = "$BEFORE" ] || docker logs --tail 30 "$NAME-canary"
docker rm -f "$NAME-canary" >/dev/null
MIG=$(migrated "$BK/canary.sqlite")
echo "live $BEFORE / test $CAN, migration on the copy: $MIG"
[ "$CAN" = "$BEFORE" ] || die "test container answers differ, live untouched"
[ "$MIG" = 1 ] || die "migration did not run on the copy, live untouched"

say "swap"
docker stop "$NAME" >/dev/null; docker rename "$NAME" "$OLD"
if docker run -d --name "$NAME" --restart unless-stopped --env-file "$ENVFILE" -p 127.0.0.1:3200:3000 -v "$DB:/app/prisma/dev.sqlite" "$IMAGE" >/dev/null && wait_up && [ "$(live)" = "$BEFORE" ] && [ "$(migrated "$DB")" = 1 ]; then
  git -c user.name=deploy -c user.email=deploy@localhost cherry-pick -x "$FULL" >/dev/null || { git cherry-pick --abort; echo "NOTE: cherry-pick into the repo failed, the app itself is live"; }
  echo "public $(curl -s -o /dev/null -w '%{http_code}' --max-time 10 https://connect.tagioo.com/), $(docker ps --filter "name=^$NAME\$" --format '{{.Image}} {{.Status}}')"
  say "DEPLOY DONE, backup $BK"
else
  docker logs --tail 30 "$NAME" || true; restore; wait_up || die "old container restored but it does not answer"; die "new version did not answer, old container restored and running"
fi
