#!/bin/bash
# Publishes blog posts on their `published:` day, at a different time each day (08:00-17:59 New York).
#   bash scripts/publish-blog.sh install   check every 10 minutes (adds one crontab line)
#   bash scripts/publish-blog.sh status    what is waiting, and today's time
#   bash scripts/publish-blog.sh now       publish today's post right away
#   bash scripts/publish-blog.sh remove    stop
# Only rebuilds static blog files. No pm2 restart; nginx, Docker and .env are not touched.
# If the build fails, the previous files are put back.
set -u
cd "$(dirname "$0")/.." || exit 1
APP=$PWD
PATH=$PATH:/usr/local/bin:/usr/bin:$(ls -d "$HOME"/.nvm/versions/node/*/bin 2>/dev/null | tail -1)
LOG=${BLOG_LOG:-/var/log/tagioo-blog.log}
KEEP=${BLOG_BACKUP:-/var/backups/tagioo-blog-previous.tgz}
FILES="public/blog public/sitemap.xml public/llms.txt public/landing.html"
TODAY=${BLOG_TODAY:-$(TZ=America/New_York date +%F)}
NOW=${BLOG_NOW:-$(TZ=America/New_York date +%H:%M)}
# Same answer all day, different every day.
SLOT=$((480 + $(printf %s "tagioo-$TODAY" | cksum | cut -d' ' -f1) % 600))
AT=$(printf '%02d:%02d' $((SLOT / 60)) $((SLOT % 60)))

waiting(){ # prints "date slug" for posts that have no page yet
  for f in docs/marketing/blog/*.md; do
    slug=$(basename "$f" .md)
    d=$(sed -n 's/^published: *//p' "$f" | head -1 | tr -d '"\r ')
    [ -n "$d" ] && [ ! -f "public/blog/$slug.html" ] && echo "$d $slug"
  done | sort
}
due(){ waiting | while read -r d s; do [[ "$d" > "$TODAY" ]] || echo "$s"; done; }

publish(){
  posts=$(due); [ -n "$posts" ] || return 0
  tar czf "$KEEP" $FILES || { echo "$(date) STOPPED: cannot write the backup $KEEP"; return 1; }
  if out=$(BUILD_DATE=$TODAY node scripts/build-blog.mjs 2>&1) && [ -z "$(due)" ]; then
    echo "$(date) published: $(echo $posts)"
  else
    tar xzf "$KEEP"; for s in $posts; do rm -f "public/blog/$s.html"; done
    echo "$(date) FAILED, previous files are back: $(echo "$out" | tail -5)"; return 1
  fi
}

case "${1:-status}" in
  cron) [[ "$NOW" < "$AT" ]] || publish >> "$LOG" 2>&1;;
  now) publish; waiting | sed 's/^/waiting: /';;
  install)
    (crontab -l 2>/dev/null | grep -v 'publish-blog.sh cron'; echo "*/10 * * * * flock -n /tmp/tagioo-blog.lock bash $APP/scripts/publish-blog.sh cron") | crontab - && echo "Installed. Log: $LOG"
    bash "$0" status;;
  remove) crontab -l 2>/dev/null | grep -v 'publish-blog.sh cron' | crontab - && echo "Removed";;
  status) echo "Today $TODAY, publish time $AT New York"; waiting | sed 's/^/waiting: /';;
  *) sed -n '2,7p' "$0"; exit 1;;
esac
