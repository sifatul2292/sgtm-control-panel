#!/bin/bash
# Tagioo panel deploy: Shopify review flow (activation check and founder emails).
# Run ON THE VPS as root:  bash review-panel.sh check | go | rollback
# Deploy this BEFORE review-app.sh.
# Changes server.js, public/app.js, the app.js version in public/index.html, and adds
# shopify-review-flow.js. Live files have code this branch lacks, so they get exact edits that
# must each match once. It also takes Shopify out of the older review requests (review-ask.js
# emails and the dashboard review card); WooCommerce keeps both.
# Never touches nginx, Docker, .env, data/, the blog or the sGTM containers. Sends no email:
# founder emails stay in dry-run until TAGIOO_FOUNDER_EMAILS=on is set.
set -u
APP=${APP:-/var/www/tagioo}
BRANCH=${BRANCH:-origin/fix/shopify-founding-emails}
NEW=f53969b             # the reviewed change
BASE=3050985            # last commit before it
PM2_APP=sgtm-control-panel
WORK=${WORK:-/root/tagioo-review-20261224}
BACKUPS=${BACKUPS:-/var/backups}
URL=${URL:-http://127.0.0.1:3100}
FILES="server.js public/app.js public/index.html"
MODULE=shopify-review-flow.js

die(){ echo "STOPPED: $*"; exit 1; }
cd "$APP" || die "no folder $APP"
mkdir -p "$WORK/stage/public" "$WORK/stage/test" && chmod 700 "$WORK" || die "cannot write $WORK"

cat > "$WORK/edit.cjs" <<'JS'
const fs = require("fs"), [mine, live, file] = process.argv.slice(2);
let s = fs.readFileSync(live, "utf8");
// Collect every mismatch before stopping, each with the live lines that look closest.
const problems = [];
const report = (text, word) => problems.push(text + (word ? s.split("\n").map((l, i) => "      live " + (i + 1) + ": " + l.slice(0, 180)).filter((l) => l.includes(word)).slice(0, 6).map((l) => "\n" + l).join("") : ""));
const finish = () => {
  if (problems.length) { console.log(problems.length + " mismatch(es) in " + file + ":\n" + problems.map((p) => "  - " + p).join("\n")); process.exit(1); }
  fs.writeFileSync(live, s); process.exit(0);
};
const once = (a, b, word) => { const n = s.split(a).length - 1; if (n !== 1) return report(n + " matches for: " + a.trim().slice(0, 200), word); s = s.replace(a, () => b); };
if (file === "public/app.js") {
  if (s.includes("Shopify stores are asked inside the Tagioo app")) throw Error("already applied");
  once('  if (externalBillingProvider(data) === "shopify") return "shopify";\n  const platform = String((data.tracking || {}).platform || "").toLowerCase();\n  return REVIEW_LINKS[platform] ? platform : "";\n',
    '  // Shopify stores are asked inside the Tagioo app instead, all of them the same way.\n  if (externalBillingProvider(data) === "shopify") return "";\n  const platform = String((data.tracking || {}).platform || "").toLowerCase();\n  return platform === "woocommerce" ? platform : "";\n', "eviewPlatform");
  finish();
}
const m = fs.readFileSync(mine, "utf8");
const cut = (from, to) => { const i = m.indexOf(from), j = m.indexOf(to, i); if (i < 0 || j < 0) throw Error("missing in new code: " + from); return m.slice(i, j); };
const before = (anchor, from, word) => once(anchor, cut(from, anchor) + anchor, word);
if (s.includes("founderEmailMode")) throw Error("already applied");
// Everything the new code calls must exist in the live file.
for (const name of ["localDateKey", "addDays", "isPurchaseLineForTransaction", "scopedTrackingEntries", "normalizeShopDomain", "primaryContainerId", "customerAccessLogPaths", "withDbLock", "readDatabase", "writeDatabase", "jsonResponse", "htmlToPlainText"])
  if (!new RegExp("(function " + name + "\\(|import \\{[^}]*\\b" + name + "\\b[^}]*\\})").test(s)) report("live server.js has no " + name, name);
if (!/\beventStore\b/.test(s)) report("live server.js has no eventStore");

// The names imported from shopify-workspace.js differ between versions, so match the module only.
const line = (s.match(/^import \{[^}\n]*\} from "\.\/shopify-workspace\.js";\n/m) || [""])[0];
if (line) once(line, cut("import { founderEmailContent,", "import { findShopifyWorkspace,") + line); else report("no import of ./shopify-workspace.js", "shopify-workspace");
before('  brevoApiKey: process.env.BREVO_API_KEY || "",\n', "  // Founder emails to Shopify stores 3 and 7 days", "brevoApiKey:");
// sendEmail: plain-text option, sender name, reply address, provider status. The live version
// may also have the "headers" option of the older review emails, which stays.
before("// Never throws — email failure must not break a signup or payment handler.\n", "// `text` replaces the HTML shell", "Never throws");
const withHeaders = s.includes("async function sendEmail({ to, subject, bodyHtml, headers }) {");
once("async function sendEmail({ to, subject, bodyHtml" + (withHeaders ? ", headers" : "") + " }) {",
  'async function sendEmail({ to, subject, bodyHtml = "", text = "", fromName = "Tagioo", replyTo = config.emailReplyTo' + (withHeaders ? ", headers" : "") + " }) {", "function sendEmail(");
