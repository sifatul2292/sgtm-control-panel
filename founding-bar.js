// Founding-offer banner shown above the header on every marketing page.
// /founding carries its own copy (founding.html + founding.css/js); this module
// injects the same bar into all other pages at render time, so generated blog
// posts and hand-written pages stay untouched. TAGIOO_FOUNDING_BAR=off hides it.

const BAR_CSS = `
.fo-bar{position:fixed;z-index:101;inset:0 0 auto 0;height:40px;background:#0b0d12;border-bottom:1px solid #1c1f27;color:#fff;font-family:inherit}
.fo-bar-link{display:flex;align-items:center;justify-content:center;gap:12px;height:100%;padding:0 16px;color:#fff;text-decoration:none;font-size:13.5px;line-height:1;white-space:nowrap}
.fo-bar-tag{padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.1);font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase}
.fo-bar-text strong{font-weight:700}
.fo-bar-more{color:rgba(255,255,255,.85)}
.fo-bar-cd{padding:3px 9px;border-radius:7px;background:rgba(255,255,255,.08);font-size:12.5px;color:rgba(255,255,255,.85)}
.fo-bar-cd b{font-weight:700;color:#fff;font-variant-numeric:tabular-nums}
.fo-bar-cta{display:inline-flex;align-items:center;gap:4px;padding:4px 11px;border-radius:999px;background:#fff;color:#0b0d12;font-size:12.5px;font-weight:700;transition:transform .15s ease}
.fo-bar-link:hover .fo-bar-cta{transform:translateX(2px)}
body.has-fo-bar{padding-top:40px}
body.has-fo-bar .site-header{top:40px}
body.has-fo-bar .mobile-nav{top:108px}
body.has-fo-bar.lp .mobile-nav,body.has-fo-bar.marketing-site .mobile-nav{top:104px}
body.has-fo-bar [id]{scroll-margin-top:120px}
@media (max-width:639px){.fo-bar-link{gap:8px;padding:0 10px;font-size:12.5px}.fo-bar-tag,.fo-bar-more,.fo-bar-ends{display:none}.fo-bar-cd{font-size:12px;padding:3px 7px}}
@media (max-width:360px){.fo-bar-cta{display:none}}`;

// Same evergreen 72-hour countdown (and localStorage key) as /founding, so a
// visitor sees one deadline across the whole site. Display only.
const BAR_JS = `(function(){var els=[].slice.call(document.querySelectorAll(".fo-bar [data-countdown]"));if(!els.length)return;var K="tg_fo_deadline",W=72*3600*1000;function dl(){var n=Date.now(),d=0;try{d=Number(localStorage.getItem(K))||0}catch(e){}if(!d||d<=n||d-n>W){d=n+W;try{localStorage.setItem(K,String(d))}catch(e){}}return d}var end=dl();function p(n){return n<10?"0"+n:String(n)}function t(){var l=end-Date.now();if(l<=0){end=dl();l=end-Date.now()}var s=Math.floor(l/1000),v={d:Math.floor(s/86400),h:Math.floor(s%86400/3600),m:Math.floor(s%3600/60),s:s%60};els.forEach(function(el){for(var k in v){var b=el.querySelector("[data-cd='"+k+"']");if(b)b.textContent=p(v[k])}})}t();setInterval(t,1000)})();`;

const BAR_HTML = `<style>${BAR_CSS}</style>
<div class="fo-bar" role="region" aria-label="Founding offer">
  <a class="fo-bar-link" href="/founding">
    <span class="fo-bar-tag">Founding offer</span>
    <span class="fo-bar-text"><strong>$3 first month</strong><span class="fo-bar-more"> on any plan + free setup</span></span>
    <span class="fo-bar-cd" data-countdown role="timer" aria-live="off"><span class="fo-bar-ends">Ends in</span> <b data-cd="d">03</b>d <b data-cd="h">00</b>h <b data-cd="m">00</b>m <b data-cd="s">00</b>s</span>
    <span class="fo-bar-cta">Claim <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7"/></svg></span>
  </a>
</div>
<script>${BAR_JS}</script>`;

export function foundingBarEnabled(env = process.env) {
  return String(env.TAGIOO_FOUNDING_BAR || "on").toLowerCase() !== "off";
}

// Adds the banner right after <body>. Pages that already have one (/founding)
// or have no <body> tag are returned unchanged.
export function withFoundingBar(html, enabled = true) {
  if (!enabled || html.includes('class="fo-bar"')) return html;
  let done = false;
  const out = html.replace(/<body\b([^>]*)>/i, (_, attrs) => {
    done = true;
    const withClass = /\bclass="/.test(attrs)
      ? attrs.replace(/\bclass="([^"]*)"/, (m, c) => `class="${c ? `${c} ` : ""}has-fo-bar"`)
      : `${attrs} class="has-fo-bar"`;
    return `<body${withClass}>\n${BAR_HTML}`;
  });
  return done ? out : html;
}
