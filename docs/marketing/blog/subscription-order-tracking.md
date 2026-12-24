---
title: "Subscription Order Tracking: Should Renewals Count as Purchases?"
seoTitle: "Subscription Order Tracking: Do Renewals Count?"
description: "Subscription order tracking gets messy when renewals arrive as new purchases. Learn what to send for the first order, renewals and trials on each platform."
category: Ecommerce
art: flow | First order = Purchase | Renewals = Own event | Ads = Learn from new buyers
keyword: subscription order tracking
published: 2027-01-30
updated: 2027-01-30
summary: "Month seven of a coffee subscription isn't a new customer. Your ad platform may not know that."
related: meta-standard-events, conversion-tracking-discrepancies, server-side-tracking-explained
featured: false
---
# Subscription Order Tracking: Should Renewals Count as Purchases?

Maria subscribed to your coffee in January. Every month, her card is charged and a new order appears.

It's July now. Maria hasn't visited your site since winter. But this morning, Meta reports a new purchase from Maria.

Great ad? No. Great coffee.

**How should subscription order tracking work?** In subscription order tracking, send the first order as a normal purchase and keep automatic renewals out of that event. A renewal happens without an ad click or a store visit, so counting it as a purchase makes your ads look better than they are. Send renewals under their own event name, or leave them in your subscription app.

> **Key takeaways**
> - The **first order** is a purchase. Send it as one.
> - **Renewals** are new orders in Shopify and WooCommerce, but not new customers.
> - Browser pixels **never see** renewals. Backend tools do.
> - Renewals counted as purchases **inflate ROAS** and confuse bidding.
> - Check your tool now. Many send every paid order without asking.

In this guide, you'll decide what to send, and check what you send today. We'll also answer *"How do I show the ad platform what a subscriber is worth?"*

So, why the wait? Let's begin.

## Why is subscription order tracking different?

A normal order has a visitor, a browser and a thank-you page. A renewal has none of that. It's a machine charging a card at 3 a.m.

