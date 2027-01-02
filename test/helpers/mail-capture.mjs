// Loaded into a test server with --import: emails go to MAIL_FILE, one JSON line each, and
// never to a mail provider.
import { appendFileSync } from "node:fs";

const real = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  if (!/^https:\/\/api\.(resend|brevo)\.com\//.test(String(url))) return real(url, options);
  appendFileSync(process.env.MAIL_FILE, `${options.body}\n`);
  return new Response('{"id":"test"}', { status: 200 });
};
