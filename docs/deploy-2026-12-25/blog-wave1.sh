#!/bin/bash
# Puts the new blog dates and the 22 new posts (2026-12-30 to 2027-01-12) on the server.
# The daily publisher (scripts/publish-blog.sh) then makes each post live on its date.
# Run it before 2026-12-29, New York time.
#   bash blog-wave1.sh check      changes nothing
#   bash blog-wave1.sh go         backs up, then writes the files
#   bash blog-wave1.sh rollback   puts the previous files back
# Blog source files and images only. No restart; nginx, Docker, .env and live pages are not touched.
set -u
APP=${APP:-/var/www/tagioo}
BRANCH=fix/shopify-founding-emails
REF=${REF:-origin/$BRANCH}
BASES="1a3fa28 6589070"          # versions the server may have now
KEEP=${KEEP:-/var/backups/tagioo-blog-wave1.tgz}
ADDED=$KEEP.added
TODAY=${BLOG_TODAY:-$(TZ=America/New_York date +%F)}
cd "$APP" || exit 1
stop(){ echo "STOPPED: $*"; exit 1; }
files(){ git diff --name-only --diff-filter=AM 1a3fa28 "$REF" -- docs/marketing/blog public/assets/blog; }
want(){ git rev-parse -q --verify "$REF:$1"; }
have(){ git hash-object "$1" 2>/dev/null; }

check(){
  [ -n "${SKIP_FETCH:-}" ] || git fetch -q origin "$BRANCH" || stop "cannot reach GitHub"
  LIST=$(files); [ -n "$LIST" ] || stop "nothing to copy. Is the commit pushed?"
  for f in $LIST; do
    [ -e "$f" ] || continue
    h=$(have "$f"); ok=$(want "$f")
    for b in $BASES; do ok="$ok $(git rev-parse -q --verify "$b:$f")"; done
    case " $ok " in *" $h "*) ;; *) stop "$f was changed on this server";; esac
  done
  # A live post must not get a future date: the next build would take it offline.
  for f in $(echo "$LIST" | grep '^docs/marketing/blog/'); do
    d=$(git show "$REF:$f" | sed -n 's/^published: *//p' | head -1)
    [ ! -f "public/blog/$(basename "$f" .md).html" ] || [[ ! "$d" > "$TODAY" ]] || stop "$(basename "$f" .md) is already live, but its new date is $d"
  done
  [ -f scripts/publish-blog.sh ] || stop "scripts/publish-blog.sh is missing"
  crontab -l 2>/dev/null | grep -q 'publish-blog.sh cron' || echo "NOTE: the daily publisher is not in crontab. Run: bash scripts/publish-blog.sh install"
  echo "Check OK: $(echo "$LIST" | wc -l | tr -d ' ') files"
}

case "${1:-}" in
  check) check;;
  go)
    check
    if [ ! -e "$KEEP" ]; then
      for f in $LIST; do [ -e "$f" ] || echo "$f"; done > "$ADDED"
      for f in $LIST; do [ ! -e "$f" ] || echo "$f"; done | tar czf "$KEEP" -T - || stop "cannot write the backup $KEEP"
    fi
    for f in $LIST; do
      mkdir -p "$(dirname "$f")"
      git show "$REF:$f" > "$f.tmp" && mv "$f.tmp" "$f" || { rm -f "$f.tmp"; stop "could not write $f. Run: rollback"; }
    done
    for f in $LIST; do [ "$(have "$f")" = "$(want "$f")" ] || stop "$f is not right. Run: rollback"; done
    echo "DONE. Backup: $KEEP"
    bash scripts/publish-blog.sh status | head -30;;
  rollback)
    [ -f "$KEEP" ] || stop "no backup at $KEEP"
    for f in $(grep '^docs/marketing/blog/' "$ADDED"); do
      s=$(basename "$f" .md); [ ! -f "public/blog/$s.html" ] || stop "$s is already live; ask before going back"
    done
    tar xzf "$KEEP" && while read -r f; do rm -f "$f"; done < "$ADDED" && rm -f "$KEEP" "$ADDED" && echo "Previous files are back";;
  *) sed -n '2,8p' "$0"; exit 1;;
esac
