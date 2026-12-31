// Founding-offer banner shown above the header on every marketing page.
// This module injects it at render time, so generated blog posts and hand-written
// pages stay untouched. A page opts out with data-no-founding-bar on <body>
// (/founding is the offer itself). TAGIOO_FOUNDING_BAR=off hides it everywhere.

const BAR_CSS = `
.fo-bar{position:fixed;z-index:101;inset:0 0 auto 0;height:40px;background:#0b0d12;border-bottom:1px solid #1c1f27;color:#fff;font-family:inherit}
.fo-bar-link{display:flex;align-items:center;justify-content:center;gap:12px;height:100%;padding:0 16px;color:#fff;text-decoration:none;font-size:13.5px;line-height:1;white-space:nowrap}
.fo-bar-tag{padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.1);font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase}
.fo-bar-text strong{font-weight:700}
.fo-bar-more{color:rgba(255,255,255,.85)}
.fo-bar-cta{display:inline-flex;align-items:center;gap:4px;padding:4px 11px;border-radius:999px;background:#fff;color:#0b0d12;font-size:12.5px;font-weight:700;transition:transform .15s ease}
.fo-bar-link:hover .fo-bar-cta{transform:translateX(2px)}
body.has-fo-bar{padding-top:40px}
body.has-fo-bar .site-header{top:40px}
body.has-fo-bar .mobile-nav{top:108px}
body.has-fo-bar.lp .mobile-nav,body.has-fo-bar.marketing-site .mobile-nav{top:104px}
body.has-fo-bar [id]{scroll-margin-top:120px}
@media (max-width:639px){.fo-bar-link{gap:8px;padding:0 10px;font-size:12.5px}.fo-bar-tag{display:none}}
@media (max-width:360px){.fo-bar-cta{display:none}}`;

const BAR_HTML = `<style>${BAR_CSS}</style>
<div class="fo-bar" role="region" aria-label="Founding offer">
  <a class="fo-bar-link" href="/founding">
    <span class="fo-bar-tag">Founding offer</span>
    <span class="fo-bar-text"><strong>$3 first month</strong><span class="fo-bar-more"> on any plan + free setup</span></span>
    <span class="fo-bar-cta">Claim <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7"/></svg></span>
  </a>
</div>`;

export function foundingBarEnabled(env = process.env) {
  return String(env.TAGIOO_FOUNDING_BAR || "on").toLowerCase() !== "off";
}

// Adds the banner right after <body>. Pages that opt out, already have one or have
// no <body> tag are returned unchanged.
// bdOffer: visitors in Bangladesh get their own offer (marketing-region.js).
export function withFoundingBar(html, enabled = true, { bdOffer = false } = {}) {
  if (!enabled || html.includes('class="fo-bar"') || /<body\b[^>]*\sdata-no-founding-bar\b/i.test(html)) return html;
  let done = false;
  const out = html.replace(/<body\b([^>]*)>/i, (_, attrs) => {
    done = true;
    const withClass = /\bclass="/.test(attrs)
      ? attrs.replace(/\bclass="([^"]*)"/, (m, c) => `class="${c ? `${c} ` : ""}has-fo-bar"`)
      : `${attrs} class="has-fo-bar"`;
    return `<body${withClass}>\n${bdOffer ? BAR_HTML.replace("$3 first month", "৳499 first month").replace(" on any plan + free setup", " on Starter").replace('href="/founding"', 'href="/foundingbd"') : BAR_HTML}`;
  });
  return done ? out : html;
}
