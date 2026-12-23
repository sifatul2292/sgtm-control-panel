---
title: "How to Get a Meta Conversions API Access Token (2026, With Screenshots)"
seoTitle: "How to Get a Meta Conversions API Access Token (2026)"
description: "Get your Meta Conversions API access token in Events Manager, step by step with screenshots. Includes fixes for a missing button and errors after pasting it."
category: Meta
art: steps | Open your dataset | Settings, then Conversions API | Generate access token
keyword: conversions api access token
published: 2026-12-25
updated: 2026-12-25
summary: "Where the token button hides in Events Manager, why you may not see it, and how to test the token once it's in place."
related: meta-conversions-api, event-match-quality, meta-capi-deduplication-checklist
featured: false
---
# How to Get a Meta Conversions API Access Token (2026, With Screenshots)

Your tracking tool asks for a Conversions API access token. You open Events Manager, and there are five tabs, twenty settings and no token in sight.

Maybe a guide tells you to click a button that isn't on your screen.

Or you did get a token, pasted it, and Meta still shows nothing. What now?

**How do you get a Conversions API access token?** Open Meta Events Manager, choose your dataset, and go to Settings. In the Conversions API section, click Generate access token under direct integration. Copy the token right away and paste it into your server-side tracking tool. You don't need App Review for this.

It takes about two minutes when you have the right access. Most of the trouble comes from not having it.

> **Key takeaways**
> - The token lives in **Events Manager → your dataset → Settings → Conversions API**.
> - No button? Meta hides it from people **without developer privileges** for the business.
> - Treat the token **like a password**. It belongs on your server, never in your website code.
> - A saved token proves nothing. **Send a test event** and look for it in Test events.
> - If the token was ever visible in a video, a chat or a screenshot, **make a new one**.

In this guide, you'll get your token with real screenshots, fix the missing button, and check that the token works. We'll also answer questions like *"Does the token expire?"* and *"Is the Conversions API free?"*

So, why the wait? Let's begin.

## What is a Conversions API access token?

It's a long secret code that lets your server send events to your Meta dataset. A dataset is what Meta used to call a pixel.

You always need two things together:

| What | Where it's used | Is it secret? |
|---|---|---|
| **Dataset ID** (Pixel ID) | In the browser and on your server | No. Anyone can see it in your page code |
| **Access token** | Only on your server | **Yes.** Treat it like a password |

The ID says where the event goes. The token proves you're allowed to send it.

New to the topic? Our [Meta Conversions API guide](/blog/meta-conversions-api) explains the whole thing from the start.

## How do you get a Conversions API access token step by step?

![Diagram of two routes. Route 1: open your dataset in Events Manager, go to Settings and the Conversions API section, click Generate access token, and paste it into your server. Route 2: in Business settings, assign the dataset to a system user, generate a token there, and use it on your server.](/assets/blog/conversions-api-access-token-routes.svg "Route 1 is right for most stores. Route 2 suits agencies and developers who already have a Meta app.")

Meta recommends the Events Manager route, and so do we.

