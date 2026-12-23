---
title: Enhanced Conversions Not Working? Fix "Needs Attention" in Google Ads (2026)
seoTitle: "Enhanced Conversions Not Working? How to Fix It (2026)"
description: "Enhanced conversions not working or showing Needs attention? Match your exact Google Ads alert to its fix, and test the customer data your tag really sends."
category: Google
art: steps | Read the alert | Check the purchase event | Fix the phone format | Test one order
keyword: enhanced conversions not working
published: 2026-12-29
updated: 2026-12-29
summary: "Match your exact Google Ads alert to its fix: missing data, wrong format, missing address fields or terms not accepted."
related: google-ads-server-side-tracking, gtm-server-side-preview, conversion-tracking-discrepancies
featured: false
---
# Enhanced Conversions Not Working? Fix "Needs Attention" in Google Ads (2026)

You turned on enhanced conversions. You waited a few days. Now Google Ads says **Needs attention**.

It doesn't say what's wrong in words you'd use. And your tag looks fine.

Do you start over? No. The answer is usually one alert and one missing piece of data.

**Why are enhanced conversions not working?** Enhanced conversions usually stop working because the customer's email, phone or address isn't available when the purchase tag fires, or it arrives in the wrong format. Less often, the customer data terms weren't accepted. Google Ads shows the exact reason in the Diagnostics tab of your conversion action.

The good news: your normal conversions still count while you fix this. Enhanced conversions add to them.

> **Key takeaways**
> - Start in **Goals → Summary → your conversion → Diagnostics**. The alert name tells you where to look.
> - **"Missing user-provided data"** means your tag sent an empty box.
> - Phone numbers need a **country code**. An address needs **all four fields**.
> - No alerts at all? You may have **fewer than 20 conversions in 7 days**, so Google doesn't show them.
> - Old guides are out of date. In **April 2026**, Google merged the web and leads settings into one.

In this guide, you'll find your alert, fix it, and check with one test order. We'll also answer *"How long until the status changes?"* and *"Can I use imported GA4 conversions?"*

So, why the wait? Let's begin.

## How do enhanced conversions work?

A shopper buys from you and types an email at checkout. Your tag hashes it, which means it turns it into a code nobody can read back. Then it sends that code with the purchase.

Google compares it with the hashed details of signed-in Google accounts. If they match, Google can connect the sale to an ad click it would have missed.

So everything depends on one thing: **the customer's details must be there when the tag fires.**

![Four stops: checkout, purchase event, Google Ads tag and Google Ads. Below each is what you see if it breaks there: no alert for checkout, a missing data alert for the purchase event, a wrong format or incomplete address alert for the tag, and a not in use alert for Google Ads.](/assets/blog/enhanced-conversions-not-working-path.svg "The alert name tells you which stop to check.")

## Enhanced conversions not working: where do you find the real error?

1. **Open Goals → Summary** in Google Ads.
2. **Hover over the status** of your purchase conversion and click **Details**.
3. **Open the Diagnostics tab.**
4. **Read the alert,** not only the status.

| Status | What Google means |
|---|---|
| **Excellent** | Working as expected |
| **Good** | Working, but you could send more details |
| **Needs attention** | Active, with errors to fix |
| **No recent data** | Nothing recorded in the last 7 days |

These come from Google's [diagnostics guide](https://support.google.com/google-ads/answer/11956168). It also says alerts don't show at all with fewer than 20 conversions in 7 days. So if you run a small store, test by hand instead of waiting for an alert.

## How do you fix each enhanced conversions alert?

