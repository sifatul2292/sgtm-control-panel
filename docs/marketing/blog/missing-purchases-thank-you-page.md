---
title: "Missing Purchases: When the Thank-You Page Never Loads"
seoTitle: "Missing Purchases and the Thank-You Page"
description: "Missing purchases often start on the thank-you page: the customer pays and never returns. See who leaves, how to measure the gap and how to close it."
category: Ecommerce
art: flow | Customer pays = Order is real | Closes the tab = No thank-you page | Pixel = Never hears of it
keyword: missing purchases thank-you page
published: 2026-12-31
updated: 2026-12-31
summary: "The customer paid, closed the tab and made dinner. Your pixel is still waiting at the door."
related: ga4-not-tracking-purchases, woocommerce-purchase-tracking-checklist, cash-on-delivery-conversion-tracking
featured: false
---
# Missing Purchases: When the Thank-You Page Never Loads

You sold 100 orders. Your pixel counted 84.

You check the code. It's perfect. You place a test order. It arrives. You place another one. It arrives again.

The code isn't the problem. The problem is that you wait for the thank-you page, and your customers don't.

**Why are purchases missing when the thank-you page works?** Missing purchases on the thank-you page happen because most pixels report a sale only when that page opens. Some customers never see it: they close the tab after paying, their payment app doesn't send them back, or the connection drops. The order is real, but the pixel never runs. A second message from your shop's backend closes this gap.

> **Key takeaways**
> - The thank-you page is a **bad place** for the only proof of a sale.
> - Compare by **payment method**. That shows where people get lost.
> - A backend message must have the **same order number** as the pixel.
> - Wait a few minutes before the backup goes out, or **check first**, so nothing counts twice.
> - Not every missing sale comes from here. Consent and ad blockers play a role too.

In this guide, you'll measure your gap and choose a fix. We'll also answer *"How big a gap is normal?"*

So, why the wait? Let's begin.

## Who never sees the thank-you page?

- **The PayPal customer.** Pays, sees PayPal's green check, closes the window. Done.
- **The phone customer.** Confirms the payment in the bank's app and never goes back to the browser.
- **The customer on the train.** Pays just before the tunnel.
- **The impatient one.** Sees "Processing payment…", gets the confirmation email, leaves.
- **The later payer.** Bank transfer, payment link, cash on delivery.

None of them did anything wrong. They bought something. You just asked them for one more step that they didn't know about.

