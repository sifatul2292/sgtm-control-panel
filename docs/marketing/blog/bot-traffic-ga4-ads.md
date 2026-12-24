---
title: "Bot Traffic in GA4 and Ads: How to Find It and Filter It"
seoTitle: "Bot Traffic in GA4 and Ads: Find and Filter It"
description: "Bot traffic in GA4 and Google Ads can spoil your reports. Learn the signs, what Google filters by itself, and which steps really keep your data clean."
category: Google
art: marks | - 3,000 visits, 0 seconds = Not people | + Known bots = GA4 filters them | + Your server = Can check too
keyword: bot traffic in ga4
published: 2027-03-20
updated: 2027-03-20
summary: "3,000 new visitors last night! All from one city, all stayed 0 seconds. How rude."
related: ga4-direct-traffic, ga4-not-set, server-side-gtm-transformations
featured: false
---
# Bot Traffic in GA4 and Ads: How to Find It and Filter It

Tuesday morning. GA4 shows 3,000 new visitors since midnight.

You're about to tell everyone. Then you look closer. All came from one city you've never sold to. All stayed zero seconds. Nobody looked at a second page.

You haven't gone viral. You've been scanned.

**What is bot traffic in GA4?** Bot traffic in GA4 means visits by programs instead of people. GA4 removes known bots automatically, but others get through. Typical signs are a sudden jump from one place, almost no engagement and no purchases. You can exclude them in reports, stop them at your firewall or mark them on your tracking server. Data that's already in GA4 can't be cleaned afterwards.

> **Key takeaways**
> - GA4 filters **known** bots by itself. You can't switch that off or see how many there were.
> - Look for **three signs together**, not for one.
> - Old data stays. Use a **filter in the report** for the past.
> - Google Ads removes invalid clicks and **doesn't charge** for them, when it finds them.
> - Fake **leads and orders** are more harmful than fake visits.

In this guide, you'll tell bots from people and choose the right filter. We'll also answer *"Do bots cost me money in Google Ads?"*

So, why the wait? Let's begin.

## Are all bots bad?

No. Your shop needs some of them.

| Bot | Example | What to do |
|---|---|---|
| **Search engines** | Googlebot | Always let them in |
| **AI services** | Crawlers of chat assistants | Your decision |
| **Monitoring** | Your uptime checker | Let it in, but don't count it |
| **SEO tools** | Crawlers of SEO programs | Mostly harmless |
| **Copiers** | Price and content scrapers | Slow down or block |
| **Attackers** | Card testing, fake accounts | Block |

Most simple bots don't run JavaScript, so GA4 never sees them. You see the modern ones, which use a real browser without a person in front of it.

## How do you recognize bot traffic in GA4?

One sign alone means little. If three of these come together, you're probably right:

1. **A jump** without a campaign, newsletter or news
2. **One place**, often a city with large data centers
3. **Engagement rate near 0%**, 0 to 1 seconds on the page
4. **One page** per visit, or thousands of pages in a row
5. **Strange technology**: very old browsers, a screen of 800 × 600, or "(not set)"
6. [Direct traffic](/blog/ga4-direct-traffic) or unknown websites as the source
7. **Always at the same hour**, like a machine

![A normal day and a bot day compared. Normal: 400 visits, 58% engaged, 9 orders, many cities. Bot day: 3,400 visits, 7% engaged, 9 orders, one city with 3,000 visits.](/assets/blog/bot-traffic-ga4-ads-signs.svg "The orders tell you the truth. They didn't move.")

### How to look in GA4

1. Open **Reports → Acquisition → Traffic acquisition**.
2. Choose the days with the jump, and compare them with the week before.
3. Add **City** as a second dimension. Then try **Browser**, **Screen resolution** and **Landing page**.
4. Look at the engagement rate for each line.

Many cities and a normal engagement rate? Then be happy. It may really be people.

## What does GA4 filter by itself?

