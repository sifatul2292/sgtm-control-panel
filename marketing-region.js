// Region-specific marketing markup, resolved at serve time so the HTML a visitor
// receives is already correct without JavaScript or CSS. The marker attributes are
// removed from whatever survives, so nothing is left for geo.js/CSS to hide.
//   data-bd-only        Bangladesh render (WhatsApp, bKash/Nagad)
//   data-intl-only      everyone else
//   data-bd-offer       Bangladesh while the ৳499 offer is open to the public (EPS on)
//   data-no-bd-offer    everyone who doesn't get data-bd-offer
// An element can carry several markers; it stays only if all of them agree.
const MARKERS = "bd-only|intl-only|bd-offer|no-bd-offer";
const MARKER_RE = new RegExp(`<([a-z][a-z0-9]*)\\b[^>]*?\\sdata-(?:${MARKERS})(?=[\\s=>/])[^>]*>`, "gi");
const MARKER_ATTR_RE = new RegExp(`\\sdata-(${MARKERS})(?:=(?:""|''))?(?=[\\s>/])`, "gi");

export function renderMarketingRegion(html, region, { bdOffer = false } = {}) {
  const bd = region === "bd";
  const offer = bd && bdOffer;
  const keep = { "bd-only": bd, "intl-only": !bd, "bd-offer": offer, "no-bd-offer": !offer };
  const re = new RegExp(MARKER_RE.source, "gi");
  let out = "";
  let pos = 0;
  let match;
  while ((match = re.exec(html))) {
    const [openTag, tag] = match;
    out += html.slice(pos, match.index);
    pos = match.index + openTag.length;
    if ([...openTag.matchAll(MARKER_ATTR_RE)].every(([, kind]) => keep[kind.toLowerCase()])) {
      out += openTag.replace(MARKER_ATTR_RE, "");
    } else {
      pos = closingTagEnd(html, tag, pos);
    }
    re.lastIndex = pos;
  }
  out += html.slice(pos);
  return offer ? withBdOfferPrices(out) : out;
}

const BDT_CARDS = { 0: "৳0", 30: "৳1,200", 50: "৳2,900", 100: "৳5,900" };

// Prices and buttons that repeat on every page: $3 on any plan becomes ৳499 on Starter.
// Sentences that need other words carry data-bd-offer / data-no-bd-offer instead.
// "US$3" (what a Shopify store pays on its Shopify bill) is left alone.
export function withBdOfferPrices(html) {
  return html
    .replace(/href="\/founding(?=["#?])/g, 'href="/foundingbd')
    // Structured data is for search engines, which get the international page.
    .replace(/\s*<script type="application\/ld\+json">(?:(?!<\/script>)[\s\S])*?\$3(?!\d)[\s\S]*?<\/script>/g, "")
    .replace(/(<a\b[^>]*href="\/signup\?plan=(\w+)[^"]*"[^>]*>)Get started for \$3/g, (_, open, plan) => `${open}Get started${plan === "Starter" ? " for ৳499" : ""}`)
    .replace(/<s data-regular-price[^>]*>\$30<\/s>/g, (tag) => tag.replace("$30", BDT_CARDS[30]))
    .replace(/<s data-regular-price[^>]*>\$(?:50|100)<\/s>/g, "")
    .replace(/(<strong data-price-display data-usd="(0|50|100)">)[^<]*(<\/strong><span data-price-unit>)first month/g, (_, open, usd, close) => `${open}${BDT_CARDS[usd]}${close}/month`)
    .replace(/(<p class="plan-cycle-note" data-cycle-note>)[^\n]*?\$(30|50|100)\/month<\/p>/g, (_, open, usd) => `${open}${usd === "30" ? `Then ${BDT_CARDS[30]}/month` : ""}</p>`)
    .replace(/(<p class="price-amt">)\$(0|30|50|100)</g, (_, open, usd) => `${open}${BDT_CARDS[usd]}<`)
    .replace(/data-monthly="1200"/g, 'data-monthly="1200" data-first-month="499"')
    .replace(/pay \$3 for their first month, and every/g, "pay ৳499 for their first month on Starter, and every")
    .replace(/pay \$3 for their first month on any paid plan/g, "pay ৳499 for their first month on Starter")
    .replace(/(?<!US)\$3(?!,?\d)/g, "৳499")
    .replace(FREE_SETUP_RE, (text) => FREE_SETUP[text]);
}

// In Bangladesh setup is free when two months or more are paid together, not with every
// payment. A test checks that no page still promises it with "any" or "every" plan.
const FREE_SETUP = {
  "Free 30-minute call with any paid plan": "Free 30-minute call when you pay for 2 months or more",
  "Free call with any paid plan": "Free call with 2 months or more",
  "Free setup call with any paid plan": "Free setup call with 2 months or more",
  "Every paid plan includes a 30-minute call.": "Pay for 2 months or more and you get a 30-minute call.",
  "Every paid plan includes a free 30-minute": "Pay for 2 months or more and you get a free 30-minute",
  "and every paid plan includes a free setup call": "and setup is free when they pay for 2 months or more",
  "Every paid plan includes a setup call.": "Included when you pay for 2 months or more.",
  "Pick any paid plan and book": "Pay for 2 months or more and book",
  "Every plan includes a free setup call, your own": "Every plan includes your own",
  "Every plan includes a free setup call, so you": "Pay for 2 months or more and we set it up with you for free, so you",
  "book the free setup call that comes with every paid plan": "pay for 2 months or more and book the free setup call",
  ", free setup.</h2>": ".</h2>",
  "The free setup call comes with every paid plan.": "Setup is free when you pay for 2 months or more.",
  "On any paid plan, you can book a free 30-minute call": "When you pay for 2 months or more, you can book a free 30-minute call",
  "Free setup call<": "Free setup call with 2 months or more<"
};
const FREE_SETUP_RE = new RegExp(Object.keys(FREE_SETUP).map((text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");

// Index just past the tag that closes the element opened before `from`,
// counting nested elements of the same name (e.g. <span> inside <span>).
function closingTagEnd(html, tag, from) {
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi");
  re.lastIndex = from;
  let depth = 1;
  let match;
  while ((match = re.exec(html))) {
    depth += match[1] ? -1 : 1;
    if (depth === 0) return re.lastIndex;
  }
  throw new Error(`Unclosed <${tag}> region element`);
}
