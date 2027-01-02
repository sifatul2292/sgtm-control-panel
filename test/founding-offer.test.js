import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import vm from "node:vm";
import { applyMarketingContent, parseVideoUrl } from "../marketing-content.js";
import { renderMarketingRegion } from "../marketing-region.js";
import { FUNNEL_EVENTS, funnelEventId, gtmLoaderBase, isSameOriginPost, paddleLinkTransaction, parseFunnelEvent, paymentRefusedEmail, storeHost, unpaidSignupsToReport, withFirstPartyGtm } from "../founding-funnel.js";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const stored = JSON.parse(read("../content/marketing.json"));
const page = read("../public/founding.html");
const bangla = read("../public/founding-bd.html");
const booked = read("../public/founding-booked.html");
const rendered = applyMarketingContent(page, stored);
const ID = "3F2504E0-4F89-41D3-9A0C-0305E82C3301";

test("booking button opens WhatsApp until BOOKING_URL is set", () => {
  const marker = "<!-- tagioo:founding-link booking -->";
  const founding = { BOOKING_URL: "", WHATSAPP_URL: stored.founding.WHATSAPP_URL };
  assert.match(applyMarketingContent(marker, { founding }), /href="https:\/\/wa\.me\//);
  const live = applyMarketingContent(marker, { founding: { ...founding, BOOKING_URL: "https://example.com/book" } });
  assert.match(live, /data-track="Schedule"/);
  assert.match(live, /href="https:\/\/example\.com\/book" target="_blank" rel="noopener"/);
});

test("paid visitors stay on the page: every CTA goes to the form and nothing links to the listings", () => {
  assert.equal(rendered.includes("<!-- tagioo:"), false);
  assert.match(page, /<body data-no-founding-bar>/);
  assert.equal(/<a[^>]+href="https:\/\/(?:apps\.shopify\.com|(?:[a-z]+\.)?wordpress\.org)/.test(rendered), false);
  const main = rendered.slice(rendered.indexOf("<header"), rendered.indexOf('id="claimDone"')) + rendered.slice(rendered.indexOf('class="card assure"'));
  const buttons = [...main.matchAll(/<a class="btn[^"]*" href="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(buttons.length >= 5);
  assert.deepEqual([...new Set(buttons)], ["#claim-form"]);
});

test("the form preselects nothing and asks for the store address", () => {
  const form = page.slice(page.indexOf('id="claimForm"'), page.indexOf('id="claimDone"'));
  assert.doesNotMatch(form, / checked/);
  assert.match(form, /id="claimStore" name="storeUrl"[^>]* required>/);
  assert.match(form, /WhatsApp <span>\(optional\)<\/span><\/label><input id="claimPhone"(?![^>]* required)/);
  assert.match(page, /name="email"/);
  assert.match(page, /name="password"/);
  assert.match(page, /name="storePlatform" value="woocommerce"/);
  assert.match(page, />Create account &amp; pay \$3</);
});

test("the FAQ schema matches the visible questions", () => {
  const schema = JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
  const visible = [...page.matchAll(/<summary>(.*?)<\/summary><p>(.*?)<\/p>/g)].map(([, q, a]) => [q, a]);
  assert.ok(visible.length >= 10);
  assert.deepEqual(schema.mainEntity.map((entry) => [entry.name, entry.acceptedAnswer.text]), visible);
});

test("the explainer slot takes a YouTube link, an mp4 or nothing", () => {
  assert.deepEqual(parseVideoUrl("https://youtu.be/496jgAE1MUQ"), { kind: "youtube", id: "496jgAE1MUQ" });
  assert.deepEqual(parseVideoUrl("https://www.youtube.com/watch?v=496jgAE1MUQ&t=3"), { kind: "youtube", id: "496jgAE1MUQ" });
  assert.equal(parseVideoUrl("/assets/explainer.mp4").kind, "file");
  assert.equal(parseVideoUrl("javascript:alert(1)//a.mp4"), null);
  const marker = '<!-- tagioo:founding-video explainer title="Demo" -->';
  const slot = (EXPLAINER_VIDEO_URL) => applyMarketingContent(marker, { founding: { EXPLAINER_VIDEO_URL } });
  assert.match(slot(""), /coming soon/);
  assert.match(slot("https://youtu.be/496jgAE1MUQ"), /data-youtube="496jgAE1MUQ"/);
  assert.match(slot("https://cdn.example.com/a.mp4"), /<video src="https:\/\/cdn\.example\.com\/a\.mp4"/);
  assert.match(rendered, /<video src="\/assets\/founding\/explainer\.mp4/, "the live page has the real video");
  assert.match(rendered, /data-glimpse="\/assets\/founding\/explainer-glimpse\.mp4\?v=\d+"><video [^>]*preload="none"/, "the full video waits for a tap");
  assert.ok(statSync(new URL("../public/assets/founding/explainer-glimpse.mp4", import.meta.url)).size < 300_000, "the glimpse stays small");
});

test("funnel events need a known name, a UUID and a founding page", () => {
  const good = { event: "Contact", event_id: ID, page: "/founding", em: "a".repeat(64) };
  assert.equal(funnelEventId(ID), ID.toLowerCase());
  assert.equal(parseFunnelEvent(good).emailHash, "a".repeat(64));
  assert.equal(parseFunnelEvent({ ...good, em: "person@example.com" }).emailHash, "", "a plain email is never forwarded");
  for (const bad of [{ event: "Purchase" }, { event_id: "1" }]) {
    assert.equal(parseFunnelEvent({ ...good, ...bad }), null);
  }
  assert.equal(FUNNEL_EVENTS.InitiateCheckout.needsAccount, true);
});

test("the public POST routes accept only our own pages", () => {
  const headers = { host: "tagioo.com", origin: "https://tagioo.com", "content-type": "application/json" };
  assert.equal(isSameOriginPost(headers), true);
  assert.equal(isSameOriginPost({ ...headers, origin: "https://evil.example" }), false);
  assert.equal(isSameOriginPost({ ...headers, "content-type": "text/plain" }), false);
});

test("GTM loads first-party only when configured", () => {
  assert.equal(gtmLoaderBase(""), "");
  assert.equal(gtmLoaderBase("http://track.tagioo.com"), "");
  assert.equal(withFirstPartyGtm(page, ""), page);
  const html = withFirstPartyGtm(page, gtmLoaderBase("https://track.tagioo.com/"));
  assert.match(html, /j\.src='https:\/\/track\.tagioo\.com\/gtm\.js\?id='\+i;/);
  assert.match(html, /onerror/);
});

test("the booked page takes the guest's details out of the address before GTM starts", () => {
  const strip = booked.match(/<script>(\(function\(w\)\{var q=.*?)<\/script>/)[1];
  assert.ok(booked.indexOf(strip) < booked.indexOf("__tagiooPageEventId"));
  let url = "";
  const window = {};
  vm.runInNewContext(strip, { window, URLSearchParams, location: { search: "?invitee_email=A%40b.co&invitee_full_name=Jo&answer_1=555&utm_source=x", pathname: "/founding/booked" }, history: { replaceState: (a, b, u) => { url = u; } } });
  assert.equal(url, "/founding/booked?utm_source=x");
  assert.equal(window.tagiooBookedEmail, "a@b.co");
});

test("the GTM import covers the three events the live container has no tag for", () => {
  const { containerVersion } = JSON.parse(read("../docs/gtm/founding-meta-pixel-events.json"));
  const script = read("../public/assets/founding-checkout.js");
  const events = containerVersion.trigger.map((t) => t.customEventFilter[0].parameter[1].value);
  assert.deepEqual(events, ["founding_view_content", "founding_contact", "founding_schedule"]);
  events.forEach((event) => assert.ok(script.includes(`"${event}"`)));
});

test("store addresses are cut to the host name and junk is refused", () => {
  assert.equal(storeHost("https://www.Cape-Shoes.co.za/shop?a=1"), "www.cape-shoes.co.za");
  assert.equal(storeHost("abc.myshopify.com"), "abc.myshopify.com");
  for (const bad of ["", "my shop", "myshop", "me@shop.com", "javascript:alert(1)", "http://127.0.0.1/", "https://a..com", "\"><b>.com"]) assert.equal(storeHost(bad), "", bad);
});

test("only real Paddle transaction IDs open the payment link page", () => {
  assert.equal(paddleLinkTransaction("txn_01mb3zmn3emj6dg7e5kpps6rpf"), "txn_01mb3zmn3emj6dg7e5kpps6rpf");
  for (const bad of [null, "", "txn_1", "sub_01mb3zmn3emj6dg7e5kpps6rpf", "txn_01mb3zmn3emj6dg7e5kpps6rp<"]) assert.equal(paddleLinkTransaction(bad), "");
});

test("the refused payment email names the method and asks only for what is missing", () => {
  const paypal = paymentRefusedEmail({ method: "paypal" }).text;
  assert.match(paypal, /your PayPal payment didn't go through\. Your bank refused it, and you were not charged/);
  assert.match(paypal, /A Visa or Mastercard may work: sign in at https:\/\/tagioo\.com\/login/);
  assert.match(paypal, /reply with your WhatsApp number and store link, and I'll help you/);
  const card = paymentRefusedEmail({ method: "card", phone: "+27821234567", store: "a.co.za" }).text;
  assert.match(card, /your payment didn't go through[\s\S]*Another card or PayPal may work[\s\S]*Or just reply to this email, and/);
  assert.match(paymentRefusedEmail({ store: "a.co.za" }).text, /reply with your WhatsApp number, and/);
  const upi = paymentRefusedEmail({ method: "upi", country: "IN" });
  assert.equal(upi.subject, "Your UPI payment didn't go through");
  assert.match(upi.text, /your UPI payment didn't go through[\s\S]*A Visa or Mastercard may work/);
  assert.match(paymentRefusedEmail({ method: "card", country: "IN" }).text, /Another card or UPI may work/);
});

test("the owner hears once about website sign-ups, 30 minutes to 2 days old", () => {
  const now = Date.parse("2027-01-01T12:00:00Z"), at = (minutes) => new Date(now - minutes * 60000).toISOString();
  const tenants = [
    { id: "paying", source: "self_signup", createdAt: at(10) },
    { id: "due", source: "self_signup", createdAt: at(31) },
    { id: "told", source: "self_signup", createdAt: at(31), unpaidAlertAt: at(1) },
    { id: "old", source: "self_signup", createdAt: at(3000) },
    { id: "app", source: "shopify_app", createdAt: at(31) },
    { id: "undated", source: "self_signup" }
  ];
  assert.deepEqual(unpaidSignupsToReport(tenants, now).map((t) => t.id), ["due"]);
});

test("the spam trap is hidden from people", () => {
  assert.match(page, /<div style="display:none" aria-hidden="true"><label>Company<input name="company"[^>]*tabindex="-1"/);
});

test("the founder photo falls back to the letter S", () => {
  const avatar = (FOUNDER_AVATAR) => applyMarketingContent("<!-- tagioo:founding-avatar -->", { founding: { FOUNDER_AVATAR } });
  assert.equal(avatar(""), '<span class="fo-avatar" aria-hidden="true">S</span>');
  assert.match(avatar("/assets/sif-avatar.jpg"), /^<span class="fo-avatar">S<img src="\/assets\/sif-avatar\.jpg"[^>]* onerror="this\.remove\(\)"><\/span>$/);
});

test("plan cards show the same limits as the pricing page", () => {
  const pricing = read("../public/pricing.html");
  for (const [plan, limits] of [["Starter", "500,000 events a month · 1 store"], ["Pro", "2,000,000 events a month · 3 stores"], ["Enterprise", "5,000,000 events a month · 5 stores"]]) {
    assert.ok(pricing.includes(limits), `${plan} on /pricing`);
    const card = page.match(new RegExp(`name="plan" value="${plan}".*?</label>`))[0];
    // The cards shorten 2,000,000 to 2M.
    const short = limits.replace(",000,000", "M").replace(",000", "K").replace(" a month", "");
    short.split(" · ").forEach((limit) => assert.ok(card.includes(`>${limit}<`), `${plan}: ${limit}`));
  }
});

test("the Bangla page sells one plan at ৳499 and keeps every hook the scripts need", () => {
  const html = applyMarketingContent(bangla, { founding: { ...stored.founding, EXPLAINER_VIDEO_URL: "" } });
  assert.match(html, /<html lang="bn"/);
  assert.equal(html.includes("<!-- tagioo:"), false);
  assert.deepEqual([...html.matchAll(/name="plan" value="(\w+)"/g)].map((m) => m[1]), ["Starter"]);
  // Two months, with setup, is the main choice. The script writes the same label.
  assert.match(html, /অ্যাকাউন্ট খুলে ৳১,৬৯৯ পেমেন্ট করুন/);
  assert.match(html, /value="bimonthly" checked/);
  assert.equal((html.match(/name="billingCycle"[^>]* checked/g) || []).length, 1);
  assert.deepEqual([...html.matchAll(/type="radio" name="billingCycle" value="(\w+)"/g)].map((m) => m[1]), ["bimonthly", "monthly"]);
  // The free check sits right under the form, then the comparison.
  const order = ['id="claimPassword"', 'id="check"', 'id="compare"', 'id="before-after"', 'id="proof"', 'id="switch"', 'id="price"'].map((mark) => html.indexOf(mark));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.ok(order[0] > 0);
  // Prices: only what a Shopify store pays on its Shopify bill, and Stape's own prices, are in dollars.
  assert.deepEqual([...new Set(html.match(/(?:US)?\$\d+(?:,\d{3})*/g))].sort(), ["$1,100", "$17", "$20", "US$12", "US$3"]);
  assert.doesNotMatch(html, /Paddle|coming soon|Play video/);
  assert.match(html, /data-founding-page="\/foundingbd"/);
  assert.match(html, /<b>আগে কথা বলতে চান\?<\/b>[\s\S]{0,900}>WhatsApp করুন<\/a>/);
  // The number people read is the one the button opens.
  const shown = html.match(/০১৯\d*[০-৯-]+/)[0].replace(/\D/g, (d) => "০১২৩৪৫৬৭৮৯".includes(d) ? "০১২৩৪৫৬৭৮৯".indexOf(d) : "");
  assert.ok(stored.founding.WHATSAPP_URL_BD.includes(`+88${shown}?`), shown);
  // The free check opens the checker with the address filled in (?url=).
  assert.match(html, /<form action="\/website-tracking-checker" method="get"[\s\S]*?name="url"/);
  // founding.js and founding-checkout.js look these up by id.
  const ids = [...page.matchAll(/\sid="(claim[A-Za-z]*|claim-form|beforeAfter|shot-(?:tab-)?\d)"/g)].map((m) => m[1]);
  // These three belong to the Paddle form; the script skips them when they are missing.
  const paddleOnly = ["claimTax", "claimStore", "claimFix"];
  for (const id of [...ids.filter((id) => !paddleOnly.includes(id)), "claimShopify", "bdOffer"]) assert.ok(html.includes(`id="${id}"`), id);
  for (const id of html.matchAll(/\sid="([^"]+)"/g)) assert.equal(html.split(` id="${id[1]}"`).length, 2, `one #${id[1]}`);
  assert.equal(page.includes("৳") || page.includes("bdOffer"), false);
  const video = applyMarketingContent(bangla, { founding: { EXPLAINER_VIDEO_URL: "https://youtu.be/496jgAE1MUQ" } });
  assert.match(video, /aria-label="ভিডিও দেখুন: Tagioo কীভাবে কাজ করে"/);
});

test("the Bangla page shows the same Stape prices as /compare", () => {
  const compare = read("../public/compare.html");
  for (const price of ["$20/month", "from $1,100", "500,000 requests", "23 December 2026"]) assert.ok(compare.includes(price), price);
});

test("the Bangla page shows real store screenshots, and says whose they are", () => {
  const html = readFileSync(new URL("../public/founding-bd.html", import.meta.url), "utf8");
  const proof = html.slice(html.indexOf('id="proof"'), html.indexOf('id="money"'));
  assert.match(proof, /আমাদের নিজেদের স্টোর/);
  const files = [...proof.matchAll(/\/assets\/founding\/(store-[\w-]+\.webp)/g)].map((m) => m[1]);
  assert.equal(new Set(files).size, 8);
  for (const file of files) assert.ok(existsSync(new URL(`../public/assets/founding/${file}`, import.meta.url)), file);
});

test("popup links on the Bangla page still work without the script", () => {
  const html = readFileSync(new URL("../public/founding-bd.html", import.meta.url), "utf8");
  const links = [...html.matchAll(/<a\b[^>]*data-pop="[^"]+"[^>]*>/g)].map(([tag]) => tag);
  assert.equal(links.length, 5);
  for (const tag of links) {
    const href = /href="([^"]+)"/.exec(tag)[1], video = /data-video="([\w-]{11})"/.exec(tag)?.[1];
    assert.match(tag, /target="_blank"/);
    if (video) assert.equal(href, `https://www.youtube.com/watch?v=${video}`);
    else assert.ok(existsSync(new URL(`../public${href.split("?")[0]}`, import.meta.url)), href);
    if (href.includes(".mp4")) assert.ok(existsSync(new URL(`../public${href.split("?")[0].replace(".mp4", ".vtt")}`, import.meta.url)), "subtitles");
  }
});

test("every message the form can show has Bangla text", () => {
  const script = read("../public/assets/founding-checkout.js");
  const table = script.slice(script.indexOf("var BANGLA = {"), script.indexOf("function say("));
  const code = script.slice(script.indexOf("function say(")).replace(/function loadPaddle[\s\S]*?(?=\/\/ Bangladesh: Tagioo opens)/, "");
  const shown = [...code.matchAll(/(?:setBusy|showError|say)\("([^"]+)"/g)].map((m) => m[1]).filter((text) => !/payment window didn't load/.test(text));
  assert.ok(shown.length >= 8);
  for (const text of shown) assert.ok(table.includes(`"${text}":`), text);
});

test('the Bangla page keeps every homepage footer link, shows both plugins, and has a way in from other services', () => {
  const [home, page] = ['landing', 'founding-bd'].map((name) => read(`../public/${name}.html`));
  const foot = (html) => html.match(/<footer[\s\S]*?<\/footer>/)[0];
  for (const [, href] of foot(home).matchAll(/href="(\/[^"]*|mailto:[^"]*)"/g)) {
    if (href !== '/founding') assert.ok(foot(page).includes(`href="${href}"`), href);
  }
  assert.match(foot(page), /founding-link whatsapp/);
  const trust = page.slice(page.indexOf('id="trust"'), page.indexOf('id="inside"'));
  assert.match(trust, /wordpress\.svg[\s\S]*wordpress\.org\/plugins\/tagioo-for-woocommerce[\s\S]*shopify\.svg[\s\S]*apps\.shopify\.com\/tagioo-tracking/);
  assert.match(page, /<section class="block" id="switch">/);
  assert.match(page, /id="bdResult"/);
});

test("the English page has the same sections as the Bangla page, with global prices only", () => {
  const sections = (html) => [...html.matchAll(/<section class="block" id="([\w-]+)"/g)].map((m) => m[1]);
  const [en, bn] = [sections(page), sections(bangla)];
  assert.ok(bn.length >= 10);
  assert.deepEqual(bn.filter((id) => !en.includes(id)), []);
  assert.deepEqual(en.filter((id) => bn.includes(id)), bn, "same order");
  assert.doesNotMatch(rendered, /[\u0980-\u09FF\u09F3]|bKash|Nagad|EPS|US?\$12\b/);
  for (const [plan, usd] of [["Starter", 30], ["Pro", 50], ["Enterprise", 100]]) {
    assert.match(page, new RegExp(`<h3>${plan}</h3><p class="bd-amt"><b>\\$3</b> <span>then \\$${usd} a month<`));
    assert.match(page, new RegExp(`href="#claim-form" data-plan="${plan}"`));
  }
  // Stape is cheaper per month, and the page says so.
  assert.match(page, /Stape costs less per month/);
  assert.match(page, /Both stores are our own/);
  for (const [, file] of page.matchAll(/(?:src|href)="(\/assets\/[^"?]+)/g)) assert.ok(existsSync(new URL(`../public${file}`, import.meta.url)), file);
  const foot = (html) => html.match(/<footer[\s\S]*?<\/footer>/)[0];
  for (const [, href] of foot(read("../public/landing.html")).matchAll(/href="(\/[^"]*|mailto:[^"]*)"/g)) {
    if (href !== "/founding") assert.ok(foot(page).includes(`href="${href}"`), href);
  }
});

test("the free check has English text for every Bangla text", () => {
  const script = read("../public/assets/founding-bd.js");
  const left = script.replace(/\/\/.*$/gm, "").split("\n").filter((line) => /[\u0985-\u09B9]/.test(line) && !/\bt\(|label = "/.test(line));
  assert.deepEqual(left, []);
});