| Alert | What's wrong | Fix |
|---|---|---|
| **Enhanced conversions not in use** | Customer data terms not accepted | Accept them in your conversion settings |
| **Missing user data fields** | Some purchases are sent without the data box | Find the page or tag that doesn't include it |
| **Missing user-provided data** | The box is sent, but empty | [Fix the empty data](#why-is-your-user-provided-data-empty) |
| **Setup has incorrect data formatting** | Email or phone looks wrong | [Fix the format](#what-is-the-right-format-for-email-phone-and-address) |
| **Setup is missing required address fields** | Part of the address is missing | Send all four fields, or rely on email |
| **Low number of matched conversions** | Data is fine, but few match | Add phone and address next to email |

### One setting to check first

Open your conversion settings and look at how enhanced conversions are managed.

![Google Ads conversion settings showing count Every conversion, a 90-day click-through window, data-driven attribution, and Enhanced Conversions set to Managed through Google Tag, with an Edit settings link.](/assets/blog/screens/google-ads-enhanced-conversions-setting.webp "The Enhanced Conversions line shows how your account receives customer data.")

Google merged its web and leads settings in April 2026, and says it now accepts data from tags, Data Manager and API connections at the same time. If a guide tells you to choose between "web" and "leads", it was written before that.

## Why is your user-provided data empty?

This is the alert we'd bet on. The tag works, but it has nothing to send.

- **The email is typed on an earlier page.** By the time the thank-you page loads, it's gone.
- **Logged-in customers don't type it again.** Your tag looks for a field that isn't on the page.
- **A CSS selector broke.** You changed your theme, and the tag still looks for the old field.
- **The variable is linked to nothing.** This happens after you import a container.

That last one happened to us. After we imported our own container a second time, the phone variable pointed at the wrong template. The tag still fired every time, but the phone number was missing. We only saw it by opening the tag's details.

**The lasting fix** is to stop reading the page. Take the email and phone from the order itself, and pass them with the purchase event.

## What is the right format for email, phone and address?

| Field | Wrong | Right |
|---|---|---|
| Email | ` John@Gmail.com ` | `john@gmail.com` |
| Phone | `6505551212` | `+16505551212` |
| Country | `United States` | `US` |
| Zip code | `9403` | `94035` |

An address only counts with **all four**: first name, last name, postal code and country. If you also send the email, Google can use that even when the address isn't complete.

One small trap if you also run Meta ads: Google wants the plus sign in the phone number, and Meta wants digits only. The two hashes are different, so one hashed phone can't serve both.

## How do you test enhanced conversions?

### In the browser

1. **Open Google Tag Assistant** and enter your store's address.
2. **Place a test order.**
3. **Open the Conversion hit** and find the `em` value.

| What you see | Meaning |
|---|---|
| A long code after `tv.1~em.` | Working |
| Only `tv.1` | The data is empty |
| `e0` | Wrong format, such as an email without @ |
| `e2` | The hashing failed |
| `e3` | The page isn't on HTTPS |
| No `em` at all | The tag isn't set up to send it |

### In a server container

1. **Open Preview** in your GTM server container.
2. **Place a test order** and click the `purchase` event.
3. **Check that your Google Ads purchase tag fired once.**
4. **Click the tag** and look at the customer data it used.

![GTM server preview with the Tags tab open. Google Ads Purchase is highlighted with the label Purchase: fired once, next to the TikTok, Meta and Begin Checkout tags.](/assets/blog/screens/server-preview-purchase-once.webp "One order, one Purchase tag. Click the tag to see the customer data it sent.")

This video covers more reasons why Google Ads conversion tracking fails:

@[youtube](EPTyinO6BUM "Google Ads Conversion Tracking not working? Here are the solutions (Analytics Mania)" 2025-02-18)

> **Recommended article:** [Google Ads server-side tracking: full setup](/blog/google-ads-server-side-tracking)

## How long until the status changes?

Alerts look at the last day of data, or the last 7 days if there isn't enough. So give it a day or two on a busy store and up to a week on a small one.

Impact numbers take longer. Google says to expect them about 30 days after a working setup.

## What about consent?

Enhanced conversions use personal data, even when it's hashed. Only send it if you have the right to, and follow your visitors' consent choices.

If a shopper refuses ad cookies and data use, a lower match rate is the correct result. It isn't an error to fix.

## How do you set this up with Tagioo?

With Tagioo, the customer's details come with the order, so your Google Ads tag doesn't have to search the page.

1. **Add your Google Ads conversion ID and labels** in the Setup guide.
2. **Import and publish** the server file. It includes the Conversion Linker and your purchase tag.
3. **Turn on enhanced conversions** in Google Ads and accept the terms.
4. **Place a test order** and check the tag in Preview.

Phone numbers are cleaned with the right country code, separately for Google and Meta. Start with the [Shopify app](/shopify) or the [WooCommerce plugin](/woocommerce), or compare [plans](/pricing).

## Sources and further reading

- [Google Ads Help: Tag diagnostics report](https://support.google.com/google-ads/answer/11956168): every alert, status and error code
- [Google Ads Help: Set up enhanced conversions with the Google tag](https://support.google.com/google-ads/answer/13258081): setup and requirements
- [Google Ads Help: Troubleshooter](https://support.google.com/google-ads/troubleshooter/14918296): Google's step-by-step tool

## Related questions

### Does "Needs attention" mean my conversions aren't counted?

No. Your normal conversion tag keeps working. "Needs attention" is about the extra customer data that helps Google match more of them.

### Can I use enhanced conversions with imported GA4 conversions?

No. Google says conversions imported from Google Analytics aren't supported. Create a Google Ads conversion action with a tag instead.

### Do I need to hash the data myself?

Usually not. The Google tag hashes it for you. If you hash it yourself, clean it first and use SHA-256, and don't hash it twice.

### Is email enough?

Email is the best start. Adding phone and a full address gives Google more ways to find a match.

### Do enhanced conversions work with server-side tracking?

Yes. The customer data goes to your server container with the purchase event, and the Google Ads tag there sends it on. See [Google tag gateway vs server-side tagging](/blog/google-tag-gateway-vs-server-side-tagging) for how the paths differ.
