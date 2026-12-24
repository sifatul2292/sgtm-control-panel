---
title: "Shopify's Facebook App vs Server-Side CAPI: Is the Free One Enough?"
seoTitle: "Shopify Facebook App vs Server-Side CAPI (2027)"
description: "Shopify Facebook app or a paid Conversions API tool? Compare what each one sends, when the free app is enough, and how to decide with your own order numbers."
category: Meta
art: pair | Shopify app = $0 | CAPI tool = $20 and up | Try the free one first
keyword: shopify facebook app conversions api
published: 2027-01-11
updated: 2027-01-11
summary: "Before you pay for tracking, find out if the free app already does the job."
related: shopify-facebook-data-sharing, meta-purchases-not-matching-shopify, shopify-server-side-tracking
featured: false
---
# Shopify's Facebook App vs Server-Side CAPI: Is the Free One Enough?

Every tracking company tells you that the free Shopify app isn't enough. We sell a tracking tool, so we have a reason to say the same.

But for a lot of shops, it isn't true.

So here's a test you can do today. It costs nothing, and it may save you $30 a month.

**Is the Shopify Facebook app enough for the Conversions API?** The Shopify Facebook app is enough if Meta is your only ad platform and its purchases are close to the orders your ads brought. It can send events from the browser and from Shopify's server for free. A separate server-side tool makes sense when you use several platforms, want to see each event, or keep losing purchases.

*Disclosure: Tagioo publishes this article and sells a server-side tracking tool.*

> **Key takeaways**
> - The free app **already uses the Conversions API** in most new installs.
> - Older shops may still be on **browser only**. Check this first.
> - The free app is only for **Meta**. Google, TikTok and GA4 need their own setup.
> - Its weak point is that you **can't look inside**.
> - Never let the app and another tool both send **purchases** with different IDs.

In this guide, you'll test your own shop in three steps. We'll also answer *"Is a paid tool better for my ROAS?"*

So, why the wait? Let's begin.

## What does each one send?

![Two ways from Shopify to Meta Both can use the browser and a server. Shopify's Facebook & Instagram app: Your shop (customer events), then Shopify's server (runs by itself), then Meta (Pixel and Conversions API). A server-side tracking tool: Your shop (customer events and orders), then Tracking server (you can look inside), then Meta, Google, TikTok, GA4 (one setup for all).](/assets/blog/shopify-native-facebook-app-vs-server-side-capi-send.svg "The free app is a direct line. A tool is a switchboard.")

**The free app** connects your shop with your Meta dataset. Since November 11, 2026, new connections turn on the Pixel and the Conversions API together. There's nothing to choose any more. We explain the details in [Shopify Facebook data sharing](/blog/shopify-facebook-data-sharing).

**A server-side tool** collects the events and the orders, and sends them to several platforms. You can see and change what's sent.

## Shopify Facebook app vs server-side CAPI: side by side

| | Shopify's app | Server-side tool |
|---|---|---|
| **Price** | $0 | Often $20 to $225 a month |
| **Meta Pixel** | Yes | Yes |
| **Conversions API** | Yes, except for shops on an old browser-only setting | Yes |
| **Google Ads, TikTok, GA4** | No | Yes, depending on the tool |
| **See each event** | No | Often, in a log |
| **Choose which details are sent** | No | Often |
| **Catalog and Facebook Shop** | Yes | No, keep the app for this |
| **Setup** | A few clicks | 10 minutes to several hours |
| **Someone to ask** | Shopify's help pages and support | The provider |

Look at the catalog line. Even with a paid tool, you normally **keep** the free app for your products.

## Test 1: Does the Shopify Facebook app use the Conversions API in your shop?

1. Open **Meta Events Manager** and choose your dataset.
2. Click on the **Purchase** event.
3. Look at how the events arrive: browser, server or both.

**Browser and server?** Good, go to test 2.

**Only browser?** Your shop is probably on an old setting. Shopify says that shops with the old "Standard" level keep it, so there are no server events. You can reinstall the channel, or use another tool for purchases. Both have side effects, so [read this first](/blog/shopify-facebook-data-sharing).

## Test 2: How many purchases arrive?

In Events Manager, not in Ads Manager. This is important.

**Events Manager** shows what Meta received. **Ads Manager** shows what Meta connected with an ad. The second number is always smaller, and that's normal.

1. Choose the last 14 days, without today and yesterday.
2. Write down the number of purchases in Events Manager.
3. Write down your online orders in Shopify for the same days. Leave out point of sale, drafts and test orders.
4. Divide the first number by the second.

