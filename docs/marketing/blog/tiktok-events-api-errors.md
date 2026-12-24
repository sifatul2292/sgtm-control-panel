---
title: "TikTok Events API Not Working? Errors and Fixes"
description: "TikTok Events API not working? Read the code in the reply first. Here's what 40002 and token errors mean, and why events vanish without any visible error."
category: Troubleshooting
art: marks | + Code 0 = accepted | - Code 40002 = something in the event is wrong | - Code 40104 = token is empty
keyword: tiktok events api not working
published: 2027-02-07
updated: 2027-02-07
summary: "Our own TikTok events were rejected for weeks and nothing told us. Here's how we found it, and how you can check yours in ten minutes."
related: tiktok-events-api, gtm-server-side-preview, meta-capi-deduplication-checklist
featured: false
---
# TikTok Events API Not Working? Errors and Fixes

The tag fires. The preview looks fine. Your TikTok events still aren't there.

We know the feeling, because it happened to us. In December 2026 we found that TikTok had been rejecting every server event from our own template. Nothing on the screen told us.

One line in TikTok's reply explained everything. You just have to know where to look.

**Why is the TikTok Events API not working?** When the TikTok Events API isn't working, TikTok usually received your event and refused it. The reason is in the reply: code 0 means accepted, 40002 means a value in the event is wrong, and 40104 means the access token is empty. If there is no reply at all, your event never left your server.

> **Key takeaways**
> - Read the **code in TikTok's reply**. A tag that fired isn't proof that TikTok accepted the event.
> - **Code 0** is the only good answer.
> - **40002** points to a wrong value. The message next to it names the field.
> - A made-up **`partner_name`** gets every event rejected. That was our mistake.
> - Server tags often **stay silent** outside preview mode, so test on purpose.

In this guide, you'll find the reply, understand it and fix the cause. We'll also answer *"Why do my events show in Test Events but not in reports?"*

So, why the wait? Let's begin.

## TikTok Events API not working: where do you find the reply?

If you use a server container in Google Tag Manager:

1. Open the server container and click **Preview**.
2. Do something in your store, such as adding a product to the cart.
3. Click the event on the left, then click your TikTok tag.
4. Open the outgoing request to TikTok and read the **response body**.

![Server container preview listing the tags that fired for one event, with their status.](/assets/blog/screens/server-preview-tags-fired.webp "Click the TikTok tag here. The reply is inside the outgoing request.")

A healthy reply looks like this:

```
{"code": 0, "message": "OK"}
```

A rejected one looks like this:

```
{"code": 40002, "message": "... Invalid value for partner_name ..."}
```

If you use an app or plugin, look for a log page. No log? Ask its support team for the reply to one event. A good tool can show it.

![Four checks from left to right. Did the event reach your server? Did the TikTok tag fire? Did TikTok reply with code 0? Does it show in Test Events? The first check that fails is where the problem is.](/assets/blog/tiktok-events-api-errors-order.svg "Check from left to right and stop at the first failure.")

## What do TikTok Events API error codes mean?

| Code | What it means | What to do |
|---|---|---|
| **0** | Accepted | Nothing. If reports look empty, see the section below |
| **40002** | A value in the event is missing or wrong | Read the message. It names the field |
| **40104** | The access token is empty | Paste the token again, then publish |
| **Other 401xx codes** | Often a token or request-limit problem | Read the message, then create a new token if needed |
| **40001** | Usually a permission problem | Check that the token belongs to this Pixel's account |

We've seen 0, 40002 and 40104 ourselves on live requests. For the last two rows, trust the message in your reply more than any list on the internet, including this one.

## How do you fix error 40002?

Work through these in order:

1. **Read the full message.** It normally names the field.
2. **Check `partner_name`.** Remove it unless TikTok gave you a registered name. This rejected every event for us.
3. **Check the value and currency.** The value must be a number, like `49.00`, not `$49.00`. The currency is a three-letter code.
4. **Check the event name.** Use TikTok's own names, spelled the same way in the Pixel and on the server.
5. **Send one event again** and look for code 0.

### What happened to us

