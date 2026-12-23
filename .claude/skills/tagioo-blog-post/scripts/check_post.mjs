#!/usr/bin/env node
// Checks Tagioo blog posts (docs/marketing/blog/<slug>.md) against the writing brief before a build.
//   node check_post.mjs <slug|path> [...]   check posts
//   node check_post.mjs --all               check every post
//   node check_post.mjs --schedule          show the drip queue and the next free publish day
//   --verify-links                          also fetch outbound URLs and YouTube oEmbed (needs network)
// Errors (exit 1) break the build or the brief's hard rules. Warnings need a human decision.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, basename } from "node:path";
import { fileURLToPath } from "node:url";

const scriptRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const root = [process.cwd(), scriptRoot].find((d) => existsSync(join(d, "docs/marketing/blog")));
if (!root) {
  console.error("Run this from the sgtm-contro-panel repo (docs/marketing/blog not found).");
  process.exit(2);
}
const blogDir = join(root, "docs/marketing/blog");

// Keep in sync with CATEGORY_ORDER in scripts/build-blog.mjs.
const CATEGORIES = ["Getting started", "Ecommerce", "Meta", "Google", "TikTok", "Privacy", "Comparisons", "Troubleshooting", "Lead generation"];
const FAQ_RE = /^(frequently asked questions|faqs?|related questions)$/i;
const STOPWORDS = new Set(["a", "an", "the", "for", "to", "in", "of", "on", "and", "or", "vs", "with", "how", "what", "is", "does", "do", "your"]);
const RISKY = [
  [/\b100\s?% (of (your )?(events|data|conversions|purchases|sales|orders|traffic|visitors)|accura|tracking|data)/i, "absolute claim (100%)"],
  [/\bguarantee/i, "guarantee"],
  [/\bbypass/i, "bypass (fine only when saying it does NOT bypass consent)"],
  [/\b(evade|evading|circumvent)/i, "evading blockers is never the goal"],
  [/\bnever miss/i, "absolute claim (never miss)"],
  [/\b(captur|track|record|catch|send)\w* (every|all) (single )?(event|conversion|sale|purchase|order)s?\b/i, "absolute claim (every event)"],
  [/\bperfect(ly)? (accura|track|data)/i, "absolute claim (perfect)"],
  [/\brecover(s|ed)? (up to |about |around )?\d+\s?%/i, "specific % recovery promise"],
  [/\b(double|triple) your (sales|revenue|roas|conversions)\b/i, "result promise"],
  [/\b(boost|increase|grow)s? (your )?(sales|roas|revenue|conversions) by\b/i, "result promise"],
];
// "It's never a guaranteed return" or "does not bypass consent" is the honest version, not a claim.
const NEGATION = /\b(not|never|no|neither|nor|isn't|aren't|won't|can't|cannot|doesn't|don't|nothing|without)\b[^.?!]{0,40}$/i;
const AS_OF = /as of (january|february|march|april|may|june|july|august|september|october|november|december) \d{4}/i;
const COMPETITORS = /\b(stape|taggrs|elevar|jentis|addingwell|tracklution|analyzify|littledata|tealium)\b/i;
const BRITISH = /\b(optimis(e|ed|ing|ation)|analys(e|ed|ing)|colour|behaviour|favourite|organis(e|ed|ation)|catalogue|centre|licence)\b/i;

const todayNY = process.env.BUILD_DATE || new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const addDays = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);

