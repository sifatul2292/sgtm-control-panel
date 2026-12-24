---
title: "Black Friday Tracking Checklist: Six Weeks, 20 Checks"
description: "Black Friday tracking checklist for online stores: what to test six weeks before, when to freeze changes, what to watch on the day and what to do after."
category: Ecommerce
art: flow | 6 weeks before = Repair | *2 weeks before = Freeze | Friday = Watch, don't touch
keyword: black friday tracking checklist
published: 2027-03-28
updated: 2027-03-28
summary: "The best day to repair your tracking is six weeks ago. The worst is Friday at 11."
related: server-side-tracking-checklist, server-side-tracking-mistakes, conversion-tracking-discrepancies
featured: false
---
# Black Friday Tracking Checklist: Six Weeks, 20 Checks

It's Black Friday, 11:14 a.m. Orders are pouring in. Meta shows zero.

You have two choices. Raise the budget blindly, or stop ads that may be doing great. Your developer is on vacation. Your agency has 40 other clients with the same problem.

This checklist exists so that you'll be drinking coffee at 11:14.

**What should be on a Black Friday tracking checklist?** A Black Friday tracking checklist covers four phases: repair and test the tracking six weeks before, check limits and discounts three weeks before, freeze all changes about ten days before, and compare orders with purchases during the day. Afterwards, wait for late conversions before you judge your campaigns. The key test is one real order with the real discount.

> **Key takeaways**
> - Test with the **real discount**. Wrong values start there.
> - Check the **limits** of your tracking plan before the traffic comes.
> - **Freeze** the theme, apps and tags about ten days before.
> - On the day, trust your **shop's orders**, not the ad report.
> - Judge the campaigns a **week later**, not on Saturday.

In this guide, you'll get a plan by weeks. We'll also answer *"What do I do if tracking fails on the day?"*

So, why the wait? Let's begin.

![Timeline: six weeks before repair and test, three weeks before check limits and discounts, ten days before freeze changes, on the day watch, one week after judge the results.](/assets/blog/black-friday-tracking-checklist-timeline.svg "Most of the work happens when nobody is thinking of Black Friday yet.")

## Black Friday tracking checklist, six weeks before: repair (checks 1 to 7)

1. **Compare one normal week.** Orders in the shop against GA4, Meta, Google Ads and TikTok. Write down the gap. That's your normal.
2. **Place three test orders** with your three most common payment methods.
3. **Search for doubles.** One order, one purchase on each platform.
4. **Check the access.** Who can publish in Tag Manager? Who can create a new token? Do they still work here?
5. **Check the ends.** Until when are the certificate of your tracking domain, your domain itself and your credit card at the tracking host valid?
6. **Fill your audiences.** Remarketing lists need weeks to grow. Start them now.
7. **Repair what's broken.** Now is the time. In three weeks, it isn't.

The credit card isn't a joke. A server that's switched off because of a card that expired in October is very embarrassing in November.

> **Recommended article:** [Server-side tracking checklist](/blog/server-side-tracking-checklist)

## Three weeks before: prepare (checks 8 to 13)

8. **Test the discount.** Create a hidden test discount with the same rules. Order with it. Does the platform receive the price **after** the discount?
9. **Test bundles and gifts.** "Buy 2, get 1 free" likes to create products with a price of 0 or a negative line.
10. **Check your limits.** How many requests or events does your tracking plan allow? What happens at the limit: extra cost, a warning, or a stop?
11. **Prepare your UTM names.** One list for emails, ads and influencers. Lowercase.
12. **Test new landing pages.** Is Tag Manager on them? Does the cookie banner appear? Do click IDs survive?
13. **Look at your attribution settings,** and write them down. Then you compare the same thing next year.

### How do you calculate your limit?

`Events per normal day × factor for the sale × number of days`

Example: 12,000 events on a normal day. You expect five times the traffic on four days: 12,000 × 5 × 4 = **240,000 events**, on top of the rest of the month.

If your plan ends at 500,000, and you usually need 360,000, that's not enough. Upgrade a week earlier, not at 11:14.

> **Recommended article:** [UTM parameters for ecommerce](/blog/utm-parameters-ecommerce)

## Ten days before: freeze (checks 14 and 15)

