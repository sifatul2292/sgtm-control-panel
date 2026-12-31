// Server-side rendering of hand-edited marketing content (content/marketing.json)
// into static marketing HTML. Pages carry markers such as
//   <!-- tagioo:case-studies limit=2 platform=Shopify -->
//   <!-- tagioo:video shopify -->
// which servePublicPage replaces before caching/compressing, so the output is
// still plain HTML: no client JS, CDN-cacheable.

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

export function visibleCaseStudies(content, { platform = "", limit = 0 } = {}) {
  const list = (content?.caseStudies || [])
    .filter((study) => !study.placeholder || content.showPlaceholders)
    .filter((study) => !platform || String(study.platform).toLowerCase() === platform.toLowerCase());
  return limit > 0 ? list.slice(0, limit) : list;
}

export function renderCaseStudyCard(study) {
  const metrics = (study.metrics || []).map((m) => `
        <div class="cs-metric"><span class="cs-metric-label">${esc(m.label)}</span><span class="cs-metric-values"><span><small>Before</small> ${esc(m.before)}</span><span><small>After</small> ${esc(m.after)}</span></span></div>`).join("");
  const quote = study.quote ? `
      <blockquote class="cs-quote"><p>“${esc(study.quote)}”</p>${study.quoteAuthor ? `<cite>${esc(study.quoteAuthor)}</cite>` : ""}</blockquote>` : "";
  return `
    <article class="cs-card${study.placeholder ? " cs-placeholder" : ""}" id="${esc(study.slug)}">${study.placeholder ? `
      <p class="cs-flag">PLACEHOLDER — not a real customer. Replace in content/marketing.json.</p>` : ""}
      <header><span class="cs-platform">${esc(study.platform)}</span><span class="cs-type">${esc(study.storeType)}</span></header>
      <h3>${esc(study.storeName)}</h3>
      <dl>
        <dt>Problem</dt><dd>${esc(study.problem)}</dd>
        <dt>What we did</dt><dd>${esc(study.whatWeDid)}</dd>
      </dl>
      <div class="cs-metrics">${metrics}
      </div>${study.period ? `
      <p class="cs-period">${esc(study.period)}</p>` : ""}${quote}
    </article>`;
}

export function renderCaseStudies(content, options = {}) {
  const list = visibleCaseStudies(content, options);
  if (!list.length) return "";
  return `<div class="cs-grid">${list.map(renderCaseStudyCard).join("")}
  </div>`;
}

// Click-to-load YouTube: only a thumbnail until the visitor presses play, so no
// YouTube scripts or cookies load with the page. Empty id → labelled placeholder.
export function renderVideo(content, key, title) {
  const id = String(content?.videos?.[key] || "");
  if (!/^[\w-]{11}$/.test(id)) {
    return `<div class="video-embed video-placeholder" role="img" aria-label="${esc(title)} — video coming soon"><span>${esc(title)}<br><small>Video coming soon</small></span></div>`;
  }
  return `<div class="video-embed"><a class="video-load" href="https://www.youtube.com/watch?v=${id}" data-video-id="${id}" target="_blank" rel="noopener" aria-label="Play video: ${esc(title)}">`
    + `<img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" width="480" height="360" loading="lazy" decoding="async"><span class="video-play" aria-hidden="true"></span></a></div>`;
}

// /founding. Links and media are set in content/marketing.json under "founding";
// while BOOKING_URL is empty, the setup-call button opens WhatsApp instead.
export function foundingLinks(content) {
  const whatsapp = String(content?.founding?.WHATSAPP_URL || "").trim() || "mailto:hello@tagioo.com";
  const booking = String(content?.founding?.BOOKING_URL || "").trim() || whatsapp;
  return { booking, whatsapp };
}

function linkAttrs(href) {
  return /^https?:\/\//i.test(href) ? ` href="${esc(href)}" target="_blank" rel="noopener"` : ` href="${esc(href)}"`;
}

// data-track names the Meta event that founding-checkout.js sends on click.
const FOUNDING_LINK_TEXT = {
  booking: { track: "Schedule", cls: "btn", text: "Book my free live setup call with Sif" },
  whatsapp: { track: "Contact", cls: "fo-wa", text: "Quick question? Message Sif on WhatsApp" }
};
export function renderFoundingLink(content, key, { text = "" } = {}) {
  const link = FOUNDING_LINK_TEXT[key];
  return link ? `<a class="${link.cls}" data-track="${link.track}"${linkAttrs(foundingLinks(content)[key])}>${text ? esc(text) : link.text}</a>` : "";
}

// A YouTube link in any of its forms, or an mp4/webm file. Null for anything else.
export function parseVideoUrl(value) {
  const url = String(value || "").trim();
  const youtube = url.match(/^https:\/\/(?:www\.|m\.)?(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/))([\w-]{11})(?![\w-])/);
  if (youtube) return { kind: "youtube", id: youtube[1] };
  return /^(?:https:\/\/|\/(?!\/))[^\s"<>]+\.(?:mp4|webm)(?:\?[^\s"<>]*)?$/i.test(url) ? { kind: "file", src: url } : null;
}

