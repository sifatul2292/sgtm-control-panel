import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { countryName, emailLayout, htmlToPlainText, mailButton, mailDetails, mailTitle } from "../email-template.js";

const server = readFileSync(new URL("../server.js", import.meta.url), "utf8");

test("customer emails carry the shared footer, owner notices do not", () => {
  const customer = emailLayout({ subject: "Hello", bodyHtml: mailTitle("Hello") });
  assert.match(customer.html, /Server-side tracking for Shopify and WooCommerce stores/);
  assert.match(customer.text, /hello@tagioo\.com/);
  assert.doesNotMatch(customer.html, /Bangladesh/);
  const owner = emailLayout({ subject: "Hello", bodyHtml: mailTitle("Hello"), internal: true });
  assert.match(owner.html, /Internal notice for the Tagioo team/);
  assert.doesNotMatch(owner.html, /Questions\? Reply/);
});

test("email parts escape what customers typed", () => {
  const html = mailTitle("<b>x</b>") + mailDetails([["Store", "<script>1</script>"]]) + mailButton('https://a.b/?q="x"', "<i>Go</i>");
  assert.doesNotMatch(html, /<b>|<script>|<i>|q="x"/);
});

test("details leave out empty rows", () => {
  const html = mailDetails([["Email", "a@b.c"], ["WhatsApp", ""], ["Store", undefined], ["Issues", 0]]);
  assert.doesNotMatch(html, /WhatsApp|Store/);
  assert.match(html, /Issues/);
});

test("the plain-text copy keeps labels, links and ampersands readable", () => {
  const text = htmlToPlainText(mailDetails([["Plan", "Pro & more"]]) + mailButton("https://tagioo.com/#billing", "Renew now"));
  assert.match(text, /Plan: Pro & more/);
  assert.match(text, /Renew now \(https:\/\/tagioo\.com\/#billing\)/);
  // Escaped markup stays text and is not decoded twice.
  assert.equal(htmlToPlainText("<p>&amp;lt;b&amp;gt;</p>"), "&lt;b&gt;");
});

test("country codes become names", () => {
  assert.equal(countryName("za"), "South Africa");
  assert.equal(countryName("other"), "");
  assert.equal(countryName(""), "");
});

test("no email in server.js is built outside the shared design", () => {
  const emails = server.slice(server.indexOf("async function sendEmail("), server.indexOf("function getSession("));
  assert.doesNotMatch(emails, /#5B21B6|#0F0A1E|#5B6B8A|Bangladesh/);
  assert.doesNotMatch(emails, /(subject|mailTitle|mailButton).*[⚠🛑⏳🚨🔔🎉🚀📦💰✅🎁]/u);
});
