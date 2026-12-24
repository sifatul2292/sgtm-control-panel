---
title: "GA4 Not Tracking Purchases? Find the Cause Fast"
description: "GA4 not tracking purchases? Place one test order and check four places in order. You'll know if the tag, the data, consent or the report is the real problem."
category: Troubleshooting
art: steps | 1 = Did the event fire? | 2 = Is the data right? | 3 = Did GA4 get it?
keyword: ga4 not tracking purchases
published: 2027-01-02
updated: 2027-01-02
summary: "Your store has orders and GA4 shows zero. One test order tells you exactly where the purchase gets lost."
related: ga4-duplicate-purchases, ga4-debugview-not-working, woocommerce-purchase-tracking-checklist
featured: false
---
# GA4 Not Tracking Purchases? Find the Cause Fast

Your store sold 23 orders today. GA4 shows a big round zero.

You check again. Different date, different report. Still zero.

Is the tag broken? Is GA4 slow? Or did last week's plugin update do this?

Let's stop guessing. One test order will tell you.

**Why is GA4 not tracking purchases?** If GA4 is not tracking purchases, one of four things is wrong: the purchase event never fires, it fires without a transaction ID, value or currency, consent or a blocker stops it, or the data is there but your report hides it. Place one test order with DebugView open. The first step that fails is your cause.

> **Key takeaways**
> - GA4 **doesn't record purchases by itself**. Something must send a `purchase` event.
> - The event needs a **transaction ID, value, currency and items**.
> - Standard reports can take **a day or two**. Use DebugView for tests.
> - If **some** purchases are missing, look at blockers, consent and lost thank-you pages.
> - If **all** are missing, look at the last thing you changed.

In this guide, you'll find the cause in about fifteen minutes. We'll also answer *"Why does GA4 show purchases but no revenue?"*

So, why the wait? Let's begin.

## Is GA4 not tracking purchases at all, or only some?

Answer this first. It saves you an hour.

| What you see | Most likely cause | Start at |
|---|---|---|
| **Zero** since you installed GA4 | Nothing sends the purchase event | Check 1 |
| **Zero** since a certain day | A theme, plugin or checkout change | Check 1 |
| Purchases, but **revenue is 0** | Value or currency is missing | Check 2 |
| **Some** missing | Blockers, consent, lost thank-you pages | Check 3 |
| Missing only **today** | GA4 is still processing | Check 4 |

![Four checks in order. One: does the purchase event fire on the thank-you page? Two: does it carry a transaction ID, value and currency? Three: does it reach GA4, or is it stopped by consent or a blocker? Four: does your report show the right dates and filters?](/assets/blog/ga4-not-tracking-purchases-checks.svg "Go from left to right. Fix the first one that fails, then test again.")

## Check 1: Does the purchase event fire?

GA4 collects page views and clicks on its own. It doesn't collect purchases on its own. Your store, a plugin or Tag Manager has to send them.

1. Open **Tag Assistant** at tagassistant.google.com and connect your store.
2. Place a test order.
3. On the thank-you page, look for a `purchase` event.

**No purchase event?** These are the usual reasons:

- **Your tag waits for a page that no longer exists.** Many old tags fire on an address like `/thank-you`. Your new checkout uses another one.
- **The tracking code isn't on that page.** Some checkout and page builder plugins use their own thank-you page.
- **Shopify's checkout changed.** Code pasted in the old "Additional scripts" box doesn't run on the new thank-you page. Use an app or a pixel in Customer events.
- **A caching plugin** serves an old copy of the page.

## Check 2: Is the data complete?

Click the `purchase` event and compare it with this:

```
gtag('event', 'purchase', {
  transaction_id: '1042',
  value: 49.00,
  currency: 'USD',
  items: [{ item_id: 'SKU-1', item_name: 'Blue mug', price: 24.50, quantity: 2 }]
});
```

