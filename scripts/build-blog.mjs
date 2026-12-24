#!/usr/bin/env node
// Builds the static blog from Markdown sources.
//   docs/marketing/blog/<slug>.md  ->  public/blog/<slug>.html
// Also rewrites the post list in public/blog/index.html and regenerates public/sitemap.xml.
// No dependencies: a small Markdown subset is supported (see docs/marketing/blog-writing-brief.md).
import { readFile, writeFile, readdir, rm } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { guideArt, COVER_VERSION } from "./blog-art.mjs";

const root = new URL("../", import.meta.url);
const srcDir = new URL("docs/marketing/blog/", root);
const outDir = new URL("public/blog/", root);
const SITE = "https://tagioo.com";
const CSS_VERSION = 7;
const CATEGORY_ORDER = ["Getting started", "Ecommerce", "Meta", "Google", "TikTok", "Privacy", "Comparisons", "Troubleshooting", "Lead generation"];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const jsonLd = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;
const slugify = (s) => s.toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z]+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const longDate = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function parseFrontMatter(text, file) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) throw new Error(`${file}: missing front matter`);
  const meta = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^(\w+):\s*(.*?)(?:\s+#.*)?\s*$/);
    if (kv) meta[kv[1]] = kv[2].replace(/^(["'])(.*)\1$/, "$2");
  }
  for (const key of ["title", "description", "category", "published", "updated", "summary"]) {
    if (!meta[key]) throw new Error(`${file}: front matter missing "${key}"`);
  }
  meta.related = (meta.related || "").split(",").map((s) => s.trim()).filter(Boolean);
  meta.featured = meta.featured === "true";
  return { meta, body: text.slice(m[0].length) };
}

function inline(text) {
  const codes = [];
  let s = text.replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = esc(s)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
      const external = /^https?:\/\//.test(href) && !href.startsWith(SITE);
      return `<a href="${href}"${external ? ' rel="noopener" target="_blank"' : ""}>${label}</a>`;
    })
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, "$1<em>$2</em>");
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[i])}</code>`);
}

// Returns { html, h1, toc: [{id,text}], faq: [{q,a}], words }
function markdown(md) {
  const lines = md.replace(/\r/g, "").split("\n");
  const out = [];
  const toc = [];
  const faq = [];
  const usedIds = new Set();
  let h1 = "";
  let inFaq = false;
  let faqCurrent = null;
  let words = 0;
  const images = [];
  const videos = [];
  const uniqueId = (text) => {
    let id = slugify(text) || "section";
    for (let n = 2; usedIds.has(id); n++) id = `${slugify(text)}-${n}`;
    usedIds.add(id);
    return id;
  };
  const pushFaqText = (html) => { if (faqCurrent) faqCurrent.a.push(html); };
  // Each FAQ question is a <details>; it closes at the next question, the next H2 or the end.
  const closeFaq = () => { if (faqCurrent) out.push("</div></details>"); faqCurrent = null; };

  for (let i = 0; i < lines.length; ) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    if (line.startsWith("```")) {
      const code = [];
      for (i++; i < lines.length && !lines[i].startsWith("```"); i++) code.push(lines[i]);
      i++;
      out.push(`<div class="code"><div class="code-h"><span>Example</span><button class="copy" type="button" data-copy aria-label="Copy the code">${icon("copy", "i-copy")}${icon("ok", "i-done")}</button></div><pre><code>${esc(code.join("\n"))}</code></pre></div>`);
      continue;
    }
    let m;
    if ((m = line.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)\s*$/))) {
      const [, alt, src, caption] = m;
      const size = imageSize(src);
      images.push(src.startsWith("/") ? SITE + src : src);
      out.push(`<figure><a href="${esc(src)}" class="figure-zoom" aria-label="Open full-size image"><img src="${esc(src)}" alt="${esc(alt)}"${size ? ` width="${size.w}" height="${size.h}"` : ""} loading="lazy" decoding="async"></a>${caption ? `<figcaption>${inline(caption)}</figcaption>` : ""}</figure>`);
      i++;
      continue;
    }
    if ((m = line.match(/^@\[youtube\]\(([\w-]{11})\s+"([^"]+)"(?:\s+(\d{4}-\d{2}-\d{2}))?\)\s*$/))) {
      const [, id, title, date] = m;
      videos.push({ id, title, date });
      out.push(`<figure class="video"><a class="video-facade" href="https://www.youtube.com/watch?v=${id}" data-yt="${id}" aria-label="Play video: ${esc(title)}"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" width="480" height="360" loading="lazy" decoding="async"><span class="video-play" aria-hidden="true"></span></a><figcaption>${esc(title)}</figcaption></figure>`);
      i++;
      continue;
    }
    if ((m = line.match(/^# (.+)/))) { h1 = m[1].trim(); i++; continue; }
    if ((m = line.match(/^## (.+)/))) {
      const text = m[1].trim();
      const id = uniqueId(text);
      closeFaq();
      inFaq = /^(frequently asked questions|faqs?|related questions)$/i.test(text);
      toc.push({ id, text });
      out.push(`<h2 id="${id}">${inline(text)}</h2>`);
      words += text.split(/\s+/).length;
      i++;
      continue;
    }
    if ((m = line.match(/^### (.+)/))) {
      const text = m[1].trim();
      closeFaq();
      if (inFaq) {
        out.push(`<details class="faq-item" id="${uniqueId(text)}"><summary><h3>${inline(text)}</h3></summary><div>`);
        faq.push(faqCurrent = { q: text, a: [] });
      } else out.push(`<h3 id="${uniqueId(text)}">${inline(text)}</h3>`);
      words += text.split(/\s+/).length;
      i++;
      continue;
    }
    if (line.startsWith("|")) {
      const rows = [];
      for (; i < lines.length && lines[i].startsWith("|"); i++) rows.push(lines[i]);
      const cells = (r) => r.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const head = cells(rows[0]);
      const body = rows.slice(/^\|[\s:|-]+\|$/.test(rows[1] || "") ? 2 : 1).map(cells);
      words += rows.join(" ").split(/\s+/).length;
      out.push(`<div class="table-wrap"><table${head.length > 4 ? ' class="many"' : head.length === 4 ? ' class="four"' : ""}><thead><tr>${head.map((c) => `<th scope="col">${inline(c)}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c, n) => `<td${n && head[n] ? ` data-l="${esc(stripTags(inline(head[n])))}"` : ""}>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      for (; i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i]); i++) {
        let item = lines[i].replace(/^\s*([-*]|\d+\.)\s+/, "");
        while (i + 1 < lines.length && /^\s{2,}\S/.test(lines[i + 1]) && !/^\s*([-*]|\d+\.)\s+/.test(lines[i + 1])) item += " " + lines[++i].trim();
        items.push(item);
      }
      words += items.join(" ").split(/\s+/).length;
      const tag = ordered ? "ol" : "ul";
      const html = `<${tag}>${items.map((it) => `<li>${inline(it)}</li>`).join("")}</${tag}>`;
      out.push(html);
      pushFaqText(html);
      continue;
    }
    if (line.startsWith(">")) {
      const quote = [];
      for (; i < lines.length && lines[i].startsWith(">"); i++) quote.push(lines[i].replace(/^>\s?/, ""));
      words += quote.join(" ").split(/\s+/).length;
      // Callout: paragraphs, plus "- " lines rendered as a list (e.g. key takeaways).
      const parts = [];
      for (const q of quote) {
        if (/^[-*]\s+/.test(q)) {
          const item = `<li>${inline(q.replace(/^[-*]\s+/, ""))}</li>`;
          if (parts.length && parts[parts.length - 1].startsWith("<ul>")) parts[parts.length - 1] = parts[parts.length - 1].replace(/<\/ul>$/, item + "</ul>");
          else parts.push(`<ul>${item}</ul>`);
        } else if (q.trim()) {
          if (parts.length && parts[parts.length - 1].startsWith("<p>")) parts[parts.length - 1] = parts[parts.length - 1].replace(/<\/p>$/, " " + inline(q) + "</p>");
          else parts.push(`<p>${inline(q)}</p>`);
        }
      }
      out.push(`<aside class="callout">${parts.join("")}</aside>`);
      continue;
    }
    const para = [];
    for (; i < lines.length && lines[i].trim() && !/^(#{1,3} |```|\||>|!\[|@\[|\s*([-*]|\d+\.)\s+)/.test(lines[i]); i++) para.push(lines[i].trim());
    // A line no rule accepts (e.g. quotes inside an image caption) would loop forever.
    if (!para.length) throw new Error(`Cannot parse this Markdown line: ${lines[i].slice(0, 120)}`);
    const text = para.join(" ");
    words += text.split(/\s+/).length;
    const html = `<p>${inline(text)}</p>`;
    out.push(html);
    pushFaqText(html);
  }
  closeFaq();
  return { html: out.join("\n"), h1, toc, faq, words, images, videos };
}

// Intrinsic size for local SVG/PNG images, so figures don't shift layout while loading.
function imageSize(src) {
  if (!src.startsWith("/")) return null;
  const file = new URL("public" + src.split("?")[0], root);
  try {
    const buf = readFileSync(file);
    if (src.endsWith(".svg")) {
      const vb = buf.toString("utf8", 0, 600).match(/viewBox="[\d.]+ [\d.]+ ([\d.]+) ([\d.]+)"/);
      return vb ? { w: Math.round(+vb[1]), h: Math.round(+vb[2]) } : null;
    }
    if (buf.readUInt32BE(0) === 0x89504e47) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
    if (buf.toString("latin1", 8, 12) === "WEBP") {
      const kind = buf.toString("latin1", 12, 16);
      if (kind === "VP8 ") return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
      if (kind === "VP8X") return { w: buf.readUIntLE(24, 3) + 1, h: buf.readUIntLE(27, 3) + 1 };
    }
  } catch {
    throw new Error(`Image not found: ${src}`);
  }
  return null;
}

const stripTags = (html) => html.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

// ── Site chrome: the blog reuses the top bar, icons, footer, CSS and GTM snippet of public/docs.html,
// extracted at build time so the two never drift apart.
const icon = (name, cls = "") => `<svg class="i${cls ? ` ${cls}` : ""}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const BLOG_ICONS = '<symbol id="i-book" viewBox="0 0 24 24"><path d="M12 6.5C10 4.8 7.2 4.2 3.5 4.5v14c3.7-.3 6.5.3 8.5 2 2-1.7 4.8-2.3 8.5-2v-14c-3.7-.3-6.5.3-8.5 2zM12 6.5v14"/></symbol><symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></symbol>';
function siteChrome(docs) {
  const pick = (re, what) => {
    const m = docs.match(re);
    if (!m) throw new Error(`Could not find the site ${what} in public/docs.html`);
    return m[0];
  };
  const header = pick(/<header class="bar">[\s\S]*?<\/header>/, "top bar")
    .replace('<a href="/docs" aria-current="page">', '<a href="/docs">')
    .replace('<a href="/blog">', '<a href="/blog" aria-current="page">')
    .replace('aria-label="Search the docs"', 'aria-label="Search the guides"');
  const footer = pick(/<footer class="foot">[\s\S]*?<\/footer>/, "footer");
  const sprite = pick(/<svg width="0" height="0"[\s\S]*?<\/svg>/, "icons").replace("</svg>", `${BLOG_ICONS}</svg>`);
  const theme = pick(/<script>\(function\(d\)\{try\{if\(localStorage\.getItem\("tg_theme"\)[\s\S]*?<\/script>/, "theme script");
  const noscript = pick(/<noscript><iframe src="https:\/\/www\.googletagmanager[\s\S]*?<\/noscript>/, "GTM noscript");
  const styles = [...docs.slice(0, docs.indexOf("</head>")).matchAll(/<link rel="(?:stylesheet|preload)"[^>]*>/g)].map((m) => m[0]).join("");
  const geo = pick(/<script src="\/assets\/geo\.js[^"]*"[^>]*><\/script>/, "region script");
  const gtm = pick(/<!-- Tagioo boot \+ Google Tag Manager -->[\s\S]*?<!-- End Google Tag Manager -->/, "GTM snippet").replace(/\n\s*/g, "\n");
  return { header, footer, sprite, theme, noscript, styles, geo, gtm };
}

// Share image (og:image). The pages themselves show the drawing from blog-art.mjs instead.
const coverPath = (slug) => `/assets/blog/covers/${slug}.jpg`;
const coverOf = (post) => post.meta.image || (existsSync(new URL(`public${coverPath(post.slug)}`, root)) ? `${coverPath(post.slug)}?v=${COVER_VERSION}` : null);
const readMinutes = (post) => Math.max(1, Math.round(post.md.words / 230));
const shortDate = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
function pageHead({ title, description, url, type, image, extra = "" }, chrome) {
  const img = SITE + (image || "/assets/og-tagioo-v2.png");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${url}">` +
    `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">` +
    `<meta property="og:site_name" content="Tagioo"><meta property="og:title" content="${esc(title.replace(/ \| Tagioo$/, ""))}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}"><meta property="og:type" content="${type}"><meta property="og:image" content="${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">` +
    `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${img}">${extra}` +
    `<link rel="icon" type="image/png" sizes="64x64" href="/assets/tagioo-icon-64.png?v=1" />${chrome.styles}<link rel="stylesheet" href="/assets/guide-art.css?v=1"><link rel="stylesheet" href="/assets/blog.css?v=${CSS_VERSION}">${chrome.gtm}</head>`;
}

// tabs: the bar at the bottom on phones and tablets, where the top bar has no links.
function pageBody({ main, tabs, dialogs = "" }, chrome) {
  return `<body>${chrome.theme}<a class="skip" href="#main-content">Skip to content</a>${chrome.noscript}${chrome.sprite}` +
    `<div class="shell">${chrome.header}${main}${chrome.footer}</div>` +
    `<nav class="tabs" aria-label="Site">${tabs}<a href="/docs">${icon("code")}Docs</a><a href="/pricing">${icon("tag")}Pricing</a></nav>` +
    `${dialogs}<div class="sr" id="said" role="status" aria-live="polite"></div>` +
    `<script src="/assets/blog.js?v=${CSS_VERSION}" defer></script>${chrome.geo}</body></html>\n`;
}

function guideCard(post, { heading = "h3", hidden = false } = {}) {
  const { meta, slug } = post;
  return `<article class="guide" data-topic-of="${esc(meta.category)}"${hidden ? " data-lead hidden" : ""}><a class="card" href="/blog/${slug}">${guideArt(meta, slug)}` +
    `<span class="g-text"><small>${esc(meta.category)}</small><${heading}>${esc(meta.title)}</${heading}><span class="g-sum-text">${esc(meta.summary)}</span>` +
    `<small>${readMinutes(post)} min read, updated ${shortDate(meta.updated)}</small></span></a></article>`;
}

const SHARE_ICONS = {
  facebook: '<path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4a20 20 0 0 0-2.2-.1c-2.2 0-3.7 1.3-3.7 3.8v2.4H8.1v3h2.5V21h2.9z"/>',
  linkedin: '<path d="M6.94 5a2 2 0 1 1-4-.002 2 2 0 0 1 4 .002zM7 8.48H3V21h4V8.48zm6.32 0H9.34V21h3.94v-6.57c0-3.66 4.77-4 4.77 0V21H22v-7.93c0-6.17-7.06-5.94-8.72-2.91l.04-1.68z"/>',
  x: '<path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3zm-1.08 16.2h1.7L7.4 4.73H5.58l11.09 14.47z"/>',
  whatsapp: '<path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.1 5.1 0 0 0 1.1 2.7 11.7 11.7 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.3z"/>',
  reddit: '<path d="M22 12.1a2.2 2.2 0 0 0-3.7-1.6 10.8 10.8 0 0 0-5.8-1.8l1-4.6 3.2.7a1.6 1.6 0 1 0 .2-1l-3.6-.8a.5.5 0 0 0-.6.4l-1.1 5.3a10.8 10.8 0 0 0-5.9 1.8 2.2 2.2 0 1 0-2.4 3.6 4.3 4.3 0 0 0 0 .7c0 3.3 3.9 6 8.7 6s8.7-2.7 8.7-6a4.3 4.3 0 0 0 0-.7 2.2 2.2 0 0 0 1.3-2zM7.3 13.6a1.6 1.6 0 1 1 1.6 1.6 1.6 1.6 0 0 1-1.6-1.6zm8.8 4.1a5.8 5.8 0 0 1-4.1 1.3 5.8 5.8 0 0 1-4.1-1.3.4.4 0 0 1 .6-.6 4.9 4.9 0 0 0 3.5 1 4.9 4.9 0 0 0 3.5-1 .4.4 0 1 1 .6.6zm-.2-2.5a1.6 1.6 0 1 1 1.6-1.6 1.6 1.6 0 0 1-1.6 1.6z"/>',
};
const STROKE_ICONS = {
  email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  copy: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  native: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/>',
};
const shareIcon = (name) => SHARE_ICONS[name]
  ? `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">${SHARE_ICONS[name]}</svg>`
  : `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${STROKE_ICONS[name]}</svg>`;

// Plain share links (no third-party scripts). Shared URLs carry UTM tags so GA4 shows
// which network sent the visit; copy link and the native share sheet use the clean URL.
function shareBar(post, compact) {
  const url = `${SITE}/blog/${post.slug}`;
  const title = post.meta.title;
  const tagged = (source, medium = "social") => `${url}?utm_source=${source}&utm_medium=${medium}&utm_campaign=blog_share`;
  const enc = encodeURIComponent;
  const nets = [
    ["facebook", "Facebook", `https://www.facebook.com/sharer/sharer.php?u=${enc(tagged("facebook"))}`],
    ["linkedin", "LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${enc(tagged("linkedin"))}`],
    ["x", "X", `https://twitter.com/intent/tweet?url=${enc(tagged("x"))}&text=${enc(title)}`],
    ["whatsapp", "WhatsApp", `https://wa.me/?text=${enc(`${title} ${tagged("whatsapp")}`)}`],
    ["reddit", "Reddit", `https://www.reddit.com/submit?url=${enc(tagged("reddit"))}&title=${enc(title)}`],
    ["email", "Email", `mailto:?subject=${enc(title)}&body=${enc(`${post.meta.description}\n\n${tagged("share", "email")}`)}`],
  ].filter(([net]) => !compact || ["facebook", "linkedin", "x", "whatsapp"].includes(net));
  // Reddit and email stay icon-only so the labelled row fits on one line.
  const label = (text, net) => (compact || net === "reddit" || net === "email" ? "" : `<span class="share-text">${text}</span>`);
  const links = nets.map(([net, name, href]) =>
    `<a class="share-btn" data-net="${net}" href="${esc(href)}"${net === "email" ? "" : ' target="_blank" rel="noopener nofollow"'} aria-label="Share on ${name}" title="Share on ${name}">${shareIcon(net)}${label(name, net)}</a>`).join("");
  const copy = `<button type="button" class="share-btn" data-share-copy aria-label="Copy link" title="Copy link">${shareIcon("copy")}${label("Copy link")}</button>`;
  const native = compact ? "" : `<button type="button" class="share-btn" data-share-native hidden aria-label="More sharing options" title="More sharing options">${shareIcon("native")}${label("More")}</button>`;
  return `<div class="share-row" data-share-url="${url}">${compact ? '<span class="share-label">Share</span>' : ""}${links}${copy}${native}<span class="sr-only" aria-live="polite" data-share-status></span></div>`;
}

function articlePage(post, all, chrome) {
  const { meta, md, slug } = post;
  const url = `${SITE}/blog/${slug}`;
  const cover = coverOf(post);
  const minutes = readMinutes(post);
  const tocItems = md.toc.map((t) => `<li><a href="#${t.id}">${esc(stripTags(inline(t.text)))}</a></li>`).join("");
  const related = meta.related.map((s) => all.find((p) => p.slug === s)).filter(Boolean)
    .concat(all.filter((p) => p.slug !== slug && p.meta.category === meta.category && !meta.related.includes(p.slug)))
    .concat(all.filter((p) => p.meta.featured))
    .filter((p, i, arr) => p.slug !== slug && arr.indexOf(p) === i).slice(0, 3);
  const images = [cover ? SITE + cover : `${SITE}/assets/og-tagioo-v2.png`, ...md.images];
  const graph = [
    {
      "@type": "BlogPosting",
      "@id": `${url}#article`,
      headline: meta.title,
      description: meta.description,
      image: images,
      mainEntityOfPage: url,
      datePublished: meta.published,
      dateModified: meta.updated,
      inLanguage: "en-US",
      wordCount: md.words,
      ...(meta.keyword ? { keywords: meta.keyword } : {}),
      articleSection: meta.category,
      author: { "@type": "Organization", "@id": `${SITE}/#organization`, name: "Tagioo", url: `${SITE}/` },
      publisher: { "@type": "Organization", "@id": `${SITE}/#organization`, name: "Tagioo", url: `${SITE}/`, logo: { "@type": "ImageObject", url: `${SITE}/assets/tagioo-logo-284.png` } },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
        { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE}/blog` },
        { "@type": "ListItem", position: 3, name: meta.title, item: url },
      ],
    },
  ];
  for (const v of md.videos.filter((v) => v.date)) {
    graph.push({ "@type": "VideoObject", name: v.title, description: v.title, thumbnailUrl: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`, uploadDate: v.date, contentUrl: `https://www.youtube.com/watch?v=${v.id}`, embedUrl: `https://www.youtube-nocookie.com/embed/${v.id}` });
  }
  if (md.faq.length) {
    graph.push({ "@type": "FAQPage", mainEntity: md.faq.map((f) => ({ "@type": "Question", name: stripTags(inline(f.q)), acceptedAnswer: { "@type": "Answer", text: stripTags(f.a.join(" ")) } })) });
  }
  const head = pageHead({
    title: meta.seoTitle || `${meta.title} | Tagioo`,
    description: meta.description,
    url,
    type: "article",
    image: cover,
    extra: `<meta property="article:published_time" content="${meta.published}"><meta property="article:modified_time" content="${meta.updated}"><meta property="article:section" content="${esc(meta.category)}">${jsonLd({ "@context": "https://schema.org", "@graph": graph })}`,
  }, chrome);
  const main = `<main id="main-content">` +
    `<header class="card phero"><div><nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><a href="/blog">Blog</a><a href="/blog?topic=${encodeURIComponent(meta.category)}">${esc(meta.category)}</a></nav>` +
    `<h1>${inline(md.h1 || meta.title)}</h1><p class="dek">${esc(meta.description)}</p>` +
    `<div class="by"><p><img src="/assets/tagioo-icon-64.png?v=1" alt="" width="36" height="36"><span><strong>Tagioo team</strong>Updated <time datetime="${meta.updated}">${longDate(meta.updated)}</time>, ${minutes} min read</span></p>${shareBar(post, true)}</div></div>` +
    `${guideArt(meta, slug)}</header>` +
    `<div class="docs"><nav class="toc" aria-label="On this page"><strong>On this page <span data-left></span></strong><ul>${tocItems}</ul></nav>` +
    `<article class="card prose">\n${md.html}\n` +
    `<aside class="pass" aria-label="Share this article"><h2>Found this useful? Share it with your team.</h2>${shareBar(post, false)}</aside></article></div>` +
    `<section class="talk"><h2>See your own events, server-side</h2><p>Tagioo hosts your server-side GTM container on your own domain and generates the GA4, Google Ads, Meta and TikTok setup for you.</p>` +
    `<div class="row"><a class="btn btn-fill" href="/signup?plan=Starter&amp;cycle=monthly">Get started for $3</a><a class="btn btn-dim" href="/website-tracking-checker">Scan my store for free</a></div>` +
    `<p class="terms">The first 25 stores pay $3 for their first month, and every paid plan includes a free setup call. <a href="/founding">See the founding offer</a></p></section>` +
    (related.length ? `<section class="block"><h2>Keep reading</h2><div class="guides">${related.map((p) => guideCard(p)).join("")}</div></section>` : "") +
    `</main>`;
  const guideLinks = all.filter((p) => p.slug !== slug).map((p) => `<li data-guide><a href="/blog/${p.slug}">${esc(p.meta.title)}<small>${esc(p.meta.category)}</small></a></li>`).join("");
  const dialogs = `<dialog class="jump" id="jump" aria-label="Contents and guides"><input id="jumpInput" type="search" placeholder="Search this page and all guides" aria-label="Search this page and all guides" autocomplete="off">` +
    `<ul id="jumpList"><li class="jump-h">On this page</li>${tocItems}<li class="jump-h">All guides</li>${guideLinks}</ul><p id="jumpNone" hidden>Nothing matches. Try one word, such as &ldquo;pixel&rdquo;.</p></dialog>` +
    `<dialog class="shot" id="shot" aria-label="Larger image"><img id="shotImg" alt=""><button type="button" id="shotClose" aria-label="Close">${icon("x")}</button></dialog>`;
  const tabs = `<button type="button" data-jump>${icon("list")}Contents</button><a href="/blog">${icon("book")}Guides</a>`;
  return head + pageBody({ main, tabs, dialogs }, chrome);
}

function indexPage(posts, chrome) {
  const featured = posts.find((p) => p.meta.featured) || posts[0];
  const rest = posts.filter((p) => p !== featured);
  const categories = CATEGORY_ORDER.filter((c) => posts.some((p) => p.meta.category === c));
  const schema = jsonLd({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${SITE}/blog#collection`,
    name: "Server-side tracking guides",
    description: "Guides to server-side tracking, server-side GTM, Google Ads, Meta Conversions API, GA4 and ecommerce conversion tracking.",
    url: `${SITE}/blog`,
    publisher: { "@id": `${SITE}/#organization` },
    mainEntity: { "@type": "ItemList", itemListElement: posts.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/blog/${p.slug}`, name: p.meta.title })) },
  });
  const head = pageHead({
    title: "Server-Side Tracking Guides & Tutorials | Tagioo Blog",
    description: "Server-side tracking guides: server-side GTM setup, Google Ads, Meta Conversions API, GA4, Shopify, WooCommerce, ad blockers and hosting costs.",
    url: `${SITE}/blog`,
    type: "website",
    extra: schema,
  }, chrome);
  const count = (c) => posts.filter((p) => p.meta.category === c).length;
  const chip = (value, label, n, on) => `<button type="button" data-topic="${esc(value)}" aria-pressed="${on}">${esc(label)}<small>${n}</small></button>`;
  const main = `<main id="main-content">` +
    `<div class="card bhero"><div><h1>Server-side tracking guides</h1>` +
    `<p>Step-by-step guides to server-side GTM, Google Ads, Meta Conversions API, GA4, Shopify and WooCommerce. Find missing purchases, fix duplicate events and see what reaches your ad platforms.</p>` +
    `<label class="find">${icon("find")}<span class="sr">Search the guides</span><input type="search" id="guideSearch" placeholder="Search the guides" autocomplete="off" enterkeyhint="search"><kbd>/</kbd></label></div>` +
    `<a class="lead" href="/blog/${featured.slug}">${guideArt(featured.meta, featured.slug)}<span class="g-text"><small>New to this? Start here</small><h2>${esc(featured.meta.title)}</h2><small>${readMinutes(featured)} min read, updated ${shortDate(featured.meta.updated)}</small></span></a></div>` +
    `<section class="block" id="guides" aria-labelledby="libraryTitle"><div class="lib-h"><h2 id="libraryTitle">All guides</h2><p id="guideCount" role="status">${posts.length} guides</p></div>` +
    `<div class="topics" role="group" aria-label="Filter guides by topic">${chip("All guides", "All", posts.length, true)}${categories.map((c) => chip(c, c, count(c), false)).join("")}</div>` +
    `<div class="guides" id="guideGrid">${[featured, ...rest].map((p) => guideCard(p, { hidden: p === featured })).join("")}</div>` +
    `<button class="btn guides-more" id="guidesMore" type="button" hidden>Show all ${posts.length} guides</button>` +
    `<p class="card none" id="guideNone" hidden>No guide matches that. Try one word, such as &ldquo;pixel&rdquo;, or <a href="mailto:hello@tagioo.com">tell us what to write next</a>.</p></section>` +
    `<section class="talk"><h2>Not sure what your store is missing?</h2><p>Scan your site for free. The checker looks for your tags, their IDs and whether they run on your own domain.</p>` +
    `<div class="row"><a class="btn btn-fill" href="/website-tracking-checker">Scan my store for free</a><a class="btn btn-dim" href="/how-it-works">How Tagioo works</a></div></section></main>`;
  const tabs = `<button type="button" data-jump>${icon("find")}Search</button><a href="/blog" aria-current="page">${icon("book")}Guides</a>`;
  return head + pageBody({ main, tabs }, chrome);
}


// Homepage "Tagioo Journal" slider in public/landing.html: kept in sync with the blog
// (current titles, drawings, guide count) on every build.
const HOME_GUIDE_COUNT = 8;
const NUMBER_WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
function homeGuidesSection(posts) {
  const featured = posts.find((p) => p.meta.featured) || posts[0];
  const picks = [featured, ...posts.filter((p) => p !== featured)].slice(0, HOME_GUIDE_COUNT);
  const count = NUMBER_WORDS[picks.length] || String(picks.length);
  const cards = picks.map((p) => {
    return `<article class="home-guide">` +
      `<a class="guide-cover" href="/blog/${p.slug}" tabindex="-1" aria-hidden="true">${guideArt(p.meta, p.slug)}</a>` +
      `<div class="guide-copy"><span class="home-guide-topic">${esc(p.meta.category)}</span><h3><a href="/blog/${p.slug}">${esc(p.meta.title)}</a></h3><p>${esc(p.meta.summary)}</p>` +
      `<span class="home-guide-meta">${readMinutes(p)} min read</span><a class="home-guide-link" href="/blog/${p.slug}" aria-label="Read ${esc(p.meta.title)}">Read guide →</a></div></article>`;
  }).join("");
  return `<section id="guides" class="section homepage-guides"><div class="section-heading centered"><div class="eyebrow">THE TAGIOO JOURNAL</div><h2>Server-side tracking guides</h2>` +
    `<p class="section-sub">Step-by-step guides to server-side GTM, Google Ads, Meta Conversions API, GA4, WooCommerce and Shopify tracking.</p></div>` +
    `<div class="guide-toolbar"><span>${count} popular guides. Pick your next step.</span><div class="guide-controls"><button type="button" class="guide-prev" aria-label="Previous guides" aria-controls="guide-track">←</button><button type="button" class="guide-next" aria-label="Next guides" aria-controls="guide-track">→</button></div></div>` +
    `<div class="home-guide-grid" id="guide-track" tabindex="0" aria-label="Tracking guides slider">${cards}</div>` +
    `<div class="home-guide-all"><a href="/blog">View all ${posts.length} guides →</a></div></section>`;
}

// Marketing pages in the sitemap: [path, source file used for lastmod].
const STATIC_PAGES = [
  ["/", "public/landing.html", "1.0"],
  ["/features", "public/features.html", "0.8"],
  ["/pricing", "public/pricing.html", "0.9"],
  ["/how-it-works", "public/how-it-works.html", "0.8"],
  ["/compare", "public/compare.html", "0.8"],
  ["/founding", "public/founding.html", "0.8"],
  ["/woocommerce", "public/woocommerce.html", "0.9"],
  ["/shopify", "public/shopify.html", "0.9"],
  ["/website-tracking-checker", "public/tracking-checker.html", "0.7"],
  ["/docs", "public/docs.html", "0.6"],
  ["/terms", "public/terms.html", "0.2"],
  ["/privacy", "public/privacy.html", "0.2"],
  ["/refunds", "public/refunds.html", "0.2"],
];

function lastModified(file) {
  try {
    const out = execFileSync("git", ["log", "-1", "--format=%cs", "--", file], { cwd: new URL(".", root).pathname, encoding: "utf8" }).trim();
    if (out) return out;
  } catch {}
  return new Date().toISOString().slice(0, 10);
}

function buildSitemap(posts) {
  const newest = posts.reduce((d, p) => (p.meta.updated > d ? p.meta.updated : d), "");
  // Never move a date back: on the server the git history is older than the deployed files.
  const old = existsSync(new URL("public/sitemap.xml", root)) ? readFileSync(new URL("public/sitemap.xml", root), "utf8") : "";
  const later = (loc, date) => [date, old.split(`<loc>${loc}</loc><lastmod>`)[1]?.slice(0, 10) || ""].sort().at(-1);
  const urls = [
    ...STATIC_PAGES.map(([path, file, priority]) => ({ loc: SITE + path, lastmod: later(SITE + path, lastModified(file)), priority })),
    { loc: `${SITE}/blog`, lastmod: newest, priority: "0.8" },
    ...posts.map((p) => ({ loc: `${SITE}/blog/${p.slug}`, lastmod: p.meta.updated, priority: p.meta.featured ? "0.8" : "0.7" })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod><priority>${u.priority}</priority></url>`).join("\n")}\n</urlset>\n`;
}

function buildLlms(posts) {
  const pages = [
    ["Homepage", "/", "Managed server-side GTM hosting with first-party tracking domains."],
    ["Pricing", "/pricing", "Free plan with 15,000 events per 30 days; paid plans from $30/month."],
    ["Features", "/features", "Meta Conversions API, GA4, TikTok Events API, Google Ads, Event Logs, Purchase Inspector."],
    ["WooCommerce", "/woocommerce", "Tagioo for WooCommerce plugin with a server-side purchase backstop."],
    ["Shopify", "/shopify", "Guided Shopify Custom Pixel setup for Meta and GA4."],
    ["How it works", "/how-it-works", "Account, server container, DNS, template import, publish and verify."],
    ["Compare", "/compare", "Managed Tagioo hosting vs self-hosted server-side GTM."],
    ["Website Tracking Checker", "/website-tracking-checker", "Free scan of a public site's tags, IDs and first-party routing."],
    ["Docs", "/docs", "Setup and troubleshooting documentation."],
  ];
  return `# Tagioo\n\n> Tagioo is managed server-side Google Tag Manager (sGTM) hosting. Each customer gets a dedicated sGTM container on their own tracking subdomain, plus generated GTM setups for Meta Conversions API, GA4, TikTok Events API and Google Ads, with plugins for WooCommerce and a Custom Pixel flow for Shopify.\n\n## Product\n\n${pages.map(([n, path, d]) => `- [${n}](${SITE}${path}): ${d}`).join("\n")}\n\n## Guides\n\n${posts.map((p) => `- [${p.meta.title}](${SITE}/blog/${p.slug}): ${p.meta.description}`).join("\n")}\n`;
}

const chrome = siteChrome(await readFile(new URL("public/docs.html", root), "utf8"));

// Posts with a future `published` date are held back (drip publishing). BUILD_DATE=YYYY-MM-DD overrides "today".
const TODAY = process.env.BUILD_DATE || new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const scheduled = [];
const files = (await readdir(srcDir)).filter((f) => f.endsWith(".md")).sort();
const posts = [];
for (const file of files) {
  const slug = file.slice(0, -3);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error(`Bad slug: ${slug}`);
  const { meta, body } = parseFrontMatter(await readFile(new URL(file, srcDir), "utf8"), file);
  if (meta.draft === "true") continue;
  if (meta.published > TODAY) { scheduled.push({ slug, date: meta.published }); continue; }
  posts.push({ slug, meta, md: markdown(body) });
}
// Links to posts that aren't live yet become plain text until their publish day.
const scheduledSlugs = new Set(scheduled.map((s) => s.slug));
for (const post of posts) {
  post.md.html = post.md.html.replace(/<a href="\/blog\/([a-z0-9-]+)(?:#[^"]*)?">([\s\S]*?)<\/a>/g, (m, target, label) => (scheduledSlugs.has(target) ? label : m));
  // A "Recommended article" box whose only link was removed has nothing to recommend yet.
  post.md.html = post.md.html.replace(/<aside class="callout"><p><strong>Recommended article:<\/strong>(?:(?!<a |<\/aside>)[\s\S])*<\/aside>\n?/g, "");
  post.md.html = post.md.html
    .replace(/<aside class="callout">(?=<p><strong>Recommended article:)/g, '<aside class="reco">')
    .replace(/<aside class="callout">(?=<p><strong>Key takeaways)/g, '<aside class="take">');
  post.meta.related = post.meta.related.filter((r) => !scheduledSlugs.has(r));
}
// Featured first, then newest, then by category order.
posts.sort((a, b) => (b.meta.featured - a.meta.featured) || b.meta.published.localeCompare(a.meta.published) || CATEGORY_ORDER.indexOf(a.meta.category) - CATEGORY_ORDER.indexOf(b.meta.category));

const slugs = new Set(posts.map((p) => p.slug));
for (const post of posts) {
  for (const r of post.meta.related) if (!slugs.has(r)) console.warn(`warn: ${post.slug} relates to missing post "${r}"`);
  for (const [, target] of post.md.html.matchAll(/href="\/blog\/([^"#?]+)/g)) if (!slugs.has(target)) throw new Error(`${post.slug}: broken internal link /blog/${target}`);
  await writeFile(new URL(`${post.slug}.html`, outDir), articlePage(post, posts, chrome));
}
for (const { slug } of scheduled) await rm(new URL(`${slug}.html`, outDir), { force: true });
await writeFile(new URL("index.html", outDir), indexPage(posts, chrome));
const landingUrl = new URL("public/landing.html", root);
const landing = await readFile(landingUrl, "utf8");
const guidesRe = /<section id="guides" class="section homepage-guides">[\s\S]*?<\/section>/;
if (!guidesRe.test(landing)) throw new Error("public/landing.html: homepage guides section not found");
await writeFile(landingUrl, landing.replace(guidesRe, homeGuidesSection(posts)));
await writeFile(new URL("public/sitemap.xml", root), buildSitemap(posts));
await writeFile(new URL("public/llms.txt", root), buildLlms(posts));

for (const p of posts) console.log(`${String(p.md.words).padStart(5)} words  ${p.md.faq.length} faq  ${p.slug}`);
console.log(`Built ${posts.length} posts, blog index and sitemap (as of ${TODAY}).`);
if (scheduled.length) console.log(`Scheduled: ${scheduled.sort((a, b) => a.date.localeCompare(b.date)).map((s) => `${s.date} ${s.slug}`).join(", ")}`);
