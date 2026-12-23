#!/usr/bin/env node
// Renders a 1200x630 cover image for every blog post (also used as its social share image):
//   docs/marketing/blog/<slug>.md  ->  public/assets/blog/covers/<slug>.jpg
// Uses the locally installed Google Chrome in headless mode. Covers are cached by a hash of
// title + category + drawing + COVER_VERSION (in blog-art.mjs); pass --force to re-render everything.
// Run it before `npm run build:blog` whenever a post is added or retitled.
import { readFile, writeFile, readdir, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { artSource, guideArt, COVER_VERSION } from "./blog-art.mjs";

const root = new URL("../", import.meta.url);
const srcDir = new URL("docs/marketing/blog/", root);
const outDir = new URL("public/assets/blog/covers/", root);
const assets = new URL("public/assets/", root).pathname;
const CHROME = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const force = process.argv.includes("--force");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const asset = (name) => `file://${assets}${name}`;

function parse(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  const meta = {};
  for (const line of (m ? m[1] : "").split("\n")) {
    const kv = line.match(/^(\w+):\s*(.*?)(?:\s+#.*)?\s*$/);
    if (kv) meta[kv[1]] = kv[2].replace(/^(["'])(.*)\1$/, "$2");
  }
  return meta;
}

function coverHtml(meta, slug) {
  // Shorter titles get bigger type; the title area is ~600px wide.
  const len = meta.title.length;
  const size = len < 40 ? 68 : len < 58 ? 60 : len < 74 ? 54 : 47;
  return `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="${asset("home.css")}"><link rel="stylesheet" href="${asset("guide-art.css")}"><style>
@font-face{font-family:Inter;src:url(${asset("fonts/inter-latin-var.woff2")}) format("woff2");font-weight:100 900}
*,*::before,*::after{transition:none!important;animation:none!important}
html,body{width:1200px;height:630px;overflow:hidden}
body{padding:36px;background:var(--page)}
.cover{display:grid;grid-template-columns:minmax(0,1fr) 470px;gap:44px;height:558px;padding:24px 24px 24px 48px;border-radius:44px;background:var(--card);box-shadow:var(--shadow)}
.l{display:flex;flex-direction:column;padding:26px 0 22px}
.l p{color:var(--acc);font-size:24px;font-weight:600}
h1{margin-top:16px;font-size:${size}px;line-height:1.05;letter-spacing:-.032em;text-wrap:pretty}
.l img{width:176px;height:52px;margin-top:auto;object-fit:contain;object-position:left}
.gart{height:510px;aspect-ratio:auto;border-radius:28px}
.gart .g-in{padding:0 7cqw;font-size:4.9cqw}
.gart .g-note{right:7cqw;bottom:6cqw}
</style></head><body><div class="cover"><div class="l"><p>${esc(meta.category)}</p><h1>${esc(meta.title)}</h1><img src="${asset("tagioo-logo-284.png")}" alt=""></div>${guideArt(meta, slug)}</div></body></html>`;
}

if (!existsSync(CHROME)) {
  console.error(`Chrome not found at ${CHROME}. Set CHROME_PATH to render covers.`);
  process.exit(1);
}
await mkdir(outDir, { recursive: true });
const manifestUrl = new URL("manifest.json", outDir);
const manifest = existsSync(manifestUrl) ? JSON.parse(await readFile(manifestUrl, "utf8")) : {};
const work = join(tmpdir(), `tagioo-covers-${process.pid}`);
await mkdir(work, { recursive: true });

const files = (await readdir(srcDir)).filter((f) => f.endsWith(".md")).sort();
let rendered = 0;
for (const file of files) {
  const slug = file.slice(0, -3);
  const meta = parse(await readFile(new URL(file, srcDir), "utf8"));
  if (!meta.title || !meta.category) continue;
  const hash = createHash("sha1").update(`${COVER_VERSION}|${meta.title}|${meta.category}|${artSource(meta)}`).digest("hex").slice(0, 12);
  const out = new URL(`${slug}.jpg`, outDir);
  if (!force && manifest[slug] === hash && existsSync(out)) continue;
  const html = join(work, `${slug}.html`);
  await writeFile(html, coverHtml(meta, slug));
  const png = join(work, `${slug}.png`);
  execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--force-device-scale-factor=1", "--window-size=1200,630", `--screenshot=${png}`, `file://${html}`], { stdio: "ignore" });
  // JPEG keeps covers ~4x smaller than PNG. sips ships with macOS.
  execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "82", png, "--out", out.pathname], { stdio: "ignore" });
  manifest[slug] = hash;
  rendered++;
  console.log(`cover  ${slug}`);
}
await writeFile(manifestUrl, JSON.stringify(manifest, null, 2) + "\n");
await rm(work, { recursive: true, force: true });
console.log(`${rendered} cover(s) rendered, ${files.length - rendered} up to date.`);
