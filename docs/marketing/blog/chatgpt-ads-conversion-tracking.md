---
title: "ChatGPT Ads Conversion Tracking: Pixel, Conversions API, GA4"
seoTitle: "ChatGPT Ads Conversion Tracking Explained"
description: "ChatGPT ads conversion tracking works with a pixel, a Conversions API and a click ID called oppref. See how to set it up and check it, with OpenAI's own docs."
category: Getting started
art: flow | ChatGPT ad = Click with oppref | *Your store = Pixel and server | Ads Manager = Conversions
keyword: chatgpt ads conversion tracking
published: 2027-02-25
updated: 2027-02-25
summary: "A new ad platform, a new pixel, a new click ID. The good news: you know this game already."
related: server-side-tracking-explained, utm-parameters-ecommerce, meta-pixel-vs-conversions-api
featured: false
---
# ChatGPT Ads Conversion Tracking: Pixel, Conversions API, GA4

You start your first ad in ChatGPT. Clicks arrive. Someone buys.

Now your boss asks: "Did the ad sell that?" You open GA4 and see one new line: `chatgpt.com / referral`. It mixes free recommendations with paid clicks.

You need real conversion tracking. If you've ever set up Meta, this will feel familiar.

**How does ChatGPT ads conversion tracking work?** ChatGPT ads conversion tracking uses OpenAI's Measurement Pixel in the browser and its Conversions API on your server. Both send events such as `order_created` to your ads account. A click ID called `oppref` in the landing page address connects the order with the ad. Send the same event ID from both sides, so an order counts once.

> **Key takeaways**
> - There is a **pixel** and a **Conversions API**. You can use both.
> - The click ID is called **`oppref`**. Don't let your site remove it.
> - A purchase is called **`order_created`**.
> - Amounts are in the **smallest unit**: $25.99 is `2599`.
> - Add **UTM parameters** as well, so GA4 can tell paid from free visits.

In this guide, you'll see what to install and how to check it. We'll also answer *"Which purchases does ChatGPT count for itself?"*

So, why the wait? Let's begin.

*This platform is young and changes often. We checked everything here against OpenAI's documentation in December 2026. Look at the linked pages before you build.*

## What do you need for ChatGPT ads conversion tracking?

1. An ads account with access to OpenAI's **Ads Manager**
2. A **Pixel ID**, which you create in the conversions tab
3. An **API key** for the Conversions API, from the same tab, if you want server events
4. A purchase event on your store with order number, amount and currency

![A visitor clicks an ad in ChatGPT and lands on your store with an oppref click ID in the address. The pixel saves it in a cookie. When the visitor buys, the pixel and your server both send order_created with the same ID. Ads Manager counts one conversion.](/assets/blog/chatgpt-ads-conversion-tracking-flow.svg "The names are new. The idea is the same as with Meta.")

## How do you install the pixel?

