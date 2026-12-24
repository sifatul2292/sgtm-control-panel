---
title: "Meta Pixel Not Working on WooCommerce? 9 Causes and Fixes"
seoTitle: "Meta Pixel Not Working on WooCommerce? 9 Fixes"
description: "Meta Pixel not working on WooCommerce? Check the plugin, cache, consent and thank-you page in the right order, and fix missing or double purchases today."
category: Troubleshooting
art: marks | - Cache plugin = Script waits | - PayPal = Customer never returns | + One plugin = One purchase
keyword: meta pixel not working woocommerce
published: 2027-02-27
updated: 2027-02-27
summary: "WordPress gives you a hundred ways to add a pixel. That's also how you get three of them."
related: meta-capi-woocommerce, woocommerce-caching-tracking-problems, woocommerce-purchase-tracking-checklist
featured: false
---
# Meta Pixel Not Working on WooCommerce? 9 Causes and Fixes

"It worked last week."

Then came a WordPress update, a new cache plugin, and a small change by a very helpful cousin.

Now Meta shows page views but no purchases. Or no page views. Or every purchase twice. Let's find out which of the three it was.

**Why is my Meta Pixel not working on WooCommerce?** When your Meta Pixel is not working on WooCommerce, the cause is usually a cache plugin that delays the script, a cookie banner that blocks it, a customer who never returns from the payment page, or two plugins that fight each other. Log out, place a test order in a private window, and look at which step is missing.

> **Key takeaways**
> - Test **logged out**. Many plugins ignore admins, and caches treat them differently.
> - A **cache plugin** is the first suspect after a sudden drop.
> - Missing purchases from **one payment method** point to the way back to your store.
> - Double purchases mean **two sources** for the Pixel.
> - Change **one thing** at a time.

In this guide, you'll go from the quick checks to the hidden ones. We'll also answer *"Why does it work for me but not for customers?"*

So, why the wait? Let's begin.

## Meta Pixel not working on WooCommerce: a five-minute check

1. **Log out** of WordPress and open a private window without an ad blocker.
2. Open **Test events** in Meta Events Manager.
3. Accept the cookies in your store.
4. View a product, add it to the cart, and order it with the payment method most customers use.
5. Note the first event that doesn't arrive.

![A test order on WooCommerce with three possible results. No events: plugin, Pixel ID, consent or cache. Only the purchase is missing: payment redirect or custom thank-you page. Everything arrives twice: two plugins.](/assets/blog/meta-pixel-not-working-woocommerce-results.svg "Three results, three different searches.")

## No events at all

### 1. The Pixel isn't on the page

A theme switch or an update can remove code that lived in the theme's header.

**Fix:** right-click your page, choose **View page source**, and search for `fbevents.js` or `fbq`. Nothing there? Check that your pixel plugin is active and that the ID is saved.

### 2. The Pixel ID is wrong

An old ID, a missing digit, a space at the end.

**Fix:** copy it again from Events Manager and paste it into the plugin. Save, clear the cache, test.

### 3. A cache or speed plugin makes it wait

Options with names like "Delay JavaScript" stop scripts until the visitor moves the mouse.

**Fix:** exclude `fbevents.js`, `fbq` and your tag manager from the delay.

> **Recommended article:** [WooCommerce caching problems that break tracking](/blog/woocommerce-caching-tracking-problems)

### 4. The cookie banner blocks it forever

Some banner plugins find "facebook" in your code and block it, even after the visitor accepts. Others only release it on the next page.

**Fix:** accept, go to a second page, and look again. Then check in the banner's settings that the Pixel belongs to **marketing** and is released after consent.

### 5. A JavaScript error stops everything

One broken plugin can stop the scripts after it.

**Fix:** open the browser console. Red lines? Note the file name. It usually contains the name of the guilty plugin.

## Only the purchase is missing

### 6. The customer never comes back

PayPal, bank pages and "pay later" services take your customer away. Some customers close the window as soon as they see "Payment successful".

