---
title: "Google Ads Primary vs Secondary Conversions Guide"
description: "Primary vs secondary conversions in Google Ads: primary ones steer your bids, secondary ones only report. See which to choose for a store, and how to change it."
category: Google
art: marks | + Purchase = primary | + Add to cart = secondary | - Two purchase actions = double counting
keyword: primary vs secondary conversions
published: 2027-01-19
updated: 2027-01-19
summary: "One wrong click here and Google spends your budget on people who add to cart and never buy. Check your settings in five minutes."
related: google-ads-server-side-tracking, enhanced-conversions-not-working, google-ads-conversion-linker
featured: false
---
# Google Ads Primary vs Secondary Conversions Guide

Google Ads says you got 90 conversions this week. Your store has 30 orders.

You didn't do anything wrong with your ads. You did something wrong with one little setting: Google is counting page views, add to carts and purchases as if they were the same.

Worse, it's bidding on them too.

**What are primary and secondary conversions in Google Ads?** Primary conversions are the actions Google Ads counts in the Conversions column and uses for bidding. Secondary conversions are for observation. They appear only under All conversions. An online store should normally have one primary conversion, the purchase, and keep steps such as add to cart as secondary.

> **Key takeaways**
> - **Primary** steers your budget. **Secondary** is for looking.
> - Most stores need **one primary conversion: purchase**.
> - **Two purchase actions** set to primary count every sale twice.
> - A secondary action inside a **custom goal** is still used for bidding.
> - After a big change, give bidding **one or two conversion cycles** to settle.

In this guide, you'll check your settings and fix them. We'll also answer *"Can I have more than one primary conversion?"*

So, why the wait? Let's begin.

## Primary vs secondary conversions: what's the difference?

| | Primary | Secondary |
|---|---|---|
| **Shown in** | Conversions | All conversions |
| **Used for bidding** | Yes, if its goal is used for bidding | No, with one exception |
| **Use it for** | What earns money | What helps you understand |
| **Store example** | Purchase | Add to cart, begin checkout |
| **Lead example** | Qualified lead | Form start, page visit |

The exception matters. [Google says](https://support.google.com/google-ads/answer/11461796) that a secondary action inside a **custom goal** is used for bidding anyway. If you've ever built a custom goal, look inside it.

![Flow diagram. Purchase is set to primary, appears in the Conversions column and steers Smart Bidding. Add to cart is set to secondary, appears only in All conversions and doesn't affect bids.](/assets/blog/google-ads-primary-vs-secondary-conversions-flow.svg "Primary drives the car. Secondary sits in the back and takes notes.")

## Which conversions should be primary for a store?

| Action | Setting | Why |
|---|---|---|
| **Purchase**, from your main tag | **Primary** | It's what you want more of |
| **Purchase**, imported from GA4 | Secondary | Good for comparing. Primary would count the sale twice |
| **Begin checkout** | Secondary | Useful to watch |
| **Add to cart** | Secondary | Many people add and leave |
| **Newsletter signup** | Secondary | Nice, but it isn't a sale |
| **Page view** | Remove it | It tells you nothing about money |

## What if you don't have enough purchases yet?

This is the honest exception. A new store with three sales a month gives Google little to learn from.

Some advertisers make **begin checkout** or **add to cart** primary for a while. It can help a campaign get going. It also teaches Google to find people who fill carts.

If you do it:

1. Choose the step **closest** to the purchase.
2. Don't make both that step **and** the purchase primary.
3. Put a date in your calendar to switch back.

## How do you check and change your settings?

1. In Google Ads, open **Goals**, then **Conversions**, then **Summary**.
2. Open each goal. You'll see its conversion actions.
3. Look for the words **Primary** or **Secondary** next to each one.
4. Click the action, and find **Conversion action optimization**.
5. Choose **Primary** or **Secondary (observe only)**, and save.

Changing a conversion that comes from GA4? Do it in Google Ads. Google says these start as secondary and can only be made primary there.

This video shows how to choose:

@[youtube](7onTPXdIkDE "Primary vs. Secondary Conversions in Google Ads Explained (Scott Redgate)" 2026-09-24)

## How do you spot double counting?

Look at your purchase goal. How many **primary** purchase actions do you see?

If there are two, such as "Purchase" from your tag and "purchase" from GA4, then every order counts twice. Your return on ad spend looks fantastic. It isn't.

To confirm:

1. Pick a closed week.
2. In the campaigns table, open **Segment**, then **Conversions**, then **Conversion action**.
3. Compare the two purchase rows. Are they nearly the same number? That's one sale, counted twice.

Keep the one with the best data: the right value, order ID and enhanced conversions. Set the other to secondary. Don't delete it right away, because you lose the comparison.

> **Recommended article:** [Enhanced conversions not working](/blog/enhanced-conversions-not-working)

## What happens after you change it?

- **Your Conversions number drops.** If you removed double counting, that's good news. Warn your boss or client first.
- **Bidding needs time.** Google suggests one to two conversion cycles after a big change. A cycle is the time from a click to a sale.
- **Targets may be wrong now.** A target ROAS that was set on doubled sales is too high. Adjust it together with the fix.
- **Old and new weeks don't compare.** Write down the date.

Don't make this change in the middle of your biggest sale of the year.

## How do you set this up with Tagioo?

Tagioo's Google Ads template sends the **purchase** with its value, currency and order ID through your server container, plus dynamic remarketing.

In Google Ads:

1. Create one purchase conversion action and set it to **Primary**.
2. Enter its details in the Tagioo setup guide.
3. Set any other purchase action, such as an old plugin or a GA4 import, to **Secondary**.
4. Place a test order and check the diagnostics.

You can test this on the [Free plan](/pricing). Works with [WooCommerce](/woocommerce) and [Shopify](/shopify).

> **Recommended article:** [Google Ads server-side tracking](/blog/google-ads-server-side-tracking)

## Sources and further reading

- [Google Ads Help: Primary and secondary conversion actions](https://support.google.com/google-ads/answer/11461796): the official definitions
- [Google Ads Help: Use a transaction ID to minimize duplicates](https://support.google.com/google-ads/answer/6386790): stop the same order counting twice

## Related questions

### Can I have more than one primary conversion?

Yes. It makes sense when they're different results, such as an online purchase and a phone order. It doesn't make sense for two tags that report the same sale.

### Do secondary conversions affect Smart Bidding?

Normally not. They do if they're part of a custom goal that your campaign uses.

### Why are my conversions higher than my orders?

Check for two primary purchase actions, primary steps like add to cart, and tags without a transaction ID.

### Should a GA4 conversion be primary or secondary?

If you also use the Google Ads tag, keep GA4 as secondary. If GA4 is your only source, make it primary.

### Does changing to secondary delete old data?

No. The action keeps recording. It moves out of the main Conversions column and stops steering bids.
