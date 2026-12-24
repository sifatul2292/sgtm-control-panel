---
title: "WooCommerce Bank Transfer Conversion Tracking: Count the Sale Once, at the Right Time"
seoTitle: "WooCommerce Bank Transfer Conversion Tracking (BACS)"
description: "WooCommerce bank transfer conversion tracking has a timing problem: the order comes today, the money on Friday. Learn when to count a BACS sale and how."
category: Ecommerce
art: flow | Order placed = On hold | Money arrives = Processing | Purchase = Counted once
keyword: woocommerce bank transfer conversion tracking
published: 2026-12-30
updated: 2026-12-30
summary: "The order came on Monday. The money came on Friday. When did you make the sale?"
related: cash-on-delivery-conversion-tracking, woocommerce-purchase-tracking-checklist, missing-purchases-thank-you-page
featured: false
---
# WooCommerce Bank Transfer Conversion Tracking: Count the Sale Once, at the Right Time

A customer orders on Monday and chooses bank transfer.

Your pixel cheers right away: a purchase! Your bank account says nothing. On Friday the money arrives. Or it doesn't.

So when should Meta, Google and GA4 hear about this sale? On Monday, on Friday, or both?

**How does WooCommerce bank transfer conversion tracking work?** With direct bank transfer (BACS), WooCommerce puts the order **On hold** and shows the thank-you page at once. A normal pixel fires on that page, before any money arrives. To count only paid orders, send the purchase from your shop's backend when the order moves to **Processing**, with the order number as the shared ID.

> **Key takeaways**
> - The thank-you page proves an **order**, not a **payment**.
> - Choose **one moment** to count the sale: at the order, or when the money arrives.
> - Browser and backend need the **same order ID**, or one sale becomes two.
> - Meta only merges copies that arrive within **48 hours**. Bank transfers often take longer.
> - Set paid orders to **Processing**, not straight to Completed, if your tracking listens to that step.

In this guide, you'll pick the right moment for your shop and set it up. We'll also answer *"What if the customer never pays?"*

So, why the wait? Let's begin.

## Why is a bank transfer different from a card payment?

With a card, the order and the money arrive together. With a bank transfer, they're two separate events.

