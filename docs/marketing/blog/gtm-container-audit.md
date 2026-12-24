---
title: "GTM Container Audit: Clean Up in One Hour"
description: "A GTM container audit finds old tags, double tracking and forgotten access. Follow this one-hour checklist to clean up safely, with pause-first rules."
category: Google
art: marks | - 14 unused tags = pause them | - Ex-agency has access = remove | + Clear names = easy next time
keyword: gtm container audit
published: 2099-01-01
updated: 2099-01-01
summary: "Old agency tags, a Pixel from 2021 and someone called Kevin with publish rights. Time to clean up."
related: gtm-container-import-problems, gtm-tag-not-firing, conversion-tracking-discrepancies
featured: false
---
# GTM Container Audit: Clean Up in One Hour

Open your Tag Manager container. How many tags are there?

Now the harder question: how many of them can you explain?

There's `FB Pixel NEW`. There's `FB Pixel NEW 2 (use this)`. There's something for a chat tool you cancelled in 2022. And who is Kevin?

**What is a GTM container audit?** A GTM container audit is a check of everything in your Google Tag Manager container: tags, triggers, variables, templates and people with access. The goal is to remove what you don't need, find double tracking and make sure the important tags work. A small store can do it in an hour. Pause tags first and delete them later, so you can always go back.

> **Key takeaways**
> - **Pause first**, delete two weeks later.
> - Start with **people**, not tags. Old access is the biggest risk.
> - Look for **two tags** that send the same event to the same platform.
> - Every **Custom HTML** tag needs an owner and a reason.
> - Do it **twice a year**, and before your biggest sale.

In this guide, you'll follow a one-hour plan. We'll also answer *"How often should you audit a GTM container?"*

So, why the wait? Let's begin.

## What do you need for a GTM container audit?

- **Publish** and **admin** rights.
- An **export** of the container: Admin, then Export container.
- A **new workspace** called `Audit 2027`.
- A sheet with four columns: tag, purpose, owner, decision.

Don't start on the day before a sale.

![One-hour plan with five blocks: 10 minutes for access, 15 minutes to list tags, 15 minutes for duplicates, 10 minutes for risky code, 10 minutes to test and publish.](/assets/blog/gtm-container-audit-plan.svg "Five blocks, one hour. Coffee is allowed.")

## Minutes 0 to 10: Who has access?

Open **Admin**, then **User management**, for the account **and** the container.

- Remove people who don't work with you anymore.
- Give agencies only what they need. Edit rights are often enough.
- Make sure that **you** are the admin, with your own email. Not your agency, not your former developer.

Why first? A person with publish rights can put any code on your store, including your checkout.

Also look at **External account links**. Google Tag Manager can show your container to people from linked Google products.

## Minutes 10 to 25: What does each tag do?

Go through your tags and sort them:

| Group | Example | Decision |
|---|---|---|
| **Known and needed** | GA4, Google Ads purchase | Keep |
| **Known, not needed** | Old chat tool, ended campaign | Pause |
| **Unknown** | `Custom HTML 7` | Ask. Then pause |
| **Paused for a year** | Any | Delete |

In preview, click through a full order and see which tags fire. A tag that never fires in a normal visit is a candidate for the second group. But be careful: some only fire on refunds, forms or special pages.

## Minutes 25 to 40: Is anything counted twice?

This is where the money is. Check each platform:

1. **GA4:** is there one Google tag or destination tag for each Measurement ID?
2. **Google Ads:** is there one tag for the purchase?
3. **Meta:** is the Pixel in Tag Manager **and** in a plugin or app?
4. **TikTok:** the same question.

Then look **outside** the container. Many duplicates come from the theme or a plugin, and not from Tag Manager. The free [tracking checker](/website-tracking-checker) shows which tags your page loads.

> **Recommended article:** [GA4 duplicate purchases](/blog/ga4-duplicate-purchases)

## Minutes 40 to 50: Is there risky code?

Filter your tags by **Custom HTML**. For each one, ask:

- Do I know where this came from?
- Which address does it send data to?
- Does it run on the checkout?
- Is there an official template that does the same?

Then check your **Templates**. Unused ones can go.

And check **consent**. Open **Admin**, then **Container settings**, and switch on the consent overview. You'll see at a glance which tags don't ask for consent.

## Minutes 50 to 60: Test and publish

1. Preview, and place a test order.
2. Check that the purchase reaches each platform once.
3. Publish with a clear name: `Audit: paused 9 old tags`.
4. Put two dates in your calendar: **tomorrow**, to compare numbers, and **in two weeks**, to delete what you paused.

If something breaks, open **Versions** and publish the previous one.

## How should you name things?

You'll thank yourself in six months. Use one pattern:

| Type | Pattern | Example |
|---|---|---|
| **Tag** | Platform - type - event | `GA4 - Event - purchase` |
| **Trigger** | Type - what | `Custom Event - purchase` |
| **Variable** | Source - name | `DLV - order value` |

And use **folders**, one for each platform. In the notes of a tag, write who added it and why.

## What about the server container?

Audit it too, with the same questions. Three extra points:

- **Access tokens:** do they belong to a person who left? Create new ones.
- **Transformations:** does someone know why each rule exists?
- **The Conversion Linker:** keep it here, even if it's marked Legacy in your web container.

> **Recommended article:** [Conversion Linker is now legacy: keep or remove it?](/blog/google-ads-conversion-linker)

## How often should you do this?

| When | What |
|---|---|
| **Every six months** | The full hour |
| **Someone leaves** | Only access, on the same day |
| **You change agency** | Access and unknown tags |
| **Two months before Black Friday** | The full hour, with a test order on a phone |

## How do you set this up with Tagioo?

If you use Tagioo, your containers have a clear start: the tags, triggers and variables from Tagioo carry **Tagioo** in their names. So you can tell them apart from old ones.

After an audit, check that you didn't pause one of them by accident:

1. Run the **tracking test** in your dashboard.
2. Place a test order.
3. Look at it in **Purchase Inspector**.

Want a clean start? Create new containers on the [Free plan](/pricing), test them, and then switch over. The [docs](/docs) show how.

## Sources and further reading

- [Google Tag Manager Help: Container export and import](https://support.google.com/tagmanager/answer/6106997): how to make a backup
- [Google Tag Manager Help: Consent settings](https://support.google.com/tagmanager/answer/10718549): the consent overview

## Related questions

### Is it safe to delete old GTM tags?

Pause them first. If nothing is missing after two weeks, delete them. Old versions of your container keep a copy.

### Do too many tags slow down my store?

They can. Each one may load another script. Fewer tags on the first page usually means a faster page.

### Can I start with a new container instead?

Yes. If nobody can explain the old one, that's sometimes faster. Run a test on a copy of your site before you switch.

### Who should have publish rights?

As few people as possible. Two is a good number: you, and one person who can help when you're away.

### What does a GTM audit cost?

You can do it yourself for free. Agencies charge very different prices, so ask what you get: a list of problems, or the fixes too.
