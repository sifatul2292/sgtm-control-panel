---
title: "Conversion Tracking Dropped to Zero? The 15-Minute Emergency Checklist"
seoTitle: "Conversion Tracking Dropped to Zero? Checklist"
description: "Conversion tracking dropped to zero overnight? Use this 15-minute checklist to find the broken part, protect your campaigns and repair the data the right way."
category: Troubleshooting
art: bars | Monday = 42 | Tuesday = 39 | Wednesday = 0 | ~ Example: purchases per day
keyword: conversion tracking dropped to zero
published: 2027-01-11
updated: 2027-01-11
summary: "Yesterday 39 purchases. Today zero. Breathe, open your shop first, and follow this list."
related: missing-purchases-thank-you-page, google-ads-no-recent-conversions, server-side-tracking-mistakes
featured: false
---
# Conversion Tracking Dropped to Zero? The 15-Minute Emergency Checklist

Yesterday: 39 purchases. Today: zero.

Your stomach drops as well. Is the shop broken? Are the ads broken? Do you have to stop everything?

Don't touch your campaigns yet. Follow this list from top to bottom. Most of the time, you'll know the reason before your coffee is cold.

**What should you do when conversion tracking dropped to zero?** When conversion tracking dropped to zero, first check if your shop still gets orders. If orders come in, it's a tracking problem, not a sales problem. Then check if one platform or all of them are at zero. One platform points to its tag, token or account. All of them point to your website, consent banner or tracking server. Fix this part, then place a test order.

> **Key takeaways**
> - **Orders first.** Zero orders is a shop problem, and it's more urgent.
> - **One platform or all?** This question cuts the search in half.
> - Zero has a **date and an hour**. Find out what changed then.
> - Don't change bids and budgets **on the same day**.
> - The best repair is an **alarm**, so that you notice it earlier next time.

In this guide, you'll go through seven checks in the right order. We'll also answer *"Should I pause my ads?"*

So, why the wait? Let's begin.

## Minute 0 to 2: Is your shop still selling?

Open your orders in Shopify or WooCommerce.

- **No orders since the drop?** Your tracking is telling the truth. Buy something in your own shop, now. Test the payment. Call your payment provider if it fails.
- **Orders are coming in?** Good. You're not losing sales, only data. Go on.

Also check the time. It's 9 in the morning, and you look at "today"? Some reports need hours. Google Ads and GA4 can take a day or more to show everything. Look at **yesterday** before you panic.

## Minute 2 to 4: One platform, or all of them?

Look at the last purchase in Meta, Google Ads, GA4 and TikTok.

