---
title: "Is Server-Side Tracking Worth It? A Simple Calculation"
description: "Is server-side tracking worth it for your store? Measure your gap, calculate cost and benefit with your own numbers, and see when you should skip it."
category: Getting started
art: marks | + Two ad platforms = Often worth it | - 10 orders a month = Not yet | + Your own numbers = Better than promises
keyword: is server-side tracking worth it
published: 2027-03-25
updated: 2027-03-25
summary: "Every vendor says yes. We're a vendor too, so let's do the math instead."
related: server-side-tagging-cost, conversions-api-cost, server-side-tracking-explained
featured: false
---
# Is Server-Side Tracking Worth It? A Simple Calculation

Somebody wants to sell you server-side tracking. "It pays for itself!"

You ask how they know. They show you a chart with an arrow that goes up.

Here's something better: five numbers from your own store and ten minutes. At the end, you may find out that you don't need it. That's a good result too.

**Is server-side tracking worth it?** Server-side tracking is worth it if you spend regularly on ads, use more than one platform, and a clear share of your real sales is missing in them. It's usually not worth it for new shops with few orders, or if you only want nicer reports. Compare the yearly cost with the ad budget that you'd steer better, not with the sales that become visible.

> **Key takeaways**
> - Newly **visible** sales aren't **new** sales.
> - First measure your **gap**. Then calculate.
> - Include **time**, not only the monthly fee.
> - Below about 50 orders a month, start with the **free apps**.
> - Test for **30 days** before you decide for a year.

In this guide, you'll calculate it with your own numbers. We'll also answer *"Which benefit can I really count on?"*

So, why the wait? Let's begin.

## What do you really get for your money?

Let's sort the promises.

| Benefit | How sure is it? |
|---|---|
| More of your real sales arrive on the ad platforms | **Likely**, if you have a technical gap |
| You see single orders and find mistakes faster | **Sure**, if your tool has a log |
| One place for several platforms | **Sure** |
| You control which data goes out | **Sure**, if you use it |
| Lower cost per sale | **Possible**. Nobody can promise it |
| A faster website | **Possible**, if you remove scripts |
| More sales overnight | **No** |

The most common trick: "After the setup, Meta showed 25% more purchases!" That's true. But those people had bought before as well. You just didn't see them.

## So where can real money come from?

From **better decisions**: yours and the platform's.

- **Yours:** you don't turn off a campaign that works, because now you see its sales.
- **The platform's:** Meta and Google learn from purchases. With more examples, they can find buyers more easily.

Both are real. Neither can be calculated exactly in advance. That's why we use a careful assumption below, and you put in your own.

## Is server-side tracking worth it for you? Five numbers

1. **Orders** per month in your shop
2. **Purchases** per month that Meta or Google received from the same time. Take the total in Events Manager, not the ones in Ads Manager
3. **Ad budget** per month
4. **Cost** of the tool per month
5. **Your time** for setup and care

![The calculation in four steps: find the gap, subtract refused consent, compare the ad budget with the yearly cost, test for 30 days.](/assets/blog/server-side-tracking-roi-steps.svg "Four steps, no chart with an arrow.")

### Step 1: Find the gap

`Gap = (orders − received purchases) ÷ orders`

Example: 400 orders, 316 received. The gap is 84 orders, or 21%.

### Step 2: Take away what you can't get back

People who refused the cookies stay missing. That's correct. Suppose 9% refused. Then about 12% remain, which is 48 orders. Not all of those will come back either. Calculate with **half**: 24 orders.

### Step 3: Compare with the ad budget

Example: $8,000 for ads each month, and $50 a month for the tool.

- Tool: $600 a year
- Setup and care: 25 hours at $40 = $1,000 in the first year
- **Total: $1,600**

Your ad budget for the year is $96,000. So the setup costs **1.7%** of the budget it's supposed to steer.

**The question is:** do you believe that better data makes your ads at least 1.7% better? With a gap of 12%, that's plausible. With a gap of 1%, it isn't.

