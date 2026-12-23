// The small drawing that goes with each guide. One source for the blog cards, the article
// header, the homepage guide slider and the share images (covers). Styled by
// public/assets/guide-art.css. Decorative: the title next to it says the same thing in words.
//
// Front matter (optional, one line):
//   art: flow | Your website = page_view | track.yourstore.com = server container | Google Ads = conversion
//   art: pair | Meta Pixel = 4821 | Conversions API = 4821 | One purchase
//   art: bars | Store orders = 100 | GA4 = 82 | ~ Example numbers
//   art: marks | - google-analytics.com = vendor's domain | + track.yourstore.com = your domain
//   art: steps | Add your domain | Import two files | Place a test order
//   art: big | 7 days = the longest Safari keeps a JavaScript cookie
// Use only names and numbers that appear in the post. "~ text" adds a small note.

export const COVER_VERSION = 2;

const DEFAULTS = {
  "Getting started": "flow | Your website = page_view, purchase | track.yourstore.com = server container | Ad platforms = Google, Meta, TikTok",
  Google: "flow | Ad click = gclid | track.yourstore.com = server container | Google Ads = conversion recorded",
  Meta: "pair | Meta Pixel = 1042 | Conversions API = 1042 | One purchase",
  TikTok: "pair | TikTok Pixel = 1042 | Events API = 1042 | One purchase",
  Ecommerce: "flow | Checkout = order 1042 | track.yourstore.com = server container | GA4, Meta, Google Ads = one order, counted once",
  Privacy: "flow | Consent banner = the visitor decides | track.yourstore.com = your own domain | Ad platforms = only what is allowed",
  Comparisons: "marks | + Pricing unit | + Setup help | + Monitoring",
  Troubleshooting: "steps | Compare the counts | Find the gap | Fix that step",
  "Lead generation": "flow | Form = lead submitted | Your CRM = qualified | Ad platforms = offline conversion",
};

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const MARK = {
  ok: '<svg viewBox="0 0 24 24"><path d="m5 12.6 4.6 4.6L19 7.6"/></svg>',
  no: '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg>',
};
const text = ([label, value]) => `<b>${esc(label)}</b>${value ? `<i>${esc(value)}</i>` : ""}`;
const row = (cell, cls = "") => `<span class="g-row${cls}">${text(cell)}</span>`;

const DRAW = {
  flow: (cells) => cells.map((c) => row(c)).join(""),
  pair: ([a, b, sum]) => `<span class="g-two">${row(a)}${row(b)}</span><span class="g-join"></span>${row(sum, " g-sum")}`,
  bars: (cells) => {
    const num = (c) => Number(c[1].replace(/[^\d.]/g, ""));
    const max = Math.max(...cells.map(num));
    return cells.map((c) => `<span class="g-bar">${text(c)}<u style="--v:${(num(c) / max).toFixed(3)}"></u></span>`).join("");
  },
  marks: (cells) => cells.map(([label, value]) => {
    const ok = !label.startsWith("-");
    return `<span class="g-row g-${ok ? "ok" : "no"}">${ok ? MARK.ok : MARK.no}<span>${text([label.replace(/^[+-]\s*/, ""), value])}</span></span>`;
  }).join(""),
  steps: (cells) => cells.map((c, i) => `<span class="g-step"><em>${i + 1}</em>${text(c)}</span>`).join(""),
  big: ([c]) => `<span class="g-big">${text(c)}</span>`,
};
const CELLS = { flow: [3, 3], pair: [3, 3], bars: [2, 4], marks: [2, 4], steps: [3, 4], big: [1, 1] };

export function artSource(meta) {
  return meta.art || DEFAULTS[meta.category] || DEFAULTS["Getting started"];
}

export function guideArt(meta, slug = "") {
  const parts = artSource(meta).split("|").map((s) => s.trim());
  const kind = parts.shift();
  const note = parts.at(-1)?.startsWith("~") ? parts.pop().slice(1).trim() : "";
  const cells = parts.map((p) => p.split(/\s+=\s+/));
  if (!DRAW[kind]) throw new Error(`${slug}: unknown art kind "${kind}" (use ${Object.keys(DRAW).join(", ")})`);
  const [min, max] = CELLS[kind];
  if (cells.length < min || cells.length > max) throw new Error(`${slug}: art "${kind}" needs ${min === max ? min : `${min} to ${max}`} parts, got ${cells.length}`);
  if (kind === "bars" && cells.some((c) => !/\d/.test(c[1] || ""))) throw new Error(`${slug}: every "bars" part needs a number after " = "`);
  return `<span class="gart" data-kind="${kind}" aria-hidden="true"><span class="g-in">${DRAW[kind](cells)}${note ? `<span class="g-note">${esc(note)}</span>` : ""}</span></span>`;
}
