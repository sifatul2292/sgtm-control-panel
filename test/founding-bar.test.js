import test from "node:test";
import assert from "node:assert/strict";
import { foundingBarEnabled, withFoundingBar } from "../founding-bar.js";

test("founding bar is injected after <body> and tags the body class", () => {
  const plain = withFoundingBar("<html><body><h1>x</h1></body></html>");
  assert.match(plain, /<body class="has-fo-bar">\n<style>/);
  assert.equal(plain.match(/class="fo-bar"/g).length, 1);
  assert.match(plain, /href="\/founding"/);

  const classed = withFoundingBar('<body class="legacy-page blog-page"><p>a</p></body>');
  assert.match(classed, /<body class="legacy-page blog-page has-fo-bar">/);
});

test("founding bar skips pages that already have one, have no body, or when disabled", () => {
  const own = '<body class="lp has-fo-bar"><div class="fo-bar"></div></body>';
  assert.equal(withFoundingBar(own), own);
  assert.equal(withFoundingBar("<p>fragment</p>"), "<p>fragment</p>");
  assert.equal(withFoundingBar("<body></body>", false), "<body></body>");
  assert.equal(foundingBarEnabled({ TAGIOO_FOUNDING_BAR: "off" }), false);
  assert.equal(foundingBarEnabled({}), true);
});

test("the bar shows the Bangladesh offer to Bangladesh only", () => {
  const bd = withFoundingBar("<body></body>", true, { bdOffer: true });
  assert.match(bd, /<strong>৳499 first month<\/strong><span class="fo-bar-more"> on Starter<\/span>/);
  assert.doesNotMatch(withFoundingBar("<body></body>"), /৳/);
});
