---
title: "Server-Side Tracking and Consent Mode: Setup Guide"
description: "How server-side tracking and Consent Mode work together, why Meta and TikTok tags need their own rule, and how to test that a visitor's No is really respected."
category: Privacy
art: flow | Banner = visitor says No | Web container = passes it on | Server = tags obey
keyword: server-side tracking and consent mode
published: 2027-01-07
updated: 2027-01-07
summary: "Google's server tags read the visitor's choice by themselves. Your Meta and TikTok tags may not. Here's how to close that gap and test it."
related: server-side-tracking-explained, gtm-server-side-preview, first-party-tracking
featured: false
---
# Server-Side Tracking and Consent Mode: Setup Guide

Your cookie banner works. A visitor clicks Reject, and the browser goes quiet.

But what about your server? Does it know the visitor said no? Or is it still happily sending events to Meta?

Many stores never check this. Let's check it together.

**How do server-side tracking and Consent Mode work together?** Your cookie banner tells the web container what the visitor chose. The Google tag then adds that choice to every request it sends to your server container. Google's server tags read it and adjust by themselves. Tags for other platforms, such as Meta and TikTok, need their own rule to stop when marketing consent is denied.

> **Key takeaways**
> - You set up Consent Mode in the **web container**. The choice travels to the server with each request.
> - **Google's server tags** react to it on their own.
> - **Meta and TikTok server tags** often need a rule from you.
> - **Backend orders** don't pass through the banner, so you must save the choice with the order.
> - Test the **No**, not just the Yes.

In this guide, you'll set it up and prove that it works. We'll also answer *"Does server-side tracking need consent?"*

This is practical setup help, not legal advice. Check your local rules with someone qualified.

So, why the wait? Let's begin.

## Does server-side tracking need consent?

If you needed permission before, you still need it.

Moving a tag from the browser to a server changes **where** the work happens. It doesn't change what the visitor agreed to. Anyone who sells server-side tracking as a way around the banner is selling you a problem.

## How do server-side tracking and Consent Mode share the choice?

![Flow diagram. The visitor rejects marketing in the cookie banner. The Google tag in the web container adds the choice to its request. In the server container, Google tags adjust automatically, while the Meta and TikTok tags are stopped by a rule that checks for denied consent.](/assets/blog/server-side-tracking-consent-mode-flow.svg "The choice arrives with every event. Your job is to make sure every tag reads it.")

