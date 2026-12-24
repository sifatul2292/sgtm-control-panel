---
title: "Shop Pay and Apple Pay Tracking on Shopify: Why Steps Go Missing"
seoTitle: "Shop Pay Tracking: Why Events Go Missing (Fix)"
description: "Shop Pay tracking looks broken: purchases without a checkout, or no event at all. See what Shopify's pixels can see with Shop Pay and Apple Pay, and what to do."
category: Troubleshooting
art: bars | Carts = 100 | Checkouts seen = 40 | Purchases = 55 | ~ Example numbers
keyword: shop pay tracking
published: 2027-01-07
updated: 2027-01-07
summary: "More purchases than checkouts? Your customers didn't skip a step. Your pixel did."
related: shopify-web-pixels-checkout-tracking, shopify-server-side-tracking, meta-purchases-not-matching-shopify
featured: false
---
# Shop Pay and Apple Pay Tracking on Shopify: Why Steps Go Missing

You open your funnel in GA4. 40 people started the checkout. 55 bought something.

How can more people buy than start? They can't. They took a shortcut that your pixel couldn't see.

That shortcut is called Shop Pay, Apple Pay or Google Pay. Your customers love it. Your reports don't.

**Why does Shop Pay tracking miss events?** Shop Pay tracking misses events because the Shop Pay checkout runs on Shopify's own page, shop.app, where your pixels aren't loaded. So steps such as "checkout started" can be missing. The purchase is normally reported when the customer returns to your thank-you page. If that page doesn't load, only a server that reads the order from Shopify can still report the sale.

> **Key takeaways**
> - Missing **checkout steps** with Shop Pay are normal. Nothing in your setup is broken.
> - The **purchase** should still arrive, from the thank-you page.
> - Some merchants report missing purchases as well. **Check your own orders** by payment method.
> - Don't turn off fast checkouts to get nicer reports. **Sales come first.**
> - For the purchase, use a **backup from Shopify's order data**.

In this guide, you'll check how many orders you lose. We'll also answer *"Can I add my pixel to Shop Pay?"*

So, why the wait? Let's begin.

## What does your pixel see with each checkout?

