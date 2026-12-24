---
title: "Cash on Delivery Tracking in Meta, Google and TikTok"
description: "Cash on delivery tracking for stores with refused parcels: when to send Purchase, how to report delivered orders, and what each choice does to your ads."
category: Ecommerce
art: flow | Order placed = Purchase | Confirmed = by phone | Delivered = OrderDelivered
keyword: cash on delivery tracking
published: 2027-01-08
updated: 2027-01-08
summary: "Ads Manager shows a great week. Then a third of the parcels come back. Here's how to track COD orders so your ads learn from real buyers."
related: woocommerce-purchase-tracking-checklist, conversion-tracking-discrepancies, meta-conversions-api
featured: false
---
# Cash on Delivery Tracking in Meta, Google and TikTok

Ads Manager says 100 purchases. You celebrate a little.

Two weeks later, 30 parcels are back in your office. The customers didn't answer the phone, changed their minds, or typed a wrong address.

Meta still counts 100 sales. And it's busy finding you more people like those 30.

Sound familiar? Then your cash on delivery tracking needs a second look.

**How should you track cash on delivery orders?** Send Purchase when the order is placed if most parcels are accepted, and report delivered orders as a second event. If many orders are refused, wait and send Purchase only after a phone confirmation. Waiting gives cleaner data, but fewer and later signals for your ads. Never send Purchase twice for one order.

> **Key takeaways**
> - A normal setup counts a COD sale **when the order is placed**, not when you get paid.
> - Meta has **no simple "undo"** for a Purchase you already sent.
> - **Confirming by phone first** is often the best middle way.
> - Meta accepts website events **up to 7 days old**. Delivery often takes longer.
> - Judge your ads by **delivered orders**, even if the platforms can't.

In this guide, you'll choose the right moment for your store and set it up. We'll also answer *"Can I remove a cancelled order from Meta?"*

So, why the wait? Let's begin.

## Why is cash on delivery tracking different?

With a card, paying and ordering happen together. With cash on delivery, they're days apart.

![Timeline of one cash on delivery order. Day 0: order placed. Day 1: confirmed by phone. Day 2: shipped. Day 5: delivered and paid, or refused and returned. A normal setup sends Purchase on day 0.](/assets/blog/cash-on-delivery-conversion-tracking-timeline.svg "The days are an example. Your Purchase event fires at the start, but you know the truth at the end.")

Your ad platform hears about the sale on day 0. You find out if it was real on day 5.

If refused orders were random, this wouldn't matter much. They usually aren't. One ad, one area or one product can bring many more refusals than the rest.

## When should you send the Purchase event?

You have three choices. None is perfect.

| Send Purchase when | Good | Bad | Best for |
|---|---|---|---|
| **The order is placed** | Fast, and the most events for Meta to learn from | Includes orders that get refused | Few refusals |
| **You confirm by phone** | Removes fake and careless orders | Someone must update every order quickly | Many fake orders |
| **The parcel is delivered** | Only real money | Slow, few events, and can pass the 7-day limit | Long history, high volume |

My suggestion for most stores: **start with option 1 and measure your refusal rate**. If it's high, move to option 2.