![Who's at zero? This table tells you where to search. All platforms: Search here Your website or tracking server, Typical reason Tag Manager, consent banner, theme, server down. Only Meta: Search here Events Manager, Conversions API, Typical reason Expired token, disconnected app. Only Google Ads: Search here Conversion action and tag, Typical reason Wrong label, paused tag. Only GA4: Search here Property and data stream, Typical reason Wrong ID, data filter, report delay. Server events only: Search here Your tracking server, Typical reason Plan limit reached, DNS record, container.](/assets/blog/conversion-tracking-dropped-to-zero-checklist-split.svg "The more platforms are at zero, the closer the reason is to your website.")

## Minute 4 to 7: What changed?

Data doesn't stop by itself. Find the hour of the drop, in GA4 for example with the report by hour. Then ask around:

- Did someone **publish** in Google Tag Manager? The version history shows who and when.
- Was a **plugin, app or theme** updated? Also look for automatic updates.
- Is there a new **cookie banner**, or a new setting in it?
- Did someone change the **DNS** or the domain?
- Did someone in Meta change their **password** or leave the business? Access tokens can stop working.
- Did a **subscription** end, or a free plan reach its limit?

One "yes" with the right time is usually your answer.

**Shopify shops:** the old scripts on the thank-you page ended on August 26, 2026, and script tags in the rest of the store follow on March 1, 2027. If your drop is near one of these dates, go to [this guide](/blog/fix-shopify-purchase-event-checkout-extensibility).

## Minute 7 to 12: Seven checks when conversion tracking dropped to zero

Do them in this order.

### 1. Does the page load without errors?

Open your shop in a private window. Press F12 and look at the **Console**. Red errors from a new plugin can stop everything that comes after them.

### 2. Is Tag Manager on the page?

Open Google's [Tag Assistant](https://tagassistant.google.com/) and connect your website. If no container is found, the code is gone. A theme update does this often.

### 3. Does the consent banner work?

Click "Accept". Do the tags fire now? If nothing changes, the banner and the tags don't talk to each other any more.

### 4. Does your tracking server answer?

If you use server-side tracking, open the browser's **Network** tab and filter for your tracking subdomain. Red lines or errors mean that the server or the DNS record has a problem. Then look at your host's dashboard: is your plan paused?

### 5. Does the purchase fire?

Place a test order. Look at the test screens in Meta and GA4 at the same time.

### 6. Is the token still valid?

No server events in Meta, but the browser events are fine? Create a new [access token](/blog/conversions-api-access-token) and enter it.

### 7. Are you looking at the right thing?

It sounds silly, and it happens every week: wrong ad account, wrong GA4 property, a filter in the report, another date range.

## Should you pause your ads?

![What do you do with your campaigns? Tracking is at zero, but orders come in. 1. Is the shop itself broken? If yes: Pause now, You're paying for visitors who can't buy. 2. Can you repair it today? If yes: Leave everything alone, A few hours won't ruin a campaign. 3. Will it take several days? If yes: Protect your budget, Lower limits, no new tests, watch Shopify. 4. Do you use automatic bidding in Google Ads? If yes: Look at data exclusions, They tell Google to ignore the broken days.](/assets/blog/conversion-tracking-dropped-to-zero-checklist-ads.svg "Panic clicks cost more than a quiet day without data.")

Automatic bidding believes what it sees. If it sees zero sales for days, it may spend less or look elsewhere. In Google Ads, you can use a **data exclusion** for the broken days. Google explains when it makes sense [in its help](https://support.google.com/google-ads/answer/10370710).

And don't change five things on the same day. If the numbers move tomorrow, you want to know why.

## Can you repair the missing days?

| Platform | Can you add old purchases? |
|---|---|
| **Meta** | Web events up to seven days old, through the Conversions API |
| **Google Ads** | Often, if you saved the click ID |
| **GA4** | Only for a very short time. Older gaps stay |
| **Your own report** | Always. Use your shop's orders |

Write a note for the gap: *"January 6 to 8, tracking down, orders were normal."* In March, nobody will remember, and the chart will scare you again.

> **Recommended article:** [Missing purchases on the thank-you page](/blog/missing-purchases-thank-you-page)

## How do you notice it earlier next time?

The bad thing about zero isn't the zero. It's the week in which nobody noticed.

- **Every morning:** compare yesterday's orders with yesterday's purchases. One minute.
- **In GA4:** create a custom insight that sends you an email when purchases drop.
- **After every change:** place a test order. New theme, new plugin, new banner.
- **One person decides:** who may publish in Tag Manager, and who writes it down.

## How do you set this up with Tagioo?

Tagioo can't stop a theme update from breaking your website. It helps you to see it faster:

- The dashboard compares today's purchases with your average of the last seven days and shows a **warning** when they drop. You have to open the dashboard to see it. There's no email alarm yet.
- **Run tracking test** checks your server container and your connection to GA4 and Meta.
- **Event Logs** show the last event that arrived, with its time. So you know the minute it stopped.
- On paid plans, purchases are also sent from your shop's backend. If the browser part breaks, the paid orders can still arrive.

You can start on the [Free plan](/pricing). There, tracking pauses when you reach 15,000 events in 30 days. So if your data stops and you're on this plan, look at your usage first.

Looking for a host with other alarms? Compare them in [Tagioo vs Stape vs Elevar](/blog/tagioo-vs-stape-vs-elevar).

## Sources and further reading

- [Google Ads: Data exclusions](https://support.google.com/google-ads/answer/10370710): for days with broken tracking
- [Google Tag Assistant](https://tagassistant.google.com/): check your tags
- [Meta: Conversions API](https://developers.facebook.com/docs/marketing-api/conversions-api/using-the-api): how old an event may be
- [Shopify: Script tags](https://shopify.dev/docs/apps/build/online-store/script-tag-deprecation/storefront): the dates for Shopify shops

## Related questions

### How long can conversion data be delayed?

GA4 and Google Ads can need a day or more. Meta is faster. Check yesterday before you decide that something is broken.

### Why did my conversions drop to zero after a website update?

The update probably removed the Tag Manager code, changed the thank-you page or blocked scripts. Compare the time of the update with the drop.

### Do zero conversions hurt my campaigns?

A few hours rarely do. Several days can, because automatic bidding learns from the wrong data.

### Why is only Meta at zero?

Look at the access token, the connected app and the dataset ID. If browser events arrive but server events don't, it's usually the token or the server.

### Why did tracking stop at the end of the month?

Think of limits. A free plan or a small server plan may have reached its maximum.

### Can I get an email when tracking stops?

GA4 can send you one with custom insights. Some tracking tools have their own alarms. Test it once, so you know that it arrives.
