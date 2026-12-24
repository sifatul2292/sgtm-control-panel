---
title: "How to Check Server-Side Tracking on Any Website"
description: "Check server-side tracking in five minutes: find the tracking domain, read the requests, test an order and learn what you can't see from the outside."
category: Troubleshooting
art: marks | + Own subdomain = Good sign | + Server purchase = Real proof | - A plugin installed = Proves nothing
keyword: check server-side tracking
published: 2026-12-29
updated: 2026-12-29
summary: "Your agency says it's server-side. Your browser can tell you whether that's true."
related: server-side-tracking-explained, test-shopify-conversion-tracking, gtm-server-side-preview
featured: false
---
# How to Check Server-Side Tracking on Any Website

Your agency sent an invoice: "Server-side tracking, setup, done."

You open your store. It looks exactly the same as before. Of course it does. But how do you know that anything happened?

You don't need to be a developer. You need a browser and five minutes.

**How do you check server-side tracking?** To check server-side tracking, open your store, accept the cookies and look at the network requests in your browser. If events go to a subdomain of your own store instead of directly to Google, a tagging server is probably in use. For real proof, place a test order and look for a purchase with the source "Server" in Meta's Test events.

> **Key takeaways**
> - From outside, you see only the **first half**: browser to server.
> - Requests to **your own subdomain** are a good sign.
> - The second half is visible only in **your ad accounts** or the server's log.
> - A missing sign isn't proof. Some setups send orders **straight from the shop's backend**.
> - The best check is one **test order** that arrives **once**, with the right value.

In this guide, you'll go from a quick look to real proof. We'll also answer *"Can I see whether a competitor uses it?"*

So, why the wait? Let's begin.

## The one-minute check

Use a tool. Our free [tracking checker](/tracking-checker) loads a store's page, opens its published Tag Manager container, and tests whether a server container on its own domain answers. It takes about ten seconds.

Keep in mind what such a tool can't do: it sees the site from outside. The Conversions API runs between servers, so no browser tool can see it directly.

## How do you check server-side tracking in your browser?

1. Open your store in Chrome, in a private window without an ad blocker.
2. Press **F12**, or right-click and choose **Inspect**. Open the **Network** tab.
3. Accept the cookies and reload the page.
4. Type `collect` into the filter.
5. Click a line and look at the address.

| Address of the request | What it means |
|---|---|
| `google-analytics.com/g/collect` | GA4 works directly from the browser |
| `track.yourstore.com/g/collect` | GA4 events go to your own server first |
| `yourstore.com/something/g/collect` | Server or tag gateway on your own domain |
| Nothing | No GA4, consent is missing, or the setup uses other names |

Then do the same with `facebook.com/tr`. If you see it, the Meta Pixel sends from the browser. That's fine. Most good setups use the browser **and** the server.

![What you can see from outside and what you can't. The browser sends events to your own subdomain, which you can see. The server sends them on to Meta, Google and TikTok, which you can only see in your own accounts.](/assets/blog/check-server-side-tracking-halves.svg "Your browser shows the first half. Your ad accounts show the second.")

## Is it a server or just a gateway?

An own subdomain doesn't always mean a full tagging server.

**Google tag gateway** also sends requests through your domain. But it passes them only to Google. It doesn't send anything to Meta or TikTok.

A **tagging server** can send one event to several platforms and change it on the way.

You can't always tell the two apart from outside. Ask your agency one question: *"Which server container ID do we use?"* It starts with `GTM-`, and its type in Tag Manager is **Server**.

> **Recommended article:** [Google tag gateway vs server-side tagging](/blog/google-tag-gateway-vs-server-side-tagging)

## The real proof: one test order

Everything before was a clue. This is the evidence.

1. In Meta's **Events Manager**, open your dataset and then **Test events**.
2. Place an order in your store.
3. Look for **Purchase** in the list.
4. The source should be **Server**, or both **Browser** and **Server**.
5. Check the value, the currency and the event ID.

![Meta Events Manager Test events with a Purchase event that arrived from the server.](/assets/blog/screens/meta-test-events-server.webp "The word Server next to the Purchase is what you paid for.")

In a server container, you can see the same in **Preview**: the incoming event on the left, and the tags that fired on the right.

![Server container preview with the tags that fired for a purchase.](/assets/blog/screens/server-preview-tags-fired.webp "The server received the purchase and sent it on.")

## How do you check each platform?

| Platform | Where to look | Good sign |
|---|---|---|
| **Meta** | Events Manager → your dataset → Purchase | Source shows Server |
| **TikTok** | Events Manager → Test Events | A purchase through the Events API |
| **GA4** | Admin → DebugView | One purchase with an order number |
| **Google Ads** | Goals → Conversions → your action | Recent conversions, no warnings |

GA4 doesn't tell you whether an event came through a server. Compare the number of purchases with your shop instead.

## Is it also a good setup?

"Server-side: yes" doesn't mean "server-side: well done". Look at these five points:

1. **Once only.** One order, one purchase in each platform.
2. **The right value** and currency.
3. **Consent.** Refuse the cookies in a new private window. Marketing events should stop.
4. **Customer details.** Meta shows how well your events match.
5. **Safe cookies.** In Safari, cookies from your server can live longer than cookies from JavaScript, if the server is connected in the right way.

If point 1 fails, stop your new ads until it's repaired. Double purchases teach the platforms the wrong things.

> **Recommended article:** [Meta CAPI deduplication checklist](/blog/meta-capi-deduplication-checklist)

## Can you see whether a competitor uses it?

Partly. Open the competitor's store and look at the network requests, as above. A tracking subdomain is a strong hint.

You can't see whether their purchases arrive, how many orders they have or what data they send. And if you find nothing, they may still use the Conversions API from their shop's backend. That never touches your browser.

It's a nice game for a rainy afternoon. For your own sales, your own test order matters more.

## What should you ask your agency?

Send them this. A good agency answers in ten minutes:

- What's the address of our tracking server, and who hosts it?
- Which platforms get events from the server?
- Can you show me one real order in Meta, with browser and server merged?
- What happens when a visitor refuses cookies?
- Who gets a message when the server stops?
- Do **we** own the containers and accounts?

## How do you set this up with Tagioo?

If you use Tagioo, you don't need developer tools:

1. Click **Run tracking test** in the setup guide. It checks your server container and your GA4 and Meta details.
2. Place a test order.
3. Open **Event Logs** and search for the order.
4. **Conversion Inspector** shows whether the purchase arrived and what it carried.

No server yet? The [Free plan](/pricing) lets you try one, and you can compare before and after with the steps above.

## Sources and further reading

- [Google: Server-side tagging](https://developers.google.com/tag-platform/tag-manager/server-side/intro): how the browser and the server work together
- [Meta for Developers: Verify your setup](https://developers.facebook.com/docs/marketing-api/conversions-api/verifying-setup): checking server events
- [Chrome for Developers: Network panel](https://developer.chrome.com/docs/devtools/network): reading requests in your browser

## Related questions

### Can a browser extension show server-side tracking?

It shows what leaves the browser. Extensions can't see what a server sends to Meta or Google.

### Why do I still see the Meta Pixel in my browser?

Because browser and server work together. Meta recommends both, with a shared event ID.

### What does a request to /g/collect mean?

It's the usual path for GA4 events. The domain in front of it tells you where the event goes first.

### Is a tracking subdomain always server-side?

It's a strong sign, but not proof. A gateway or a simple proxy looks similar from outside.

### How often should I check?

After each change in your theme, checkout or banner, and otherwise once a month with one test order.

### My server events stopped. What now?

See whether the server answers, whether the container is published and whether a token has expired.
