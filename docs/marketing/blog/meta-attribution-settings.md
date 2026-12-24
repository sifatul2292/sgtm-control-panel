---
title: "Meta Attribution Settings in 2026: What Changed"
description: "Meta attribution settings changed in 2026. Clicks now mean link clicks; likes and saves moved to engage-through. See what to choose and how to compare."
category: Meta
art: marks | + Link click = click-through | + Like or save = engage-through | + Saw the ad = view-through
keyword: meta attribution settings
published: 2027-01-21
updated: 2027-01-21
summary: "Your Meta results dropped, but your store's orders didn't. A change in what counts as a click may be the whole story."
related: attribution-windows-meta-google-tiktok-ga4, conversion-tracking-discrepancies, meta-purchases-not-matching-shopify
featured: false
---
# Meta Attribution Settings in 2026: What Changed

Last year, your campaign showed 80 purchases a week. This year it shows 60. Your store sells the same as before.

Did your ads get worse? Did your tracking break?

Maybe neither. Meta changed what it calls a click.

**What are Meta attribution settings?** Meta attribution settings decide how long after someone interacts with your ad a sale still counts for it. There are three kinds of interaction: click-through, engage-through and view-through. Since March 2026, click-through only includes link clicks for website and in-store conversions. Likes, shares, saves and other clicks count as engage-through.

> **Key takeaways**
> - A **click now means a link click**. Before, a like or a share counted too.
> - Likes, saves and shares moved to **engage-through attribution**.
> - The setting changes **what Meta counts and what it learns from**, not what you sold.
> - Don't compare a week from before the change with a week after it, unless you split the numbers.
> - Use **Compare attribution settings** to see each type in its own column.

In this guide, you'll learn what each setting does and which one to choose. We'll also answer *"Why did my Meta conversions drop?"*

So, why the wait? Let's begin.

## What do the Meta attribution settings mean?

![Three rows. Click-through: a person clicks the link in your ad and later buys. Engage-through: a person likes, saves, shares or watches at least five seconds of the video and later buys. View-through: a person only sees the ad and later buys.](/assets/blog/meta-attribution-settings-types.svg "Three ways an ad can get credit. Only the first one brings a visitor straight to your store.")

| Type | What the person did | How strong is the proof? |
|---|---|---|
| **Click-through** | Clicked the link to your store | Strong. They came to you |
| **Engage-through** | Liked, shared, saved, clicked something else, or watched the video for 5 seconds | Medium. They noticed you |
| **View-through** | The ad was on their screen | Weak. They may have bought anyway |

None of them proves that the ad **caused** the sale. They only show that both things happened close together.

## What changed in March 2026?

Meta explained it in [its own announcement](https://www.facebook.com/business/news/click-attribution) on March 3, 2026:

- **Click-through** is now only for link clicks.
- Sales after a share, a save or a like moved to **engage-through**. That's the new name for engaged-view.
- For video, an engaged view now starts at **5 seconds**. It was 10 before.
- **Billing didn't change.**

Meta's reason is a good one. Tools like Google Analytics only see link clicks. With the same definition, the numbers should be closer.

Earlier in 2026, industry sites also reported that the 7-day and 28-day **view** windows disappeared from Meta's reporting API. If an old report or spreadsheet suddenly has empty columns, look there first.

## Why did your Meta conversions drop?

Picture someone who **saves** your ad on Monday and buys on Thursday.

- **Before:** a save was a click. With a 7-day click setting, the sale counted.
- **Now:** a save is engage-through. If that window is one day, Thursday is too late.

Same shopper. Same order. One conversion less in your report.

So check in this order:

1. **Did orders in your store fall too?** If not, it's a counting question.
2. **Did only one type fall?** Compare click-through with engage-through.
3. **Did it fall on one exact day?** Then look for a change in your tracking on that day.

> **Recommended article:** [Why your conversion numbers don't match](/blog/conversion-tracking-discrepancies)

## Which attribution setting should you choose?

You'll find it in your ad set, close to the performance goal. Meta offers different options depending on your goal, so look at what your account shows.

| Your store | A sensible start | Why |
|---|---|---|
| **Low price, quick decision** | A short click window, such as 1 day | People buy at once or not at all |
| **Normal products** | 7-day click, with the default extras | Gives Meta more sales to learn from |
| **Expensive or considered products** | 7-day click | People compare for days |
| **Big remarketing campaigns** | Click only, or read view-through apart | These people know you already, so views get easy credit |

Two more tips:

- **Don't change it every week.** You'll never know if the ad or the setting changed your numbers.
- **Don't choose a setting because it shows more sales.** It doesn't create any.

## How do you compare attribution settings?

1. Open **Ads Manager**.
2. Click **Columns**, then **Compare attribution settings**.
3. Select click, engaged and view options.
4. Click **Apply**. Each one gets its own column.

Now you can say something useful, like: *"We have 60 purchases. 41 after a link click, 8 after engagement, 11 after only a view."*

If most of your results come from views, be careful before you double the budget.

This video explains why attribution matters for your decisions:

@[youtube](O830wjwFYzk "If You Don't Understand Attribution, You Don't Understand Meta Ads (Dr. Matt Shiver)" 2026-11-03)

## Does better tracking change your attribution?

It changes how many sales Meta **can** match, not the rules.

If a purchase never reaches Meta, no window will count it. If it arrives without a click ID, email or phone number, Meta may not know whose purchase it was.

So fix it in this order: first send every purchase once, then send good customer details, then discuss windows.

> **Recommended article:** [Meta CAPI parameters explained](/blog/meta-capi-parameters)

## How do you set this up with Tagioo?

Attribution settings live in Meta, and Tagioo can't change them. What Tagioo does is get the purchases there: from the browser and from your server, with one shared event ID and the customer details Meta uses for matching.

Late orders matter here too. The backend purchase carries a time, so Meta can place it in the right window.

Set it up with the [WooCommerce plugin](/woocommerce) or the [Shopify app](/shopify). The [Free plan](/pricing) is enough for a test.

## Sources and further reading

- [Meta: Simplifying ad measurement for a social-first world](https://www.facebook.com/business/news/click-attribution): the official March 2026 announcement
- [Search Engine Land: Meta's click and engage-through updates](https://searchengineland.com/meta-introduces-click-and-engage-through-attribution-updates-470629): independent coverage
- [Jon Loomer: How Meta ads attribution works in 2026](https://www.jonloomer.com/meta-ads-attribution-2026/): examples for each type

## Related questions

### What is engage-through attribution?

It gives credit to an ad when someone interacted with it without clicking the link, such as a like, a save, a share or five seconds of video, and then converted.

### Is 1-day view worth using?

It can help Meta learn, but the proof is weak. Read those sales in their own column before you trust them.

### Can I still use 28-day click?

Industry reports say you can still see it as a comparison column, but not optimize for it. Check your own Compare attribution settings menu.

### Does changing the attribution setting restart learning?

A major change to an ad set can send it back into the learning phase. Change it when you create a new ad set if you can.

### Why does GA4 still show fewer Meta sales?

GA4 doesn't know who only saw your ad. It also loses visitors who refuse cookies or block scripts. A gap will remain.
