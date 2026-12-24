---
title: "Shopify Post-Purchase Upsell Tracking: Where the Extra Revenue Goes"
seoTitle: "Shopify Post-Purchase Upsell Tracking Explained"
description: "Shopify post-purchase upsell tracking has a blind spot: the pixel fires before the offer is accepted. See what is missing and three ways to handle it."
category: Ecommerce
art: flow | Order = $50 tracked | *Upsell = $20 not in pixel | Total = $70 in Shopify
keyword: post-purchase upsell tracking
published: 2027-02-16
updated: 2027-02-16
summary: "The customer says yes to your upsell. Your pixel left the room a second earlier."
related: shopify-web-pixels-checkout-tracking, meta-purchases-not-matching-shopify, shopify-server-side-tracking
featured: false
---
# Shopify Post-Purchase Upsell Tracking: Where the Extra Revenue Goes

A customer buys running shoes for $50. Right after the payment, your upsell app asks: "Add socks for $20?"

One click. Done. You love that app.

Shopify says the order is worth $70. Meta says $50. The socks went missing.

**How does post-purchase upsell tracking work on Shopify?** With post-purchase upsell tracking on Shopify, the pixel sends the purchase on the first offer page, before the customer accepts or declines. So the pixel reports the original order only. The extra item is added to the same order in Shopify, but it isn't part of the pixel's purchase event.

> **Key takeaways**
> - The purchase event fires on the **first upsell page**, not on the thank-you page.
> - It fires **once**. It doesn't fire again on the thank-you page.
> - The accepted upsell is **missing** from the pixel's value.
> - Your **ROAS** in Meta and Google looks lower than it really is.
> - Don't send a second full purchase to "fix" it. You'd count the order twice.

In this guide, you'll see exactly what is missing and what you can do. We'll also answer *"Do I lose the whole sale if the customer closes the offer?"*

So, why the wait? Let's begin.

## What happens during a post-purchase upsell?

Shopify shows the offer after the payment and before the thank-you page. The order already exists at that moment.

![Timeline of an order with an upsell. The customer pays $50. The offer page opens and the pixel sends a purchase of $50. The customer accepts socks for $20. The thank-you page opens and no second purchase is sent. Shopify shows $70.](/assets/blog/shopify-post-purchase-upsell-tracking-timeline.svg "The pixel does its job at step 2. The upsell happens at step 3.")

[Shopify's documentation](https://shopify.dev/docs/api/web-pixels-api/standard-events/checkout_completed) says it plainly: with upsells, the `checkout_completed` event is triggered on the first upsell offer page, and it isn't triggered again on the thank-you page.

> **Recommended article:** [Shopify web pixels explained](/blog/shopify-web-pixels-checkout-tracking)

There's a good reason. Some customers close the tab as soon as they see an offer. If Shopify waited for the thank-you page, you'd lose the whole sale in your reports. This way, you only miss the socks.

## Does post-purchase upsell tracking lose the whole sale?

Usually not. But there is one weak spot.

Shopify adds that if the page where the event should fire **fails to load**, the event isn't sent at all. So a slow or broken offer page can cost you the complete purchase event, not only the upsell.

Test your offer page on a phone with a slow connection. It's worth more than it sounds.

## How big is your gap?

Your upsell app already knows the number.

1. Open your upsell app's report for the last 30 days.
2. Note the **accepted upsell revenue**.
3. Divide it by your total online store revenue for the same days.

| Upsell share of revenue | What to do |
|---|---|
| Under 3% | Know it and move on |
| 3% to 10% | Include it when you judge your ads |
| Over 10% | Think about one of the ways below |

An example: you spend $1,000 on Meta. Meta shows $3,000 in purchases, so a ROAS of 3.0. Your upsells add 8% on average. The real figure is closer to 3.2.

If your limit for a campaign is 3.1, you'd stop a campaign that works.

## What can you do about it?

### Option 1: Adjust your target

The simplest one. If upsells add 8% on average, lower your target ROAS a little. No code, no risk.

This works well when the share is similar for all campaigns.

### Option 2: Send the upsell as its own event

Some upsell apps let you run code, or send an event, when an offer is accepted. Send it under **another name**, such as `UpsellAccepted`, with its own value.

You see the revenue in your reports, and your Purchase count stays clean.

Don't send it as a second **Purchase** with the same event ID. Meta would drop it as a duplicate. And with a new ID, one customer counts as two purchases.

### Option 3: Send the order from the backend

A server-side setup can read the order from Shopify instead of from the browser. Whether the upsell is included depends on **when** the order is read, and on which copy the platform keeps.

This is where many vendors promise too much. If the browser copy with $50 arrives first and the server copy with $70 comes later with the same ID, the platform usually keeps the first one.

So ask any vendor one question: "Which value arrives in Meta when a customer accepts an upsell?" Then place a test order and look.

## How do you test your own store?

1. Place a test order and **accept** the upsell.
2. Write down the order number and the total in Shopify.
3. In Meta's **Test events**, look at the value of the Purchase.
4. The next day, look at the same order in GA4 by transaction ID.
5. Place a second order and **decline** the offer. You should still see one purchase.

> **Recommended article:** [How to test Shopify conversion tracking](/blog/test-shopify-conversion-tracking)

## What about upsells in the cart or on the thank-you page?

| Where the offer appears | In the purchase event? |
|---|---|
| In the **cart** or on the product page | Yes. It's part of the normal order |
| Inside the **checkout** | Yes |
| **After the payment**, before the thank-you page | No. That's this article |
| On the **thank-you page** | Usually a separate order. Check how your app does it |

If tracking matters a lot to you, a cart offer is the easy choice. If the extra revenue matters more, keep the post-purchase offer and accept the blind spot.

## How do you set this up with Tagioo?

Honest answer: Tagioo doesn't add the accepted upsell to the purchase event today.

The [Tagioo app for Shopify](/shopify) sends the purchase when Shopify's pixel reports it. On paid plans, it also listens to the paid order from Shopify's backend and fills in when the browser copy is missing. When the browser copy arrived, the backend copy is skipped, so the order counts once and with the original value.

Not using Tagioo yet? [Shopify server-side tracking](/blog/shopify-server-side-tracking) explains the idea. What you do get:

- You can see the value that was sent for each order in **Event Logs**.
- If a customer's browser blocked the pixel, the backend order can still arrive.

For most stores, Option 1 together with a reliable purchase event is the sensible choice.

## Sources and further reading

- [Shopify developer docs: checkout_completed](https://shopify.dev/docs/api/web-pixels-api/standard-events/checkout_completed): when the event fires with an upsell
- [Shopify developer docs: Product offers](https://shopify.dev/docs/apps/build/checkout/product-offers): how post-purchase offers work
- [Aftersell docs: Conversion tracking](https://docs.aftersell.com/aftersell/conversion_tracking_web_pixels): an upsell app's own explanation of the same limit

## Related questions

### Why is my Meta revenue lower than Shopify with upsells?

Because Meta receives the value from before the upsell. Refused cookies and ad blockers can add to the gap.

### Does the purchase event fire twice with an upsell app?

It shouldn't. Shopify triggers it once per checkout. If you see two, look for a second tag.

### Can GA4 show the upsell?

Not in the original purchase event. You'd need your upsell app or your own setup to send an extra event.

### Do subscriptions count as upsells?

A subscription offered after the payment has the same timing problem. The renewals are another topic.

### Should I turn off my upsell app because of this?

No. Extra revenue beats a perfect report. Just remember the gap when you judge your ads.