### The same for a small shop

30 orders, $300 for ads a month, a tool for $30:

- Tool: $360 a year, plus the same 25 hours for $1,000
- **Total: $1,360** with $3,600 of ad budget. That's **38%**.

No. Please don't. Put the money into better photos, and use the free apps.

> **Recommended article:** [What does server-side tagging cost?](/blog/server-side-tagging-cost)

## When is server-side tracking worth it?

**Rather yes:**

- More than about 100 orders a month and a steady ad budget
- Two or more ad platforms
- Many customers on iPhones or with ad blockers
- Payment outside your site: PayPal, bank apps, pay later
- Cash on delivery, phone orders or leads from a CRM
- You decide about budgets every week based on the numbers

**Rather no:**

- New shop, few orders
- One platform, and its free app closes the gap
- Your sales come from Google search and repeat customers, not from ads
- The gap comes from refused cookies
- Nobody will look at the numbers

The limits of 50 and 100 orders are our rules of thumb. There's no study behind them.

## Which free steps come first?

Do these before you pay anybody:

1. Turn on the **server connection** in Shopify's or WooCommerce's Meta app.
2. Turn on **enhanced conversions** in Google Ads.
3. Remove **double** pixels.
4. Repair the **way back** from PayPal.
5. Look at your **banner**: does it really release the tags after "Accept"?

Then measure the gap again. Sometimes it's now so small that you're finished. Congratulations, you've saved $1,600.

> **Recommended article:** [Missing purchases and the thank-you page](/blog/missing-purchases-thank-you-page)

## How do you test it for 30 days?

1. Note your numbers from the **last 30 days**: orders, received purchases per platform, ad spend.
2. Set up the server, with a **free plan or trial**.
3. Change **nothing** in your campaigns for the first two weeks, as far as possible.
4. After 30 days, compare the **gap**, not the ROAS.
5. Ask yourself: did I make a decision that I wouldn't have made before?

Why not the ROAS? It rises just because more sales are visible. So compare it with total sales divided by total ad spend. Your shop system can't be fooled by tracking.

## Which numbers should you never use?

- **Average values from a vendor**, including us. Your customers aren't the average.
- **The ROAS before and after** as proof
- **"X% of all users have ad blockers."** What counts is your audience. A gardening shop isn't a shop for game consoles
- **The best month.** Take a normal one

## How do you set this up with Tagioo?

You can do the whole calculation without paying:

1. Test your shop with the free [tracking checker](/tracking-checker).
2. Create an account on the **Free plan**: 15,000 events in 30 days. For a small shop, that may be enough for the full test.
3. Compare your orders with **Event Logs** and the platforms.
4. Decide.

If your gap is small or your budget is low, stay with the free apps. If it's worth it, plans start at [$30 a month](/pricing). We'd rather have a customer in a year than a disappointed one next month.

## Sources and further reading

- [Google Ads Help: Enhanced conversions](https://support.google.com/google-ads/answer/9888656): a free step before the server
- [Meta for Developers: Conversions API](https://developers.facebook.com/docs/marketing-api/conversions-api/): what server events are used for
- [Google: Server-side tagging](https://developers.google.com/tag-platform/tag-manager/server-side/intro): benefits from Google's point of view

## Related questions

### How long until it pays off?

You see technical gaps closing within days. Give your campaigns at least some weeks before you judge them.

### Does server-side tracking increase sales?

Not directly. It shows more of the sales that you already have. Better decisions can then lead to more.

### Is it worth it with only Google Ads?

First try enhanced conversions and clean tags. If there's still a gap, a server can help.

### Is it worth it for lead generation?

Yes, if you send back which leads became customers. Without that, the benefit is smaller.

### What does it cost if I do it myself?

From $0 for a free plan to about $30 or more a month, plus your time. The time is usually the bigger part.

### Can I stop again?

Yes. Turn the old pixel back on at the same moment. With a container host, you keep your containers.
