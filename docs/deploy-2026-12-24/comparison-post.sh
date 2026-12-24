#!/bin/bash
# Puts the "Tagioo vs Stape vs Elevar" post on the server. The daily publisher
# (scripts/publish-blog.sh) makes it live on its date, 2026-12-28.
# Run on the VPS:
#   bash comparison-post.sh check      changes nothing
#   bash comparison-post.sh go         backs up, then adds the files
#   bash comparison-post.sh rollback   puts the previous files back
# Blog source files and images only. No restart; nginx, Docker, .env and live pages are not touched.
set -u
APP=${APP:-/var/www/tagioo}
REF=${REF:-origin/fix/shopify-founding-emails}
BASE=1a3fa28
KEEP=${KEEP:-/var/backups/tagioo-comparison-post.tgz}
SLUG=tagioo-vs-stape-vs-elevar
CHANGED="docs/marketing/blog/stape-alternative.md docs/marketing/blog/stape-vs-elevar.md"
NEW="docs/marketing/blog/$SLUG.md
public/assets/blog/$SLUG-choose.svg
public/assets/blog/$SLUG-units.svg
public/assets/blog/$SLUG-who-does-what.svg
public/assets/blog/covers/$SLUG.jpg"
cd "$APP" || exit 1
stop(){ echo "STOPPED: $*"; exit 1; }
hash(){ git hash-object "$1" 2>/dev/null; }

check(){
  git fetch -q origin fix/shopify-founding-emails || stop "cannot reach GitHub"
  for f in $NEW $CHANGED; do git cat-file -e "$REF:$f" 2>/dev/null || stop "$f is not in $REF"; done
  for f in $CHANGED; do
    [ -f "$f" ] || stop "$f is missing on this server"
    h=$(hash "$f")
    [ "$h" = "$(git rev-parse "$BASE:$f")" ] || [ "$h" = "$(git rev-parse "$REF:$f")" ] || stop "$f was changed on this server"
  done
  for f in $NEW; do
    [ ! -e "$f" ] || [ "$(hash "$f")" = "$(git rev-parse "$REF:$f")" ] || stop "$f exists here with other content"
  done
  [ -f scripts/publish-blog.sh ] || stop "scripts/publish-blog.sh is missing"
  crontab -l 2>/dev/null | grep -q 'publish-blog.sh cron' || echo "NOTE: the daily publisher is not in crontab. Run: bash scripts/publish-blog.sh install"
  echo "Check OK"
}

case "${1:-}" in
  check) check;;
  go)
    check
    [ -e "$KEEP" ] || tar czf "$KEEP" $CHANGED || stop "cannot write the backup $KEEP"
    for f in $NEW $CHANGED; do
      git show "$REF:$f" > "$f.tmp" && mv "$f.tmp" "$f" || { rm -f "$f.tmp"; stop "could not write $f. Run: rollback"; }
    done
    for f in $NEW $CHANGED; do [ "$(hash "$f")" = "$(git rev-parse "$REF:$f")" ] || stop "$f is not right. Run: rollback"; done
    echo "DONE. Backup: $KEEP"
    bash scripts/publish-blog.sh status | grep -E "^Today|$SLUG";;
  rollback)
    [ -f "$KEEP" ] || stop "no backup at $KEEP"
    [ ! -f "public/blog/$SLUG.html" ] || stop "the post is already live; take it offline by hand"
    tar xzf "$KEEP" && rm -f $NEW && echo "Previous files are back";;
  *) sed -n '2,8p' "$0"; exit 1;;
esac