[WooCommerce's guide](https://woocommerce.com/document/bacs/) says it plainly: the order is set to On hold, because you have to check your bank account first. Only then do you mark it as Processing or Completed.

![One bank transfer, two moments The browser sees the first one. Only your shop knows about the second. Monday, in the browser: Customer orders (chooses bank transfer), then Thank-you page (shows your bank details), then Pixel fires (no money yet). Friday, in your shop: Money arrives (you check the account), then Order set to Processing (you change the status), then Backend can report it (the sale is real).](/assets/blog/woocommerce-bank-transfer-conversion-tracking-timeline.svg "The pixel is early. The backend is right.")

This gives you two typical problems:

- **Too many purchases.** People order, never transfer the money, and Meta still counts them.
- **Missing purchases.** The customer has a blocker, or closes the tab, and nothing tells Meta when the money comes.

## When should WooCommerce bank transfer tracking count the sale?

There's no single right answer. There are two honest ones.

| | Count at the order | Count when paid |
|---|---|---|
| **What fires** | Pixel on the thank-you page | Backend, at Processing |
| **Good for ads** | Fast signal, close to the click | Slower, but only real sales |
| **Risk** | Unpaid orders look like sales | Less data for the first days |
| **Pick it if** | Almost everyone pays | Many orders are never paid |

Not sure? Look at last month. Take your bank transfer orders and count how many ended as paid.

- **More than 9 out of 10 paid:** counting at the order is fine.
- **Clearly fewer:** count when paid. Otherwise Meta learns from people who like ordering more than paying.

Those limits are our rule of thumb, not an official number.

## What happens if you send both?

Many shops do this without knowing it. The pixel reports the order on Monday, and the backend reports it on Friday.

If both copies carry the same event name and the same event ID, Meta can merge them. But there's a catch: Meta does this for copies that arrive [within 48 hours](/blog/meta-capi-deduplication-checklist). Monday to Friday is longer than that.

![Same order ID, two copies: does it count once? Meta merges matching copies within 48 hours of the first one. Paid the same day: Backend copy arrives A few hours after the pixel, What can happen in Meta Merged into one purchase. Paid the next day: Backend copy arrives About 24 hours later, What can happen in Meta Merged into one purchase. Paid after four days: Backend copy arrives Outside the 48 hours, What can happen in Meta Can count as a second purchase.](/assets/blog/woocommerce-bank-transfer-conversion-tracking-window.svg "The order number is right. The calendar isn't.")

GA4 works differently. It compares the [transaction ID](https://support.google.com/analytics/answer/12313109), so use the same order number there too.

**The safe rule:** if your transfers usually take more than two days, let only **one side** report the purchase.

> **Recommended article:** [Cash on delivery tracking in Meta, Google and TikTok](/blog/cash-on-delivery-conversion-tracking)

## How do you count only paid orders?

1. **Stop the early purchase.** Turn off the purchase event on the thank-you page, or block it for orders that are On hold.
2. **Save the visitor's details at checkout.** The click ID, cookies, IP address and browser must be stored with the order, with consent. On Friday the customer isn't on your site any more.
3. **Send the purchase from the backend** when the order moves to Processing.
4. **Use the order number** as transaction ID and event ID.
5. **Watch the seven days.** Meta doesn't accept website events that are more than seven days old. For a late payment, the event needs the time of the payment, not of the order.

Step 2 is the one people forget. Without it, the sale arrives in Meta, but nobody knows which ad it came from.

## What if the customer never pays?

Then nothing should happen, and that's the beauty of counting when paid.

If you count at the order, you have three choices:

- **Meta:** you can't take a purchase back. The unpaid order stays in the report.
- **GA4:** you can send a refund event with the same transaction ID.
- **Your own table:** compare paid orders with reported purchases once a month, so you know the difference.

You can also reduce the number of unpaid orders. Send a friendly reminder after two days, show the bank details in the email, and set a clear deadline.

## How do you test it?

Don't trust a green tick. Place an order.

1. Order something cheap with **bank transfer**.
2. Look at your event log. Is there a purchase yet? There should be one only if you count at the order.
3. In WooCommerce, set the order to **Processing**.
4. Wait a few minutes and look again. The backend purchase should be there, with the same order number.
5. Search for the order number in GA4 and Meta the next day. You want **one** sale.

Then cancel the test order.

## How do you set this up with Tagioo?

The free [Tagioo plugin for WooCommerce](https://wordpress.org/plugins/tagioo-for-woocommerce/) handles both moments:

- **Thank-you page:** the browser purchase, with the order details.
- **Backend (paid plans):** a purchase when WooCommerce reports a completed payment or the order reaches **Processing**. Both copies share the order ID.

It also saves the click details at checkout. If the payment comes more than about seven days later, it uses the time of the payment.

**You want to count at the order?** Leave the settings as they are. This works well if your customers usually pay within two days.

**You want only paid orders?** In the plugin settings, turn off **purchase** under *DataLayer Events* and keep **Server-side purchase hit** on. It needs your tracking domain, GA4 ID and API secret in the same settings. Two things to know first: this applies to **all** payment methods, and the browser pixel then no longer reports purchases.

**One habit to change:** set a paid transfer to Processing first. If you go from On hold straight to Completed, the backend purchase isn't sent today.

Then search for the order number in **Event Logs**. The full plugin setup is in this video:

@[youtube](9PGfxptCQtk "Woocommerce and Shopify GTM Setup For Tagioo (Tagioo)" 2026-10-14)

New to this? You can start on the [Free plan](/pricing), and every paid plan includes a free setup call. Comparing hosts first? Here's [Tagioo vs Stape vs Elevar](/blog/tagioo-vs-stape-vs-elevar).

## Sources and further reading

- [WooCommerce: Direct bank transfer](https://woocommerce.com/document/bacs/): why the order starts On hold
- [WooCommerce: Order statuses](https://woocommerce.com/document/managing-orders/order-statuses/): what each status means
- [Meta for Developers: Deduplicate events](https://developers.facebook.com/docs/marketing-api/conversions-api/deduplicate-pixel-and-server-events/): the 48-hour window
- [Google Analytics Help: Duplicate transactions](https://support.google.com/analytics/answer/12313109): why the transaction ID matters

## Related questions

### Does WooCommerce track bank transfer orders automatically?

WooCommerce saves the order, but it doesn't report it to Meta or Google Ads. A pixel, a plugin or a server has to do that.

### What does "On hold" mean in WooCommerce?

The order exists, and you're waiting for the payment. For bank transfer it's the normal first status.

### Should I count On hold orders as purchases?

Only if almost all of them get paid. If many don't, wait for Processing.

### Can I tell Meta that an order was never paid?

No. Meta has no simple way to remove a purchase. That's why the moment you choose matters.

### Does this work for checks and other offline payments?

Yes, the idea is the same. Every payment you confirm by hand has two moments: the order and the money.

### Will my ads get worse if I wait for the payment?

You may see fewer purchases in the first days, and they arrive later. In return, the ads learn from people who paid. Compare two weeks before and after.
