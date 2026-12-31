// A local stand-in for the EPS API and payment page (tests and local previews only).
// Run directly: node test/helpers/eps-stand-in.mjs 4555
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { epsHash } from "../../eps-billing.js";

export const STAND_IN_ENV = {
  EPS_ENABLED: "true",
  EPS_ENV: "sandbox",
  EPS_USERNAME: "stand-in@example.test",
  EPS_PASSWORD: "stand-in-password",
  EPS_HASH_KEY: "stand-in-hash-key",
  EPS_MERCHANT_ID: "stand-in-merchant",
  EPS_STORE_ID: "stand-in-store"
};

export async function startEpsStandIn(port = 0) {
  const payments = new Map();
  const state = { down: false, tokens: 0 };
  let token = "";
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    const json = (status, body) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    const hashIs = (value) => req.headers["x-hash"] === epsHash(value, STAND_IN_ENV.EPS_HASH_KEY);
    let raw = "";
    for await (const chunk of req) raw += chunk;
    if (url.pathname.startsWith("/v1/") && state.down) return json(503, {});
    if (url.pathname === "/v1/Auth/GetToken") {
      const body = JSON.parse(raw);
      if (body.password !== STAND_IN_ENV.EPS_PASSWORD || !hashIs(body.userName)) return json(200, { token: null, errorMessage: "Invalid login" });
      state.tokens += 1;
      token = randomUUID();
      return json(200, { token, expireDate: new Date(Date.now() + 3600000).toISOString(), errorMessage: null, errorCode: null });
    }
    if (url.pathname.startsWith("/v1/") && req.headers.authorization !== `Bearer ${token}`) return json(401, {});
    if (url.pathname === "/v1/EPSEngine/InitializeEPS") {
      const body = JSON.parse(raw);
      if (!hashIs(body.merchantTransactionId) || payments.has(body.merchantTransactionId)) return json(200, { ErrorMessage: "Invalid request", ErrorCode: "1" });
      payments.set(body.merchantTransactionId, { ...body, status: "Pending", paidAmount: body.totalAmount });
      return json(200, { TransactionId: `EPS${body.merchantTransactionId.slice(-8)}`, RedirectURL: `http://127.0.0.1:${server.address().port}/pay/${body.merchantTransactionId}`, ErrorMessage: "", ErrorCode: null });
    }
    if (url.pathname === "/v1/EPSEngine/CheckMerchantTransactionStatus") {
      const id = url.searchParams.get("merchantTransactionId");
      const payment = payments.get(id);
      if (!hashIs(id) || !payment) return json(200, { ErrorMessage: "Not found", ErrorCode: "404" });
      return json(200, { MerchantTransactionId: id, EpsTransactionId: `EPS${id.slice(-8)}`, Status: payment.status, TotalAmount: Number(payment.paidAmount).toFixed(2), FinancialEntity: "bKash", ErrorCode: "", ErrorMessage: "" });
    }
    const page = url.pathname.match(/^\/pay\/(\d+)(?:\/(pay|cancel))?$/);
    const payment = page && payments.get(page[1]);
    if (!payment) { res.writeHead(404); return res.end(); }
    if (page[2]) {
      payment.status = page[2] === "pay" ? "Success" : "Cancelled";
      res.writeHead(302, { location: `${page[2] === "pay" ? payment.successUrl : payment.cancelUrl}?Status=${payment.status}&MerchantTransactionId=${page[1]}` });
      return res.end();
    }
    res.writeHead(200, { "content-type": "text/html" });
    res.end(`<title>EPS stand-in</title><h1>EPS stand-in (not real)</h1><p>${payment.productName}: BDT ${payment.totalAmount}</p><p><a href="/pay/${page[1]}/pay">Pay</a> <a href="/pay/${page[1]}/cancel">Cancel</a></p>`);
  });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${server.address().port}`, payments, state, dropToken() { token = ""; }, close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }) };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const standIn = await startEpsStandIn(Number(process.argv[2] || 4555));
  console.log(`EPS stand-in at ${standIn.url}`);
}