Option 3 sounds the cleanest, but be careful. [Meta's documentation](https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/server-event) says an event time can be up to 7 days before you send it. One event older than that makes the whole request fail. A slow courier can push you over the limit.

And don't "fix" that by sending today's date for an old order. You'd credit the sale to the wrong day.

## Can you remove a cancelled order from Meta?

Not in a simple way. The normal Conversions API adds events. It doesn't take one back.

Google is friendlier here:

| Platform | Can you correct a sale? | How |
|---|---|---|
| **GA4** | Yes | Send a `refund` event with the same `transaction_id` |
| **Google Ads** | Yes | Upload a conversion adjustment for that order ID |
| **Meta** | Not simply | Send a better event for delivered orders |
| **TikTok** | Not simply | Same idea as Meta |

That's why the moment you choose matters most for Meta and TikTok.

## How do you track delivered orders in Meta?

Keep Purchase as it is, and add a **second event** when the money arrives. Call it something clear, like `OrderDelivered`.

1. Export your delivered orders every day or two.
2. Send each one with the customer's phone or email, the value, the currency and the order number.
3. Use the name `OrderDelivered`, **not** `Purchase`. A second Purchase could count the sale twice.
4. In Events Manager, create a custom conversion from this event.
5. Add it as a column in your ad reports.

Now you can see which campaign brings parcels that people accept.

![Illustrative table comparing two campaigns. Campaign A has 100 orders, 85 delivered and 1,000 dollars spent, so each delivered order cost 11.76 dollars. Campaign B has 120 orders, 66 delivered and 1,000 dollars spent, so each delivered order cost 15.15 dollars.](/assets/blog/cash-on-delivery-conversion-tracking-campaigns.svg "Illustrative numbers. Campaign B wins in Ads Manager and loses in your bank account.")

Phone numbers do most of the matching for COD stores, because many customers never type an email. Meta needs the **country code** in front of every number, so check yours.

> **Recommended article:** [How to improve Meta Event Match Quality](/blog/event-match-quality)

## How do you reduce fake COD orders?

Tracking shows the problem. These steps shrink it:

- **Confirm by phone or message** before you ship.
- **Check the phone field.** Refuse numbers that are too short or too long.
- **Show the delivery cost early.** Surprises at the door cause refusals.
- **Offer a small discount for paying online.**
- **Note repeat refusers** and ask them to pay first.
- **Compare refusals by ad.** If one ad brings most of them, stop that ad.

## Which mistakes ruin COD tracking?

- **Sending Purchase twice.** Once at the order and again at delivery. Use one Purchase per order.
- **Comparing different days.** Ads Manager shows today's orders. Your courier's report shows last week's.
- **Waiting for "paid" without knowing it.** Some tools only send paid orders. A COD order may sit unpaid for a week, and you'll think tracking is broken.
- **Changing the moment in the middle of a campaign.** Purchases seem to drop overnight. Write down the date you change it.

## How do you set this up with Tagioo?

Here's exactly what happens today, so you can plan:

- **WooCommerce:** the browser event is sent on the thank-you page. On paid plans, the [plugin](/woocommerce) also sends a backend copy when the order reaches **Processing**. For cash on delivery, WooCommerce normally does that right away. Both copies share one order ID.
- **Shopify:** the [app](/shopify) sends the browser purchase at checkout. The backend copy goes out when Shopify marks the order as **paid**, which for COD can be days later.

Tagioo doesn't hold back the Purchase until delivery. To report delivered orders, use **Offline conversions** on the Pro or Enterprise plan: export your delivered orders, name the event `OrderDelivered`, validate the CSV file, and upload it to Meta. The [docs](/docs) list the columns.

## Sources and further reading

- [Meta: Server event parameters](https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/server-event): the 7-day limit and event IDs
- [Meta: Offline events with the Conversions API](https://developers.facebook.com/documentation/ads-commerce/conversions-api/offline-events): sending events that happen away from your site
- [Google Analytics: Measure ecommerce](https://developers.google.com/analytics/devguides/collection/ga4/ecommerce): the refund event

## Related questions

### Should COD orders count as purchases?

Yes, if most of them are delivered. Count them when the order is placed, then compare with delivered orders. If you see many refusals, confirm by phone before you send the event.

### Why does Facebook show more sales than I delivered?

Because Purchase was sent when customers ordered. Refused and cancelled parcels stay in the count.

### Will Meta optimize for delivered orders?

You can choose a custom conversion for a campaign, but it needs enough events to learn from. With only a few deliveries a week, use it for reporting and keep Purchase for optimization.

### How do I track COD refunds in GA4?

Send a `refund` event with the same `transaction_id` as the order. GA4 then lowers the revenue for it.

### What is a normal COD refusal rate?

It varies a lot by country, product and courier, so a general number won't help you. Measure your own for a month, then try to beat it.
