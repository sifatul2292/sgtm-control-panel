import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { extractChrome, withSiteChrome } from "../auth-chrome.js";

const publicDir = new URL("../public/", import.meta.url).pathname;
const read = (name) => readFileSync(new URL(name, new URL("../public/", import.meta.url)), "utf8");
const page = (kind) => `<html><body class="login-body"><!-- site-header:${kind} --><main id="main"></main><!-- site-footer --></body></html>`;
const render = (kind, options = {}) => withSiteChrome(page(kind), { publicDir, ...options });
const count = (html, text) => html.split(text).length - 1;

test("account pages get the site's own header, footer and page search", () => {
  const { header, footer } = extractChrome(read("docs.html"), read("landing.html"));
  assert.doesNotMatch(header, /aria-current/);
  for (const kind of ["login", "signup", "signup-chosen", "account", "step"]) {
    const html = render(kind);
    assert.equal(count(html, '<header class="bar">'), 1, kind);
    assert.equal(count(html, '<footer class="foot">'), 1, kind);
    assert.match(html, /href="\/features">Platform<\/a>/);
    assert.match(html, /<dialog class="jump"/);
    assert.doesNotMatch(html, /<li><a href="#/, "links to homepage sections do not work here");
    for (const [, icon] of html.matchAll(/#(i-[a-z]+)"/g)) assert.ok(html.includes(`<symbol id="${icon}"`), `${kind}: ${icon}`);
    assert.doesNotMatch(html, /<!-- site-/);
  }
  assert.ok(render("login").includes(footer.slice(0, 200)));
});

test("header links fit the step the visitor is on", () => {
  assert.match(render("login"), /class="signin" href="\/login" aria-current="page"/);
  assert.match(render("signup"), /class="btn btn-fill" href="\/signup\?plan=Starter/);
  // A visitor who already picked Pro or a store must not be sent back to Starter.
  assert.match(render("signup-chosen"), /class="btn btn-fill" href="#signupForm"/);
  const step = render("step");
  assert.match(step, /mailto:hello@tagioo\.com"><span>Need help\?/);
  // The bottom bar would sit on top of the "Create account" button.
  assert.doesNotMatch(render("signup"), /class="tabs"/);
  assert.match(render("login"), /class="tabs"/);
  assert.doesNotMatch(step, /class="signin" href="\/login"|btn-fill|class="tabs"|class="fo-bar"/);
});

test("WhatsApp only in the Bangladesh footer, founding bar can be switched off", () => {
  assert.doesNotMatch(render("login", { region: "intl" }), /wa\.me/);
  assert.match(render("login", { region: "bd" }), /wa\.me/);
  assert.match(render("login"), /class="fo-bar"/);
  assert.doesNotMatch(render("login", { foundingBar: false }), /class="fo-bar"/);
});

test("sign-in still opens with a plain header when the marketing pages are missing", (t) => {
  t.mock.method(console, "warn", () => {});
  const html = withSiteChrome(page("login"), { publicDir: "/nonexistent" });
  assert.match(html, /<header class="bar">/);
  assert.match(html, /<main id="main">/);
  assert.match(html, /href="\/terms"/);
});

test("pages without markers pass through unchanged", () => {
  assert.equal(withSiteChrome("<html><body>x</body></html>", { publicDir }), "<html><body>x</body></html>");
});

test("every account page template has both markers and the shared styles", () => {
  const source = readFileSync(new URL("../server.js", import.meta.url), "utf8");
  for (const name of ["loginPage", "resetPasswordPage", "verifyPage", "checkoutPage", "signupPage", "shopifyNoticePage", "shopifyHandoffPage"]) {
    const start = source.indexOf(`function ${name}(`);
    const body = source.slice(start, source.indexOf("\n}\n", start));
    assert.match(body, /<!-- site-header:/, name);
    assert.match(body, /<!-- site-footer -->/, name);
    assert.ok(body.indexOf("/assets/home.css") < body.indexOf("/login.css") && body.includes("/assets/home.css"), name);
  }
});
