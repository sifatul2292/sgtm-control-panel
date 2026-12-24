---
title: "Google Ads Cart Data: Setup and Common Problems"
description: "Google Ads cart data shows which products your ads really sell. See the fields to send, how to match your Merchant Center IDs, and how to fix the usual alerts."
category: Google
art: flow | Ad = shows blue shoes | Order = red shoes + socks | Cart data = tells you so
keyword: google ads cart data
published: 2027-01-28
updated: 2027-01-28
summary: "You advertise the blue shoes. People click and buy the red ones. Cart data is how you find out."
related: google-ads-server-side-tracking, enhanced-conversions-not-working, google-ads-duplicate-conversions
featured: false
---
# Google Ads Cart Data: Setup and Common Problems

Your ad shows blue shoes. It has a great return. So you buy more stock of the blue ones.

They sit in your storeroom.

What happened? People clicked on the blue shoes and bought the red ones. Google Ads only told you: "One sale, $85."

**What is Google Ads cart data?** Google Ads cart data is the list of products, prices and quantities you send together with a purchase conversion. It shows which items people bought after clicking an ad, not only the order total. The product IDs must match your Merchant Center feed exactly. If you also add your product costs there, Google Ads can report gross profit.

> **Key takeaways**
> - You need three things per product: **ID, price and quantity**.
> - The ID must be **exactly the same** as in Merchant Center.
> - It works only with a **purchase** conversion.
> - Merchant Center must be **linked** to Google Ads.
> - For **profit**, add the cost of goods to your product feed.

In this guide, you'll learn what to send and how to fix the usual alerts. We'll also answer *"Do I need cart data for Performance Max?"*

So, why the wait? Let's begin.

## What do you get from Google Ads cart data?

| Question | Without it | With it |
|---|---|---|
| How much did the order bring? | Yes | Yes |
| **Which products** were in it? | No | Yes |
| Did they buy **what I advertised**? | No | Yes |
| How many items per order? | No | Yes |
| How much **profit** did I make? | No | Yes, if you add costs |

![Flow diagram. A shopper clicks an ad for product A and buys products B and C. The purchase tag sends both product IDs with price and quantity. Google Ads compares the IDs with Merchant Center and shows which products were sold.](/assets/blog/google-ads-cart-data-flow.svg "The product ID is the key. If it doesn't match, the rest is useless.")

## What do you need before you start?

- A working **purchase conversion** in Google Ads.
- A **Merchant Center** account with your products.
- A **link** between Merchant Center and Google Ads.
- Your order details on the thank-you page, in the data layer or on your server.

## Which fields do you send?

This list comes from [Google's parameter guide](https://support.google.com/google-ads/answer/14943675):

| Field | Needed? | What it is |
|---|---|---|
| `items` | **Yes** | The list of products |
| `items.id` | **Yes** | The ID from Merchant Center |
| `items.price` | **Yes** | Price for one item, without tax, shipping or order discounts |
| `items.quantity` | **Yes** | How many |
| `discount` | No | Discount on the whole order |
| `aw_merchant_id` | No | Your Merchant Center number. Useful if you have several |
| `aw_feed_country` | No | Country of your feed, such as `US` |
| `aw_feed_language` | No | Language of your feed, such as `EN` |

One trap: if your conversion comes from **Google Analytics**, the field is called `item_id`, not `id`, and `discount` isn't supported.

Here's an example for the Google tag:

```
gtag('event', 'purchase', {
  send_to: 'AW-XXXXXXXXX/label',
  transaction_id: '1042',
  value: 95.00,
  currency: 'USD',
  discount: 5.00,
  items: [
    { id: 'SKU-RED-42', price: 85.00, quantity: 1 },
    { id: 'SKU-SOCKS', price: 7.50, quantity: 2 }
  ]
});
```

## How do you set it up in Google Tag Manager?

1. Open your Google Ads conversion tag.
2. Tick the option to **provide product-level sales data**.
3. As the source, choose the **data layer**. In a server container, choose **event data**.
4. Fill in the Merchant Center ID, feed country and language if you want to be exact.
5. Preview, place a test order, and check that the products are in the request.
6. Publish.

This video walks through the setting and a typical fix:

@[youtube](wSx8Lmtb_L0 "Enable/Fix Cart Data in Google Ads (PPC for Everyone)" 2026-04-28)

## Why does Google say "Cart data needs attention"?

It's nearly always the ID. Look at this:

| Merchant Center says | Your store sends | Match? |
|---|---|---|
| `shopify_US_811_4502` | `4502` | No |
| `gla_1553` | `1553` | No |
| `SKU-RED-42` | `sku-red-42` | Be careful. Use the exact same text |
| `SKU-RED-42` | `SKU-RED-42` | **Yes** |

Shopify's Google app and some WooCommerce feed plugins add a prefix to the ID. Your tag doesn't know that.

**To fix it:**

1. In Google Ads, open your purchase conversion and look at **Diagnostics**.
2. Download the list of item IDs that don't match.
3. Open the same product in Merchant Center and compare.
4. Change your **tag or your feed** so that both use the same ID.

Change the tag if you can. New IDs in your feed make Google treat your products as new, and they lose their history.

Other reasons:

- **Merchant Center isn't linked** to this Google Ads account.
- **The product isn't in your feed.** Maybe it's hidden or out of stock.
- **Price or quantity is missing.**
- **The value is text**, such as `"$85"`.

> **Recommended article:** [Enhanced conversions not working](/blog/enhanced-conversions-not-working)

## How do you add profit?

Add the **cost of goods sold** attribute to your products in Merchant Center. Google Ads then calculates gross profit from the sale price and the cost.

A $100 sale with $80 in costs is worse than a $60 sale with $20 in costs. Without this number, your campaigns can't see that.

Costs are sensitive. Only send them in the feed, never in the code on your website, where everyone can read them.

## How do you set this up with Tagioo?

Tagioo's Google Ads template sends product details with the purchase. It reads the products from the event: ID, price and quantity.

Your part is the ID. Compare one product:

1. Place a test order.
2. Open the purchase in **Purchase Inspector** and note the item ID.
3. Look up the same product in Merchant Center.

If they differ, change the ID in one of the two places. You can test this on the [Free plan](/pricing), with [WooCommerce](/woocommerce) or [Shopify](/shopify).

> **Recommended article:** [Google Ads server-side tracking](/blog/google-ads-server-side-tracking)

## Sources and further reading

- [Google Ads Help: About conversions with cart data](https://support.google.com/google-ads/answer/9028254): what it does and what it needs
- [Google Ads Help: Cart data parameters](https://support.google.com/google-ads/answer/14943675): every field

## Related questions

### Do I need cart data for Performance Max?

It isn't required. It's useful with a product feed, because you see which products sold.

### Does cart data improve my bidding?

It mainly improves your reports. Your bidding still uses the conversion value. With profit data, you can make better decisions about targets.

### Can I send cart data without Merchant Center?

You can send it, but Google only uses items from a linked Merchant Center account for these reports.

### Should the price include tax?

No. Google asks for the price of one item without tax, shipping or order discounts.

### Is cart data the same as dynamic remarketing?

No. Cart data describes what was bought. Dynamic remarketing shows people products they looked at. Both need matching product IDs.