**Check:** compare missing orders by payment method. If card orders are fine and PayPal orders aren't, you've found it.

**Fix:** use a payment plugin that keeps the customer on your site, or send the purchase from your server too.

### 7. A custom thank-you page

Page builders and funnel plugins like their own thank-you pages. Many pixel plugins only listen to WooCommerce's original one.

**Fix:** switch back for one test order. If the purchase arrives, ask your pixel plugin whether it supports your page builder.

### 8. The plugin sends the purchase only for some statuses

Bank transfers start as **On hold**, and cash on delivery usually as **Processing**. A plugin may wait for a certain status, or treat a failed order like a paid one.

**Fix:** place one order per payment method. Write down which ones arrive.

> **Recommended article:** [Cash on delivery conversion tracking](/blog/cash-on-delivery-conversion-tracking)

## Everything arrives twice

### 9. Two plugins do the same job

The official Facebook plugin, a pixel plugin, Tag Manager and your theme can all have a field for the Pixel ID. If you filled in two of them, you count double.

**Fix:** open your page source and count how often your Pixel ID appears. Then keep one source and remove the others.

If you use the Conversions API too, two copies are fine **when they share an event ID**. Meta then merges them.

> **Recommended article:** [Meta CAPI deduplication checklist](/blog/meta-capi-deduplication-checklist)

## Why does it work for you but not for customers?

| You | Your customers |
|---|---|
| Logged in, so many caches skip you | See the cached page |
| Accepted the cookies months ago | See the banner for the first time |
| Use one payment method for tests | Use all of them |
| Wait on the thank-you page | Close it in a second |
| Fast connection | A phone on a train |

So test like a customer: logged out, private window, phone, no patience.

## How do you find the guilty plugin?

If you're stuck, use the boring method. It always works.

1. Make a **backup**, or use a staging copy of your shop.
2. Turn off your speed plugin. Test.
3. Still broken? Turn off the banner plugin. Test.
4. Continue with one plugin at a time.
5. When the event appears, the last plugin you turned off is the one.

On a live shop, do this at a quiet hour, and turn the banner back on quickly if you sell to Europe.

## How do you set this up with Tagioo?

If you want fewer moving parts in the browser, the [Tagioo plugin for WooCommerce](/woocommerce) sends one event to your own tracking domain. Your server container then sends it to Meta.

1. Install the plugin and import the container files.
2. Turn off the Pixel in your other plugins. All of them.
3. Exclude your tracking domain from "delay JavaScript".
4. Place a test order with your most common payment method.
5. Find it in **Event Logs** and in Meta's **Test events**.

On paid plans, WooCommerce also reports the paid order from the backend. That covers cause 6, where the customer never comes back.

## Sources and further reading

- [WooCommerce: Configuring caching plugins](https://woocommerce.com/document/configuring-caching-plugins/): what must stay out of the cache
- [Meta for Developers: Data Advisor](https://developers.facebook.com/docs/meta-pixel/support/pixel-helper): the former Pixel Helper and its error messages
- [Meta for Developers: Pixel reference](https://developers.facebook.com/docs/meta-pixel/reference): events and required values

## Related questions

### Which plugin should I use for the Meta Pixel?

The official Facebook for WooCommerce plugin is a free start. Whatever you choose, use only one.

### Why did it stop after a WordPress update?

An update may have changed your theme's header, reset a setting or caused a script error. Check the page source first.

### Does the Pixel work with cached pages?

Yes, for shop and product pages. The cart, the checkout and the thank-you page must not be cached.

### Why are only PayPal purchases missing?

Those customers don't return to your thank-you page, where the Pixel sends the purchase.

### Can I test without paying?

Use a 100% coupon or a test payment method, but do one real order as well. Free orders sometimes skip parts of the checkout.

### Will the Conversions API fix a broken Pixel?

It can hide the problem, because server events still arrive. Repair the Pixel too. Meta matches better with both.
