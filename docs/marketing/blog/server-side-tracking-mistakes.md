---
title: "12 Server-Side Tracking Mistakes and How to Avoid Them"
seoTitle: "12 Server-Side Tracking Mistakes to Avoid"
description: "Server-side tracking mistakes cost money quietly: double purchases, lost click IDs, ignored consent. See 12 common ones, how to notice them and the fix."
category: Troubleshooting
art: marks | - Old pixel still on = Counts twice | - Nobody watches = Silent failure | + One test order = Finds most of them
keyword: server-side tracking mistakes
published: 2099-01-01
updated: 2099-01-01
summary: "The worst tracking mistake isn't the one that breaks everything. It's the one that looks great."
related: server-side-tracking-checklist, meta-capi-deduplication-checklist, conversion-tracking-discrepancies
featured: false
---
# 12 Server-Side Tracking Mistakes and How to Avoid Them

A broken website gets noticed. Customers call. Someone shouts.

Broken tracking stays quiet. The shop runs, the ads run, and the reports look fine. Maybe a bit too fine.

Then you find out that Meta has counted every sale twice since April.

**What are the most common server-side tracking mistakes?** The most common server-side tracking mistakes are leaving old pixels on, sending purchases without a shared event ID, ignoring refused consent on the server, losing click IDs, sending the wrong value, and having no alarm when the server stops. Almost all of them show up in a test with three orders and one refused cookie banner.

> **Key takeaways**
> - **Too many** purchases are more dangerous than too few.
> - A server doesn't repair a **wrong event**. It delivers it more reliably.
> - Consent must reach the **server**, not only the browser.
> - Someone must get a **message** when events stop.
> - Three orders and one "Reject" find most problems.

In this guide, you'll see each mistake, its sign and its fix. We'll also answer *"Which one costs the most?"*

So, why the wait? Let's begin.

## Which server-side tracking mistakes create too many sales?

### 1. The old pixel is still on

The new server sends purchases. So does the Shopify app from 2023, and the code in your theme.

**Sign:** Meta or GA4 shows more purchases than your shop has orders.

**Fix:** list everything that sends a purchase. Keep one browser source and one server source.

### 2. No shared event ID

Browser and server both send the sale, with different IDs or none. Meta sees two sales.

**Sign:** purchases almost exactly double.

**Fix:** use the order number as the event ID on both sides, as the same text. `1042` and `#1042` are different.

> **Recommended article:** [Meta CAPI deduplication checklist](/blog/meta-capi-deduplication-checklist)

### 3. The thank-you page counts again

Every reload or click from the email sends the purchase again.

**Sign:** one order number appears several times.

**Fix:** remember which orders have already been reported, and always send the order number.

### 4. Orders that aren't sales

Failed payments, test orders, drafts and subscription renewals look like new customers.

**Sign:** sales at night at the same minute, or many with the same amount.

**Fix:** decide which order statuses count. Leave out the rest.

> **Recommended article:** [Subscription order tracking](/blog/subscription-order-tracking)

## Which mistakes lose data?

### 5. Click IDs disappear

A redirect or a link tool deletes `gclid`, `fbclid` or `ttclid`. The sale arrives, but without its ad.

**Sign:** purchases are complete, but the ad platforms claim very few of them.

**Fix:** open your landing page with `?gclid=test123`, and check whether it's still in the address afterwards.

### 6. The server doesn't know who the visitor is

The event arrives with the server's IP address, without a browser and without cookies.

**Sign:** all visitors come from one city, or the match quality in Meta is very low.

**Fix:** pass on the visitor's IP address, browser, `fbp` and `fbc`.

### 7. A wrong format

The phone number has no country code. The email was hashed with a capital letter. The time is in milliseconds.

**Sign:** no error, just bad matching. Or an error in the server's log that nobody reads.

**Fix:** check one real order field by field against the platform's rules.

> **Recommended article:** [Phone number format for ad platforms](/blog/phone-number-format-enhanced-conversions)

### 8. Preview isn't live

It all worked in the test. But one of the two containers was never published.

**Sign:** test orders arrive, customers' orders don't.

**Fix:** open **Versions** in the web container and the server container. Look at the date of the live version.

## Which mistakes can become expensive or illegal?

### 9. Refused, but sent anyway

The banner stops the pixel in the browser. The server never hears of the "no" and sends the order.

