---
title: "Meta Event Match Quality: How to Improve a Low Score (2026)"
seoTitle: "Meta Event Match Quality: How to Improve It (2026)"
description: "What Meta Event Match Quality measures, why your score is low, and how to raise it: the right customer details, clean phone numbers, click IDs and testing."
category: Meta
art: marks | + Email = trimmed, lowercase, hashed | + Phone = with country code, hashed | + Click ID = sent as it is, not hashed
keyword: event match quality
published: 2026-12-27
updated: 2026-12-27
summary: "Your score is low for one of three reasons. Find yours, then fix phone formats, missing details and hashing mistakes."
related: conversions-api-access-token, meta-conversions-api, meta-capi-deduplication-checklist
featured: false
---
# Meta Event Match Quality: How to Improve a Low Score (2026)

You set up the Conversions API. Purchases arrive. Then Events Manager gives your Purchase event a 4.8 out of 10.

Is that bad? Is your tracking broken? And why does PageView score even lower?

Don't worry. A low score nearly always comes down to three things, and you can fix most of them this week.

**What is Event Match Quality?** Event Match Quality (EMQ) is Meta's score out of 10 for each server event. It shows how well the customer details you send, such as email, phone and click ID, can match that event to a Meta account. Better matching lets Meta connect more of your sales to your ads.

It isn't a grade for your ads, your store or your pixel. It only looks at the details attached to your events.

> **Key takeaways**
> - Meta looks at **which details you send, how clean they are, and how many events match**.
> - Only **matched events** can be used for attribution and ad delivery.
> - The most common formatting mistake is a **phone number without its country code**.
> - Hash email and phone. **Never hash** the click ID, browser ID, IP address or user agent.
> - Compare **Purchase with Purchase**. PageView will always be lower, because most visitors haven't told you who they are.

In this guide, you'll find out why your score is low and fix it in the right order. We'll also answer *"What is a good score?"* and *"Will a higher score give me more sales?"*

So, why the wait? Let's begin.

## How is Event Match Quality calculated?

![Three cards show what decides the score: what you send, how clean it is, and how many events match an account. Below, matched events can be used for attribution and ad delivery, while unmatched events are only used for basic measurement.](/assets/blog/event-match-quality-inputs.svg "Three inputs decide the score. A matched event is worth far more to Meta than an unmatched one.")