![Two ways after the payment. Customer A returns to the thank-you page, and the pixel reports the order. Customer B closes the tab, the pixel never runs, and only the shop's backend knows about the order.](/assets/blog/missing-purchases-thank-you-page-paths.svg "Both paid. Only one of them told your pixel.")

## How many purchases are missing because of the thank-you page?

Do this once, properly. It takes half an hour.

1. Choose **one full week** that ended at least three days ago.
2. Export the **paid orders** from your shop, with number and payment method.
3. Export the purchases from GA4 with the **transaction ID**. In **Explore**, use "Transaction ID" as the row and "Ecommerce purchases" as the value.
4. Put both lists in one table, and search for each order number.
5. Count the missing ones **per payment method**.

An example:

| Payment | Orders | In GA4 | Missing |
|---|---|---|---|
| Card on your site | 60 | 56 | 7% |
| PayPal | 25 | 18 | 28% |
| Bank transfer | 10 | 6 | 40% |
| Cash on delivery | 5 | 5 | 0% |

Now you see it. Cards are fine. PayPal and bank transfers aren't. If **all** methods were missing the same share, you'd look at consent or ad blockers instead.

> **Recommended article:** [GA4 not tracking purchases](/blog/ga4-not-tracking-purchases)

## How can you bring more people back?

Before you build something new, repair the way back:

1. **Automatic return.** In PayPal's business settings, turn on the automatic return, and enter your address. Your shop's payment plugin may have its own setting for this.
2. **Payment inside your page.** Card fields or wallets on your checkout avoid the detour.
3. **A fast thank-you page.** If it needs six seconds, people leave. Remove heavy scripts and pop-ups.
4. **The purchase first.** The tag should run at the top, not after a survey, a video and a chat window.
5. **No extra step.** "Click here to return to the shop" isn't a plan.

This makes the gap smaller. It won't be zero.

## How do you report the sale from the backend?

Your shop knows about every paid order, with or without a browser. So let the shop report it:

1. The payment provider tells your shop: paid.
2. Your shop sends the order to your tracking server.
3. The server sends the purchase to GA4, Meta, TikTok or Google Ads.

Two things have to be right.

### It must not count twice

Most customers **do** see the thank-you page. For them, you now have two messages.

- **Meta and TikTok** merge copies with the same event name and [event ID](/blog/meta-capi-deduplication-checklist).
- **GA4** compares the transaction ID, but that's no reason to be careless.
- **Safest:** the backend waits some minutes, checks whether the browser's purchase has arrived, and only sends something if it hasn't.

### It needs the visitor's information

A backend order knows the name and address. It doesn't know the ad click.

So save these at checkout, with the visitor's consent: the click ID, the `_ga` and `_fbp` cookies, the IP address and the browser. Without them, the sale arrives, but nobody knows where it came from. In GA4, it then often appears as "direct" or "unassigned".

> **Recommended article:** [GA4 unassigned traffic](/blog/ga4-unassigned-traffic)

## What about people who refused cookies?

Leave them out. A backend can technically send everything. But if somebody said no to marketing, their order doesn't belong in Meta, whichever way it takes.

Your shop's own numbers still include them. That's why your shop is always the truth, and the ad platforms are always a part of it.

## How big a gap is normal?

There's no official number. It depends on your country, your payment methods and your banner.

A practical rule: watch **your own** gap. If it's usually 12% and jumps to 30% in one week, something broke. If it has been 12% for a year, that's your normal.

And don't look for 0%. A tool that shows exactly 100% of your orders in Meta should make you curious, not happy.

## How do you set this up with Tagioo?

This is one of the things we built Tagioo for. On **paid plans**:

- **WooCommerce:** the browser reports the order on the thank-you page. The shop's backend reports it when the payment is complete or the order is in "Processing".
- **Shopify:** the app's pixel reports the order in the checkout. Shopify also tells us when an order is paid.
- Both copies carry the same order ID, so Meta and TikTok can merge them. GA4 gets the same transaction ID.

**What about orders without a visit?** On Shopify, Tagioo leaves out orders from your shop's cash register, drafts that you mark as paid, and orders that Shopify labels as subscription renewals. Nobody missed a thank-you page there.

**What it doesn't solve:** some subscription apps create renewals that look like normal orders, and on WooCommerce renewals aren't separated yet. If you have many of them, write to hello@tagioo.com first, so your numbers don't become too high.

Place a PayPal order and close the tab before you return. Then look into **Event Logs** after a few minutes. [Compare the plans](/pricing).

## Sources and further reading

- [Google Analytics Help: Duplicate transactions](https://support.google.com/analytics/answer/12313109): why the transaction ID matters
- [Meta for Developers: Deduplicate events](https://developers.facebook.com/docs/marketing-api/conversions-api/deduplicate-pixel-and-server-events/): browser and server copies
- [WooCommerce: Order statuses](https://woocommerce.com/document/managing-orders/order-statuses/): when an order counts as paid

## Related questions

### Why does my test order always work?

You wait for the page to load. Your customers don't. Close the tab right after paying, and repeat the test.

### Is it only a PayPal problem?

No. Every payment that leaves your website can have it: bank apps, wallets and pay-later services.

### Can I count the sale at the "Pay" button instead?

Better not. Many people click it and never finish. You'd count failed payments as sales.

### Can I send missing orders later?

Meta accepts web events up to 7 days old. It's better to repair the way than to upload files each week.

### Does Shopify have this problem?

Less often, because its checkout and web pixels are close together. Closed tabs and blocked requests still happen.

### Will my ROAS go up?

The reported one may, because more real sales are counted. Your bank balance stays the same.
