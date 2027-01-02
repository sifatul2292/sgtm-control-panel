// Prepares Paddle for the founding offer and for India (rupee prices, UPI).
//
//   node --env-file=.env scripts/paddle-setup.mjs            # only shows what it would change
//   node --env-file=.env scripts/paddle-setup.mjs --apply    # changes it
//
// 1. Founding discounts ($3 first month) as a percentage. Paddle refuses a dollar
//    discount on a rupee price ("transaction_invalid_discount_currency"); a percentage
//    gives the same $3 and works in every currency. India gets discounts of its own, for
//    ₹299 (the percentage has three decimals, so Paddle charges up to 5 paisa less).
// 2. A rupee price for India on every plan, on both the normal and the founding price.
//    UPI only shows for rupee prices. Skipped with --no-india.
//
// Safe to re-run: what is already right is left alone. Old dollar discounts stay active,
// for people with a payment window open; their IDs go to PADDLE_FOUNDING_DISCOUNT_OLD so
// they still count towards the founding stores. UPI itself is switched on by hand:
// Paddle > Checkout > Checkout settings > Payment methods > UPI.
import { fileURLToPath } from "node:url";
import { INDIA_GST, UPI_MAX_INR, paddleInrMonthly, paddleUsdMonthly } from "../paddle-billing.js";

const FIRST_MONTH_USD = 3;
const FIRST_MONTH_INR = 299;
const TAG = "founding-percent", TAG_INDIA = "founding-percent-india";

export function percentOff(monthlyUsd) {
  return String(Number(((monthlyUsd - FIRST_MONTH_USD) / monthlyUsd * 100).toFixed(2)));
}

// Rounded up, so the first month is never more than ₹299.
export function percentOffIndia(monthlyInr) {
  return String(Math.ceil((1 - FIRST_MONTH_INR / monthlyInr) * 1e5) / 1e3);
}

// What Paddle holds for India, in paisa. With tax mode "external" (the live founding
// prices) Paddle adds GST, so it is the price without GST; any other mode includes GST.
export function indiaPaisa(plan, taxMode = "external") {
  return Math.round(paddleInrMonthly[plan] * 100 / (taxMode === "external" ? 1 + INDIA_GST : 1));
}

export function foundingDiscountBody(plan, priceIds, limit, india = false) {
  return {
    description: `Founding offer: ${india ? `₹${FIRST_MONTH_INR}` : `$${FIRST_MONTH_USD}`} first month (${plan}, ${india ? "India" : "percentage"})`,
    type: "percentage",
    amount: india ? percentOffIndia(paddleInrMonthly[plan]) : percentOff(paddleUsdMonthly[plan]),
    // Checkout applies it by ID, so customers never type a code.
    enabled_for_checkout: true,
    recur: false,
    restrict_to: priceIds,
    usage_limit: limit,
    custom_data: { tagioo: india ? TAG_INDIA : TAG, plan }
  };
}

// The price's country list with India set to rupees. Other countries stay as they are.
// Null when India is already right.
export function indiaOverrides(plan, overrides = [], taxMode = "external") {
  const amount = String(indiaPaisa(plan, taxMode));
  const india = overrides.find((item) => item.country_codes?.includes("IN"));
  if (india?.country_codes.length === 1 && india.unit_price?.amount === amount && india.unit_price?.currency_code === "INR") return null;
  const others = overrides
    .map((item) => ({ ...item, country_codes: (item.country_codes || []).filter((code) => code !== "IN") }))
    .filter((item) => item.country_codes.length);
  return [...others, { country_codes: ["IN"], unit_price: { amount, currency_code: "INR" } }];
}