![Two ways to pay, two very different views What a Shopify web pixel can see on each route. Normal checkout: Cart (seen), then Checkout steps (seen), then Thank-you page (purchase seen). Shop Pay: Cart (seen), then shop.app (your pixel isn't there), then Thank-you page (purchase seen, if it loads).](/assets/blog/shopify-shop-pay-apple-pay-conversion-tracking-routes.svg "The middle part is dark. The end should be bright.")

In Shopify's [developer forum](https://community.shopify.dev/t/shoppay-and-checkout-events/1268), a Shopify employee explained it in October 2024. Shop Pay sends the customer back to the thank-you page, and `checkout_completed` fires there. The checkout inside Shop Pay has no tracking that merchants can use.

They also said that Shopify was looking into it, without a date. In February 2026, merchants in the same thread were still waiting.

**What about Apple Pay and Google Pay?** They open as a small window on top of the page. A customer can tap the button on a product page and be done in seconds. Such a customer may never visit your cart, so don't be surprised when "add to cart" or some checkout steps are missing, too.

## Which numbers look wrong because of this?

| What you see | Is it a problem? |
|---|---|
| Fewer checkouts than purchases | No. Shortcuts skip the step |
| A very high rate from checkout to purchase | No, but don't celebrate |
| Few "add payment info" events | No, normal with fast checkouts |
| Abandoned checkout ads reach fewer people | A little. Those visitors weren't seen |
| **Fewer purchases than orders** | **Yes. Check this one** |

Only the last line costs you money. Meta and Google learn from purchases.

## How do you check if purchases are missing?

Ten minutes and one export:

1. In Shopify, open **Orders** and choose the last 14 days.
2. Export them, or look at the payment method in each order.
3. Make two groups: **Shop Pay and wallets**, and **everything else**.
4. Search for the order numbers in GA4 or in your event log.
5. Calculate the share that you find in each group.

| | Orders | Found in GA4 | Share |
|---|---|---|---|
| Shop Pay and wallets | 60 | 48 | 80% |
| Everything else | 40 | 36 | 90% |

*These numbers are only an example.*

**Both groups are about equal?** Then Shop Pay isn't your problem. Look at ad blockers and consent.

**The first group is clearly lower?** Then you've found something. One merchant in the forum thread described exactly this: most of the missing orders had Shop Pay or Apple Pay in common. But they couldn't repeat it in their own tests. So trust your export more than one test order.

> **Recommended article:** [Why Meta purchases don't match your Shopify orders](/blog/meta-purchases-not-matching-shopify)

## Why would the thank-you page not load?

The customer has paid, and Shop Pay says so. For them, the story is over. Then:

- They close the window, because the confirmation was already visible.
- They're inside the Instagram or TikTok browser and swipe back to the app.
- The connection is slow, and the page never finishes.
- You use an upsell offer after the payment, and it changes the page order.

Shopify is clear about this one. If the page that should trigger the event fails to load, [`checkout_completed` isn't triggered at all](https://shopify.dev/docs/api/web-pixels-api/standard-events/checkout_completed).

## How do you fix Shop Pay tracking?

### 1. Report the purchase from the server

The order always exists in Shopify, whatever the browser did. A server-side tool can read it there and send it to Meta, Google and TikTok.

Browser and server need the **same event ID**, so the sale is counted once.

### 2. Keep the ad click

A server knows the order, but not the ad. Your tool should save the click ID and Meta's cookies when the visitor arrives, with consent, and add them to the purchase later. Otherwise the sale arrives, but no campaign gets the credit.

### 3. Judge your funnel differently

- Don't compare "checkout started" with "purchase" for all customers.
- Compare **sessions with a product view** and **purchases**.
- If you need the checkout steps, look only at orders with a normal payment.

![Which step can you trust with fast checkouts? Use the solid ones for decisions. Product view: Trust it? Yes, Why It happens on your own page. Add to cart: Trust it? Mostly, Why Buy buttons can skip the cart. Checkout started: Trust it? No, Why Shop Pay runs on another page. Payment info added: Trust it? No, Why The wallet does this step. Purchase, with a server backup: Trust it? Yes, Why It comes from the order itself.](/assets/blog/shopify-shop-pay-apple-pay-conversion-tracking-trust.svg "The first and the last step tell you the truth.")

## Should you turn off Shop Pay to fix your tracking?

No. Please don't.

Fast checkouts exist because typing an address on a phone is annoying. If you remove them, you may get a beautiful funnel with fewer sales in it.

Fix the purchase on the server and accept some gaps in the middle.

## How do you set this up with Tagioo?

The [Tagioo app for Shopify](https://apps.shopify.com/tagioo-tracking) uses both sides:

- **In the browser,** an app pixel reports your store and the thank-you page.
- **On paid plans,** Tagioo also reads the paid order from Shopify and sends the purchase as a backup. The payment method doesn't matter.

Both copies share the order ID. In **Event Logs**, you can search for one of your Shop Pay orders and see if it arrived.

What we can't do: show you the steps inside Shop Pay. Nobody outside of Shopify can.

Do your check from above first. If hardly anything is missing, stay with what you have. If a lot is missing, start with the [Free plan](/pricing), or compare [the best tools for Shopify](/blog/best-server-side-tracking-tools-shopify) and [Tagioo vs Stape vs Elevar](/blog/tagioo-vs-stape-vs-elevar).

## Sources and further reading

- [Shopify developer forum: Shop Pay and checkout events](https://community.shopify.dev/t/shoppay-and-checkout-events/1268): what Shopify's team says
- [Shopify: checkout_completed](https://shopify.dev/docs/api/web-pixels-api/standard-events/checkout_completed): when the event fires
- [Shopify: checkout_started](https://shopify.dev/docs/api/web-pixels-api/standard-events/checkout_started)
- [Meta: Deduplicate events](https://developers.facebook.com/docs/marketing-api/conversions-api/deduplicate-pixel-and-server-events/)

## Related questions

### Can I add my Meta Pixel to Shop Pay?

No. The Shop Pay checkout runs on Shopify's page, and your pixels aren't loaded there.

### Does Shop Pay break Meta attribution?

Not by itself. If the purchase arrives with the customer's details and the click, Meta can match it.

### Why do I see shop.app as a referral in GA4?

Because the customer comes back from there. Add `shop.app` to your unwanted referrals in GA4. We explain it in [payment gateway referrals](/blog/ga4-payment-gateway-referrals).

### Is Apple Pay tracked by Shopify pixels?

The purchase should be, when the thank-you page loads. Earlier steps can be missing.

### Why does my own Shop Pay test work?

You wait for the thank-you page, and you probably have a fast connection. Real customers close the window.

### Does this affect Google Ads, too?

Yes. If the thank-you page doesn't load, the Google Ads tag doesn't fire either. The fix is the same.