[Google writes](https://support.google.com/analytics/answer/9888366) that known bots are excluded automatically. It uses its own research and a list from the advertising industry.

You can't switch this off, and you can't see how many visits were removed. New or hidden bots aren't on the list. Those are the ones you're looking at.

## How do you filter the rest?

### For the past: filter the report

You can't delete single visits from GA4. But you can hide them:

- In a normal report, add a **filter**, for example "City does not match …".
- In **Explore**, create a **segment** without this traffic, and use it for your analysis.

Write down the days in a note. In a year, somebody will ask about that peak.

### For the future: stop them earlier

| Where | What you can do |
|---|---|
| **Firewall or CDN** | Block networks, limit requests, show a check to suspicious visitors |
| **Your website** | Spam protection for forms and logins |
| **Tracking server** | Mark or drop events from suspicious browsers and networks |
| **GA4 data filter** | Only for internal and developer traffic, not for bots in general |

Start as early as possible. A visit that your firewall stops costs you no server power either.

**Careful with whole countries.** If you block a country because of one attack, you also lock out customers on vacation, Google's checks and people with a VPN.

## Do bots cost you money in Google Ads?

Sometimes, but less than many ads for "click fraud protection" suggest.

[Google explains](https://support.google.com/google-ads/answer/11182074) that it filters invalid clicks automatically. If they're found before the bill, you don't pay. If they're found later, you get a credit.

You can see it yourself:

1. Open your campaigns in Google Ads.
2. Click **Columns → Modify columns**.
3. Add **Invalid clicks** and **Invalid click rate**.

A few percent is normal. If a campaign without results shows many clicks from one place, limit the regions, look at the partner networks, and report it to Google.

**Meta and TikTok** filter as well, with less detail for you.

## Why are fake leads worse than fake visits?

A fake visit spoils a chart. A fake lead spoils your **campaign**.

If bots fill in your form, Google and Meta think: "Great, a conversion!" Then they look for more of the same. You pay to attract robots.

- Protect your forms with spam protection.
- Count a lead only when your server **accepted** it.
- Send back only **qualified** leads, if you can.
- For shops: count **paid** orders, not started ones. Card testers start hundreds of orders with cents.

> **Recommended article:** [Server-side tracking for lead generation](/blog/server-side-tracking-lead-generation)

## Can server-side tracking stop bots?

It helps, but it isn't a wall.

Your server sees each event **before** it goes to GA4 or Meta. It can look at the browser name, the network and the speed of events. Then it can leave the event out or mark it, for example with a [transformation](/blog/server-side-gtm-transformations).

A good bot looks like a normal Chrome on a normal connection. No filter finds all of them. And a strict filter removes real people too. So **mark first**, look at the result for two weeks, and only then **drop**.

## How do you set this up with Tagioo?

On paid plans, Tagioo has **Bot Detection**. It checks each request and adds the result to a header called `X-Tagioo-Bot`. Nothing is deleted automatically.

1. Turn on Bot Detection in your power-ups.
2. In the server container, create a **request header** variable for `X-Tagioo-Bot`.
3. Send the value to GA4 as a parameter for two weeks.
4. Look at the marked visits. Are there orders among them? Then don't block.
5. If it looks right, add an exception to your tags, so marked events don't go to the ad platforms.

You can also look for the pattern in **Event Logs**: many events, one browser, the same second. [See the plans](/pricing).

## Sources and further reading

- [Google Analytics Help: Known bot traffic](https://support.google.com/analytics/answer/9888366): what GA4 removes by itself
- [Google Ads Help: Invalid traffic](https://support.google.com/google-ads/answer/11182074): how clicks are filtered and credited
- [Google Search Central: Verify Googlebot](https://developers.google.com/search/docs/crawling-indexing/verifying-googlebot): so you don't block the wrong one

## Related questions

### Can I delete bot traffic from GA4?

Not single visits. Use filters and segments for the past, and stop the bots for the future.

### Why does GA4 show traffic from a city where I don't sell?

It may be a data center, a VPN or a real visitor. Look at engagement and technology before you decide.

### Do AI crawlers appear in GA4?

Simple crawlers don't, because they don't run JavaScript. Assistants that open pages in a real browser can appear.

### Do I need click fraud software?

Most small stores don't. First look at your invalid clicks, your regions and your partner networks.

### Do bots affect my conversion rate?

Yes. More visits with the same orders make the rate look worse. Your sales haven't changed.

### Should I block all unknown bots?

No. You might block payment providers, monitoring or search engines. Block after looking, step by step.
