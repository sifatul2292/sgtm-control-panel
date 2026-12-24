---
title: "GA4 Data Thresholding: Why Rows Are Missing"
description: "GA4 data thresholding hides rows when only a few people are behind them. Learn how to spot it, four ways to see more data, and what you can't change."
category: Troubleshooting
art: marks | - 3 people in a row = hidden | + 300 people in a row = shown | + Longer date range = more rows
keyword: ga4 data thresholding
published: 2027-01-23
updated: 2027-01-23
summary: "A small triangle, a missing row and a total that doesn't add up. GA4 is hiding data on purpose. Here's what you can do about it."
related: ga4-not-set, ga4-unassigned-traffic, conversion-tracking-discrepancies
featured: false
---
# GA4 Data Thresholding: Why Rows Are Missing

You sold three orders to women aged 25 to 34 yesterday. You know that, because you packed them.

GA4 shows nothing for that group.

There's a small icon at the top of the report. It says something about a threshold. Is your tracking broken?

No. GA4 has the data. It just won't show it to you.

**What is GA4 data thresholding?** GA4 data thresholding means Google hides rows in a report when too few people are behind them. It protects visitors, so nobody can guess who a single person is. It mostly happens in reports with age, gender, interests or search queries, and with short date ranges. You can't switch it off, but a longer date range often brings rows back.

> **Key takeaways**
> - The data isn't lost. It's **hidden to protect people**.
> - It mainly hits **demographics, audiences and search queries**.
> - **Small stores** see it more often, because each row has fewer people.
> - A **longer date range** is the quickest fix.
> - Never use a report with hidden rows to **count orders**.

In this guide, you'll learn how to spot it and work around it. We'll also answer *"Is thresholding the same as sampling?"*

So, why the wait? Let's begin.

## How do you spot GA4 data thresholding?

Look at the small icon next to the report's title. Click it.

If the message says that Google Analytics has **applied thresholding**, some rows may be hidden. If it says 100% of the data and nothing else, thresholding isn't your problem.

Another hint: the rows don't add up to the total.

![Two reports side by side. In a one-day report, a row with 4 people is hidden and a row with 210 people is shown. In a 30-day report, the same row has 95 people and appears.](/assets/blog/ga4-data-thresholding-example.svg "Illustrative numbers. Google doesn't publish the exact limit.")

## When does GA4 apply data thresholds?

[Google's help page](https://support.google.com/analytics/answer/9383630) names these cases:

| Situation | Example |
|---|---|
| **Demographic data** in the report | Age, gender, interests |
| **Audiences** that use demographic data | "Women 25 to 34 who viewed shoes" |
| **Search query** information | A search term that only a few people used |
| **A narrow date range** with few visitors | One product, one day, one city |

Google sets the limits, and you can't adjust them. It doesn't say how many people are needed.

## What can you do about it?

### 1. Choose a longer date range

Go from one day to 30 days. More people per row means fewer hidden rows. Google suggests this too.

### 2. Remove the sensitive column

Do you really need age and gender in a report about landing pages? Take them out. The rows often come back at once.

### 3. Ask a bigger question

"How did this product sell to men aged 35 to 44 in Dallas on Tuesday?" will be hidden. "How did this product sell in Texas this month?" probably won't.

### 4. Use your store for sales

Your shop knows every order. For revenue, refunds and best sellers, use Shopify or WooCommerce reports. Use GA4 to learn where people came from and what they did.

### 5. Consider BigQuery if you have a developer

GA4 can export raw events to BigQuery. Those tables contain what GA4 collected, without this report limit. Google signals data isn't part of the export, so the numbers may still differ from your reports.

This short video shows thresholding in a real report:

@[youtube](i4cFqTB80pk "Data Thresholding in GA4 (Analytics Mates)" 2023-02-16)

## Is thresholding the same as sampling or (other)?

They look alike, but they aren't the same:

| | What GA4 does | Typical sign | Quick fix |
|---|---|---|---|
| **Thresholding** | Hides rows with few people | Message about thresholding | Longer date range |
| **Sampling** | Calculates from a part of the data | "Based on X% of available data" | Shorter date range |
| **(other)** | Puts rare values into one row | A row called (other) | Fewer columns, simpler values |
| **(not set)** | Shows that a value is missing | A row called (not set) | Fix the tag |

Funny detail: thresholding wants a **longer** range, sampling wants a **shorter** one. So read the message before you act.

> **Recommended article:** [What does (not set) mean in GA4?](/blog/ga4-not-set)

## Should you worry about it?

For a small store, no. It's normal.

Worry when a report you use for **money decisions** has hidden rows. Imagine that you pause an ad because its row is gone. The row had five sales. GA4 just didn't show them.

Before you decide anything, check that the icon doesn't mention thresholding.

## Does server-side tracking remove thresholds?

No. Google applies them when you **open the report**. It doesn't matter how the event got there.

Better tracking can bring in events that were lost before, so your rows may have more people in them. But the rule stays the same.

> **Recommended article:** [GA4 server-side tracking explained](/blog/ga4-server-side-tracking)

## How do you set this up with Tagioo?

There's nothing to set up for thresholding itself. But it helps to have a second place to check an order.

In Tagioo (for [WooCommerce](/woocommerce) and [Shopify](/shopify)), **Event Logs** shows the events that passed through your own server container, and **Purchase Inspector** shows one order at a time. If the purchase is there and GA4 hides the row, you know that your tracking works.

You can test it on the [Free plan](/pricing).

## Sources and further reading

- [Google Analytics Help: About data thresholds](https://support.google.com/analytics/answer/9383630): when Google hides data
- [Google Analytics Help: What (not set) means](https://support.google.com/analytics/answer/13504892): a different kind of gap

## Related questions

### Can I turn off data thresholding in GA4?

No. Google sets the limits. You can only make it less likely, for example with a longer date range or without demographic columns.

### How many users do you need to avoid it?

Google doesn't publish a number. Be careful with articles that name an exact one.

### Does thresholding affect the Google Ads conversions I import?

It affects what you see in GA4 reports and explorations. It isn't a setting for your conversion tracking.

### Does turning off Google signals help?

Demographic data depends on signals such as these. Without them, you have fewer sensitive rows, but also no age and gender reports. Decide what you need more.

### Is my data deleted?

No. The events are collected. GA4 doesn't display the small groups.
