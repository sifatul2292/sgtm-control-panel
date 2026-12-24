---
title: "Attribution Windows: Meta, Google, TikTok and GA4"
description: "An attribution window decides how long after an ad a sale still counts. Compare the 2026 windows for Meta, Google Ads, TikTok and GA4, with one worked example."
category: Comparisons
art: flow | Click = Monday | Sale = 10 days later | Credit = depends who you ask
keyword: attribution window
published: 2027-01-22
updated: 2027-01-22
summary: "One order. Three ad platforms. All of them say it was theirs. Here's how each one decides, side by side."
related: meta-attribution-settings, conversion-tracking-discrepancies, google-ads-primary-vs-secondary-conversions
featured: false
---
# Attribution Windows: Meta, Google, TikTok and GA4

Meta says it brought 40 sales. Google says 35. TikTok says 15.

That's 90. Your store had 60 orders.

Nobody is lying. Each platform is answering a different question, with a different clock.

**What is an attribution window?** An attribution window is the time after an ad click or view in which a sale still counts for that ad. If someone buys after the window closes, the ad gets no credit. Google Ads uses 30 days after a click by default. Meta and TikTok commonly use 7 days after a click plus 1 day after a view. GA4 looks back up to 90 days.

> **Key takeaways**
> - Each platform uses **its own window** and only sees **its own ads**.
> - That's why you **can't add the numbers together**.
> - A longer window shows more sales. It doesn't **create** more sales.
> - Match the window to how long your customers take to decide.
> - Use your **store's paid orders** as the total. Always.

In this guide, you'll see the windows side by side and follow one order through all four tools. We'll also answer *"Which attribution window is best for ecommerce?"*

So, why the wait? Let's begin.

## What are the default windows?

As of December 2026:

| | After a click | After a view or engagement | What you can change |
|---|---|---|---|
| **Google Ads** | 30 days | Separate, shorter windows | Per conversion action |
| **Meta Ads** | 7 days | 1 day | Per ad set |
| **TikTok Ads** | 7 days | 1 day | Per ad group: 1 or 7 days click, view off or 1 day |
| **GA4** | 90 days for key events | GA4 doesn't see ad views on Meta or TikTok | 30, 60 or 90 days for the property |

Defaults can differ by campaign type, and platforms change them. Look in your own account before you report a number.

## What happens to one order?

Meet Anna. She buys running shoes for $90.

