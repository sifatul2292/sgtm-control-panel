---
title: "GA4 Duplicate Purchases: Find and Fix Double Orders"
description: "GA4 duplicate purchases usually come from two tags, a reloaded thank-you page or a changing order ID. Find your cause in ten minutes and fix it for good."
category: Troubleshooting
art: marks | + Same order ID = counted once | - Empty order ID = sales disappear | - Two order IDs = counted twice
keyword: ga4 duplicate purchases
published: 2027-01-09
updated: 2027-01-09
summary: "GA4 already removes repeat orders with the same ID. So if you still see doubles, one of four things is wrong. Here's how to tell which."
related: conversion-tracking-discrepancies, ga4-server-side-tracking, woocommerce-purchase-tracking-checklist
featured: false
---
# GA4 Duplicate Purchases: Find and Fix Double Orders

Your store sold 40 orders yesterday. GA4 says 61.

Nice, if it were true. But now your revenue is wrong, your conversion rate is wrong, and every ad looks better than it is.

What's strange is that Google says GA4 removes duplicates by itself. So why do you still have them?

**Why does GA4 show duplicate purchases?** GA4 duplicate purchases happen when one order reaches GA4 with two different transaction IDs, or as two different visitors. Google Analytics removes repeats that share the same transaction ID. Common causes are two tracking setups, an order ID that changes on reload, and a backend copy that doesn't use the visitor's own IDs.

> **Key takeaways**
> - GA4 removes repeats **with the same transaction ID** on websites.
> - **Two different IDs** for one order always look like two orders.
> - An **empty** transaction ID does the opposite: real sales disappear.
> - The most common cause is **two tools** sending the same purchase.
> - A fix only helps **new** data. Old duplicates stay in your reports.

In this guide, you'll find your cause with one simple report and fix it. We'll also answer *"Can I delete duplicate purchases in GA4?"*

So, why the wait? Let's begin.

## Does GA4 remove duplicate purchases automatically?