[Meta's documentation](https://developers.facebook.com/documentation/ads-commerce/conversions-api/dataset-quality-api) lists the three inputs: the customer details it receives from your server, the quality of those details, and the percentage of events that match an account.

It also says the score is calculated in real time. So after a fix, you don't need to wait a month to see movement.

Meta doesn't publish exact points for each detail. If an article gives you a precise points table, treat it as a guess.

## What is a good Event Match Quality score?

Meta doesn't set one passing grade. Use these as rough guides from our side:

| Event | What's normal | Why |
|---|---|---|
| **PageView** | Lower | Most visitors are unknown |
| **ViewContent, AddToCart** | Low to middle | Known only if they've bought or logged in before |
| **InitiateCheckout** | Middle | Some have typed their email |
| **Purchase** | Your highest | You have name, email, phone and address |

If Purchase scores close to PageView, that's your sign. You have the customer's details at checkout, but they aren't reaching Meta.

## Which customer details should you send?

| Detail | Meta's name | Hash it? | Watch out for |
|---|---|---|---|
| Email | `em` | Yes | Trim spaces, use lowercase first |
| Phone | `ph` | Yes | **Country code is required** |
| First and last name | `fn`, `ln` | Yes | Lowercase, no punctuation |
| City, state, zip, country | `ct`, `st`, `zp`, `country` | Yes | Two-letter country code |
| Your customer ID | `external_id` | Recommended | Use the same ID every time |
| Click ID | `fbc` | **No** | Comes from the ad click |
| Browser ID | `fbp` | **No** | From the Meta cookie |
| IP and user agent | `client_ip_address`, `client_user_agent` | **No** | Must be the shopper's, not your server's |

The full rules are on Meta's [customer information page](https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/customer-information-parameters).

Meta for Business has a short video on adding better details:

@[youtube](QVO6mHZ4M9c "Increase your event match quality score by adding additional high-quality parameters (Meta for Business)" 2026-02-03)

## How do you improve Event Match Quality step by step?

Work in this order. The first two steps fix most stores.

### Step 1: Send email and phone with Purchase

Open Events Manager, choose your dataset, then open the details of your **Purchase** event. Look at which customer details arrive, and for what share of events.

If email or phone is missing, your checkout data isn't reaching the server. On WooCommerce or Shopify, that usually means the order details aren't passed with the event.

### Step 2: Fix your phone numbers

This one hides well. The phone arrives, it's hashed, everything looks right, and it still doesn't match.

Shoppers type local numbers. Meta needs the country code in front, even if all your customers live in one country.

| Customer types | Wrong | Right, before hashing |
|---|---|---|
| (650) 555-1212 | `6505551212` | `16505551212` |
| 07911 123456 (UK) | `07911123456` | `447911123456` |

A hash hides the mistake. `6505551212` and `16505551212` become two totally different codes, and nothing warns you.

We learned this on our own test store, where short local numbers needed extra rules per country. It's why Tagioo now asks for your store's country during setup.

### Step 3: Check that you aren't hashing the wrong things

A hashed click ID is useless. So is a hashed IP address. Meta needs both as plain text.

Hashing twice is another quiet problem. If your store already hashes the email, and your tag hashes it again, the result matches nobody.

### Step 4: Keep the click ID

When someone clicks your ad, Meta adds `fbclid` to the link. That becomes the `fbc` value, and it's a direct tie to the ad click.

It gets lost when a redirect removes it, or when the shopper returns days later and the cookie is gone. Click your own ad link and check that `fbclid` is still in the address after the page loads.

### Step 5: Send the shopper's real IP address

With server-side tracking, a wrong setup sends **your server's** IP with every event. Meta then sees thousands of shoppers at one address.

![GTM server preview showing the Event Data tab for a view_item event. It lists currency, event_id, fbp, ip_override and items, with the private values covered. The left side lists page_view, begin_checkout, add_payment_info and purchase.](/assets/blog/screens/server-preview-event-data.webp "Open the Event Data tab in your server container. Check that fbp, event_id and the visitor's IP are there. We covered the private values.")

### Step 6: Test again

Place a test order with your own real email and phone. Meta suggests using your own details for tests, because made-up people match no account and the events may be discarded.

> **Recommended article:** [How to test Shopify conversion tracking](/blog/test-shopify-conversion-tracking)

## Why did your score drop suddenly?

- **You changed checkout or theme.** The field your tag reads may have a new name.
- **A new consent banner went live.** Fewer visitors share their details. That's their choice, and it's working as it should.
- **You launched in a new country.** Phone numbers now need another country code.
- **You had a traffic spike.** Many new, unknown visitors pull down PageView scores. Look at Purchase before you worry.

## Will a higher score give you more sales?

Not by itself. A better score means Meta can connect more of your real sales to people and ads. That gives its delivery system better data to learn from.

It can't fix a weak offer or a slow store. Anyone who promises you a fixed ROAS jump from a higher EMQ is guessing.

And only send details you're allowed to send. Follow your privacy policy and your visitors' consent choices.

## How do you set this up with Tagioo?

Tagioo's Meta server tag handles the formatting for you:

- **It cleans and hashes** email, phone, name and address the way Meta asks.
- **It adds the country code** using the order's country or your store country.
- **It sends `fbp`, `fbc`, IP and user agent** as plain text, never hashed.
- **It uses the order ID as the event ID,** so the Pixel and the server event count as one purchase.

Start with the [Shopify app](/shopify) or the [WooCommerce plugin](/woocommerce), then place one test order. You can do that on the [Free plan](/pricing).

## Sources and further reading

- [Meta: Dataset Quality API](https://developers.facebook.com/documentation/ads-commerce/conversions-api/dataset-quality-api): how the score is calculated
- [Meta: Customer information parameters](https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/customer-information-parameters): formats and hashing rules
- [Meta: Conversions API best practices](https://developers.facebook.com/documentation/ads-commerce/conversions-api/best-practices): matched and unmatched events

## Related questions

### What is a good Event Match Quality score for Purchase?

Meta doesn't publish a passing grade. Purchase should be your highest-scoring event, because you know the most about a buyer. If it isn't clearly above PageView, details are missing.

### How long does it take for Event Match Quality to update?

Meta says the score is calculated in real time. You still need enough new events after your fix, so a small store should give it a few days.

### Does Event Match Quality apply to the Pixel?

The score is for server events sent with the Conversions API. Meta currently shows it for web events only.

### Should I hash customer data myself?

Only once, and only the fields that need it. If your tool hashes for you, send plain values to the tool on your server and let it do the work.

### Why is my PageView score so low?

Most visitors are unknown, so there's little to match. That's normal. Focus on Purchase first.