| Result | What it means |
|---|---|
| About 90 to 100% | Very good. Keep the free app |
| 70 to 90% | Look for a reason: consent, blockers, one payment method |
| Under 70% | Something is wrong. Find it before you buy anything |
| Over 100% | Duplicates. A second sender is active |

*These limits are our rule of thumb, not an official number from Meta. With a strict consent banner, a lower share is normal and right.*

## Test 3: Do you use more than Meta?

Count your platforms: Meta, Google Ads, TikTok, GA4, Pinterest.

- **One:** the free app is fine.
- **Two:** Shopify has a free app for Google, too. Try this first.
- **Three or more:** now you have three apps, three settings and three places to search when something is missing. This is where one tool starts to pay off.

## So, is the free app enough for you?

![Free app or paid tool? Use your results from the three tests. 1. Does Meta get more purchases than you have orders? If yes: Fix duplicates first, A new tool would add one more copy. 2. Is Meta your only platform, with about 90% or more? If yes: Keep the free app, Spend the money on ads. 3. Do you use three or more platforms? If yes: Try a server-side tool, One setup for all of them. 4. Are purchases missing, and you can't see why? If yes: Try a server-side tool, You need a log to find it.](/assets/blog/shopify-native-facebook-app-vs-server-side-capi-enough.svg "Two of the four answers cost you nothing.")

## Is a paid tool better for your ROAS?

Maybe. Nobody can promise it.

A tool can bring back purchases that Meta didn't see. Then your ROAS in Ads Manager looks better, although you didn't sell more. That's the first effect, and it's only on paper.

The second effect is slower: with more real buyers to learn from, Meta may find better customers. How big it is depends on how much was missing. If you had 95% before, don't expect a miracle.

So be careful with anyone who promises you 30% more ROAS. Including us.

> **Recommended article:** [Why Meta purchases don't match your Shopify orders](/blog/meta-purchases-not-matching-shopify)

## How do you use both without double purchases?

Keep the app for your catalog, and let one of the two own the purchase.

The app and your tool usually create **different event IDs** for the same order. Meta then sees two sales. So:

1. Decide who sends the purchase.
2. Turn it off in the other one. For the Shopify app, this can mean disconnecting the Pixel in its settings.
3. Place a test order and look for **one** purchase in Events Manager.
4. Check your catalog and your Shop the next day.

## How do you set this up with Tagioo?

If your tests say "free app", stay there. We mean it.

If they say "tool", you can try Tagioo next to it:

1. Install the [Tagioo app](https://apps.shopify.com/tagioo-tracking) and create a free account.
2. Add the DNS record and import the container files.
3. Turn off the purchase in the Facebook & Instagram app.
4. Place a test order and search for it in **Event Logs**.

You get Meta, GA4, TikTok and Google Ads in one place. On paid plans, from $30 a month, a paid online order is also sent from Shopify's data. Here are [the plans](/pricing), and here are other tools: [the best ones for Shopify](/blog/best-server-side-tracking-tools-shopify) and [Tagioo vs Stape vs Elevar](/blog/tagioo-vs-stape-vs-elevar).

## Sources and further reading

- [Shopify: Data sharing with Meta](https://help.shopify.com/en/manual/promoting-marketing/analyze-marketing/meta-data-sharing): what the app sends today
- [Facebook & Instagram on the Shopify App Store](https://apps.shopify.com/facebook)
- [Meta: Conversions API](https://developers.facebook.com/docs/marketing-api/conversions-api): how server events work
- [Meta: Deduplicate events](https://developers.facebook.com/docs/marketing-api/conversions-api/deduplicate-pixel-and-server-events/)

## Related questions

### Is the Facebook & Instagram app for Shopify free?

Yes. You only pay for your ads.

### Does the Shopify app use the Conversions API?

Yes, for new connections and for shops that had Enhanced or Maximum before. Shops on the old Standard level send browser events only.

### Can I see what the app sends to Meta?

Only in part. Events Manager shows the events that arrive, but there's no log in the app for each order.

### Do I need a developer for a server-side tool?

It depends on the tool. Some need a few clicks, others need someone who knows Google Tag Manager.

### Should I remove the app when I use another tool?

Not if you use your catalog or a Facebook Shop. Only move the purchase to one sender.

### How long should I test before I decide?

Fourteen days. Less than that, and one good or bad weekend changes your result.
