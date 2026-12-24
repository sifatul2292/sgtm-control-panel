---
title: "Shopify Purchase Event Not Working After the Checkout Upgrade? How to Fix It"
seoTitle: "Shopify Purchase Event Not Working: Checkout Fix"
description: "Shopify purchase event not working since the checkout upgrade? Old thank-you page scripts no longer run. Find the missing tag and move it to a web pixel."
category: Troubleshooting
art: flow | Old script = Stopped | Web pixel = Runs now | Purchase = Back
keyword: shopify purchase event not working
published: 2027-01-02
updated: 2027-01-02
summary: "Your shop sells. Your ads say it doesn't. The missing piece may be a script that quietly stopped."
related: shopify-web-pixels-checkout-tracking, test-shopify-conversion-tracking, shopify-server-side-tracking
featured: false
---
# Shopify Purchase Event Not Working After the Checkout Upgrade? How to Fix It

Orders keep coming in. But Meta shows a flat line, and Google Ads says "No recent conversions".

You didn't change anything. That's true. Shopify did.

On August 26, 2026, the old way of tracking the thank-you page ended for the last group of shops. No error message, no red warning. The scripts simply stopped.

**Why is your Shopify purchase event not working?** A Shopify purchase event often stops working because its code sat in the old "Additional scripts" box or in a script tag. These no longer run on the Thank you and Order status pages. To fix it, find out which tag is missing, connect it again through an app pixel or a custom pixel that listens to `checkout_completed`, and place one test order.

> **Key takeaways**
> - Look at the **date**. A drop around August 26, 2026 points to the checkout upgrade.
> - Old scripts are **not moved for you**. Someone has to rebuild them as web pixels.
> - Use the **official app** of each platform first. Write a custom pixel only if you must.
> - Two tags for the same platform mean **two purchases**. Remove the old one.
> - There's another date: script tags stop in the whole store on **March 1, 2027**.

In this guide, you'll find the missing tag and bring it back. We'll also answer *"Can I get the lost purchases back?"*

So, why the wait? Let's begin.

## Is the checkout upgrade really the reason?

Check this first. It takes two minutes.

Open Meta, Google Ads or GA4 and set the date range from August 1, 2026 until today. Then look at the shape of the line.

![What does your purchase line look like? The shape tells you where to look first. Drops to zero around August 26: Likely reason An old script stopped running, Look here first Settings, Customer events. Drops to zero on another day: Likely reason Theme change, app removed, expired token, Look here first Your change history. Falls slowly over weeks: Likely reason Fewer sales, consent, ad blockers, Look here first Compare with Shopify orders. Jumps to double: Likely reason Two tags for one platform, Look here first Apps and pixels, side by side.](/assets/blog/fix-shopify-purchase-event-checkout-extensibility-shape.svg "One look at the line saves an hour of guessing.")

Your store may have moved earlier than August. In that case, look for the day of your own upgrade.

If the line never dropped, but the numbers are always a bit lower than your orders, that's another story. Read [why Meta purchases don't match Shopify](/blog/meta-purchases-not-matching-shopify).

## What did Shopify change?

In the past, you could paste any code into the thank-you page. It could read the page, load other scripts and send data anywhere.

