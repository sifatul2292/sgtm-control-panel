import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import vm from "node:vm";
import { applyMarketingContent, parseVideoUrl } from "../marketing-content.js";
import { FUNNEL_EVENTS, funnelEventId, gtmLoaderBase, isSameOriginPost, parseFunnelEvent, withFirstPartyGtm } from "../founding-funnel.js";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const stored = JSON.parse(read("../content/marketing.json"));
const page = read("../public/founding.html");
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

test("the form asks for three things and preselects Pro", () => {
  assert.match(page, /name="plan" value="Pro"[^>]* checked>/);
  assert.equal((page.match(/name="plan"[^>]* checked/g) || []).length, 1);
  assert.match(page, /name="email"/);
  assert.match(page, /name="password"/);
  assert.match(page, /name="storePlatform" value="woocommerce"/);
  assert.match(page, />Create account &amp; pay \$3</);
});

test("the FAQ schema matches the five visible questions", () => {
  const schema = JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
  const visible = [...page.matchAll(/<summary>(.*?)<\/summary><p>(.*?)<\/p>/g)].map(([, q, a]) => [q, a]);
  assert.equal(visible.length, 5);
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

test("the spam trap is hidden and the form shows only email, password and platform", () => {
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