Our template sent a friendly `partner_name`, so TikTok would know the events came from Tagioo. TikTok only accepts names it has registered. It answered with HTTP 400 and code 40002, and dropped the **whole** event, not only that field.

Why didn't we see it sooner? Two reasons:

- Our error messages only appeared in **preview mode**.
- The browser Pixel kept working, so TikTok's reports weren't empty.

We removed the field, published again, and the next event came back with code 0.

The lesson is simple. A working Pixel can hide a broken Events API for months.

## How do you fix token errors?

- **The token is empty.** Someone published before filling in the tag, or an import cleared the field.
- **The token has spaces.** Copy it again, without the space at the end.
- **The token belongs to another Pixel.** Create a new one from the settings of the Pixel you use.
- **You fixed it but didn't publish.** Preview uses your latest changes. Your live site uses the published version.

We also saw 40104 after importing a container file twice. A variable had been linked to the TikTok template by mistake, so TikTok got extra requests with no token. If your correct tag returns 0 and you still see 40104, look for a **second sender** in your variables and tags.

## Why do events show in the preview but not on TikTok?

You're looking at three different things:

| Place | What it proves |
|---|---|
| **GTM preview** | Your server sent the event |
| **TikTok Test Events** | TikTok received it with your test code |
| **TikTok reports** | TikTok matched it to an ad and counted it |

> **Recommended article:** [GTM server-side preview: how to debug it](/blog/gtm-server-side-preview)

An event can pass the first two and still not show in campaign reports. The buyer may not have clicked a TikTok ad at all. That's normal.

![TikTok Test Events screen showing a purchase received from the server.](/assets/blog/screens/tiktok-test-events-purchase.webp "Test Events is the best proof that TikTok received your purchase.")

Remember the **test event code**. Without it, a server event is still sent, but it doesn't appear on the test screen. Remove the code when you've finished.

Analytics Mania shows the complete setup and test here:

@[youtube](as3ttwsVJG0 "Tracking conversions with TikTok Events API and GTM (Analytics Mania)" 2025-11-04)

## Why are your TikTok purchases doubled?

The Pixel and your server both send the purchase, and the event IDs don't match. Use your order number as the `event_id` on both sides, with the same event name.

> **Recommended article:** [TikTok Events API setup guide](/blog/tiktok-events-api)

## How do you stop this from happening again?

Put ten minutes in your calendar once a month:

1. Place a test order with the test event code on.
2. Read TikTok's reply. You want **code 0**.
3. Compare last week's store orders with the server purchases TikTok received.
4. Do it again after every theme change, new plugin or container import.

## How do you set this up with Tagioo?

Tagioo creates the TikTok server tag for you, and it checks for code 0 instead of trusting that the request was sent. The browser and the server share one event ID.

**Already a Tagioo customer?** If you imported your TikTok template before December 19, 2026, it may still contain the old `partner_name` line. Generate a new server file in the setup guide, import it, and publish. Then test one event.

New here? Start with the [WooCommerce plugin](/woocommerce) or the [Shopify app](/shopify). You can test your TikTok setup on the [Free plan](/pricing).

## Sources and further reading

- [TikTok: Get started with Events API](https://ads.tiktok.com/resources/help/article/getting-started-events-api): tokens and setup options
- [Google: Preview and debug server containers](https://developers.google.com/tag-platform/tag-manager/server-side/debug): reading requests and replies
- [SleekFlow: TikTok error codes](https://help.sleekflow.io/en_US/tiktok-business-messaging/troubleshooting-your-tiktok-business-messaging-channels): a third-party list for TikTok's messaging API, with similar codes

## Related questions

### What does TikTok error 40002 mean?

TikTok found a wrong or missing value in your request. The message next to the code usually names the field. Fix that field and send the event again.

### Does a 40002 error drop the whole event?

It did for us. TikTok refused the complete event because of one bad field, so nothing was counted.

### Do I need partner_name?

No, not for your own store. Leave it out unless TikTok has registered a partner name for your company.

### Why does my TikTok tag say it succeeded?

Some templates report success as soon as the request is sent. Open the reply and look for code 0 before you trust it.

### Will TikTok add the rejected events later?

No. An event that was refused isn't stored. Fix the cause and watch new events from that moment on.
