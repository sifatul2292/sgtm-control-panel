// The one design every Tagioo email uses. Email programs (Gmail, Outlook) ignore most
// modern CSS, so this is tables and inline styles only. server.js builds an email from
// the small parts below and sendEmail() wraps it with emailLayout().
//
// Parts that take `html` expect escaped or trusted markup; the others escape for you.

const INK = "#0c0c0e";
const MUTE = "#58585e";
const LINE = "#e4e4e8";
const BRAND = "#d44200";
const FONT = "font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const esc = (value) => String(value ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const mailTitle = (text) =>
  `<h1 style="margin:0 0 12px;color:${INK};font-size:22px;line-height:1.3;font-weight:600;letter-spacing:-.02em">${esc(text)}</h1>`;

export const mailText = (html) =>
  `<p style="margin:0 0 16px;color:${INK};font-size:15px;line-height:1.6">${html}</p>`;

export const mailNote = (html) =>
  `<p style="margin:20px 0 0;color:${MUTE};font-size:13px;line-height:1.6">${html}</p>`;

export const mailLink = (href, label) =>
  `<a href="${esc(href)}" style="color:${BRAND};font-weight:600">${esc(label)}</a>`;

// `plain`: a white button for the second choice.
export const mailButton = (href, label, plain = false) =>
  `<p style="display:inline-block;margin:8px 10px 14px 0"><a href="${esc(href)}" style="display:inline-block;padding:13px 26px;border:1px solid ${plain ? "#c9c9cf" : BRAND};border-radius:99px;${plain ? "" : `background:${BRAND};`}color:${plain ? INK : "#ffffff"};font-size:15px;line-height:1.2;font-weight:600;text-decoration:none">${esc(label)}</a></p>`;

// [["Plan", "Pro"], ...]; rows without a value are left out.
export const mailDetails = (rows) => {
  const shown = rows.filter(([, value]) => String(value ?? "").trim());
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;border-collapse:collapse;font-size:14px;line-height:1.5">${shown.map(([label, value]) =>
    `<tr><td style="width:38%;padding:10px 12px 10px 0;border-top:1px solid ${LINE};color:${MUTE};vertical-align:top">${esc(label)}</td><td style="padding:10px 0;border-top:1px solid ${LINE};color:${INK};font-weight:600;word-break:break-word">${esc(value)}</td></tr>`).join("")}</table>`;
};

export const mailBox = (html) =>
  `<div style="margin:4px 0 20px;padding:16px 18px;border-radius:12px;background:#f6f6f8;color:${INK};font-size:15px;line-height:1.6">${html}</div>`;

export const mailSteps = (items) =>
  `<ol style="margin:0 0 18px;padding-left:22px;color:${INK};font-size:15px;line-height:1.6">${items.map((html) => `<li style="margin:0 0 8px">${html}</li>`).join("")}</ol>`;

export const taka = (amount) => `৳${Number(amount || 0).toLocaleString("en-US")}`;

// "ZA" -> "South Africa". Unknown codes stay as they are.
export function countryName(code) {
  const value = String(code || "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(value)) return value === "OTHER" ? "" : value;
  try { return new Intl.DisplayNames(["en"], { type: "region" }).of(value) || value; } catch { return value; }
}

// Plain-text copy of the HTML body. Gmail and Yahoo's bulk-sender rules favour
// multipart messages, so every send carries both parts.
export function htmlToPlainText(html) {
  return String(html)
    .replace(/<(style|title)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<li\b[^>]*>/gi, "- ")
    .replace(/<\/td>\s*<td\b[^>]*>/gi, ": ")
    .replace(/<\s*(br|\/p|\/div|\/h[1-6]|\/tr|\/li|\/table|hr)\s*\/?\s*>/gi, "\n")
    .replace(/<a\b[^>]*\bhref=(["'])(.*?)\1[^>]*>(.*?)<\/a>/gis, (_, _quote, href, label) => {
      const text = String(label).replace(/<[^>]*>/g, "").trim();
      return text && !href.endsWith(text) ? `${text} (${href})` : text || href;
    })
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const SITE = "https://tagioo.com";
const ABOUT = "Tagioo · Server-side tracking for Shopify and WooCommerce stores";

// internal: a notice for the Tagioo team, without the customer footer.
// Returns both parts of the message.
export function emailLayout({ subject = "", bodyHtml = "", internal = false } = {}) {
  // The grey line an inbox shows after the subject: the first sentences, not the title.
  const preview = htmlToPlainText(bodyHtml.replace(/<h1\b[\s\S]*?<\/h1>/i, "")).replace(/\s+/g, " ").slice(0, 140);
  const small = `margin:0 0 6px;color:${MUTE};font-size:12px;line-height:1.6`;
  const footLink = (path, label) => `<a href="${SITE}${path}" style="color:${MUTE}">${label}</a>`;
  const footer = internal
    ? `<p style="${small}">Internal notice for the Tagioo team. Customers don't get this email.</p>`
    : [
      `<p style="${small}">Questions? Reply to this email or write to <a href="mailto:hello@tagioo.com" style="color:${MUTE}">hello@tagioo.com</a>.</p>`,
      `<p style="${small}">${ABOUT}</p>`,
      `<p style="${small}">${footLink("", "tagioo.com")} &nbsp;·&nbsp; ${footLink("/docs", "Help")} &nbsp;·&nbsp; ${footLink("/privacy", "Privacy")}</p>`
    ].join("");
  // The logo file has a thin white edge, so its black letters stay readable where an
  // email app turns the background dark.
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(subject)}</title>
<style>@media (max-width:600px){.tg-out{padding:20px 12px!important}.tg-in{padding:26px 22px!important}}</style>
</head>
<body style="margin:0;padding:0;background:#f3f3f5">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f3f3f5" style="background:#f3f3f5"><tr><td class="tg-out" align="center" style="padding:36px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;${FONT}">
<tr><td style="padding:0 1px 17px"><a href="${SITE}"><img src="${SITE}/assets/tagioo-logo-email.png?v=1" width="126" height="41" alt="Tagioo" style="display:block;border:0;color:${INK};font-size:20px;font-weight:700"></a></td></tr>
<tr><td class="tg-in" bgcolor="#ffffff" style="padding:34px 36px;border:1px solid ${LINE};border-radius:16px;background:#ffffff">${bodyHtml}</td></tr>
<tr><td style="padding:22px 4px 0">${footer}</td></tr>
</table>
</td></tr></table>
</body>
</html>`;
  return { html, text: `${htmlToPlainText(bodyHtml)}\n\n--\n${htmlToPlainText(footer)}` };
}
