---
title: "Meta Pixel vs Conversions API: Which Do You Need?"
description: "Meta Pixel vs Conversions API in plain English: what each one sees, what each one misses, why Meta suggests using both, and how to avoid counting sales twice."
category: Meta
art: marks | + Pixel = sees the browser | + Conversions API = sees the server | - Both without one ID = double sales
keyword: meta pixel vs conversions api
published: 2027-01-03
updated: 2027-01-03
summary: "One watches the browser, the other listens to your server. Here's when you need one, when you need both, and the ID that ties them together."
related: meta-conversions-api, meta-capi-deduplication-checklist, event-match-quality
featured: false
---
# Meta Pixel vs Conversions API: Which Do You Need?

You installed the Meta Pixel years ago. It still works. So why does Events Manager keep asking you to add the Conversions API?

Is the Pixel dying? Do you replace it? Or is this one more thing to pay for?

Take a breath. It's simpler than it sounds.

**What is the difference between Meta Pixel and Conversions API?** The Meta Pixel sends events from the shopper's browser. The Conversions API sends events from a server. The Pixel sees what happens on the page but can be blocked. The server sees confirmed orders but needs customer details to match them. Meta recommends using both with a shared event ID.

> **Key takeaways**
> - The Pixel is **code in the browser**. The Conversions API is **a message from a server**.
> - Meta recommends **both together**, not one instead of the other.
> - Without the **same event ID** on both sides, one sale can count as two.
> - The Conversions API can send things the browser never sees, such as **phone orders and late payments**.
> - Neither one gets around **consent**.

In this guide, you'll see exactly what each one can and can't do, then pick the right setup for your store. We'll also answer *"Can I use the Conversions API without the Pixel?"* and *"Will I count sales twice?"*

So, why the wait? Let's begin.

## What does each one actually do?

Think of a shop with two employees.

The Pixel stands at the door. It sees everyone who walks in, what they look at, and what they pick up. But some visitors walk past without being seen.

The Conversions API sits at the cash register. It sees every paid order. But it only knows a customer if someone writes down their name.