[Shopify's documentation](https://shopify.dev/docs/apps/build/purchase-options/subscriptions/contracts) describes it like this: at renewal time, the subscription app starts a billing attempt, and a **new order** is created.

| | First order | Renewal |
|---|---|---|
| Customer visits the store | Yes | No |
| Thank-you page opens | Yes | No |
| Browser pixel fires | Yes | No |
| New order in Shopify or WooCommerce | Yes | Yes |
| Backend tool sees a paid order | Yes | Yes |

![The first order goes through the browser and is sent as a purchase. Each renewal is created by the subscription app without a visit. A backend tool sees both as paid orders and needs a rule to tell them apart.](/assets/blog/subscription-order-tracking-flow.svg "For a backend tool, both look like a paid order.")

So a store with only a browser pixel has no renewal problem. The problem starts when you add a tool that reads orders from the backend, which is a good idea for all other reasons.

## What happens if renewals count as purchases?

Let's use an example. You get 100 new subscribers a month at $30. After six months, about 400 renewals arrive per month as well.

| | Purchases reported | Really new |
|---|---|---|
| Month 1 | 100 | 100 |
| Month 6 | 500 | 100 |

Not every renewal gets credited to an ad. The person must have clicked or seen one within the attribution window. But subscribers do see your ads, and some of those renewals get credited.

Three things go wrong:

1. **Your ROAS rises** although your ads didn't improve.
2. **Bidding learns the wrong lesson.** It finds people who look like your existing subscribers, or who *are* your subscribers.
3. **You can't see a real problem.** New sales fall, renewals hide it.

## What should you send for each order?

| Order | Meta | Google Ads | GA4 |
|---|---|---|---|
| First order | Purchase | Purchase, primary | `purchase` |
| Free trial start | StartTrial | Own action, usually secondary | Custom event |
| Renewal | Nothing, or a custom event such as `Renewal` | Nothing, or a secondary action | Custom event, or a separate property |
| Customer buys something extra | Purchase | Purchase, primary | `purchase` |

Meta also has a standard event called **Subscribe**. Meta describes it as the start of a paid subscription. If you use it, send it together with the first Purchase, not for every renewal.

There isn't one official rule for renewals. Tools handle them differently, and mobile app tools often send every renewal on purpose. What matters is that **you** decide, and that your Purchase event means one thing.

> **Recommended article:** [Meta standard events: the full list](/blog/meta-standard-events)

## How do you show what a subscriber is worth?

Here's the fair objection: a $30 first order looks weak, but the average subscriber stays eight months. Shouldn't the ad platform know?

Yes. But don't tell it through renewals. Use one of these:

- **Adjust your target.** If a subscriber brings $240 on average, you can accept a lower first-order ROAS.
- **Send an expected value** with the first order, for example $90 instead of $30. Be careful. Your reported revenue is then an estimate. Write that down for your future self.
- **Use a separate campaign** for subscriptions with its own target.

Start with the first. It needs no code.

## How do you check what you send today?

1. In your subscription app, find an order that renewed **yesterday**.
2. Copy its order number.
3. In GA4, open **Explore** and search for that number as **Transaction ID**.
4. In your server-side tool, search the event log for the same number.
5. In Meta Events Manager, compare purchases per day with your new orders per day.

If the renewal is in GA4 or in your log as `purchase`, your setup counts renewals.

## How do you separate renewals?

**In your tracking app:** look for a setting such as "exclude recurring orders". Several apps have one.

**With order tags:** many subscription apps add tags such as "Subscription First Order" and "Subscription Recurring Order". Your tool can use them, if it reads tags.

**In your own integration:** ask your developer to look at the source of the order in Shopify's data. Renewals don't come from the online store. In WooCommerce Subscriptions, the renewal order is linked to its subscription, and code can check that.

> **Recommended article:** [Why your conversion numbers don't match](/blog/conversion-tracking-discrepancies)

**In GA4:** if renewals must be there, use a custom event name. `purchase` should stay for real purchases.

## How do you set this up with Tagioo?

You should know this before you connect a subscription store.

- **First orders** on [Shopify](/shopify) and [WooCommerce](/woocommerce) work like any other order: the browser sends the purchase, and on paid plans the backend sends a backup copy with the same order ID.
- **Renewals on Shopify:** Tagioo looks at the source of each paid order. When Shopify marks it as a subscription renewal, no purchase is sent to Meta or GA4.
- **Renewals on WooCommerce:** Tagioo doesn't separate them today. A renewal has no browser purchase, so it looks like a missed sale and can be sent as one.

One limit on Shopify: some subscription apps create renewals that look like normal orders. Those can still be sent. So check your first renewals in **Event Logs → Conversion Inspector**.

In the Day view, it tells you how many of today's orders were left out, and why.

If renewals are a large part of your WooCommerce orders, write to hello@tagioo.com before you rely on the backend orders.

> **Recommended article:** [Server-side tracking explained](/blog/server-side-tracking-explained)

## Sources and further reading

- [Shopify developer docs: Subscription contracts](https://shopify.dev/docs/apps/build/purchase-options/subscriptions/contracts): how a renewal creates a new order
- [Meta for Developers: Pixel reference](https://developers.facebook.com/docs/meta-pixel/reference): Purchase, Subscribe and StartTrial
- [WooCommerce: Subscriptions developer docs](https://woocommerce.com/document/subscriptions/develop/): how renewal orders are linked

## Related questions

### Do browser pixels track subscription renewals?

No. Nobody opens a page during a renewal, so no pixel runs.

### Should I use Subscribe or Purchase for the first order?

Purchase, because your bidding and reports are built on it. You can send Subscribe as an extra event.

### Why does my ROAS go up every month?

If your subscriber base grows and renewals count as purchases, that can be the reason. Check one renewal order.

### Can I exclude existing subscribers from my ads?

Yes. Upload a customer list and exclude it, within the privacy rules that apply to you.

### Do renewals count against my event limit?

If your tool sends them, they usually do. Another reason to decide on purpose.

### What about failed renewals?

Don't send them. Only paid orders are sales.
