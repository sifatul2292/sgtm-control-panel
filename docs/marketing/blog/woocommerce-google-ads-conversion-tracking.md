---
title: "WooCommerce Google Ads Conversion Tracking That Counts Right"
seoTitle: "WooCommerce Google Ads Conversion Tracking"
description: "WooCommerce Google Ads conversion tracking: choose one method, send value, currency and order ID, add enhanced conversions and check it with a test order."
category: Ecommerce
art: marks | + Value and order ID = Clean data | - Two plugins = Double sales | - Fixed value = Blind bidding
keyword: woocommerce google ads conversion tracking
published: 2027-02-22
updated: 2027-02-22
summary: "Google bids with the numbers you send. If every sale is worth $1, guess what it looks for."
related: google-ads-duplicate-conversions, enhanced-conversions-not-working, woocommerce-ga4-setup
featured: false
---
# WooCommerce Google Ads Conversion Tracking That Counts Right

You found a tutorial. You pasted the Google Ads snippet into your thank-you page. Conversions came in. Great.

Three months later, you look closer. Every sale has the same value: 1.0. The $12 candle and the $900 table look the same to Google.

No wonder the campaign sells a lot of candles.

**How do I set up WooCommerce Google Ads conversion tracking?** For WooCommerce Google Ads conversion tracking, create one purchase conversion in Google Ads and send it with one tool: the Google for WooCommerce plugin, Tag Manager or a server-side setup. Each conversion needs the real order value, the currency and the order number as transaction ID. Turn on enhanced conversions and check it with a test order.

> **Key takeaways**
> - Send the **real order value**, not a fixed number.
> - Send the **order number** as transaction ID. It stops double counting on a reload.
> - Use **one** tool for the purchase tag.
> - Turn on **enhanced conversions** in Google Ads and in your tool.
> - Watch orders that pay on **another site**, such as PayPal.

In this guide, you'll build one clean purchase conversion. We'll also answer *"Can I just paste the code into my thank-you page?"*

So, why the wait? Let's begin.

## Which WooCommerce Google Ads conversion tracking method fits you?

| Method | Good for | Watch out for |
|---|---|---|
| **Google for WooCommerce** (free, official) | Shops that also use Merchant Center | Needs access to your Google accounts |
| **Google Tag Manager** | People who like control | You need a data layer from a plugin |
| **Import from GA4** | Quick start | Can be slower. GA4 shares the credit differently |
| **Server-side tracking** | Shops with several ad platforms | A separate service |
| **Code in the thank-you page** | Developers only | Easy to get the value and duplicates wrong |

Already have one that works? Keep it and use the checks below.

## How do you create the conversion in Google Ads?

1. Open **Goals → Conversions → Summary** and click **New conversion action**.
2. Choose **Website** and enter your shop's address.
3. Create a **Purchase** action.
4. For the value, choose **Use different values for each conversion**.
5. For the count, choose **Every**. Two orders from one customer are two sales.
6. Keep the **conversion ID** (`AW-…`) and the **label**. Your tool needs both.

Set this one to **primary**. Everything else, like add to cart, stays **secondary**.

> **Recommended article:** [Primary vs secondary conversions in Google Ads](/blog/google-ads-primary-vs-secondary-conversions)

## What does the purchase tag have to send?

| Field | Example | Why |
|---|---|---|
| Value | `149.90` | Bidding needs to know which sales are worth more |
| Currency | `USD` | Without it, Google uses the default of the conversion action |
| Transaction ID | `1042` | The same order isn't counted twice |
| Email or phone, hashed | (a long code) | Enhanced conversions |
| Items | ID, price, quantity | Cart data reports |

![A WooCommerce order becomes a Google Ads conversion. The order has a number, a total and a currency. The tag sends value, currency, transaction ID and a hashed email. Google Ads counts the order once and with its real value.](/assets/blog/woocommerce-google-ads-conversion-tracking-data.svg "Four pieces of information turn a count into something Google can bid with.")