Shopify replaced this with a safer system. According to [Shopify's developer docs](https://shopify.dev/docs/apps/build/online-store/script-tag-deprecation/order-status), script tags on the Order status page ended:

- for **Plus** shops on August 28, 2025
- for **all other** shops on August 26, 2026

What's allowed now:

| Old | New | Good for |
|---|---|---|
| Additional scripts box | Web pixel | Tracking purchases |
| Script tag from an app | App pixel, installed by the app | Tracking purchases |
| Text, survey or banner on the thank-you page | App block | Things your customer sees |

A web pixel runs in a protected box. It can't read your page. Shopify hands it an event called `checkout_completed` instead. That's why you can't copy your old script and hope.

> **Recommended article:** [Shopify web pixels explained](/blog/shopify-web-pixels-checkout-tracking)

## Shopify purchase event not working: how do you find the missing tag?

Make a small table before you touch anything. Write down every platform you pay for or report with.

| Platform | Last purchase seen | How it's connected today | Still working? |
|---|---|---|---|
| Meta | | | |
| Google Ads | | | |
| GA4 | | | |
| TikTok | | | |
| Email or affiliate tool | | | |

Now fill it in:

1. **Shopify → Settings → Customer events.** Here you see all app pixels and custom pixels. Is each platform there?
2. **Your saved scripts.** Did you, or an agency, keep a copy of the old Additional scripts? It shows what used to run.
3. **Your apps.** An app that hasn't been updated may still wait for the old page.
4. **The platforms.** Search for the last purchase each one received.

The forgotten ones are usually small: an affiliate network, a price comparison site, a survey tool. Check your invoices. If you pay for it, it probably needs a purchase.

## How do you fix the purchase event?

Go platform by platform. Don't fix all of them at the same moment, or you won't know what helped.

![Which fix do you need? Ask these questions for each platform in your table. 1. Does the platform have its own Shopify app? If yes: Use the app, Connect the right account and ID. 2. Does a tracking app you already use support it? If yes: Use that app, One pixel, several platforms. 3. Does the platform give you code for a custom pixel? If yes: Add a custom pixel, Settings, Customer events. 4. None of these? If yes: Ask the platform, Some accept purchases from your server.](/assets/blog/fix-shopify-purchase-event-checkout-extensibility-route.svg "Start at the top. The first yes is your answer.")

### Fix 1: Use the platform's own app

For Meta it's **Facebook & Instagram**, for Google **Google & YouTube**, and TikTok has an app too. Google even has a [guide for moving old tags](https://support.google.com/google-ads/answer/15642481) into its app.

Open the app, connect the right account and check that the pixel or tag ID is the one your ads use. A wrong ID is a classic: everything looks green, and the sales land in an old account.

### Fix 2: Add a custom pixel

Only if there's no app. Go to **Settings → Customer events → Add custom pixel**. The basic idea looks like this:

```js
analytics.subscribe('checkout_completed', (event) => {
  const checkout = event.data.checkout;
  const orderId = checkout.order?.id;
  const value = checkout.totalPrice?.amount;
  const currency = checkout.currencyCode;
  // Send orderId, value and currency to your platform here.
});
```

Then set the customer privacy options for the pixel, save it, and click **Connect**. A saved pixel that isn't connected does nothing.

### Fix 3: Send the purchase from your server too

A web pixel is still a browser script. If the customer closes the tab, or a blocker steps in, it's silent. A server can report the order from Shopify's own data. That's what [server-side tracking for Shopify](/blog/shopify-server-side-tracking) does.

## Why is the purchase there, but the value is wrong?

Do you offer an upsell after the payment? Then read this carefully.

[Shopify explains](https://shopify.dev/docs/api/web-pixels-api/standard-events/checkout_completed) that `checkout_completed` fires once. With a post-purchase offer, it fires on the **first offer page**, not on the thank-you page.

So the product your customer adds afterwards can be missing from the value. It isn't a bug in your pixel. Keep it in mind when you compare Meta with Shopify.

## How do you test the fix?

1. Open the test screens in Meta and GA4 **before** you order.
2. Place one real order with a cheap product.
3. Look for **one** purchase with the right order number, value and currency.
4. See two? An old tag is still there. Remove it.
5. Wait a day, then check Google Ads. It's slower than the others.

> **Recommended article:** [How to test Shopify conversion tracking with one order](/blog/test-shopify-conversion-tracking)

## Can you get the lost purchases back?

Mostly not. Be honest with yourself here, and move on quickly.

- **Meta:** website events can be up to seven days old. Older ones are refused.
- **GA4:** the past stays as it is. Write a note in your report for those weeks.
- **Google Ads:** you may be able to import older sales if you saved the click ID. Most shops didn't.

One more tip: your campaigns learned from bad data for some time. Give them one or two weeks with correct purchases before you judge them.

## What changes on March 1, 2027?

The thank-you page was the first part. Next, Shopify removes script tags from the **rest of your store**.

[Shopify's timeline](https://shopify.dev/docs/apps/build/online-store/script-tag-deprecation/storefront) says that existing script tags keep running until **March 1, 2027**. After that, they no longer load.

This is mainly a job for app developers. But your tracking pays the price if one of them forgets. So:

- Update your apps in January.
- Ask the makers of older tracking, review and chat apps if they're ready.
- Write down your daily purchases for each platform in February. In March, you'll notice a drop on the first day.

## How do you set this up with Tagioo?

The [Tagioo app for Shopify](https://apps.shopify.com/tagioo-tracking) uses an app pixel, so there's nothing to paste into your checkout.

1. Install the app and connect your shop.
2. Import the ready-made container files for GA4, Meta, TikTok and Google Ads.
3. Remove the old tags for the same platforms, so nothing is counted twice.
4. Place a test order and search for its number in **Event Logs**.

On paid plans, Tagioo also sends a backup from Shopify's data when an online order is paid. Point-of-sale orders, drafts marked as paid by hand, and labelled subscription renewals are left out.

It doesn't cover affiliate networks or price comparison sites. For those, use their own app or a custom pixel. Not sure if you need a tool at all? Compare [Tagioo, Stape and Elevar](/blog/tagioo-vs-stape-vs-elevar) first, or start on the [Free plan](/pricing).

## Sources and further reading

- [Shopify: Script tags on the Order status page](https://shopify.dev/docs/apps/build/online-store/script-tag-deprecation/order-status): both deadlines
- [Shopify: Script tags in the store](https://shopify.dev/docs/apps/build/online-store/script-tag-deprecation/storefront): the March 2027 date
- [Shopify: checkout_completed](https://shopify.dev/docs/api/web-pixels-api/standard-events/checkout_completed): when the event fires
- [Google: Migrate your Google tags on Shopify](https://support.google.com/google-ads/answer/15642481): for Google Ads and GA4

## Related questions

### Did Shopify delete my additional scripts?

They no longer run on the new pages. If you saved a copy, keep it. It's the best list of what you need to rebuild.

### Can I copy my old script into a custom pixel?

Usually not. The old script read the page. A custom pixel can't do that and has to use Shopify's events.

### Do I need a developer for this?

Not if every platform has an app. For a custom pixel, some help is worth the money.

### Why do I have two purchases now?

You probably have the platform's app and another tool sending the same order. Keep one, or make sure both use the same event ID.

### Does this also affect Shopify Plus?

Yes, but earlier. For Plus shops, script tags on the Order status page ended on August 28, 2025.

### Is my add to cart tracking affected too?

It can be, from March 1, 2027, if an app still uses a script tag in your store.