async function main() {
  const apply = process.argv.includes("--apply");
  const india = !process.argv.includes("--no-india");
  const env = process.env.PADDLE_ENV || "sandbox";
  const keyName = env === "production" ? "PADDLE_LIVE_API_KEY" : "PADDLE_SANDBOX_API_KEY";
  const apiKey = process.env[keyName];
  const apiBase = env === "production" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";
  const limit = Number(process.env.FOUNDING_OFFER_LIMIT || 25);
  const plans = Object.keys(paddleUsdMonthly);
  const ids = (prefix) => Object.fromEntries(plans.map((plan) => [plan, process.env[`${prefix}_${plan.toUpperCase()}`] || ""]));
  const regular = ids("PADDLE_PRICE_ID");
  const founding = ids("PADDLE_FOUNDING_PRICE_ID");
  // Each discount the site uses: plan, for India or not, its .env name and ID.
  const offers = plans.flatMap((plan) => [false, ...(india ? [true] : [])].map((forIndia) => {
    const name = `PADDLE_FOUNDING_DISCOUNT_${forIndia ? "INDIA_" : ""}${plan.toUpperCase()}`;
    return { plan, india: forIndia, key: `${forIndia ? TAG_INDIA : TAG}:${plan}`, name, label: forIndia ? `${plan} India` : plan, configured: process.env[name] || "" };
  }));
  const missing = [!apiKey && keyName, ...plans.filter((plan) => !regular[plan]).map((plan) => `PADDLE_PRICE_ID_${plan.toUpperCase()}`)].filter(Boolean);
  if (missing.length) throw new Error(`Missing in the environment: ${missing.join(", ")}.`);

  async function paddle(path, method = "GET", body) {
    const res = await fetch(`${apiBase}${path}`, {
      method,
      signal: AbortSignal.timeout(30_000),
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`${method} ${path} → ${res.status}: ${json.error?.detail || "no detail"}`);
    return json;
  }

  console.log(`Paddle ${env}, ${apply ? "making changes" : "dry run, nothing is changed"}.\n`);

  const existing = {};
  let after = "";
  for (let page = 0; page < 20; page += 1) {
    const list = await paddle(`/discounts?status=active&per_page=200${after ? `&after=${after}` : ""}`);
    for (const discount of list.data || []) {
      const { tagioo, plan } = discount.custom_data || {};
      if ([TAG, TAG_INDIA].includes(tagioo) && plan && discount.type === "percentage") existing[`${tagioo}:${plan}`] ||= discount.id;
      // Made by hand in the dashboard: no custom_data, but the website already uses it.
      const used = discount.type === "percentage" && offers.find((offer) => offer.configured === discount.id);
      if (used) existing[used.key] = discount.id;
    }
    if (!list.meta?.pagination?.has_more || !list.data?.length) break;
    after = list.data.at(-1).id;
  }

  // Discounts first: with a rupee price and a dollar discount, checkout in India would fail.
  const lines = [], old = new Set(String(process.env.PADDLE_FOUNDING_DISCOUNT_OLD || "").split(",").map((id) => id.trim()).filter(Boolean));
  for (const { plan, india: forIndia, key, name, label, configured } of offers) {
    const body = foundingDiscountBody(plan, [regular[plan], founding[plan]].filter(Boolean), limit, forIndia);
    let id = existing[key] || "";
    if (id) console.log(`${label}: discount ${id} is ready (${body.amount}% off the first month)`);
    else if (!apply) console.log(`${label}: would create a discount of ${body.amount}% off the first month`);
    else {
      id = (await paddle("/discounts", "POST", body)).data.id;
      console.log(`${label}: created discount ${id} (${body.amount}% off the first month)`);
    }
    if (configured && configured !== id) old.add(configured);
    if (id) lines.push(`${name}=${id}`);
  }
  if (lines.length && old.size) lines.push(`PADDLE_FOUNDING_DISCOUNT_OLD=${[...old].join(",")}`);

  const switched = offers.every((offer) => existing[offer.key] && offer.configured === existing[offer.key]);
  if (india) {
    console.log("");
    for (const plan of plans) {
      const inr = paddleInrMonthly[plan];
      if (inr > UPI_MAX_INR) throw new Error(`${plan}: ₹${inr} is above the UPI limit of ₹${UPI_MAX_INR}.`);
      for (const id of [regular[plan], founding[plan]].filter(Boolean)) {
        const price = (await paddle(`/prices/${id}`)).data;
        const overrides = indiaOverrides(plan, price.unit_price_overrides || [], price.tax_mode);
        if (!overrides) { console.log(`${plan}: ${id} is already ₹${inr} in India`); continue; }
        if (!apply) { console.log(`${plan}: would set ${id} to ₹${inr} a month in India`); continue; }
        if (!switched) { console.log(`${plan}: ${id} not changed yet`); continue; }
        await paddle(`/prices/${id}`, "PATCH", { unit_price_overrides: overrides });
        console.log(`${plan}: set ${id} to ₹${inr} a month in India`);
      }
    }
    if (!switched) console.log("\nRupee prices wait until the website uses the new discounts. Put the lines below in .env, restart the panel, then run this again.");
  }
  if (lines.length) console.log(`\nFor .env:\n${lines.join("\n")}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => { console.error(error.message); process.exit(1); });
}