![Two rows. The Pixel runs in the shopper's browser and sends events straight to Meta, where ad blockers, closed tabs and lost connections can stop it. The Conversions API sends events from your store or tagging server to Meta, where missing customer details can stop a match.](/assets/blog/meta-pixel-vs-conversions-api-paths.svg "Two routes, two different weak points. That's why they work better together.")

@[youtube](sGLWd28YUjk "Get started with the Meta Conversions API to optimize your ad performance (Meta for Business)" 2026-02-03)

## How do Meta Pixel and Conversions API compare?

| | Meta Pixel | Conversions API |
|---|---|---|
| **Runs in** | The shopper's browser | A server |
| **Stopped by** | Ad blockers, closed tabs, script errors | Expired tokens, missing customer details |
| **Good at** | Page views, product views, carts | Purchases, leads, late or offline orders |
| **IP address and browser details** | Sent automatically | You must send the shopper's own |
| **Customer details** | With advanced matching | You send them, hashed |
| **Old events** | No, only live | Up to 7 days back for website events |
| **Setup** | Paste code or use an app | One click, app, server GTM or code |
| **Needs a secret token** | No | Yes |

The 7-day limit and the required fields come from Meta's [server event parameters](https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/server-event).

## What does the Pixel miss?

Imagine someone pays with an app like PayPal and closes the tab before your thank-you page loads. The order is real. The money is in your account.

The Pixel never fired, because the page never opened.

The same can happen with an ad blocker, a weak mobile connection, or a script error on the checkout page. Meta's [best practices](https://developers.facebook.com/documentation/ads-commerce/conversions-api/best-practices) say the Conversions API lets you share website events the Pixel may lose to network problems or page loading errors.

> **Recommended article:** [How much data do you lose to ad blockers?](/blog/ad-blocker-tracking-loss)

## What does the Conversions API miss?

It isn't magic either.

- **It doesn't know who the shopper is.** Without an email, phone or click ID, the event arrives and matches nobody.
- **It can send your server's IP address.** In a wrong setup, Meta sees every shopper at one address.
- **It depends on a token.** If the token stops working, events stop. The website looks completely normal.

So a server setup needs a check now and then, just like the Pixel.

## Will you count sales twice if you use both?

Not if both sides send the same ID.

Meta compares the **event name** and the **event ID**. If the Pixel and your server both send `Purchase` with ID `1042`, Meta keeps one. Its documentation says matching events must arrive within 48 hours of each other.

![Two cases. With the same event ID 1042 from the Pixel and the server, Meta counts one purchase. With ID 1042 from the Pixel and ID 8f3a from the server, Meta counts two purchases for one order.](/assets/blog/meta-pixel-vs-conversions-api-dedup.svg "Same order, same name, different ID: Meta sees two sales.")

For purchases, use your order number. It's unique, and both sides already know it.

> **Recommended article:** [Meta CAPI deduplication checklist](/blog/meta-capi-deduplication-checklist)

## Which one do you need?

| Your situation | Use |
|---|---|
| You just started and sell a few orders a week | Pixel, plus Meta's free hosted Conversions API |
| You spend on Meta ads every day | Both, with purchases from your store's backend |
| You also use TikTok, Google Ads or GA4 | Pixel plus a server container that feeds them all |
| You take orders by phone or bank transfer | Both. The browser can't see those orders |
| You run lead ads and close deals in a CRM | Conversions API for the later stages |

If you're a small store, don't overbuild. Turn on the free option first and compare your store's orders with Events Manager after a week.

## How do you check that both are working?

1. Open Events Manager and choose your dataset.
2. Click your **Purchase** event.
3. Look at the sources. You should see both **Browser** and **Server**.
4. Open **Test events**, place an order, and compare the two event IDs.

![Meta Test events screen showing events received from the server for a test store.](/assets/blog/screens/meta-test-events-server.webp "Test events shows where each event came from. For a purchase, you want a browser copy and a server copy with the same ID.")

If you see Server only, the Pixel is blocked or missing. If you see Browser only, your token or server route needs a look.

## How do you set this up with Tagioo?

Tagioo sends both copies for you. The browser Pixel and the server event use one shared ID, and purchases use your order ID.

- **WooCommerce:** the [plugin](/woocommerce) sends the browser events. On paid plans, it also sends the order from your store's backend.
- **Shopify:** the [app](/shopify) sends the browser funnel, and Shopify's paid-order message adds a backend copy.

You can test the full setup on the [Free plan](/pricing).

## Sources and further reading

- [Meta: Conversions API best practices](https://developers.facebook.com/documentation/ads-commerce/conversions-api/best-practices): why Meta recommends sending both
- [Meta: Server event parameters](https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/server-event): required fields and time limits
- [Meta: Handling duplicate events](https://developers.facebook.com/documentation/ads-commerce/conversions-api/deduplicate-pixel-and-server-events): how matching works

## Related questions

### Is the Conversions API replacing the Meta Pixel?

No. Meta still recommends using them together. The Conversions API adds a second route for the same events. It doesn't switch the first one off.

### Can I use the Conversions API without the Pixel?

Yes, but you lose useful things. The Pixel sets the browser ID and stores the click ID, which both help Meta match events. Without it, you have to collect those yourself.

### Which is more accurate?

Your server knows better which orders are real, because it sees the payment. The Pixel knows better what happened on the page. Neither will match your store's order count perfectly, since Meta only credits sales it can link to ads.

### Does the Conversions API work without cookie consent?

Technically a server can send an event. That doesn't mean you're allowed to. Follow your visitors' choices and local law on both routes.

### Will the Conversions API lower my ad costs?

It might help, because Meta learns from more complete data. It isn't guaranteed. It won't fix a weak offer or a slow store.