1. **Open Events Manager.** Go to [Meta Events Manager](https://business.facebook.com/events_manager) and pick the right business at the top.
2. **Choose your dataset.** Check the ID against the one on your website. Many businesses have an old dataset nobody uses.
3. **Open Settings.** It's the last tab in the row.
4. **Go to the Conversions API section.** Scroll to **Set up direct integration**.
5. **Click Generate access token.** Copy it straight away, because Meta may not show it again.
6. **Paste it into your tracking tool.** Then save.

![Meta Events Manager settings page with Conversions API selected in the left menu. The direct integration section shows two options, with or without the Dataset Quality API, and a cursor on the Generate access token button.](/assets/blog/screens/meta-generate-access-token.webp "The button sits under Set up direct integration. Screenshot from our own test store, December 2026.")

You'll see two choices above the button. **Set up with Dataset Quality API** is the one Meta marks as recommended. It lets a tool also read quality numbers, such as your match score. Either choice can send events.

## Why can't you see the Generate access token button?

This is the most common problem, and it's rarely a bug.

| What you see | Likely reason | What to do |
|---|---|---|
| No button at all | You don't have developer privileges for the business | Ask a business admin to give you access, or to generate the token for you |
| No Conversions API section | You opened Ads Manager, or a dataset you can only view | Open Events Manager and check your access to that dataset |
| The dataset isn't in the list | Wrong business selected at the top | Switch business, then look again |
| The page keeps loading | A browser extension or a stuck session | Try a private window without extensions |

[Meta's own guide](https://developers.facebook.com/documentation/ads-commerce/conversions-api/get-started) says it plainly: the link is only visible to people with developer privileges, and it's hidden from everyone else.

Working with a client? Ask them to generate the token on a call while you watch the steps, not the token.

## When should you use a system user token instead?

A system user is a "robot" account inside your business. It isn't tied to a person.

Use this route if you already have a Meta app, or if you manage many datasets as an agency:

1. **Open Business settings** and go to System users.
2. **Assign your dataset** to the system user.
3. **Select the system user and click Generate token.**

Meta says neither route needs App Review. If you run one store, stay with Events Manager. Meta creates the app and system user for you in the background.

## How do you check that your token works?

Saving a token only means the box isn't empty. To know it works, send an event.

1. **Open Test events** in Events Manager and copy your test event code.
2. **Paste the code** in your tracking tool's test field.
3. **Visit your store**, open a product and place a test order.
4. **Go back to Test events.** Look for Purchase with **Server** in the Received from column.

![Meta Test events tab listing Purchase, PageView, Add payment info, Initiate checkout and View content. Every row says Processed and shows Server in the Received from column.](/assets/blog/screens/meta-test-events-server.webp "This is what a working token looks like: events marked Processed and received from Server.")

5. **Remove the test code** before you go live, so real orders are counted as normal events.

Here's a short video from Meta on getting started:

@[youtube](sGLWd28YUjk "Get started with the Meta Conversions API to optimize your ad performance (Meta for Business)" 2026-02-03)

### What if nothing arrives?

- **Check the pair.** The token must belong to the same dataset ID. Mixing two datasets is the classic mistake.
- **Look for a cut-off token.** Tokens are long. A missing last character breaks it.
- **Look for extra spaces** at the start or end.
- **Read Meta's reply.** In a GTM server container, open Preview, click the Meta tag, and read the response. It usually names the problem.
- **Publish your container.** A token saved in an unpublished version does nothing on the live site.

> **Recommended article:** [GTM server-side preview: how to debug it](/blog/gtm-server-side-preview)

## How do you keep the token safe?

Anyone with your token can send fake events to your dataset. Fake purchases then teach Meta's ads the wrong lesson.

- **Never put it in page code,** a theme file or a web container. Those are public.
- **Never send it in a group chat.** Use a password manager.
- **Blur it in screen recordings.** It's easy to forget when you're showing someone your setup.
- **Make a new one if it leaked.** Generate a fresh token, switch your tool to it, test it, then remove the old one's access.

## How do you set this up with Tagioo?

Tagioo gives you a hosted server container on your own subdomain, so the token stays on the server side.

![Tagioo setup guide form called Add Details, with fields for GA4 Measurement ID, GA4 API secret, Meta dataset or Pixel ID, Meta CAPI access token, Meta test event code and Google Ads conversion labels.](/assets/blog/screens/tagioo-setup-guide-details.webp "The dataset ID and the token go in side by side in the Tagioo setup guide.")

1. **Open the Setup guide** in your Tagioo dashboard and choose Meta as a destination.
2. **Paste your dataset ID and token.** Add the test event code too.
3. **Download the server file** and import it into your GTM server container.
4. **Publish, then click Run tracking test.** It checks that your Meta credentials work.

On Shopify, you can start from the [Tagioo app](/shopify). On WordPress, use the [WooCommerce plugin](/woocommerce). The [Free plan](/pricing) is enough to test with.

## Sources and further reading

- [Meta: Get started with the Conversions API](https://developers.facebook.com/documentation/ads-commerce/conversions-api/get-started): both token routes and who can see the button
- [Meta: Verifying your setup](https://developers.facebook.com/documentation/ads-commerce/conversions-api/verifying-setup): how to confirm events arrive
- [Meta: Conversions API best practices](https://developers.facebook.com/documentation/ads-commerce/conversions-api/best-practices): testing, deduplication and match quality

## Related questions

### Does a Conversions API access token expire?

Tokens made in Events Manager are meant for long-running server use, so you don't refresh them daily. They can still stop working, for example if someone removes the app or system user behind them. If server events suddenly drop to zero, check the token first.

### Is the Conversions API free?

Meta doesn't charge you to send events. You may pay for the server or tool that sends them. See [what server-side tagging costs](/blog/server-side-tagging-cost).

### Can I use one token for two pixels?

Make sure the token has access to both datasets before you try. For most stores, one token per dataset is simpler, and it makes problems easier to find.

### Do I still need the Meta Pixel?

Meta recommends running the Conversions API alongside the Pixel. Both events must share the same event name and event ID, so Meta counts one purchase. Here's our [deduplication checklist](/blog/meta-capi-deduplication-checklist).

### Is the access token the same as the Pixel ID?

No. The Pixel ID is a public number. The token is a long secret code. You need both.