const VIDEO_FALLBACK_POSTER = "/assets/founding/panel-dashboard.webp?v=1";

// 16:9 video. YouTube loads only after the visitor presses play (founding-checkout.js).
export function renderFoundingVideo(content, key, { title = "Video", platform = "", play = "Play video", soon = "" } = {}) {
  const founding = content?.founding || {};
  const url = key === "explainer" ? founding.EXPLAINER_VIDEO_URL
    : key === "setup" ? founding.SETUP_VIDEO_URL
    : content?.videos?.[key] ? `https://youtu.be/${content.videos[key]}` : "";
  const video = parseVideoUrl(url);
  const own = key === "explainer" ? String(founding.EXPLAINER_POSTER || "").trim() : "";
  const glimpse = key === "explainer" ? parseVideoUrl(founding.EXPLAINER_GLIMPSE) : null;
  const attrs = `data-video="${esc(key)}"${platform ? ` data-for="${esc(platform)}"` : ""}`;
  if (video?.kind === "youtube") {
    return `<div class="fo-video" ${attrs}><a class="fo-video-play" href="https://www.youtube.com/watch?v=${video.id}" data-youtube="${video.id}" target="_blank" rel="noopener" aria-label="${esc(play)}: ${esc(title)}">`
      + `<img src="${esc(own || `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`)}" alt="" width="1280" height="720"${key === "explainer" ? "" : ' loading="lazy"'} decoding="async"><span class="fo-play" aria-hidden="true"></span></a></div>`;
  }
  if (video) {
    return `<div class="fo-video" ${attrs}${glimpse?.kind === "file" ? ` data-glimpse="${esc(glimpse.src)}"` : ""}><video src="${esc(video.src)}" poster="${esc(own || VIDEO_FALLBACK_POSTER)}" title="${esc(title)}" controls playsinline preload="none"></video>`
      + `<button type="button" class="fo-video-play" data-play aria-label="${esc(play)}: ${esc(title)}"><span class="fo-play" aria-hidden="true"></span></button></div>`;
  }
  // Phones hide this box (founding.css), and lazy keeps them from downloading the picture.
  return key === "explainer" && soon !== "off"
    ? `<div class="fo-video fo-video-soon" ${attrs}><img src="${esc(own || VIDEO_FALLBACK_POSTER)}" alt="" width="1600" height="1000" loading="lazy" decoding="async"><p>Explainer video coming soon</p></div>`
    : "";
}

// FOUNDER_AVATAR in marketing.json, else public/assets/sif-avatar.webp or .jpg
// (loadMarketingPage looks for the file), else the letter S.
export function renderFounderAvatar(content, name = "Sif") {
  const src = String(content?.founding?.FOUNDER_AVATAR || "").trim();
  const letter = esc(name.slice(0, 1));
  // The photo covers the letter and removes itself if it can't load.
  return src
    ? `<span class="fo-avatar">${letter}<img src="${esc(src)}" alt="${esc(name)}, founder of Tagioo" width="64" height="64" decoding="async" onerror="this.remove()"></span>`
    : `<span class="fo-avatar" aria-hidden="true">${letter}</span>`;
}

const MARKER_RE = /<!-- tagioo:(case-studies|video|robots-if-placeholder|founding-link|founding-video|founding-avatar)([^>]*?)-->/g;

export function applyMarketingContent(html, content) {
  return html.replace(MARKER_RE, (_, kind, rawArgs) => {
    const args = Object.fromEntries([...rawArgs.matchAll(/(\w+)=("[^"]*"|\S+)/g)].map(([, k, v]) => [k, v.replace(/^"|"$/g, "")]));
    const positional = rawArgs.trim().split(/\s+/)[0] || "";
    if (kind === "video") return renderVideo(content, positional, args.title || "Setup video");
    if (kind === "founding-link") return renderFoundingLink(content, positional, args);
    if (kind === "founding-video") return renderFoundingVideo(content, positional, args);
    if (kind === "founding-avatar") return renderFounderAvatar(content, args.name);
    if (kind === "robots-if-placeholder") {
      const real = (content?.caseStudies || []).some((study) => !study.placeholder);
      return real ? "" : '<meta name="robots" content="noindex, follow" />';
    }
    const block = renderCaseStudies(content, { platform: args.platform || "", limit: Number(args.limit) || 0 });
    if (!args.heading) return block || (args.empty ? `<p class="cs-empty">${esc(args.empty)}</p>` : "");
    // Section form: omitted entirely when there is nothing to show.
    return block ? `<section class="section cs-section" id="case-studies">
      <div class="section-heading centered"><p class="eyebrow">Case studies</p><h2>${esc(args.heading)}</h2></div>
      ${block}
    </section>` : "";
  });
}