**Sign:** you refuse the cookies, and your test order still appears in Meta.

**Fix:** pass on the choice with each event, save it with the order, and test it.

### 10. Personal data in the address

`/thank-you?email=anna@example.com` goes to every platform as the page address.

**Sign:** search for `@` or `email=` in GA4's page report.

**Fix:** change the form, and remove such parameters on the server.

### 11. A token in the wrong place

The access token stands in the browser code, in a public repository or in a screenshot.

**Sign:** open your page's source code and search for the first characters of your token.

**Fix:** create a new one, delete the old one, and store it only on the server.

## And the quietest mistake of all?

### 12. Nobody is watching

The server stops on a Friday evening. The shop is fine. On Monday, somebody asks why Meta has no sales.

We host tracking servers, so we know this one well. A container can stop without a single visible sign on the website.

**Sign:** that's the point. There isn't one.

**Fix:** a check from outside every few minutes, a warning if there are orders but no purchases, and one person who gets the message. A person, not an inbox called `info@`.

![Three groups of mistakes. Too many sales: old pixel, no shared ID, reloaded page, orders that aren't sales. Lost data: click IDs, visitor details, formats, not published. Risk: ignored consent, personal data, open token, nobody watching.](/assets/blog/server-side-tracking-mistakes-groups.svg "Twelve mistakes, three groups.")

## Which mistake costs the most?

**Counting too much.** It feels like a success, so nobody complains.

Meta reports a ROAS of 6. You raise the budget. In truth, it's 3, and your margin needs 4. You lose money with every sale and celebrate it in the meeting.

Too few purchases also hurt, but you look for the reason. With too many, you don't.

So compare once a week: **purchases in the ad platform must never be higher than orders in your shop** for the same products and days. A lower number has many normal reasons. A higher one almost always has a mistake behind it.

## How do you find all of them in 30 minutes?

1. Place **three orders**: normal, with a discount, with another payment method.
2. Reload each thank-you page once.
3. Look at the purchase on each platform: number, value, ID.
4. Refuse the cookies in a new window and order again.
5. Open a landing page with test click IDs.
6. Look at the live versions of both containers.
7. Ask who gets the alarm. If everybody looks at the floor, you've found number 12.

| Test | Finds mistake |
|---|---|
| Three orders | 1, 2, 4, 6, 7 |
| Reload | 3 |
| Refuse | 9 |
| Test click IDs | 5 |
| Look at versions and code | 8, 10, 11 |
| Ask about the alarm | 12 |

## How do you set this up with Tagioo?

Tagioo prevents some of these mistakes and shows you others:

- The templates use the **order ID as the event ID** in the browser and on the server.
- The server passes on the visitor's details, and formats email and phone.
- **Event Logs** and **Conversion Inspector** show single orders, so you can find doubles.
- On Shopify, the backup purchase **leaves out** cash register orders, drafts you mark as paid, and orders that Shopify labels as subscription renewals (4).
- A **purchase gap alert** in the dashboard warns you when today's purchases are heading for less than half of your seven-day average. It isn't sent by email, so somebody has to look.

These stay your job: turning off old pixels (1), connecting your cookie banner (9) and publishing both containers (8).

Subscription renewals on WooCommerce can still be reported as purchases. So can Shopify renewals that a subscription app creates like normal orders. Ask us before you go live if you have many of them.

Go through the test with your own orders on the [Free plan](/pricing).

## Sources and further reading

- [Meta for Developers: Deduplicate events](https://developers.facebook.com/docs/marketing-api/conversions-api/deduplicate-pixel-and-server-events/): how copies are recognized
- [Google Analytics Help: Avoid sending personal data](https://support.google.com/analytics/answer/6366371): what mustn't appear in addresses
- [Google: Server-side tagging](https://developers.google.com/tag-platform/tag-manager/server-side/intro): how requests move through the container

## Related questions

### Is server-side tracking harder than a pixel?

Yes, a bit. There are more parts, so more can go wrong. In return, you can control much more.

### How do I know if I count twice?

Search for one order number on each platform. In Meta's Test events, you see both copies and whether they're merged.

### Can I correct wrong data later?

Mostly not. Note the days, and leave them out when you compare.

### Who should watch the tracking?

One named person in your company or agency. If it's everybody's job, it's nobody's job.

### How often should I test?

After each change in the checkout, theme or banner. Otherwise once a month.