Yes, with conditions. [Google's help page](https://support.google.com/analytics/answer/12313109) says GA4 removes repeat purchases with the same transaction ID. It also gives three rules:

1. The ID must be **unique for each order**.
2. The same ID **shouldn't be used across different users**.
3. **Don't send an empty ID.** GA4 treats all purchases with an empty ID as repeats of each other.

![Three cases. Same transaction ID twice: GA4 counts one purchase. Two different transaction IDs for one order: GA4 counts two. Three orders with an empty transaction ID: GA4 treats them as repeats, so sales go missing.](/assets/blog/ga4-duplicate-purchases-cases.svg "Your order ID decides everything. Same, different or empty: three very different results.")

## How do you find duplicate purchases in GA4?

You need one small report. It takes about five minutes:

1. In GA4, open **Explore** and start a blank exploration.
2. Add the dimension **Transaction ID**.
3. Add the metrics **Ecommerce purchases** and **Purchase revenue**.
4. Put Transaction ID in the rows, and sort by purchases, highest first.
5. Pick a closed week, not today.

Now compare it with your store's order list.

| What you see | What it means | Go to |
|---|---|---|
| One ID with **2 or more** purchases | The same order was sent more than once | Cause 1 or 2 |
| **Two IDs** for one order, such as `1042` and `#1042` | Two tools format the ID differently | Cause 1 |
| **Long random IDs** you don't recognize | The ID is made up on every page load | Cause 3 |
| A **(not set)** or empty row | The ID is missing | Cause 4 |

Monir explains the same check in this video:

@[youtube](scfeJG01MSI "How to Find and Fix Duplicate Ecommerce Purchases in GA4 (Monir - Tracking Expert)" 2025-04-29)

## What causes duplicate purchases, and how do you fix them?

### Cause 1: Two tools send the same order

This is the big one. Your store's own Google app sends the purchase. Your GTM container sends it too. Maybe an old plugin joins in.

**Fix:** list everything that can send to GA4. Look at your store's apps and plugins, your theme code, GTM and your Google tag settings. Choose **one** owner for purchases and switch it off everywhere else.

To see them live, place a test order with GA4's **DebugView** open. Two `purchase` events for one order tells you all you need.

### Cause 2: The thank-you page is opened again

People reload it. They bookmark it. They open it again from the order email.

GA4 should remove these when the ID and the visitor are the same. If the customer opens the email on another device, GA4 sees a different visitor.

**Fix:** send the purchase only once per order. A good plugin remembers that the order was already sent. If you build it yourself, save the order ID in the browser and check it before the event fires.

### Cause 3: The order ID changes

Some setups create the ID with a random number or the current time. Every reload makes a new "order".

**Fix:** use the real order number from your store. Always the same format, everywhere. `1042` and `#1042` are two different IDs.

### Cause 4: The order ID is empty

This one hides sales instead of doubling them. We mention it because people often create it while fixing the others.

**Fix:** open DebugView, click the purchase event, and check that `transaction_id` has a value.

### Cause 5: Your backend sends a copy as a stranger

Server-side setups often send the purchase twice on purpose: once from the browser and once from the store's backend. That's good. If the page fails, you still get the order.

But the backend must use the **same transaction ID** and the **same visitor and session IDs** as the browser. If it makes up a visitor, GA4 sees two people with one order. That's exactly what Google tells you to avoid, and the sale also loses its traffic source.

**Fix:** save the GA4 client ID and session ID with the order at checkout, then send them with the backend copy.

> **Recommended article:** [GA4 server-side tracking](/blog/ga4-server-side-tracking)

## How do you check that the fix works?

1. Place **one** test order.
2. Reload the thank-you page three times.
3. Open the page again from the order email.
4. Wait a day, then search for that order ID in your exploration.

You want one purchase and the correct revenue.

![Server container preview with one purchase event and its transaction details.](/assets/blog/screens/server-preview-purchase-once.webp "With server-side tagging, check the server preview too. One order should arrive with one ID.")

## Can you delete old duplicates?

Not one by one. GA4 has no button for "remove this order".

You have two honest options:

- **Write down the date of your fix** and don't compare the weeks before and after it.
- **Use your store's reports** for the bad period. They're your source of truth for revenue anyway.

You may read about sending `refund` events to cancel the extra revenue. Be careful. A refund uses the order's ID, so you can easily lower the real sale as well.

## How do you set this up with Tagioo?

- **One event ID per order.** Tagioo uses your store's order number as the transaction ID in the browser and in the backend copy.
- **WooCommerce:** the [plugin](/woocommerce) remembers which orders it has sent, so a page reload in the same session doesn't send the order again.
- **Purchase Inspector** in the dashboard shows each order as it arrived, so you can spot a second sender.

On Shopify, the [app](/shopify) does the same with your order ID. You can test either one on the [Free plan](/pricing).

Remove other GA4 purchase tags first. No tool can stop a different plugin from sending its own copy.

## Sources and further reading

- [Google Analytics Help: Minimize duplicate key events with transaction IDs](https://support.google.com/analytics/answer/12313109): the official rules
- [Google Analytics: Measure ecommerce](https://developers.google.com/analytics/devguides/collection/ga4/ecommerce): purchase and refund events
- [Google Analytics: Verify your ecommerce setup](https://developers.google.com/analytics/devguides/collection/ga4/validate-ecommerce): checking events before you trust them

## Related questions

### Why does GA4 count one order twice?

Usually because two tools send it with different transaction IDs. Check your order in an exploration. If you see two forms of the same number, you found it.

### Does refreshing the thank-you page create a duplicate?

It can. GA4 removes repeats with the same transaction ID, so a stable order number protects you. A random ID doesn't.

### What should I use as the transaction ID?

Your store's order number. It's unique, it doesn't change, and you can look it up later. Don't put a customer's name or email in it.

### Why does GA4 show fewer purchases than my store?

That's a different problem. Common reasons are blocked scripts, denied consent, thank-you pages that never load, and empty transaction IDs. Our guide to [conversion tracking discrepancies](/blog/conversion-tracking-discrepancies) goes through them.

### Do GA4 duplicates affect Google Ads?

Yes, if you import GA4 purchases into Google Ads. Bidding then learns from sales that didn't happen, so fix duplicates before you raise budgets.
