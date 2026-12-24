---
title: "Meta Purchase Value Wrong? Currency, Tax and Cents Explained"
seoTitle: "Meta Purchase Value Wrong? 8 Causes and Fixes"
description: "Meta purchase value wrong in your reports? Compare one order, then check currency, tax, shipping, decimals and double events. Eight causes and their fixes."
category: Meta
art: marks | - 4900 = Cents sent as dollars | - No currency = Meta guesses | + 49.00 USD = Right
keyword: meta purchase value
published: 2027-01-24
updated: 2027-01-24
summary: "Your ROAS is 41. Either you're a legend, or someone forgot a decimal point."
related: meta-standard-events, meta-capi-parameters, meta-purchases-not-matching-shopify
featured: false
---
# Meta Purchase Value Wrong? Currency, Tax and Cents Explained

You open Ads Manager and see a ROAS of 41.

For one second, you're a legend. You think about a boat.

Then you look closer. One mug: $1,250. The mug costs $12.50. Goodbye, boat.

**Why is my Meta purchase value wrong?** A wrong Meta purchase value usually comes from one of these: cents sent as dollars, a missing or wrong currency, tax and shipping included on one side only, a fixed value in the tag, or purchases counted twice. Take one real order, compare its total with the value in Test events, and the pattern shows you the cause.

> **Key takeaways**
> - Compare **one order**, not a whole month.
> - **100 times too high** means cents. **Exactly double** means two events.
> - Always send the value **with** a currency code.
> - Decide about **tax and shipping**, and use the same rule everywhere.
> - Browser and server must send the **same** value.

In this guide, you'll read the pattern and fix it. We'll also answer *"Should I send revenue with or without tax?"*

So, why the wait? Let's begin.

## What does the wrong Meta purchase value look like?

Place a test order, or take a recent one. Write down the order total and the value that Meta received in **Test events**.

| Example: order of $49.00 | Meta shows | Likely cause |
|---|---|---|
| 100 times too high | 4,900 | Cents instead of dollars |
| Exactly double in the reports | 2 × 49 | Two purchase events |
| Always the same number | 1 or 10 | Fixed value in the tag |
| Zero or empty | 0 | Value missing or sent as text |
| A little higher | 58.90 | Tax and shipping |
| A little lower | 44.10 | Discount, or net price |
| Off by an exchange rate | 53 | Wrong currency |
| Far too low | 1 | Thousands separator: `1,250.00` read as 1 |

![An order of 49 dollars and what Meta might show. 4,900 means cents. 98 means two events. 58.90 means tax and shipping are included. 53 means a currency problem.](/assets/blog/meta-purchase-value-wrong-patterns.svg "The wrong number usually tells you what went wrong.")

## What are the eight causes?

### 1. Cents instead of dollars

Many payment systems calculate in cents. Stripe, for example, uses `4900` for $49.00. If a developer passes this number on, Meta reads it as dollars.

**Fix:** divide by 100. But not for currencies without cents, such as Japanese yen.

### 2. The currency is missing or wrong

`value` without `currency` is half an answer. Both belong to the [required parts of a Purchase event](/blog/meta-standard-events). And if your shop sells in euros while the tag always says `USD`, €49 becomes $49.

**Fix:** take the currency from the order, not from a fixed text. Use the three-letter code, such as `USD`, `EUR` or `BDT`.

Meta converts everything to the currency of your ad account. So small differences from exchange rates are normal if you sell in several currencies.

### 3. A symbol or comma in the number

`"$49.00"`, `"49,00"` and `"1,250.00"` look fine to you. A computer sees trouble.

**Fix:** send a plain number with a point: `49.00` and `1250.00`.

### 4. A fixed value

Someone copied an example from a guide, and the example said `value: 10.00`.

**Fix:** connect the field with the real order total.

### 5. Two purchases

The app sends one, Tag Manager sends another. The value of each event is right. The sum isn't.

**Fix:** keep one source, or give both copies the same event ID.

> **Recommended article:** [Meta CAPI deduplication checklist](/blog/meta-capi-deduplication-checklist)

### 6. Tax and shipping

Shopify's own Meta app uses the order's **total price**, including duties, taxes and discounts. Your profit sheet may use net prices. Both are right. They just measure different things.

**Fix:** see the next section.

### 7. Browser and server disagree

The browser sends the subtotal and the server sends the total. Meta keeps one of the two copies. Which one is hard to predict, so your numbers jump around.

**Fix:** compare both copies of one order in Test events. They must match to the cent.

### 8. The order changed later

Refunds, cancelled items, edited orders and upsells after the payment happen in your shop. Meta still has the first value.

**Fix:** compare with your **gross** sales for that day, not with today's net sales.

## Should the purchase value include tax and shipping?

There's no rule from Meta. Pick what matches your decisions.

| You send | Good if | Remember |
|---|---|---|
| **Total** with tax and shipping | You want it to match the order total | Your ROAS looks higher |
| **Without tax** | You pay the tax on to the state anyway | Closer to real income |
| **Products only** | Shipping is just a cost for you | Needs a clear note for everyone |
| **Profit** | You know your margins well | Your "ROAS" is no longer revenue |

Then do the important part: **use the same rule** for Meta, Google Ads, TikTok and GA4. Otherwise you compare apples with taxed apples.

If you change the rule later, write down the date. Your ROAS will jump on that day, and nobody will remember why.

## How do you check it properly?

1. Choose five orders: a small one, a big one, one with a discount, one with shipping, one in another currency.
2. For each, note the total, the tax and the shipping.
3. Compare with the value in your event log or in Test events.
4. Look for the rule. If all five are off by the tax, you're done searching.

Don't use a free test order. Zero hides almost every mistake.

> **Recommended article:** [Why your conversion numbers don't match](/blog/conversion-tracking-discrepancies)

## Can you correct old values?

Not in Meta's past reports. Purchases that were sent with a wrong value stay as they are.

Fix the source, note the date and compare campaigns only from that day on. If the mistake was big and you use value-based bidding, give your campaigns some days to learn from the correct numbers.

## How do you set this up with Tagioo?

Tagioo takes the value and the currency from your order:

- **Shopify:** the total price of the checkout. That includes tax and shipping.
- **WooCommerce:** the order total from WooCommerce.

Both the browser copy and the backup copy from the backend use the order ID, so Meta can count them once.

To check a value, open the order in **Event Logs** and compare it with your shop. If you prefer net values, change the variable in your server container, and do it for all platforms at once.

You can test this with your own orders on the [Free plan](/pricing).

## Sources and further reading

- [Meta for Developers: Pixel reference](https://developers.facebook.com/docs/meta-pixel/reference): value and currency for Purchase
- [Meta for Developers: Custom data parameters](https://developers.facebook.com/docs/marketing-api/conversions-api/parameters/custom-data): the same fields on the server
- [Shopify Help Center: Data sharing with Meta](https://help.shopify.com/en/manual/promoting-marketing/analyze-marketing/meta-data-sharing): how Shopify calculates the order value

## Related questions

### Does Meta need a value for every purchase?

Yes. Value and currency are required for Purchase events. Without them, you can't use ROAS or value-based bidding.

### In which currency does Ads Manager show my sales?

In the currency of your ad account. Meta converts other currencies.

### Why is the value right in Test events but wrong in Ads Manager?

Look for a second event, a different attribution window or an exchange rate. The single event is fine.

### Should cash on delivery orders have the full value?

You can send the full value at the order, or lower it by your average return rate. Choose one way and keep it.

### Can I send profit instead of revenue?

Yes, but then your ROAS isn't a normal ROAS anymore. Tell everyone who reads the report.
