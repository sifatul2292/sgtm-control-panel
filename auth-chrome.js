// Site header and footer for the account pages (sign-in, sign-up, verify, reset,
// checkout, Shopify hand-off). Those pages are templates in server.js; the header,
// footer, icons and page list are read from the marketing pages, so there is only
// one copy to edit. A template marks where they go:
//   <!-- site-header:KIND --> … <!-- site-footer -->
// KIND: login | signup | signup-chosen | account | step
//   signup-chosen  the visitor already has a plan or store, so "Get started" goes to
//                  the form instead of starting over with the Starter plan
//   step           mid-signup or signed in: help address instead of the sign-up links
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { withFoundingBar } from "./founding-bar.js";
import { renderMarketingRegion, withBdOfferPrices } from "./marketing-region.js";

const HEADER_MARK = /<!-- site-header:([a-z-]+) -->/;
const FOOTER_MARK = "<!-- site-footer -->";
const SIGN_IN = '<a class="signin" href="/login">Sign in</a>';
const START_RE = /<a class="btn btn-fill" href="[^"]*">([^<]*)<\/a>/;
const HELP = '<a class="signin help-mail" href="mailto:hello@tagioo.com"><span>Need help?</span> <b>hello@tagioo.com</b></a>';
const TAB_ICONS = ["home", "grid", "tag", "help", "user"];
const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${name}"/></svg>`;

function pick(html, re, what) {
  const match = html.match(re);
  if (!match) throw new Error(`could not find the site ${what}`);
  return match[0];
}

export function extractChrome(docs, landing) {
  const header = pick(docs, /<header class="bar">[\s\S]*?<\/header>/, "header")
    .replace(' aria-current="page"', "")
    .replace('aria-label="Search the docs"', 'aria-label="Search pages"');
  if (!header.includes(SIGN_IN) || !START_RE.test(header)) throw new Error("could not find the header's sign-in links");
  const footer = pick(docs, /<footer class="foot">[\s\S]*?<\/footer>/, "footer");
  const theme = pick(docs, /<script>\(function\(d\)\{try\{if\(localStorage\.getItem\("tg_theme"\)[\s\S]*?<\/script>/, "theme script");
  // The homepage list also has links to its own sections; those mean nothing here.
  const pages = pick(landing, /<ul id="jumpList">[\s\S]*?<\/ul>/, "page list").replace(/<li><a href="#[\s\S]*?<\/li>/g, "");
  const used = new Set([...TAB_ICONS, ...[...header.matchAll(/#i-([a-z]+)/g)].map((m) => m[1])]);
  const icons = pick(landing, /<svg width="0" height="0"[\s\S]*?<\/svg>/, "icons")
    .replace(/<symbol id="i-([^"]+)"[\s\S]*?<\/symbol>/g, (symbol, name) => (used.has(name) ? symbol : ""));
  return { header, footer, theme, pages, icons };
}

// A sign-in page must open even if a marketing page is broken or missing.
const PLAIN = {
  header: `<header class="bar"><a class="logo" href="/" aria-label="Tagioo home"><img src="/assets/tagioo-logo-284.png?v=1" alt="Tagioo" width="142" height="42"></a>${HELP}</header>`,
  footer: '<footer class="foot"><p><a href="/terms">Terms</a> · <a href="/privacy">Privacy</a> · <a href="/refunds">Refunds</a></p></footer>',
  theme: "", pages: "", icons: ""
};

let cached = { sig: "", chrome: PLAIN };
function siteChrome(publicDir) {
  const files = ["docs.html", "landing.html"].map((name) => join(publicDir, name));
  let sig = "missing";
  try {
    sig = files.map((file) => statSync(file).mtimeMs).join("|");
    if (sig !== cached.sig) cached = { sig, chrome: extractChrome(...files.map((file) => readFileSync(file, "utf8"))) };
  } catch (error) {
    if (sig !== cached.sig) console.warn(`[account pages] using the plain header: ${error.message}`);
    cached = { sig, chrome: PLAIN };
  }
  return cached.chrome;
}

export function withSiteChrome(html, { publicDir, region = "intl", foundingBar = true, bdOffer = false }) {
  const kind = html.match(HEADER_MARK)?.[1];
  if (!kind) return html;
  const chrome = siteChrome(publicDir);
  const step = kind === "step";
  const offer = bdOffer && region === "bd";
  const priced = (part) => (offer ? withBdOfferPrices(part) : part);
  let header = priced(chrome.header);
  if (step) header = header.replace(SIGN_IN, "").replace(START_RE, HELP);
  if (kind === "login") header = header.replace(SIGN_IN, SIGN_IN.replace(">", ' aria-current="page">'));
  if (kind === "signup-chosen") header = header.replace(START_RE, '<a class="btn btn-fill" href="#signupForm">$1</a>');

  // Bottom bar on phones. Not during sign-up and payment, where it would cover the button.
  const withTabs = (kind === "login" || kind === "account") && chrome.icons;
  const tabs = withTabs ? `
    <nav class="tabs" aria-label="Site"><a href="/">${icon("home")}Home</a><a href="/features">${icon("grid")}Platform</a><a href="/pricing">${icon("tag")}Pricing</a><a href="/docs">${icon("help")}Docs</a><a href="/login"${kind === "login" ? ' aria-current="page"' : ""}>${icon("user")}Sign in</a></nav>` : "";
  const jump = chrome.pages && `
    <dialog class="jump" id="jump" aria-label="Jump to a page"><input id="jumpInput" type="search" placeholder="Jump to a page" aria-label="Jump to a page" autocomplete="off">${priced(chrome.pages)}</dialog>`;

  const top = `${chrome.theme}<a class="skip" href="#main">Skip to content</a>${chrome.icons}
    <div class="shell">
    ${header}`;
  const bottom = `${renderMarketingRegion(chrome.footer, region)}
    </div>${tabs}${jump}
    <script src="/assets/account.js?v=2" defer></script>`;
  const page = html.replace(HEADER_MARK, () => top).replace(FOOTER_MARK, () => bottom)
    .replace('<body class="login-body">', `<body class="login-body${withTabs ? "" : " no-tabs"}">`);
  return withFoundingBar(page, foundingBar && !step, { bdOffer: offer });
}
