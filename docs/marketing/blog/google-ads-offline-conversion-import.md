---
title: "Google Ads Offline Conversion Import: 2027 Guide"
description: "Google Ads offline conversion import changed in 2026. See which method to use now, how to prepare your file, and why uploads fail, with a sheet you can copy."
category: Lead generation
art: flow | Ad click = Monday | Phone sale = Friday | Upload = Google learns
keyword: google ads offline conversion import
published: 2027-02-26
updated: 2027-02-26
summary: "The lead came from an ad. The sale happened on the phone. Tell Google about it, and use the new method, not the 2023 tutorial."
related: conversion-tracking-discrepancies, missing-gclid, enhanced-conversions-not-working
featured: false
---
# Google Ads Offline Conversion Import: 2027 Guide

Two keywords. The first brings 40 leads a month. The second brings 8.

You put your money on the first. Of course you do.

Then you ask your sales team. The 40 leads bought nothing. Of the 8, five became customers.

Google doesn't know that. Nobody told it.

**What is Google Ads offline conversion import?** Google Ads offline conversion import tells Google which ad clicks became real sales outside your website, such as on the phone or in a shop. You upload the sale with a click ID, or with the customer's hashed email or phone number. In 2026, Google recommends enhanced conversions for leads through Data Manager instead of the older click-ID-only import.

> **Key takeaways**
> - It teaches Google the difference between a **form** and a **customer**.
> - The old click-ID import is now a **legacy** method.
> - New setups should use **Data Manager** with enhanced conversions for leads.
> - Save the **GCLID and the email** when the lead arrives. You can't get the GCLID later.
> - Most failed uploads have a **wrong time format** or a **wrong conversion name**.

In this guide, you'll choose a method, prepare a file and fix common errors. We'll also answer *"How often should I upload?"*

So, why the wait? Let's begin.

## What changed in Google Ads offline conversion import in 2026?

Old tutorials will send you in the wrong direction. This is the current state, from [Google's help pages](https://support.google.com/google-ads/answer/2998031):

- **April 2026:** enhanced conversions for web and for leads became one setting.
- **June 15, 2026:** offline uploads started moving from the Google Ads API to the **Data Manager API**. Developer tokens that hadn't sent such requests in the first half of 2026 don't get access to the old way.
- **Now:** Google calls the click-ID import a legacy feature.

If you upload a file by hand once a week, not much changes for you. If a developer or a tool uploads for you, ask them if they've moved to Data Manager.

## How does it work?

![Flow diagram. 1: a person clicks an ad and fills in a form. The form stores the GCLID and email in your CRM. 2: your team closes the sale on the phone. 3: you upload the sale with the GCLID or hashed email to Google Ads. 4: Google matches it to the click and learns which ads bring customers.](/assets/blog/google-ads-offline-conversion-import-flow.svg "The first step matters most. If you don't save the click ID with the lead, you can't add it later.")

## Which method should you use?

| Method | What you send | Best for |
|---|---|---|
| **Enhanced conversions for leads** through Data Manager | Hashed email or phone, plus GCLID if you have it | Most businesses that start now |
| **Click-ID import** (legacy) | GCLID, time, conversion name, value | Existing setups that already work |
| **CRM connection** | Your CRM sends it | Teams with HubSpot, Salesforce or a similar CRM |
| **Zapier or a developer** | Automated rows | Teams with many leads |

Google lists better matching and cross-device conversions as reasons to upgrade.

## How do you set it up?

### Step 1: Create the conversion action

In Google Ads, open **Goals**, then **Conversions**, then **Summary**. Create a new action for offline or imported conversions. Choose a clear name, such as `Closed sale`.

### Step 2: Save the click ID with every lead

Add a hidden field to your form that stores the `gclid` from the page address. Save `wbraid` and `gbraid` too. Your form tool's help will show how.

Then test it: open your form with `?gclid=test123`, send it, and check your CRM.

> **Recommended article:** [Missing GCLID: why it disappears](/blog/missing-gclid)

### Step 3: Turn on enhanced conversions

Accept the customer data terms in Google Ads, and make sure your form tag sends the hashed email when someone submits the form. Google needs it from the website **and** in your upload, to compare the two.

### Step 4: Prepare the file

Download the current template from Google Ads. A simple file looks like this:

| Google Click ID | Conversion Name | Conversion Time | Conversion Value | Conversion Currency | Order ID |
|---|---|---|---|---|---|
| `EAIaIQ...` | `Closed sale` | `2027-01-22 15:30:00-0500` | `1200` | `USD` | `INV-3301` |

The time is when the **sale** happened, not when the lead arrived.

### Step 5: Upload and check

Upload it through Data Manager. Look at the results for rejected rows. Google says it can take 24 to 48 hours until everything shows up in your reports.

## Why does your upload fail?

| Error | Usual cause | Fix |
|---|---|---|
| **Conversion name not found** | A typo or extra space | Copy the name from Google Ads |
| **Invalid time** | No time zone | Add it, such as `-0500` |
| **Click not found** | Wrong account, or the GCLID was changed to lowercase | Use the account that owns the click. Keep upper and lower case |
| **Too recent** | The click is less than a day old | Upload again tomorrow |
| **Too old** | The click is outside your window | Upload more often |
| **Duplicate** | You uploaded this row before | Ignore it. Google counts it once |

Excel loves to change dates and long codes. Format those columns as text before you paste.

## How often should you upload?

Daily is best. Weekly is fine. Monthly is too slow, because bidding learns from old news.

Google suggests including an extra day of data in each upload. Duplicates are ignored, so overlapping is safe.

## Should the offline sale be primary?

Start with **secondary**. Watch it for a few weeks. When uploads run smoothly and you have a steady number of sales, make it **primary**, and set the form lead to secondary.

If you make both primary, one customer counts twice: once as a lead and once as a sale.

> **Recommended article:** [Primary vs secondary conversions](/blog/google-ads-primary-vs-secondary-conversions)

## What about consent and privacy?

You're uploading details about real people. Your privacy policy should say so. Only upload people who agreed, where the law asks for it. And only send what's needed: Google doesn't need your notes from the sales call.

## How do you set this up with Tagioo?

To be clear: Tagioo's own **offline conversion upload** sends sales to **Meta**, not to Google Ads. It's part of the Pro and Enterprise plans. For Google, use Data Manager as described above.

For the website part, Tagioo's lead generation setup sends form leads to GA4, Meta, TikTok and Google Ads through your server container. On paid plans, the Click ID Restorer keeps the `gclid` for 90 days.

See the [plans](/pricing), or read the [docs](/docs).

## Sources and further reading

- [Google Ads Help: About offline conversion imports](https://support.google.com/google-ads/answer/2998031): the 2026 changes
- [Google Ads Help: Import conversions from ad clicks using files](https://support.google.com/google-ads/answer/7014069): file format and time zones
- [Google Ads Help: About enhanced conversions for leads](https://support.google.com/google-ads/answer/15713840): the recommended method

## Related questions

### Can I import offline conversions without a GCLID?

Yes, with enhanced conversions for leads. Google compares the hashed email or phone number from your upload with the one from your website form.

### Do I have to hash the emails myself?

Data Manager can handle it when you upload a file. If you use the API, your developer has to follow Google's format.

### Can an online store use this?

Yes, for phone orders, wholesale or in-store pickup. Don't upload orders that your website tag already counted, unless they share the same transaction ID in the same action.

### How long do I have to upload a sale?

It has to fall inside your conversion window, and Google has its own limits for old clicks. Weekly uploads keep you safe.

### Does it work for phone calls?

Google has a separate import for calls, which uses the caller's number and the call time.
