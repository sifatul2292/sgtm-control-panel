import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { renderMarketingRegion } from "../marketing-region.js";

const publicDir = new URL("../public/", import.meta.url);
// index.html is the logged-in app shell (served by serveStatic), not a marketing page.
const pages = readdirSync(publicDir).filter((name) => name.endsWith(".html") && name !== "index.html");

test("nested and attribute-valued markers render per region", () => {
  const html = '<p>Hi<span data-bd-only> or <a href="https://wa.me/+880">WhatsApp</a> <span>x</span></span>.</p>'
    + '<a href="mailto:a@b.c" data-intl-only="">Email</a><details class="faq" data-bd-only><summary>bKash</summary><details><p>n</p></details></details>';
  assert.equal(renderMarketingRegion(html, "intl"), '<p>Hi.</p><a href="mailto:a@b.c">Email</a>');
  assert.equal(renderMarketingRegion(html, "bd"),
    '<p>Hi<span> or <a href="https://wa.me/+880">WhatsApp</a> <span>x</span></span>.</p><details class="faq"><summary>bKash</summary><details><p>n</p></details></details>');
});

test("international HTML carries no Bangladesh-only contact or payment text", () => {
  for (const name of pages) {
    const html = renderMarketingRegion(readFileSync(new URL(name, publicDir), "utf8"), "intl");
    assert.doesNotMatch(html, /8801990208987|wa\.me\//, name);
    assert.doesNotMatch(html, /bKash|Nagad/, name);
    assert.doesNotMatch(html, /\sdata-(bd|intl)-only/, name);
  }
});

test("Bangladesh HTML keeps WhatsApp and drops international-only links", () => {
  for (const name of ["docs.html", "pricing.html", "shopify.html"]) {
    const html = renderMarketingRegion(readFileSync(new URL(name, publicDir), "utf8"), "bd");
    assert.match(html, /wa\.me\/\+8801990208987/, name);
    assert.doesNotMatch(html, /\sdata-(bd|intl)-only/, name);
  }
  const pricing = renderMarketingRegion(readFileSync(new URL("pricing.html", publicDir), "utf8"), "bd");
  assert.match(pricing, /bKash/);
  assert.doesNotMatch(pricing, /id="pricingFooterNote"/);
});

test("docs ships the Shopify section in server HTML for both regions", () => {
  const docs = readFileSync(new URL("docs.html", publicDir), "utf8");
  for (const region of ["intl", "bd"]) assert.match(renderMarketingRegion(docs, region), /<section id="shopify"/);
});

test("an element with two markers stays only when both agree", () => {
  const html = '<p data-bd-only data-no-bd-offer>manual</p><p data-bd-offer>eps<b data-bd-only>!</b></p>';
  assert.equal(renderMarketingRegion(html, "bd"), "<p>manual</p>");
  assert.equal(renderMarketingRegion(html, "bd", { bdOffer: true }), "<p>eps<b>!</b></p>");
  assert.equal(renderMarketingRegion(html, "intl", { bdOffer: true }), "");
});

test("the Bangladesh offer replaces every $3 promise and never leaks abroad", () => {
  const offerPages = [...pages, ...readdirSync(new URL("blog/", publicDir)).filter((name) => name.endsWith(".html")).map((name) => `blog/${name}`)]
    // Shopify stores really pay $3, on their Shopify bill. Bangladesh gets founding-bd.html for founding.html.
    .filter((name) => !["shopify.html", "founding.html"].includes(name));
  for (const name of offerPages) {
    const html = readFileSync(new URL(name, publicDir), "utf8");
    const bd = renderMarketingRegion(html, "bd", { bdOffer: true }).replace(/<head>[\s\S]*?<\/head>/, "");
    assert.doesNotMatch(bd, /(?<!US)\$3(?!,?\d)/, name);
    assert.doesNotMatch(bd, /৳499[^<]{0,60}any (paid )?plan/, name);
    assert.doesNotMatch(bd, /plan=(Pro|Enterprise)[^>]*>Get started for/, name);
    assert.doesNotMatch(renderMarketingRegion(html, "intl", { bdOffer: true }), /৳499/, name);
    // Setup is free in Bangladesh only when two months or more are paid together.
    assert.doesNotMatch(bd, /(?:any|every) paid plan[^<.]{0,40}(?:call|setup)|(?:call|setup)[^<.]{0,40}(?:any|every) paid plan|every plan includes a free setup|, free setup/i, name);
  }
  for (const name of ["pricing.html", "landing.html"]) {
    const bd = renderMarketingRegion(readFileSync(new URL(name, publicDir), "utf8"), "bd", { bdOffer: true });
    assert.doesNotMatch(bd, /Paddle|Pay manually|Send Money/, name);
    assert.match(bd, /data-monthly="1200" data-first-month="499"/, name);
    for (const price of ["৳499", "৳2,900", "৳5,900"]) assert.ok(bd.includes(`>${price}</strong><span data-price-unit>`), `${name}: ${price}`);
  }
});