// Same parsing rules as scripts/build-blog.mjs, so a value that looks fine here is read the same way there.
function parseFrontMatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return null;
  const meta = {};
  const lineOf = {};
  m[1].split("\n").forEach((line, i) => {
    const kv = line.match(/^(\w+):\s*(.*?)(?:\s+#.*)?\s*$/);
    if (kv) {
      meta[kv[1]] = kv[2].replace(/^(["'])(.*)\1$/, "$2");
      lineOf[kv[1]] = i + 2;
      if (/\s#/.test(line) && kv[1] !== "seoTitle") meta[`__cut_${kv[1]}`] = true;
    }
  });
  return { meta, lineOf, bodyStart: m[0].split("\n").length };
}

const allPosts = () =>
  readdirSync(blogDir).filter((f) => f.endsWith(".md")).sort().map((f) => {
    const slug = f.slice(0, -3);
    const fm = parseFrontMatter(readFileSync(join(blogDir, f), "utf8"));
    return { slug, meta: fm ? fm.meta : {} };
  });

const plain = (s) => s
  .replace(/`[^`]*`/g, " ")
  .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
  .replace(/[*_>#|]/g, " ")
  .replace(/\s+/g, " ")
  .trim();
const norm = (s) => plain(s).toLowerCase().replace(/[-/]/g, " ");
const hasTokens = (text, tokens) => tokens.every((t) => norm(text).includes(t));
const sentences = (s) => {
  const t = plain(s).replace(/\b(e\.g|i\.e|vs|etc|approx|U\.S|Mr|Dr)\./gi, "$1");
  return (t.match(/[.!?…]["')\]]*(\s+|$)/g) || []).length || 1;
};

function checkPost(file, posts, { verify }) {
  const slug = basename(file, ".md");
  const text = readFileSync(file, "utf8").replace(/\r/g, "");
  const out = [];
  const err = (line, msg) => out.push({ level: "ERROR", line, msg });
  const warn = (line, msg) => out.push({ level: "warn", line, msg });

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) err(0, `slug "${slug}" must be lowercase words joined by hyphens`);
  const fm = parseFrontMatter(text);
  if (!fm) return { slug, out: [{ level: "ERROR", line: 1, msg: "missing front matter (--- ... ---)" }], links: [], videos: [] };
  const { meta, lineOf } = fm;
  const L = (k) => lineOf[k] || 1;

  for (const k of ["title", "description", "category", "published", "updated", "summary"]) if (!meta[k]) err(1, `front matter missing "${k}" (build fails)`);
  for (const k of Object.keys(meta).filter((k) => k.startsWith("__cut_"))) warn(L(k.slice(6)), `"${k.slice(6)}" contains " #": the parser drops everything after it; quote or reword`);
  if (!meta.keyword) warn(1, `no "keyword" in front matter; keyword placement checks skipped`);
  if (meta.category && !CATEGORIES.includes(meta.category)) err(L("category"), `category "${meta.category}" is not one of: ${CATEGORIES.join(", ")}`);
  for (const k of ["published", "updated"]) if (meta[k] && !/^\d{4}-\d{2}-\d{2}$/.test(meta[k])) err(L(k), `${k} must be YYYY-MM-DD`);
  if (meta.updated && meta.published && meta.updated < meta.published) err(L("updated"), "updated is earlier than published");
  if (meta.description && (meta.description.length < 140 || meta.description.length > 160)) warn(L("description"), `description is ${meta.description.length} chars (brief: 140-160)`);
  if (meta.summary && meta.summary.length > 140) warn(L("summary"), `summary is ${meta.summary.length} chars (brief: 140 max)`);
  if (meta.seoTitle && meta.seoTitle.length > 60) warn(L("seoTitle"), `seoTitle is ${meta.seoTitle.length} chars (60 max)`);
  if (!meta.seoTitle && meta.title && meta.title.length + 9 > 65) warn(L("title"), `browser title "${meta.title} | Tagioo" is ${meta.title.length + 9} chars; add a seoTitle of 60 chars or fewer`);
  const slugs = new Set(posts.map((p) => p.slug));
  for (const r of (meta.related || "").split(",").map((s) => s.trim()).filter(Boolean)) if (!slugs.has(r)) err(L("related"), `related slug "${r}" does not exist`);
  if (meta.published > todayNY) {
    const clash = posts.filter((p) => p.slug !== slug && p.meta.published === meta.published).map((p) => p.slug);
    if (clash.length) warn(L("published"), `${meta.published} is also the publish day of ${clash.join(", ")} (one post per day)`);
  }

  // Walk the body the way the generator does: fences, headings, blocks and paragraphs.
  const lines = text.split("\n");
  const h2s = [];
  const paras = [];
  const images = [];
  const videos = [];
  const links = [];
  let h1 = null, inFence = false, tables = 0, takeaways = false, letsBegin = false, boldAnswer = null, faqQs = [], inFaq = false, lastAsOf = -Infinity;
  let para = null;
  const flush = () => { if (para) paras.push(para); para = null; };
  for (let i = fm.bodyStart - 1; i < lines.length; i++) {
    const line = lines[i];
    const n = i + 1;
    if (line.startsWith("```")) { flush(); inFence = !inFence; continue; }
    if (inFence) continue;
    if (!line.trim()) { flush(); continue; }
    const noCode = line.replace(/`[^`]*`/g, "");
    if (/<\/?[a-zA-Z][^>\n]{0,80}>/.test(noCode)) err(n, `raw HTML or an unfilled <placeholder>: ${noCode.match(/<\/?[a-zA-Z][^>\n]{0,80}>/)[0]}`);
    // A question heading ("### Does server-side tracking bypass ad blockers?") asks; it doesn't claim.
    for (const [re, why] of /^#{1,3} .*\?\s*$/.test(line) ? [] : RISKY) {
      const m = noCode.match(re);
      if (m && !NEGATION.test(noCode.slice(0, m.index))) warn(n, `risky phrase: ${why}`);
    }
    if (BRITISH.test(noCode)) warn(n, `British spelling "${noCode.match(BRITISH)[0]}" (US English)`);
    if (AS_OF.test(noCode)) lastAsOf = n;
    if (COMPETITORS.test(noCode) && /\$\s?\d/.test(noCode) && n - lastAsOf > 25) warn(n, `competitor price with no "as of <Month YYYY>" in this line or the 25 above`);
    for (const m of noCode.matchAll(/(!?)\[([^\]]*)\]\(([^)\s]+)/g)) if (!m[1]) links.push({ href: m[3], line: n });

    let m;
    if ((m = line.match(/^# (.+)/))) { flush(); h1 = { text: m[1], line: n }; continue; }
    if ((m = line.match(/^## (.+)/))) { flush(); h2s.push({ text: m[1].trim(), line: n }); inFaq = FAQ_RE.test(m[1].trim()); continue; }
    if ((m = line.match(/^### (.+)/))) { flush(); if (inFaq) faqQs.push({ text: m[1].trim(), line: n }); continue; }
    if ((m = line.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)\s*$/))) { flush(); images.push({ alt: m[1], src: m[2], caption: m[3], line: n }); continue; }
    if (line.startsWith("@[")) {
      flush();
      if ((m = line.match(/^@\[youtube\]\(([\w-]{11})\s+"([^"]+)"(?:\s+(\d{4}-\d{2}-\d{2}))?\)\s*$/))) videos.push({ id: m[1], title: m[2], date: m[3], line: n });
      else err(n, `malformed video line; use @[youtube](VIDEO_ID "Title (Channel)" YYYY-MM-DD)`);
      continue;
    }
    if (line.startsWith("|")) { flush(); if (!lines[i - 1]?.startsWith("|")) tables++; continue; }
    if (line.startsWith(">")) { flush(); if (/^>\s*\*\*Key takeaways\*\*/i.test(line)) takeaways = true; continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(line) || (/^\s{2,}\S/.test(line) && !para)) { flush(); continue; }
    if (/let's begin/i.test(line)) letsBegin = true;
    if (!boldAnswer && /^\*\*[^*]+\?\*\*/.test(line) && h2s.length === 0) boldAnswer = { line: n, start: true };
    if (!para) para = { line: n, text: "" };
    para.text += " " + line.trim();
    if (boldAnswer?.start && boldAnswer.line === para.line) boldAnswer.text = para.text;
  }
  flush();

  // Structure and voice.
  if (!h1) err(0, "no # H1 heading");
  if (!boldAnswer) warn(h1?.line || 0, `no bold direct answer before the first H2 ("**What is X?** X is ...")`);
  else {
    const words = plain(boldAnswer.text.replace(/^\s*\*\*[^*]+\*\*/, "")).split(" ").length;
    if (words < 30 || words > 75) warn(boldAnswer.line, `bold answer is ${words} words (brief: 40-60)`);
  }
  if (!takeaways) warn(0, `no "> **Key takeaways**" callout`);
  if (!letsBegin) warn(0, `no "So, why the wait? Let's begin." before the first H2`);
  // A bold lead-in label ("**1. Signal resilience.**") isn't a sentence, and a one-line run of short
  // questions reads fine, so only long paragraphs with 4+ sentences count.
  const long = paras.filter((p) => {
    const body = p.text.replace(/^\s*\*\*[^*]+\*\*/, "");
    return sentences(body) > 3 && plain(body).split(" ").length > 45;
  });
  if (long.length) warn(long[0].line, `${long.length} long paragraph(s) with 4+ sentences (house style 1-3), at lines ${long.map((p) => p.line).slice(0, 12).join(", ")}`);
  if (!h2s.some((h) => /\?$/.test(h.text))) warn(0, "no question-style H2s");
  if (!tables) warn(0, "no tables (comparisons and step overviews belong in tables)");

  // FAQ and sources order.
  const faqIdx = h2s.findIndex((h) => FAQ_RE.test(h.text));
  if (faqIdx === -1) err(0, `no "## Related questions" / "## Frequently asked questions" section`);
  else {
    if (faqIdx !== h2s.length - 1) err(h2s[faqIdx].line, `the FAQ must be the last H2; "${h2s[faqIdx + 1].text}" comes after it`);
    if (faqQs.length < 4 || faqQs.length > 8) warn(h2s[faqIdx].line, `FAQ has ${faqQs.length} questions (aim for 4-8)`);
    for (const q of faqQs) if (!q.text.endsWith("?")) warn(q.line, `FAQ heading should be a question: "${q.text}"`);
    if (!/^sources/i.test(h2s[faqIdx - 1]?.text || "")) warn(h2s[faqIdx].line, `"## Sources and further reading" should come right before the FAQ`);
  }

  // Keyword placement (all keyword words, ignoring small words, so "for"/"vs" order doesn't matter).
  if (meta.keyword) {
    const tokens = meta.keyword.toLowerCase().split(/[\s-]+/).filter((t) => t && !STOPWORDS.has(t));
    const first100 = plain(lines.slice((h1?.line || fm.bodyStart), lines.length).join(" ")).split(" ").slice(0, 100).join(" ");
    if (h1 && !hasTokens(h1.text, tokens)) warn(h1.line, `H1 lacks keyword words: ${tokens.filter((t) => !norm(h1.text).includes(t)).join(", ")}`);
    if (!hasTokens(first100, tokens)) warn(h1?.line || 0, `first 100 words lack keyword words: ${tokens.filter((t) => !norm(first100).includes(t)).join(", ")}`);
    if (!h2s.some((h) => hasTokens(h.text, tokens))) warn(0, `no H2 contains the keyword "${meta.keyword}"`);
    if (meta.description && !hasTokens(meta.description, tokens)) warn(L("description"), "description lacks the keyword");
    if (!tokens.every((t) => slug.includes(t.replace(/s$/, "")))) warn(0, `slug doesn't contain every keyword word (${tokens.join(" ")})`);
  }

  // Media.
  for (const im of images) {
    if (im.src.startsWith("/") && !existsSync(join(root, "public", im.src.split("?")[0]))) err(im.line, `image not found: public${im.src} (build fails)`);
    if (im.alt.length < 40) warn(im.line, "image alt text is short; describe what the diagram shows");
    if (!im.caption) warn(im.line, "image has no caption");
  }
  if (images.length < 3) warn(0, `${images.length} diagram(s) (brief: 3-5 for a long guide)`);
  if (!videos.length) warn(0, "no videos (brief: 2-4 verified videos for a long guide)");
  for (const v of videos) if (!v.date) warn(v.line, `video ${v.id} has no upload date (no VideoObject schema)`);

  // Links.
  const internal = links.filter((l) => l.href.startsWith("/") && !l.href.startsWith("/assets/"));
  const external = links.filter((l) => /^https?:\/\//.test(l.href) && !/^https?:\/\/(www\.)?tagioo\.com/.test(l.href));
  for (const l of internal) {
    const m = l.href.match(/^\/blog\/([^#?]+)/);
    if (m && !slugs.has(m[1])) err(l.line, `broken internal link ${l.href} (build fails)`);
  }
  if (new Set(internal.map((l) => l.href.split("#")[0])).size < 4) warn(0, `${internal.length} internal links (brief: 4+)`);
  if (external.length < 2) warn(0, `${external.length} outbound links (brief: 2-4 authoritative sources)`);

  const words = plain(lines.slice(fm.bodyStart).join(" ")).split(" ").length;
  return { slug, meta, out, links: external, videos, stats: { words, h2: h2s.length, faq: faqQs.length, tables, images: images.length, videos: videos.length, internal: internal.length, external: external.length } };
}

async function verifyRemote(result) {
  const extra = [];
  const get = async (url) => {
    const ctl = AbortSignal.timeout(12000);
    const headers = { "user-agent": "Mozilla/5.0 (Macintosh) TagiooBlogCheck/1.0" };
    let res = await fetch(url, { method: "HEAD", redirect: "follow", signal: ctl, headers }).catch(() => null);
    if (!res || res.status >= 400) res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(12000), headers }).catch((e) => ({ status: 0, error: e.message }));
    return res;
  };
  for (const l of [...new Map(result.links.map((l) => [l.href, l])).values()]) {
    const res = await get(l.href);
    if (!res.status) extra.push({ level: "warn", line: l.line, msg: `could not load ${l.href} (${res.error})` });
    else if (res.status >= 400) extra.push({ level: "warn", line: l.line, msg: `${l.href} returned ${res.status}${res.status === 403 ? " (may block bots; open it by hand)" : ""}` });
  }
  for (const v of result.videos) {
    const res = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${v.id}&format=json`, { signal: AbortSignal.timeout(12000) }).catch(() => null);
    if (!res) extra.push({ level: "warn", line: v.line, msg: `could not reach YouTube to verify ${v.id}` });
    else if (!res.ok) extra.push({ level: "ERROR", line: v.line, msg: `video ${v.id} is missing, private or not embeddable (oEmbed ${res.status})` });
    else {
      const o = await res.json();
      extra.push({ level: "info", line: v.line, msg: `video ${v.id}: "${o.title}" by ${o.author_name}; caption says "${v.title}"` });
      if (COMPETITORS.test(`${o.title} ${o.author_name}`)) extra.push({ level: "warn", line: v.line, msg: `video ${v.id} features a competitor (${`${o.title} ${o.author_name}`.match(COMPETITORS)[0]}); prefer a neutral or official video` });
    }
  }
  result.out.push(...extra);
}

function schedule(posts) {
  const dated = posts.filter((p) => p.meta.published).sort((a, b) => a.meta.published.localeCompare(b.meta.published));
  const live = dated.filter((p) => p.meta.published <= todayNY);
  const queued = dated.filter((p) => p.meta.published > todayNY);
  console.log(`Today (America/New_York): ${todayNY}`);
  console.log(`Live by date: ${live.length} posts (actually live only once the build has run on the server)`);
  console.log(queued.length ? "Queued:" : "Queued: none");
  for (const p of queued) console.log(`  ${p.meta.published}  ${p.slug}`);
  const last = dated.length ? dated[dated.length - 1].meta.published : todayNY;
  const taken = new Set(queued.map((p) => p.meta.published));
  const gaps = [];
  for (let d = addDays(todayNY, 1); d < last; d = addDays(d, 1)) if (!taken.has(d)) gaps.push(d);
  if (gaps.length) console.log(`Free days inside the queue: ${gaps.join(", ")}`);
  console.log(`Next free day after the queue: ${last < todayNY ? addDays(todayNY, 1) : addDays(last, 1)}`);
}

const args = process.argv.slice(2);
const verify = args.includes("--verify-links");
const posts = allPosts();
if (args.includes("--schedule")) { schedule(posts); process.exit(0); }
const targets = args.includes("--all")
  ? posts.map((p) => join(blogDir, `${p.slug}.md`))
  : args.filter((a) => !a.startsWith("--")).map((a) => (a.endsWith(".md") ? a : join(blogDir, `${a}.md`)));
if (!targets.length) {
  console.log("Usage: node check_post.mjs <slug|path> [...] | --all | --schedule  [--verify-links]");
  process.exit(2);
}

let errors = 0;
for (const file of targets) {
  if (!existsSync(file)) { console.log(`\n✗ ${file}: not found`); errors++; continue; }
  const r = checkPost(file, posts, { verify });
  if (verify) await verifyRemote(r);
  const e = r.out.filter((o) => o.level === "ERROR").length;
  const w = r.out.filter((o) => o.level === "warn").length;
  errors += e;
  const s = r.stats;
  console.log(`\n${e ? "✗" : "✓"} ${r.slug}  (${r.meta?.published || "no date"})  ${e} error(s), ${w} warning(s)`);
  if (s) console.log(`  ~${s.words} words · ${s.h2} H2 · ${s.faq} FAQ · ${s.tables} tables · ${s.images} diagrams · ${s.videos} videos · ${s.internal} internal / ${s.external} outbound links`);
  const order = { ERROR: 0, warn: 1, info: 2 };
  for (const o of r.out.sort((a, b) => order[a.level] - order[b.level] || a.line - b.line)) console.log(`  ${o.level.padEnd(5)} ${o.line ? `line ${o.line}: ` : ""}${o.msg}`);
}
process.exit(errors ? 1 : 0);