![Timeline. Day 1: Anna clicks a Meta ad. Day 5: she sees a TikTok ad but doesn't click. Day 9: she clicks a Google ad. Day 10: she buys. Meta's 7-day click window has closed. TikTok's 1-day view window has closed. Google counts the sale. GA4 can credit the Google click and still sees the Meta click inside its 90 days.](/assets/blog/attribution-windows-meta-google-tiktok-ga4-timeline.svg "One order, ten days, four answers.")

- **Meta:** the click was nine days before the sale. With a 7-day window, Meta doesn't count it.
- **TikTok:** she only saw the ad, five days before. Outside the 1-day view window. Not counted.
- **Google Ads:** she clicked yesterday. Counted.
- **GA4:** it knows both clicks, if she accepted cookies and used one browser. It decides how to share the credit.

Now change one detail. Anna buys on **day 6**, after the Meta click and the TikTok view. Meta counts it. TikTok counts it too, because the view was yesterday. **One order, two platforms, two sales.**

That's not a tracking bug. It's how windows work.

## Why can't you add the platforms together?

Google Ads doesn't know about Anna's Meta click. Meta doesn't know about her Google click. Each one honestly says: *"She saw my ad, and she bought."*

So never report "Meta plus Google plus TikTok" as your sales. Use this instead:

**Total revenue from your store ÷ total ad spend on all platforms**

Some call it blended ROAS or MER. It has no window, and no platform can improve it with a setting.

> **Recommended article:** [Why your conversion numbers don't match](/blog/conversion-tracking-discrepancies)

## Which attribution window should you use?

Ask one question: **how long do your customers think before they buy?**

Google Ads can tell you. Open the attribution section and look for the report about days to conversion. If almost everyone buys within five days, a 7-day window is enough. If a quarter need three weeks, a short window hides real sales.

| What you sell | Typical decision | A sensible window |
|---|---|---|
| Phone cases, snacks, gifts | Minutes to a day | 1 to 7 days after a click |
| Clothes, beauty | A few days | 7 days |
| Furniture, electronics | One to four weeks | 30 days where you can choose it |
| Mattresses, courses, B2B | Weeks or months | 30 to 90 days, plus your own records |

These are starting points, not rules. Your own report beats any table.

## How do you change each window?

- **Google Ads:** Goals, then Conversions, then open the conversion action and edit the **click-through conversion window**. [Google says](https://support.google.com/google-ads/answer/3123169) the change only affects conversions from then on.
- **Meta:** open the ad set and look for the attribution setting. Meta changed what counts as a click in 2026.
- **TikTok:** choose it when you create the ad group. [TikTok's current options](https://ads.tiktok.com/resources/help/article/about-the-attribution-window-on-tiktok-ads-manager) are 1 or 7 days after a click.
- **GA4:** Admin, then **Attribution settings**, then the key event lookback window.

> **Recommended article:** [Meta attribution settings in 2026](/blog/meta-attribution-settings)

## How do you compare platforms fairly?

1. **Use the same click window** where you can. 7 days works on Meta, TikTok and Google Ads.
2. **Leave out views** for this comparison.
3. **Wait** until the window has closed. Last week's Google clicks can still bring sales next week.
4. **Compare the direction.** If you raise Meta's budget by 50% and your store's total doesn't move, the platform's report doesn't matter much.

The best answer comes from a test: pause a channel in one region, or run the platform's own lift study, and see if sales change.

## Does server-side tracking make windows longer?

No. A window is a rule inside the ad platform.

It can help a sale **inside** the window get matched. Say Anna clicks on day 1 and buys on day 6. If the browser already deleted the click cookie, the platform can't connect the two. A longer-lasting first-party cookie, or an email address she shared at checkout, can.

> **Recommended article:** [Safari ITP and your cookies](/blog/safari-itp-ios-tracking)

## How do you set this up with Tagioo?

Tagioo doesn't change any window and doesn't decide who gets the credit. It makes sure that each platform gets the same order once, with the same order ID and value.

That gives you one clean starting point. When numbers differ, you know it's the window and not a lost or doubled purchase. **Purchase Inspector** shows which events arrived for an order.

Works with [WooCommerce](/woocommerce) and [Shopify](/shopify). See the [plans](/pricing), or start free.

## Sources and further reading

- [Google Ads Help: Conversion windows](https://support.google.com/google-ads/answer/3123169): defaults and what happens when you change them
- [Google Analytics Help: Attribution settings](https://support.google.com/analytics/answer/10597962): lookback windows in GA4
- [TikTok: About the attribution window](https://ads.tiktok.com/resources/help/article/about-the-attribution-window-on-tiktok-ads-manager): current options
- [Meta: Changes to click attribution](https://www.facebook.com/business/news/click-attribution): what a click means since March 2026

## Related questions

### Which attribution window is best for ecommerce?

7 days after a click is a good start for most stores. Use a longer one if your customers need weeks to decide.

### What does 7-day click, 1-day view mean?

A sale counts if the person clicked your ad in the last seven days, or saw it in the last day without clicking.

### Is a lookback window the same as an attribution window?

In practice, yes. GA4 uses the word lookback, because it looks back from the sale to find earlier visits.

### Why do Meta and Google both claim the same sale?

The shopper interacted with both ads within both windows. Each platform only knows about its own ad.

### Should I use the longest window?

Only if people really take that long. A very long window gives your ads credit for sales they had little to do with.