14. **Nothing changes anymore.** No new theme, no new checkout app, no new banner, no "small tag". Tell everybody, including the agency and the helpful cousin.
15. **Save a copy.** In Tag Manager, write a clear name on the live version, for example `LIVE before Black Friday`. If something breaks, you can go back to it with two clicks.

Something really must change? Then one thing, in the morning, with a test order afterwards.

## On the day: watch (checks 16 to 18)

16. **The first order.** Look at it on every platform. Value, currency, once.
17. **Every two to three hours:** compare orders with purchases. Your usual gap is fine. A new gap isn't.
18. **Don't panic about delays.** GA4 and Google Ads need hours. With heavy traffic, it can take longer. Meta's Events Manager is usually faster.

| You see | It's probably | Do this |
|---|---|---|
| All platforms at zero, orders are coming | Server, Tag Manager or banner | Use the emergency plan |
| One platform at zero | Its token or its tag | Repair only that one |
| All 20% lower than usual | Delay, or more visitors who refuse | Wait two hours |
| More purchases than orders | A new app or a second pixel | Find it and turn it off |
| GA4 behind, Meta fine | Processing time | Leave it alone |

## What do you do if tracking fails on the day?

1. **Breathe.** Your shop still sells. That's the most important thing.
2. **Ask:** what has changed in the last 24 hours? Undo it.
3. **Go back** to the saved version in Tag Manager.
4. **Don't stop good campaigns** because of zero purchases. Look at the total: orders per hour against ad spend per hour.
5. **Don't raise budgets much** either while you're blind.
6. **Note the times**, from when to when data is missing.
7. **Send orders later,** if your setup allows it. Meta accepts web events up to 7 days old. Use the original time and order number.

Print this list. If the internet is part of the problem, you'll be glad.

## A week later: judge (checks 19 and 20)

19. **Wait at least seven days.** Many sales are credited late. On Saturday, every campaign looks worse than it was.
20. **Compare three numbers:** total sales in the shop, total ad spend, and sales per platform. Then subtract the **returns**, which come in December.

Then write one page: what broke, what helped, what you'd do earlier. Next year, you'll love yourself for it.

> **Recommended article:** [Attribution windows compared](/blog/attribution-windows-meta-google-tiktok-ga4)

## What if you only start two weeks before?

Then leave out everything that's nice to have. Do only this:

1. One real order with the **real discount**
2. Turn off **double** pixels
3. Check the **limit** and the credit card
4. Save the **live version**
5. Then freeze

Please don't start with a completely new tracking setup now. Do that in January, when it's quiet and the coffee is warm.

## How do you set this up with Tagioo?

- **Limit:** you see your events in the dashboard. Starter includes 500,000 events a month, Pro 2 million, Enterprise 5 million. Free includes 15,000 in 30 days, so upgrade before the sale if you're close.
- **Test:** click **Run tracking test**, then place an order with the discount and look at it in **Event Logs**.
- **On the day:** keep **Event Logs** open. A warning appears there if today's purchases fall far below your average of the last seven days. A strong sale can hide a gap, so compare with your orders too.
- **Backup:** on paid plans, your shop's backend reports paid orders that the browser missed.

New to Tagioo? Start at least four weeks before the sale. [Compare the plans](/pricing).

## Sources and further reading

- [Tag Manager Help: Publishing and versions](https://support.google.com/tagmanager/answer/6107163): name versions and go back
- [Meta for Developers: Using the Conversions API](https://developers.facebook.com/docs/marketing-api/conversions-api/using-the-api): events up to 7 days old
- [Google Analytics Help: Data freshness](https://support.google.com/analytics/answer/11198161): how long GA4 needs

## Related questions

### When should I start with the preparation?

Six weeks before is comfortable. Four is okay. Two is only enough for the short list.

### Should I count sales with or without the discount?

Send what the customer pays, so the price after the discount.

### Why is GA4 so slow on Black Friday?

GA4 always needs time to process data. With a lot of traffic, it can take longer. Look at the real-time report and your shop.

### Can I install a new pixel in Black Friday week?

Better not. If you must, test it with a real order and tell everyone who works on the shop.

### Do I need more server power?

If you host the tracking yourself, yes, test it before. With a hosted service, ask about the limit of your plan.

### Does this also work for Christmas or Singles' Day?

Yes. Use the same plan and move the dates.
