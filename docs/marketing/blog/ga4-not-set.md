---
title: "What Does (not set) Mean in GA4? Causes and Fixes"
description: "(not set) in GA4 means Analytics got no value for that column. See what causes it in landing page, source and campaign reports, and which ones you can fix."
category: Troubleshooting
art: marks | - Landing page (not set) = no page view | - Source (not set) = no session start | + A few rows = normal
keyword: (not set) in ga4
published: 2027-01-15
updated: 2027-01-15
summary: "It isn't an error. It's a gap. Find your column in the table and see if it's worth your time."
related: ga4-unassigned-traffic, ga4-direct-traffic, ga4-not-tracking-purchases
featured: false
---
# What Does (not set) Mean in GA4? Causes and Fixes

You sort your landing pages by revenue. Third from the top: **(not set)**.

That page doesn't exist. So who is buying there?

It looks like an error. It isn't quite one. GA4 is telling you that something is missing, and the report you're looking at tells you what.

**What does (not set) mean in GA4?** (not set) in GA4 is a placeholder. It means Analytics received no value for the column you're looking at. The cause depends on the column. For a landing page, the session had no page view. For source and medium, the session start event was missing. A small share is normal. A sudden rise usually means a tag changed.

> **Key takeaways**
> - (not set) means **no value arrived**. It isn't a page, a bot or a hacker.
> - The cause depends on **which column** shows it.
> - For source / medium, check that your **Google tag fires first** on every page.
> - Backend and late events often create sessions **without a page**.
> - A few percent isn't worth a week of your life.

In this guide, you'll look up your column and see what to do. We'll also answer *"What's the difference between (not set) and Unassigned?"*

So, why the wait? Let's begin.

## Which report shows (not set) in GA4?

Find your column:

| Column | Why it's empty | Can you fix it? |
|---|---|---|
| **Landing page** | The session had no `page_view` event | Often |
| **Session source / medium** | The `session_start` event was missing | Often |
| **Google Ads campaign** | Accounts not linked, or auto-tagging is off | Yes |
| **Campaign from your own links** | UTM tags are incomplete | Yes |
| **Item name or category** | Your ecommerce event didn't send it | Yes |
| **Custom dimension** | The event doesn't have it, or you created it recently | Partly |
| **City or region** | Google couldn't tell | No |

This list builds on [Google's explanation of (not set)](https://support.google.com/analytics/answer/13504892).

## How do you fix (not set) for landing pages?

GA4 takes the landing page from the first `page_view` of a session. No page view, no landing page.

![Two sessions. In a normal session, the first event is page_view, so GA4 knows the landing page. In the second, a purchase sent from the backend or a click after a long break starts a session with no page view, so the landing page is (not set).](/assets/blog/ga4-not-set-landing-page.svg "No page view at the start of a session means no landing page.")

How does a session start without one?

- **The visitor left a tab open.** They return after lunch and click a button. The old session ended after 30 minutes, so this click starts a new one.
- **An event fires before the page view.** Check the order of your tags.
- **Your backend sends events.** A purchase sent from a server, without the visitor's own session ID, starts an empty session.

**What to do:** make sure that the page view goes out first on every page. If your backend sends purchases, pass along the visitor's GA4 client ID and session ID.

## How do you fix (not set) for source and medium?

Google gives a clear reason: the `session_start` event is missing. It also names the usual cause. In Tag Manager, your Google tag uses the wrong trigger.

1. Open Tag Manager and click your Google tag.
2. Open **Triggering**.
3. Add **Initialization - All Pages**.
4. Remove the old trigger.
5. Preview, then publish.

If the source is (not set), the same visit shows up as **Unassigned** in your channel report. So one fix helps two reports.

> **Recommended article:** [Unassigned traffic in GA4](/blog/ga4-unassigned-traffic)

## How do you fix (not set) for Google Ads?

1. **Link the accounts.** In GA4, open **Admin**, then **Google Ads links**.
2. **Turn on auto-tagging** in Google Ads. It adds the GCLID to your ad links.
3. **Look for a second Ads account.** Maybe an old agency still runs ads to your store from an account that isn't linked. Google lists this as a cause too.
4. **Check redirects.** Click your own ad link and see if `gclid` survives.

## How do you fix (not set) for your own campaigns?

You shared a link with `utm_source` but forgot `utm_medium`. GA4 shows what it got, and (not set) for the rest.

Google says to always use these three together: `utm_source`, `utm_medium` and `utm_campaign`.

```
https://yourstore.com/?utm_source=newsletter&utm_medium=email&utm_campaign=spring_sale
```

Keep everything lowercase. GA4 treats `Email` and `email` as two different things.

## How do you fix (not set) for products?

Open one `purchase` event in DebugView and look at the items. If `item_category` isn't there, GA4 can't show it.

Your store or plugin has to send the field. Once it does, new orders have it. Old ones won't.

Analytics Mania goes through more cases here:

@[youtube](2PAf3CyLG2I "Not set in Google Analytics 4. How to solve it? (Analytics Mania)" 2023-07-18)

## When should you ignore it?

Ask two questions:

1. **Is it growing?** A steady 2% is noise. A jump from 2% to 20% on one day is a broken tag. Look at what you changed that day.
2. **Does it hide money?** If (not set) has many purchases, fix it. If it's a few page views, move on.

## How do you set this up with Tagioo?

Tagioo's web container file includes the GA4 tag, page views with the full page address and title, and the ecommerce events with their product details.

If you use the [WooCommerce plugin](/woocommerce) or the [Shopify app](/shopify), open **Event Logs** and compare a browser event with a backend one. That shows you which fields each of them carries.

If your numbers still look odd, run the free [tracking checker](/website-tracking-checker) to see which tags your site loads. Setup starts on the [Free plan](/pricing).

## Sources and further reading

- [Google Analytics Help: What (not set) means](https://support.google.com/analytics/answer/13504892): the official list of causes
- [Google Analytics Help: Collect campaign data with custom URLs](https://support.google.com/analytics/answer/10917952): which UTM tags to use

## Related questions

### What is the difference between (not set) and Unassigned?

(not set) means a value is missing. Unassigned means GA4 has no channel that fits. When source and medium are (not set), the channel becomes Unassigned.

### Is (not set) caused by bots?

Sometimes bots add to it, but it isn't a bot label. A missing page view or session start is the more common reason.

### Can I remove (not set) from my reports?

You can filter it out of a report. That hides the row. It doesn't fix the missing data.

### Will fixing it change old data?

No. GA4 doesn't go back and fill in the gaps. You'll see the difference in new visits.

### How much (not set) is normal?

Google doesn't publish a limit. Watch your own trend. A small, steady share is nothing to worry about.