once("from: `Tagioo <${fromAddr}>`,", "from: `${fromName} <${fromAddr}>`,", "from: `");
once("            html,\n            text: htmlToPlainText(html),\n", "            ...(text ? { text } : { html, text: htmlToPlainText(html) }),\n", "htmlToPlainText(html)");
once("...(config.emailReplyTo ? { reply_to: config.emailReplyTo } : {})", "...(replyTo ? { reply_to: replyTo } : {})", "reply_to");
once('sender: { name: "Tagioo", email: fromAddr },', "sender: { name: fromName, email: fromAddr },", "sender: {");
once("            htmlContent: html,\n            textContent: htmlToPlainText(html),\n", "            ...(text ? { textContent: text } : { htmlContent: html, textContent: htmlToPlainText(html) }),\n", "htmlContent");
once("...(config.emailReplyTo ? { replyTo: { email: config.emailReplyTo } } : {})", "...(replyTo ? { replyTo: { email: replyTo } } : {})", "replyTo:");
once("    return { ok: r.ok };\n  } catch (e) {\n    console.error(`[email] send error for \"${subject}\":`, e.message);\n    return { ok: false };\n",
  "    return { ok: r.ok, status: r.status };\n  } catch (e) {\n    console.error(`[email] send error for \"${subject}\":`, e.message);\n    return { ok: false, status: 0 };\n", "ok: r.ok");
before("// Sends one recovered purchase: direct Meta CAPI first", "// A purchase Tagioo sent from the server for one of these orders", "recovered purchase");
before('      if (payload.intent === "billing-offer") {\n', '      if (payload.intent === "review-status") {', "payload.intent ===");
before("// Persist daily event snapshots in the background.", "// ── Founder emails to Shopify stores", "daily event snapshots");
// The older review emails choose stores by purchase count and skip open tickets.
once("    if (!platform) continue;\n    const account =", "    // Shopify stores are asked by shopify-review-flow.js instead, all of them the same way.\n    if (platform !== \"woocommerce\") continue;\n    const account =", "if (!platform)");
finish();
JS

same(){ # file, wanted "added removed"
  got=$(git diff --no-index --numstat "$1" "$WORK/stage/$1" | cut -f1,2 | tr '\t' ' ')
  echo "$1: +/- $got (expected $2)"; [ "$got" = "$2" ] || die "$1 changes differ from the reviewed ones"
}