| Problem | What GA4 does |
|---|---|
| `currency` is missing | Revenue can stay at zero |
| `value` is text, like `$49.00` | Revenue is wrong or missing |
| `transaction_id` is empty | Google says it treats all empty IDs as repeats, so sales disappear |
| `items` is missing | The sale counts, but product reports stay empty |
| The event is called `Purchase` | GA4 names are case sensitive. It must be `purchase` |

That last one catches people who copy from their Meta setup, where the P is a capital letter.

## Check 3: Does it reach GA4?

The event fired with good data, but GA4 has nothing. Something stopped it on the way:

- **Consent.** The shopper refused analytics cookies. That's their choice, and it's working as it should.
- **An ad blocker.** Test in a clean browser without extensions.
- **The wrong Measurement ID.** Compare the `G-` code in your tag with your GA4 stream. An old property is a classic.
- **A server container without a GA4 tag.** If you send GA4 through your own server, the server must pass it on.
- **The shopper never saw the thank-you page.** They paid with a wallet app and closed the tab.

> **Recommended article:** [How ad blockers affect your tracking](/blog/ad-blocker-tracking-loss)

This video walks through a purchase event that doesn't arrive:

@[youtube](JnW-HtEW6us "GA4 Purchase Event Not Tracking? Fix Revenue and Transaction ID" 2026-02-26)

## Check 4: Is the report hiding it?

- **You're too early.** Standard reports need time. Give them a day or two before you worry.
- **Your own visits are filtered.** If you set up an internal traffic filter, your test order may be excluded.
- **Wrong property.** Look at the name at the top of GA4. Agencies often have three with similar names.
- **A comparison or filter** is still active in the report from last time.

To check quickly, open **Explore**, add the dimension **Transaction ID** and the metric **Ecommerce purchases**, and search for your order.

## How many missing purchases are normal?

GA4 will never match your store one to one. Some visitors refuse consent. Some block scripts. Some never return to the thank-you page.

There's no official "normal" number, so measure yours. Compare paid orders with GA4 purchases for one closed week, every month. A stable gap is fine to live with. **A gap that suddenly grows is a bug.**

> **Recommended article:** [Why your conversion numbers don't match](/blog/conversion-tracking-discrepancies)

## How do you set this up with Tagioo?

Tagioo sends the purchase in two ways, so one failure doesn't lose the sale:

- **From the browser**, with the order ID, value, currency and items filled in.
- **From your store's backend**, through the [Shopify app](/shopify) or, on paid plans, the [WooCommerce plugin](/woocommerce).

Both use the same transaction ID. In the dashboard, **Purchase Inspector** shows what arrived for each order, and the tracking test checks that your GA4 server container is published.

You can start on the [Free plan](/pricing).

## Sources and further reading

- [Google Analytics: Measure ecommerce](https://developers.google.com/analytics/devguides/collection/ga4/ecommerce): the purchase event and its fields
- [Google Analytics: Verify your ecommerce setup](https://developers.google.com/analytics/devguides/collection/ga4/validate-ecommerce): how to check it
- [Google Analytics Help: Transaction IDs](https://support.google.com/analytics/answer/12313109): why an empty ID is a problem

## Related questions

### How long does GA4 take to show purchases?

DebugView and Realtime show events almost at once. Standard reports can take a day or two to settle.

### Why does GA4 show purchases but no revenue?

The value or the currency is missing or in the wrong format. Send the value as a number and the currency as a three-letter code.

### Does GA4 track Shopify purchases automatically?

Not without a connection. Shopify's Google & YouTube app can send them, or you can use another app. Use only one, or you'll get duplicates.

### Do I have to mark purchase as a key event?

GA4 marks `purchase` as a key event for you. If you use a different event name, you have to mark it yourself.

### Can I add missing purchases later?

Google's Measurement Protocol accepts events for a short time after they happen. It's a developer job and it can create duplicates, so fix the tag first.