[Google's guide](https://developers.google.com/tag-platform/tag-manager/server-side/consent-mode) explains it in three steps:

1. The banner sends the choice to the Google tag.
2. The Google tag adds consent parameters to the request.
3. Google's product tags on the server adjust what they send.

So you only set up Consent Mode in the web container. There's no second banner on the server.

Leon Korteweg shows the full route in this video:

@[youtube](ybzvN1BpMfc "Consent Mode with Server-side Google Tag Manager (Leon Korteweg)" 2024-10-31)

## What does each server tag do when consent is denied?

| Server tag | When the visitor says no | What you do |
|---|---|---|
| **GA4** | Sets no Analytics cookies. With advanced mode, it can send a limited, cookieless event | Nothing extra |
| **Google Ads conversion** | Reads and writes no ads cookies. Enhanced conversions need consent | Add the Conversion Linker |
| **Google Ads remarketing** | Sends nothing | Nothing extra |
| **Meta Conversions API** | Depends on the template | Add a rule, then test |
| **TikTok Events API** | Depends on the template | Add a rule, then test |

The Google rows follow Google's own guide. The last two are where stores get caught.

## How do you set it up step by step?

### Step 1: Fix the web container first

Your banner must set a **default** choice before any tag runs, then update it when the visitor clicks. Most well-known consent tools have a Google-ready template for this.

If the default comes too late, the first page view goes out with no choice attached.

### Step 2: Check that the choice arrives

Open the server preview. Click an event and look for `x-ga-gcs` in the event data. It's a short code:

| Code | Ads consent | Analytics consent |
|---|---|---|
| `G111` | Yes | Yes |
| `G101` | No | Yes |
| `G110` | Yes | No |
| `G100` | No | No |

The third character is ads. The fourth is analytics. If the field is missing, your web container isn't passing the choice.

### Step 3: Stop the Meta and TikTok tags

Create a blocking trigger in the server container:

1. Make a variable that reads `x-ga-gcs` from the event data.
2. Create a trigger for all events where that variable matches `G10`. This covers `G100` and `G101`.
3. Add it as an **exception** on your Meta and TikTok tags.

Some templates have a built-in consent setting. Use it if yours does, and still test it.

### Step 4: Save the choice with the order

This is the step nearly every guide skips.

Some setups also send the purchase from the store's backend. That message comes from your store, not from the visitor's browser. It never saw the banner.

So save the visitor's choice with the order at checkout, and send it along. If the answer was no, the server must skip the marketing platforms.

### Step 5: Test the No

1. Open a private window and **reject** everything.
2. Visit a product, add it to the cart, and place a test order.
3. In the server preview, confirm that the Meta and TikTok tags are listed under **Tags Not Fired**.
4. Open Meta's Test events. Your order shouldn't be there.
5. Repeat the test and **accept**. Now it should appear.

![Server container preview showing which tags fired for an event.](/assets/blog/screens/server-preview-tags-fired.webp "After a Reject, your Meta and TikTok tags must not be in this list.")

> **Recommended article:** [GTM server-side preview: how to debug it](/blog/gtm-server-side-preview)

## Should you use basic or advanced Consent Mode?

**Basic** keeps Google's tags off until the visitor agrees. Nothing is sent before that.

**Advanced** loads the tags right away. If the visitor says no, Google receives cookieless signals and uses them to estimate missing conversions.

Both work with server containers. Advanced gives Google more to work with. Basic is easier to explain to a visitor. Choose with your legal adviser, not with a tracking blog.

## What will you lose?

Some data, and that's correct. If a visitor refuses marketing, you shouldn't see that sale in Meta.

So your ad platforms will show fewer sales than your store. Before you call that a tracking bug, check how many visitors reject. Your consent tool can tell you.

> **Recommended article:** [Why your conversion numbers don't match](/blog/conversion-tracking-discrepancies)

## How do you set this up with Tagioo?

On WooCommerce, the [Tagioo plugin](/woocommerce) has a **Cookie consent** setting. It's off by default, so turn it on if your visitors need to be asked. You can use Tagioo's own banner or connect one you already have, such as CookieYes, Complianz, Cookiebot or OneTrust.

With consent on, the choice is saved and sent with the backend order. When a visitor declines, nothing goes to Meta or TikTok. GA4 still records the event. If your rules require more, set **GTM loading** to wait for consent.

On Shopify, the [app](/shopify) follows Shopify's own customer privacy settings.

## Sources and further reading

- [Google: Consent mode with server-side Tag Manager](https://developers.google.com/tag-platform/tag-manager/server-side/consent-mode): how each Google tag behaves
- [Google: Consent mode overview](https://developers.google.com/tag-platform/security/concepts/consent-mode): basic and advanced
- [Google Ads Help: Consent mode for EEA traffic](https://support.google.com/google-ads/answer/13695607): what Google asks from advertisers

## Related questions

### Do I need a separate banner for my server?

No. One banner on your website is enough. Its answer must reach the server container and every tag inside it.

### Does Consent Mode block the Meta tag?

Not by itself. Consent Mode was made for Google's tags. Your Meta tag needs its own consent check or a blocking trigger.

### What does G100 mean?

It means the visitor denied both ads and analytics storage. `G111` means both were allowed.

### Can I send hashed data without consent?

Hashing hides the text, but the data still relates to a person. Don't treat a hash as permission. Ask your legal adviser about your case.

### Is server-side tracking GDPR compliant?

It can be, but the tool alone doesn't make you compliant. You still need a legal basis, a clear privacy policy and the right contracts with your vendors.
