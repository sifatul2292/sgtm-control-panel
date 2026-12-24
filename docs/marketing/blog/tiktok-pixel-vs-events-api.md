---
title: "TikTok Pixel vs Events API: Which One Does Your Store Need?"
seoTitle: "TikTok Pixel vs Events API: Which Do You Need?"
description: "TikTok Pixel vs Events API: the Pixel works in the browser, the Events API on a server. See the difference, when to use both and how to avoid double sales."
category: TikTok
art: flow | Pixel = From the browser | *Same event_id = One sale | Events API = From your server
keyword: tiktok pixel vs events api
published: 2027-03-06
updated: 2027-03-06
summary: "One sits in the shop window. The other sits at the cash desk. TikTok would like to hear from both."
related: tiktok-events-api, meta-pixel-vs-conversions-api, tiktok-pixel-not-working
featured: false
---
# TikTok Pixel vs Events API: Which One Does Your Store Need?

TikTok's setup screen asks you to choose. Pixel? Events API? Both? Partner setup?

You came to sell candles, not to take an exam.

Here's the short version, and then the version with reasons.

**What is the difference between TikTok Pixel and Events API?** In the TikTok Pixel vs Events API question, the difference is the place. The Pixel is code in the visitor's browser. The Events API sends the same events from a server to TikTok. The Pixel is easier and sees clicks and cookies. The server is harder to block and knows your real orders. TikTok recommends using both, with the same event ID.

> **Key takeaways**
> - **Pixel:** quick to install, but ad blockers and closed tabs can stop it.
> - **Events API:** more reliable, but needs a server, an app or a service.
> - **Both together** is what TikTok recommends.
> - The same **`event_id`** on both sides stops double counting.
> - Neither one works around **consent**.

In this guide, you'll compare the two and pick your setup. We'll also answer *"Can I use only the Events API?"*

So, why the wait? Let's begin.

## TikTok Pixel vs Events API: what's the difference?

| | TikTok Pixel | Events API |
|---|---|---|
| **Runs in** | The visitor's browser | A server |
| **Setup** | App or a piece of code | App, server container or your own code |
| **Ad blockers** | Can stop it | Can't stop the message from server to TikTok |
| **Closed thank-you page** | Purchase may be lost | Can still be sent from your order system |
| **Click ID and cookie** | Reads them by itself | You have to pass them along |
| **Customer details** | From forms on the page | From your order |
| **Offline and phone sales** | No | Possible |
| **Cost** | Free | Often a tool or a server |

![Two ways to TikTok. The Pixel sends the purchase from the browser. The Events API sends it from the server. Both carry the same event ID, so TikTok counts one sale.](/assets/blog/tiktok-pixel-vs-events-api-ways.svg "Two messengers with the same order number.")

## What does the Pixel do better?

It's there **from the first click**. It picks up TikTok's click ID, `ttclid`, from the address and stores a cookie. It sees which videos of yours brought people who only looked around.

Without that, a server event says "someone bought a candle", and TikTok can't tell who.

## What does the Events API do better?

It doesn't depend on the visitor's browser being nice.

- An ad blocker can't stop a message between two servers.
- Your server can send the order **after** the payment is confirmed.
- You decide exactly which data goes out.

One thing to be clear about: if the first event starts in the browser and is blocked there, the server never hears of it. Only orders that come from your shop's backend are independent of the browser.

> **Recommended article:** [TikTok Events API: the complete setup](/blog/tiktok-events-api)

## Which setup fits your store?

| Your situation | Recommendation |
|---|---|
| First TikTok ads, small budget | TikTok's own app for Shopify or WooCommerce |
| Regular ads, missing purchases | Pixel plus Events API |
| Ads on TikTok, Meta and Google | One server-side setup for all |
| Sales by phone or in a shop | Events API for those sales |
| Your own shop system | Pixel plus Events API by a developer |

TikTok's own apps for the big shop systems can already use both. Look into the app's **data sharing** settings before you buy another tool.

## How do you use both without counting twice?

Give both copies the same **event name** and the same **`event_id`**.

**In the browser:**

```js
ttq.track('Purchase', {
  value: 49.00,
  currency: 'USD',
  contents: [{ content_id: '7891', quantity: 1, price: 49.00 }]
}, { event_id: '1042' });
```

**On the server**, the same purchase has `"event": "Purchase"` and `"event_id": "1042"`.

The order number is perfect as an ID, because both sides know it.

[TikTok's rule](https://ads.tiktok.com/help/article/event-deduplication): copies with the same event and event ID are recognized within 48 hours after the first one. If you send **different** events from each side, for example AddToCart only from the Pixel and purchases only from the server, you don't need an ID.

## Which data should the server send?

TikTok matches your buyer with a user. The more good information, the better:

| Data | Form |
|---|---|
| Email | Lowercase, SHA-256 |
| Phone | With `+` and country code, SHA-256 |
| `ttclid` | As it is. Don't hash it |
| `_ttp` cookie | As it is |
| IP address and browser | As they are |
| Your customer number | Hashed |

> **Recommended article:** [TikTok click ID and match quality](/blog/tiktok-ttclid-match-quality)

## Can you use only the Events API?

Yes. TikTok accepts it.

But then your server has to collect the click ID, the cookie, the IP address and the browser from the visit. If you skip that, TikTok knows that something was sold, but not that your ad sold it.

For most stores, "both" is easier than "server only".

## Does the Events API need consent?

Yes, wherever the Pixel would need it.

Customer details that travel through a server are still customer details. If somebody refuses marketing cookies, don't send their purchase through the back door.

> **Recommended article:** [Server-side tracking and consent mode](/blog/server-side-tracking-consent-mode)

## How do you know that both work?

1. Open **Events Manager** and then **Test Events**.
2. Place a test order.
3. You should see the purchase from the **browser** and from the **server**.
4. Compare the event name, the event ID and the value.
5. After a day, look at the overview. The purchase count should be close to your test orders, not double.

## How do you set this up with Tagioo?

Tagioo sends both copies from one setup:

1. Add your Pixel code and an access token. You create the token in TikTok's Events Manager.
2. Import the web and server container files.
3. Remove TikTok's own app or other Pixel code, so there's one browser copy.
4. Place a test order.

The browser tag and the server tag use your order ID as the event ID. The server reads the click ID and the cookie from the visit and adds the hashed customer details from the order.

It works with [Shopify](/shopify), [WooCommerce](/woocommerce) and other sites with Tag Manager. The [Free plan](/pricing) is enough to compare the two copies with your own order.

## Sources and further reading

- [TikTok Business Help: Set up and verify the Pixel](https://ads.tiktok.com/help/article/get-started-pixel): setup ways, and the advice to use both
- [TikTok Business Help: Event deduplication](https://ads.tiktok.com/help/article/event-deduplication): when an event ID is needed
- [TikTok Business Help: Advanced Matching](https://ads.tiktok.com/help/article/advanced-matching-web): which customer details help

## Related questions

### Is the TikTok Events API free?

TikTok doesn't charge for it. The app, service or server that sends the events may cost money.

### Is the Events API the same as Meta's Conversions API?

It's the same idea with other names. Fields and formats differ, so you need one tag for each.

### Does Shopify's TikTok app use the Events API?

It can. Check the data sharing level in the app's settings.

### Will the Events API lower my ad costs?

Nobody can promise that. Better data can help TikTok find buyers, but your offer and your video matter more.

### Can I send past orders?

Only recent ones make sense. TikTok sets limits on how old events can be.

### Do I need a developer?

Not with an app or a ready-made container. For your own shop system, yes.