**With or without tax and shipping?** Both are possible. Decide once and stay with it. If your margin calculation uses net prices, send net values.

## How does the free Google plugin work?

[Google for WooCommerce](https://wordpress.org/plugins/google-listings-and-ads/) connects your shop with Merchant Center and Google Ads. It adds the Google tag, measures conversions and supports enhanced conversions.

A few honest notes:

- It wants broad access to your Google accounts. Read the permission screen before you click.
- Recent versions can also work with a Tag Manager container. According to the plugin's change log, its own conversion tag turns off when the container already tracks the same conversion.
- If you use another tracking plugin, check that only one of them sends purchases.

## Can you just paste the code into the thank-you page?

You can. Many shops did. Here is what usually goes wrong:

- The value is **fixed**, because the example code had a fixed number.
- There's **no transaction ID**, so each reload counts again.
- The code also runs for **failed** orders that show the same page.
- A new theme **removes** it, and nobody notices for weeks.

If you have a developer who handles all four, fine. If not, use a tool.

## What about PayPal and other redirects?

The conversion tag runs on your thank-you page. A customer who pays at PayPal and closes the window never gets there.

Check it: in WooCommerce, list the orders of last week by payment method. Then compare with Google Ads. If mostly PayPal orders are missing, you've found the reason.

**What helps:**

1. Turn on **auto return** in your PayPal account settings, if you use an older PayPal integration.
2. Use a payment plugin that keeps the customer on your site.
3. Send the order from your **backend** as a backup, with the same order number.

> **Recommended article:** [WooCommerce purchase tracking checklist](/blog/woocommerce-purchase-tracking-checklist)

## How do you test it?

1. Use a private window and accept the cookies.
2. Place an order for a cheap product, with a real payment method.
3. In [Tag Assistant](https://tagassistant.google.com/), look at the conversion: value, currency, transaction ID.
4. **Reload** the thank-you page. If the conversion fires again, the transaction ID must be the same.
5. Look at the status of the conversion action in Google Ads the next day.

Your test order won't appear as a conversion unless you clicked an ad before. The status and Tag Assistant are what count here.

> **Recommended article:** [No recent conversions in Google Ads](/blog/google-ads-no-recent-conversions)

## How do you set this up with Tagioo?

The [Tagioo plugin for WooCommerce](/woocommerce) sends the order to your server container, and the container sends it to Google Ads.

1. Install the plugin and connect your workspace.
2. Import the container files and add your conversion ID and label.
3. Turn on enhanced conversions in Google Ads.
4. Turn off the purchase tag in your other Google plugin.
5. Place a test order.

Value, currency, order number, products and a hashed email and phone number come from the WooCommerce order. On paid plans, the order is also sent from the backend when WooCommerce marks it as paid.

Try it with your own shop on the [Free plan](/pricing).

## Sources and further reading

- [Google Ads Help: Set up your web conversions](https://support.google.com/google-ads/answer/12216226): create a conversion action
- [Google Ads Help: Use a transaction ID](https://support.google.com/google-ads/answer/6386790): how duplicates are removed
- [WordPress.org: Google for WooCommerce](https://wordpress.org/plugins/google-listings-and-ads/): the official plugin and its change log

## Related questions

### Is Google for WooCommerce free?

Yes. You pay for your ads, not for the plugin.

### Should I count "one" or "every" conversion?

"Every" for purchases. "One" is meant for leads.

### Why is my conversion value always 1?

Your action uses a fixed value, or your tag doesn't send one. Change the action to different values and check the tag.

### Can I use GA4 and the Google Ads tag at the same time?

Yes, but only one purchase action should be primary.

### Do cancelled orders get removed?

Not automatically. You can adjust conversions in Google Ads, or accept a small difference.

### Does it work with cash on delivery?

Yes, but the order isn't paid yet. If many parcels come back, count them later or lower the value.