You add OpenAI's snippet to the `<head>` of every page. Copy the current version from [OpenAI's pixel page](https://developers.openai.com/ads/measurement-pixel), because the code may change.

Then you send an event when something happens. On your thank-you page:

```js
oaiq('measure', 'order_created', {
  type: 'contents',
  amount: 2599,
  currency: 'USD'
}, { event_id: '1042' });
```

Replace the numbers with the values of the real order. Two traps are worth knowing:

**The amount.** Meta wants `25.99`. OpenAI wants `2599`, because it counts in cents. If you copy your Meta code, a $25.99 order becomes 26 cents.

**Too many conversions.** The pixel must run the purchase event only on the real thank-you page, not on every page that looks like it.

## Which events can you send?

| What happens | OpenAI | Meta | GA4 |
|---|---|---|---|
| A page opens | `page_viewed` | PageView | `page_view` |
| Product viewed | `contents_viewed` | ViewContent | `view_item` |
| Added to cart | `items_added` | AddToCart | `add_to_cart` |
| Checkout started | `checkout_started` | InitiateCheckout | `begin_checkout` |
| Order placed | `order_created` | Purchase | `purchase` |
| Lead | `lead_created` | Lead | `generate_lead` |
| Trial started | `trial_started` | StartTrial | (custom) |

You don't need all of them. Start with the order.

## What is oppref, and why does it matter?

When someone clicks your ad, OpenAI adds `oppref` to your page's address. It's the same idea as `gclid` for Google and `fbclid` for Meta.

The pixel reads it and keeps it in a first-party cookie named `__oppref` for **30 days**. A second cookie, `__obref`, recognizes the browser and lasts longer.

What can go wrong:

- A **redirect** removes everything after the `?` in the address.
- The visitor **refuses** cookies.
- The pixel loads **after** the visitor has moved on.

Test it: open your site with `?oppref=test123` at the end. Is it still there after the page has loaded, and is there an `__oppref` cookie?

> **Recommended article:** [Missing GCLID: where click IDs get lost](/blog/missing-gclid)

## Do you need the Conversions API too?

The pixel is enough for a start. The [Conversions API](https://developers.openai.com/ads/conversions-api) helps when browsers block the pixel, or when orders are confirmed later on your server.

It's the same split as [Pixel and Conversions API at Meta](/blog/meta-pixel-vs-conversions-api).

Four rules from the documentation:

1. **Same ID on both sides.** OpenAI removes duplicates with the Pixel ID, the event name and the event ID. Use your order number.
2. **Bring the click ID yourself.** The pixel picks up `oppref` automatically. The API doesn't.
3. **Be on time.** Events must be from the last 7 days.
4. **One bad event stops the batch.** If one event in a request is wrong, the whole request fails.

There's also a test mode: `validate_only` checks your event without saving it. Use it before your first real order.

Customer details, such as email and phone, are hashed first. For the phone number, OpenAI removes the plus sign. So `+1 (415) 555-2671` becomes `14155552671`.

> **Recommended article:** [Phone number format for ad platforms](/blog/phone-number-format-enhanced-conversions)

## Which purchases does ChatGPT count?

According to OpenAI, the **Conversions** column counts purchases after a **click**, within the click window of your campaign.

Purchases after only **seeing** an ad are shown separately, with a fixed window of one day, if your account has that report. They aren't part of the Conversions number, your CPA or the bidding.

That's stricter than Meta's default. Keep it in mind when you put the two next to each other.

## How do you see ChatGPT ads in GA4?

GA4 doesn't know `oppref`. Help it with UTM parameters in your ad's link:

```
https://yourstore.com/shoes?utm_source=chatgpt&utm_medium=cpc&utm_campaign=spring_shoes
```

Now you have two clean lines:

- `chatgpt / cpc`: your paid ads
- `chatgpt.com / referral`: people who followed a normal link in an answer

Don't use `referral` as the medium for your ads, or they fall back into one pot.

> **Recommended article:** [UTM parameters for ecommerce](/blog/utm-parameters-ecommerce)

## What about consent?

By default, the pixel starts with consent set to **yes**. For visitors from the EEA or the UK, that's usually not what you want.

Set it to "no" before the pixel starts, and to "yes" after the visitor agrees:

```js
oaiq('consent', false);
oaiq('init', { pixelId: 'YOUR-PIXEL-ID' });

// after the visitor accepts:
oaiq('consent', true);
```

OpenAI writes that blocked events aren't sent later. So the page view before "Accept" is gone. That's fine.

## A short test before you spend money

1. Open your site with `?oppref=test123` in a private window.
2. Accept the cookies and check the `__oppref` cookie.
3. Place a test order.
4. In the browser's developer tools, look for a request to `bzr.openai.com`.
5. Check the amount. Is it in cents?
6. In Ads Manager, open **Conversions → Data Source**, choose **Test** in your pixel's menu, and enter your page's address. Your events appear in the **Event Stream** with a Test label.
7. If you use the API too, check that the order counts **once**.

## How do you set this up with Tagioo?

Tagioo doesn't have a ready-made ChatGPT ads template today. We'd rather tell you now than after you sign up.

What works already:

- Tagioo gives you a **server container** with your own tracking domain. A developer can add a tag for OpenAI's Conversions API there, using the purchase event that your store already sends.
- Your UTM parameters arrive in GA4 as usual, so you can compare campaigns there.

If ChatGPT ads are your main channel, install OpenAI's pixel first. Want a template? Write to hello@tagioo.com. Requests help us decide what to build next.

## Sources and further reading

- [OpenAI Developers: Measurement Pixel](https://developers.openai.com/ads/measurement-pixel): installation, events, consent and cookies
- [OpenAI Developers: Conversions API](https://developers.openai.com/ads/conversions-api): server events, duplicates and customer data
- [Google Analytics Help: Custom campaign URLs](https://support.google.com/analytics/answer/10917952): how UTM parameters work

## Related questions

### Does ChatGPT have a pixel?

Yes. OpenAI calls it the Measurement Pixel. You create the ID in the conversions tab of Ads Manager.

### Can I track free ChatGPT traffic with it?

The pixel measures your ads. For free visits, look at `chatgpt.com` as a source in GA4. Not all of them send that information.

### Is oppref personal data?

OpenAI describes it as an opaque identifier for attribution. Treat it like any other click ID and follow your consent rules.

### Can I use the same event ID as for Meta?

Yes. Your order number works for every platform, because each one compares it only with its own events.

### Why is my revenue 100 times too low?

You probably sent `25.99` instead of `2599`. OpenAI expects the amount in the smallest unit of the currency.

### How long does OpenAI remember a click?

The `__oppref` cookie lasts 30 days. Which orders count depends on the click window of your campaign.