build(){
  [ "${NOFETCH:-}" ] || git fetch -q origin "${BRANCH#origin/}:refs/remotes/$BRANCH" || die "git fetch failed"
  for c in "$NEW" "$BASE"; do git cat-file -e "$c^{commit}" 2>/dev/null || die "commit $c is missing"; done
  echo "deploying $(git log --oneline -1 "$NEW")"
  [ -f .env ] && grep -qE '^[[:space:]]*(export )?TAGIOO_FOUNDER_EMAILS=["'\'']?on' .env && die "TAGIOO_FOUNDER_EMAILS is already on: emails would go out at once"
  [ -f review-ask.js ] || die "live review-ask.js is missing, the live panel is not what this script was made for"
  # Live modules next to the staged server.js, so tests run against what is really installed.
  cp ./*.js package.json "$WORK/stage/" || die "cannot stage the live modules"
  ln -sfn "$APP/node_modules" "$WORK/stage/node_modules"
  git show "$NEW:$MODULE" > "$WORK/stage/$MODULE" || die "cannot read $MODULE"
  git show "$NEW:test/shopify-review-flow.test.js" > "$WORK/stage/test/review.test.js" || die "cannot read the tests"
  git show "$NEW:server.js" > "$WORK/new.tmp" || die "cannot read server.js"
  bad=""
  for f in server.js public/app.js; do
    cp "$f" "$WORK/stage/$f"
    node "$WORK/edit.cjs" "$WORK/new.tmp" "$WORK/stage/$f" "$f" || bad="$bad $f"
  done
  [ -z "$bad" ] || die "live code differs from what this script expects:$bad. Nothing changed, send this output back"
  for f in server.js public/app.js; do node --check "$WORK/stage/$f" || die "syntax error in $f"; done
  # Exactly the reviewed lines, plus the few that take Shopify out of the older requests.
  same server.js "$(git diff --numstat "$BASE" "$NEW" -- server.js | awk '{print $1+2, $2+1}')"
  same public/app.js "3 2"
  node -e '
    const fs=require("fs"),[live,out]=process.argv.slice(1);const h=fs.readFileSync(live,"utf8"),re=/\/app\.js\?v=(\d+)/g,m=[...h.matchAll(re)];
    if(m.length!==1)throw Error("app.js version found "+m.length+" times");const v=Math.max(+m[0][1]+1,153);
    fs.writeFileSync(out,h.replace(re,"/app.js?v="+v));console.log("app.js version "+m[0][1]+" -> "+v)' public/index.html "$WORK/stage/public/index.html" || die "index.html"
  # These tests never start the server, read .env or send anything.
  ( cd "$WORK/stage" && SERVER_JS="$WORK/stage/server.js" node --test test/review.test.js ) > "$WORK/test.log" 2>&1; rc=$?
  grep -E "(tests|pass|fail) [0-9]+$" "$WORK/test.log"; [ $rc = 0 ] || die "tests failed, see $WORK/test.log"
  echo "CHECK OK, nothing live changed"
}
restart(){ pm2 restart "$PM2_APP" --update-env > "$WORK/pm2.log" 2>&1; }
code(){ curl -s -m 5 -o /dev/null -w '%{http_code}' "$URL$1"; }
verify(){ for _ in $(seq 1 25); do sleep "${WAIT:-1}"; [ "$(code /login)" = 200 ] && sleep "${WAIT:-3}" && [ "$(code /login)" = 200 ] && return 0; done; return 1; }
restore(){ for f in $FILES; do cp "$1/$f" "$f" || die "restore of $f failed, backup is in $1"; done; }
containers(){ docker ps -q --filter name=sgtm- | wc -l | tr -d ' '; }

case "${1:-check}" in
  check) build;;
  go) build
    B=$BACKUPS/tagioo-panel-$(date -u +%Y%m%dT%H%M%SZ); mkdir -p "$B/public" && chmod 700 "$B" || die "backup folder"
    for f in $FILES; do cp -p "$f" "$B/$f" || die "backup of $f failed"; done
    echo "$B" > "$WORK/last-backup"; before=$(containers)
    # The module first: server.js imports it. It is new and unused by the old server.js, so a
    # rollback can leave it in place.
    cat "$WORK/stage/$MODULE" > "$MODULE" || die "copy of $MODULE failed, nothing else changed"
    for f in $FILES; do cat "$WORK/stage/$f" > "$f" || { restore "$B"; die "copy failed, backup restored"; }; done
    if restart && verify; then echo "DEPLOY DONE, backup $B, sGTM containers $before -> $(containers)"
    else restore "$B"; restart; verify && die "new version did not answer, old version restored and running"; die "old version restored but the panel does not answer: pm2 logs $PM2_APP"; fi;;
  rollback) B=$(cat "$WORK/last-backup") || die "no backup"; restore "$B"; restart && verify && echo "ROLLED BACK to $B" || die "rolled back, but the panel does not answer";;
  *) die "use check, go or rollback";;
esac
