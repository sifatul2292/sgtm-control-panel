---
title: "Server-Side Tracking Checklist: 25 Points Before You Go Live"
seoTitle: "Server-Side Tracking Checklist: 25 Points"
description: "Server-side tracking checklist for stores: 25 points from accounts and domain to consent, test orders and the first week, in the order you need them."
category: Getting started
art: marks | + Prepare = 6 points | + Build and test = 13 points | + First week = 6 points
keyword: server-side tracking checklist
published: 2027-03-23
updated: 2027-03-23
summary: "Pilots with 20,000 hours still use a checklist. You've had two coffees and a tutorial."
related: server-side-gtm-setup, server-side-tracking-mistakes, check-server-side-tracking
featured: false
---
# Server-Side Tracking Checklist: 25 Points Before You Go Live

The setup looks finished. The preview is full of green tags. You reach for the "Publish" button.

Then a small voice asks: "Did you turn off the old pixel?"

Listen to that voice. It has seen things.

**What belongs on a server-side tracking checklist?** A server-side tracking checklist covers five phases: preparing accounts and decisions, connecting your own tracking domain, building events and tags, testing with real orders and consent, and watching the first week. The most important points are one purchase per order, the right value, a shared event ID, respected consent and switched-off old pixels.

> **Key takeaways**
> - Make the **decisions** first: value, tax, cash on delivery.
> - Test with **real orders**, not only in preview.
> - Turn off **old pixels** at the same moment as you go live.
> - Test a **refusal** just as carefully as a yes.
> - The work ends after the **first week**, not at "Publish".

In this guide, you'll go through all 25 points in order. We'll also answer *"What if I can only check five things?"*

So, why the wait? Let's begin.

![Five phases with their number of points: prepare 6, connect 4, build 5, test 6, first week 4.](/assets/blog/server-side-tracking-checklist-phases.svg "Work from left to right. Don't jump to the fun part.")

## Server-side tracking checklist, phase 1: prepare (points 1 to 6)

1. **You have access.** Tag Manager, GA4, Google Ads, Meta, TikTok, your shop and your DNS. Not "my cousin has the password".
2. **You own the accounts.** The containers and pixels belong to your company, not to an agency.
3. **You have a "before" number.** Note one week: orders in the shop, purchases in GA4, Meta and Google Ads.
4. **You've chosen the value.** With or without tax and shipping? The same for all platforms.
5. **You've decided when an order counts.** Especially for bank transfer and cash on delivery.
6. **You have a list of today's tracking.** Every app, plugin, pixel and line of code.

Point 3 is skipped most often. Without it, you'll never know whether the work was worth it.

> **Recommended article:** [Clean up a messy GTM container](/blog/gtm-container-audit)

## Phase 2: Connect the server (points 7 to 10)

7. **The server container exists**, and it's of the type "Server".
8. **Your own subdomain works**, for example `track.yourstore.com`, with a valid certificate.
9. **The address is entered** in the container settings of Tag Manager.
10. **Preview shows a request** when you open your store.

> **Recommended article:** [Custom domains for server-side GTM](/blog/server-side-gtm-custom-domain)

## Phase 3: Build the events (points 11 to 15)

11. **The main events are there:** product view, add to cart, checkout, purchase.
12. **The purchase carries everything:** order number, value, currency and products.
13. **Browser and server share one event ID.** Use the order number for purchases.
14. **Customer details are in the right format** and hashed where it's required.
15. **Tokens are in the right place:** in the server or your tool, never in the browser.

| Platform | Email | Phone before hashing |
|---|---|---|
| Meta | Lowercase, no spaces | Digits with country code, no plus: `14155550123` |
| Google | Lowercase, no spaces | With plus: `+14155550123` |
| TikTok | Lowercase, no spaces | With plus: `+14155550123` |

## Phase 4: Test (points 16 to 21)

16. **Three orders:** a normal one, one with a discount, one with another payment method.
17. **Each arrives once** on each platform, with the right value and currency.
18. **Reload the thank-you page.** No second purchase.
19. **Refuse the cookies** in a new private window, and order. Nothing goes to the ad platforms.
20. **Test on a phone**, with a real iPhone if possible.
21. **Turn off the old pixels, publish both containers** (web and server), and place one more order.

![Meta Events Manager Test events with a server-side Purchase.](/assets/blog/screens/meta-test-events-server.webp "Point 17 for Meta: one Purchase, from the server.")

Point 21 has two halves, and people forget each of them equally often. Preview works without publishing. Your customers don't use preview.

## Phase 5: The first week (points 22 to 25)

22. **Every day:** compare orders with purchases. Look for jumps, not for perfect numbers.
23. **Remove the test codes** of Meta and TikTok.
24. **Set up an alarm** for the server and look at who receives it.
25. **Write it down:** what runs where, who has access, what the values mean.

After seven days, compare with your number from point 3.

## What if you can only check five things?

Then these:

1. One order = **one** purchase
2. The right **value and currency**
3. **Refused** means nothing is sent
4. **Old pixels** are off
5. Both containers are **published**

With these five, you avoid most of the expensive mistakes.

## When should you repeat the checklist?

- After a new **theme** or a new **checkout**
- After a new **cookie banner**
- When you add a **payment method**
- Before **Black Friday**, at least three weeks earlier
- When someone with access **leaves** the company

Points 16 to 19 are enough for that. It takes 20 minutes.

> **Recommended article:** [Black Friday tracking checklist](/blog/black-friday-tracking-checklist)

## How do you set this up with Tagioo?

Several points are already prepared or checked for you:

| Points | What Tagioo does |
|---|---|
| 7 to 9 | Runs the server, creates the certificate for your subdomain |
| 11 to 14 | Brings finished container files for GA4, Meta, TikTok and Google Ads |
| 10, 17 | **Run tracking test** and **Event Logs** show what arrives |
| 19 | Connects your cookie banner. You have to turn this on |
| 24 | Watches the server. The dashboard shows a warning if today's purchases fall far below your average |

Points 1 to 6 and 21 stay with you. No tool can know when an order counts for you.

Start on the [Free plan](/pricing) and go through the list with your first test order.

## Sources and further reading

- [Google: Server-side tagging](https://developers.google.com/tag-platform/tag-manager/server-side/intro): how the parts work together
- [Meta for Developers: Conversions API best practices](https://developers.facebook.com/docs/marketing-api/conversions-api/best-practices): events and customer details
- [Google Analytics Help: DebugView](https://support.google.com/analytics/answer/7201382): testing your events

## Related questions

### How long does the whole list take?

With a finished template, about an afternoon, plus a few minutes each day in the first week.

### Do I need a developer?

Not for a shop with a finished app or plugin. For a custom shop, you need one for points 11 to 14.

### Can I leave the old pixel on for some days, to be safe?

Only if both use the same event ID. Otherwise you count twice and teach your campaigns the wrong thing.

### What's the best day to go live?

A quiet weekday morning. Never on a Friday, and never before a sale.

### Should the numbers match exactly afterwards?

No. Refused cookies and different counting rules always leave a gap. It should be stable and explainable.

### Can I use the checklist for lead forms?

Yes. Replace "order" with "accepted form", and "value" with the value of a lead, if you use one.
