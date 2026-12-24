---
title: "Conversion Linker Is Now Legacy: Keep or Remove It?"
description: "The Conversion Linker tag in Google Tag Manager is now marked Legacy. Learn what it does, when you can safely delete it, and when you still need to keep it."
category: Google
art: marks | + Server container = keep it | + Old web setup = keep it for now | - Upgraded web container = safe to remove
keyword: conversion linker
published: 2027-02-28
updated: 2027-02-28
summary: "You open GTM and one of your Google Ads tags says Legacy. Don't delete it yet. Check these three things first."
related: google-ads-server-side-tracking, gtm-destination-tags, enhanced-conversions-not-working
featured: false
---
# Conversion Linker Is Now Legacy: Keep or Remove It?

You open Google Tag Manager and see a new word next to an old friend: **Legacy**.

The Conversion Linker has been in your container for years. Every guide told you to add it. Now Google says you may not need it.

Do you delete it? Will your Google Ads conversions disappear if you do?

**What is the Conversion Linker?** The Conversion Linker is a Google Tag Manager tag that saves ad click details, such as the GCLID, in first-party cookies on your site. Google Ads uses them later to connect a sale to the ad click. In web containers, a Google tag or a Google Ads destination tag on every page now does the same job. Server containers still need it.

> **Key takeaways**
> - Legacy means **old, not broken**. Your tag still works today.
> - If a **Google tag or destination tag** for Google Ads loads on every page, you don't also need the linker.
> - In a **server container**, keep it. Google Ads tags there still ask for it.
> - Copy any **custom settings** before you delete, such as linked domains.
> - Check for the **`_gcl_aw` cookie** before and after. That's your proof.

In this guide, you'll find out if you still need it and remove it safely. We'll also answer *"Does the Google tag replace the Conversion Linker?"*

So, why the wait? Let's begin.

## What does the Conversion Linker do?

Someone clicks your Google ad. The link to your store carries a code called the GCLID. They look around, leave the page they landed on, and buy ten minutes later.

By then the code is gone from the address bar. Something must remember it.

![Flow diagram. A shopper clicks an ad and lands on a page with a GCLID in the address. The Conversion Linker or Google tag saves it in the _gcl_aw cookie. On the thank-you page, the Google Ads tag reads the cookie and sends the conversion with the click ID.](/assets/blog/google-ads-conversion-linker-flow.svg "The linker's whole job is the box in the middle: remember the click.")

[Google's help page](https://support.google.com/tagmanager/answer/7549390) says it stores click information in cookies that start with `_gcl_`, and also in the browser's local storage.

Without that memory, the sale still happens. Google Ads just can't tell which ad brought it.

## Why is it marked Legacy now?

In October 2026, Google Tag Manager introduced **destination tags**. A Google Ads destination tag saves the click details by itself, so a separate linker isn't needed.

Google says it plainly: if a container loads a Google tag or a destination tag for your destination on every page, it doesn't also need a Conversion Linker.

Analytics Mania explains the change here:

@[youtube](XVKBfZHGOP0 "Conversion Linker is now legacy. What to do? (Analytics Mania)" 2026-12-01)

> **Recommended article:** [Google Tag Manager destination tags explained](/blog/gtm-destination-tags)

## Do you still need the Conversion Linker?

| Your setup | Keep it? | Why |
|---|---|---|
| **Server container** with Google Ads tags | **Yes** | Google's server-side Ads tags still require it |
| **Web container**, Google Ads destination tag on all pages | No | The destination tag does the job |
| **Web container**, Google tag with your `AW-` ID on all pages | No | The Google tag does the job |
| **Web container**, only a Google Ads conversion tag | Keep it for now | Tag Manager can load a Google tag before the event, but you want the click saved on the **landing page** |
| **You use custom linker settings** | Until you've moved them | Linked domains and cookie names don't move by themselves |

Not sure which one you have? Keep it. An extra linker is far less harmful than a missing one.

## How do you remove it safely?

### Step 1: Write down its settings

Open the tag. Look for these:

- **Linking across domains.** Do you list other domains there?
- **Override cookie settings.** Is there a custom prefix, domain or path?
- **Trigger.** Is it on All Pages, or only some?

If the first two are empty, you're in luck. Most stores never touched them.

### Step 2: Check that something else does the job

You need a Google Ads destination tag, or a Google tag with your `AW-` ID, that fires on **all pages**. If you linked domains in the old tag, add them to the new settings.

### Step 3: Test before and after

1. Start Tag Manager's preview.
2. Open your store with a test code at the end: `?gclid=test123`.
3. In your browser's developer tools, open **Application**, then **Cookies**.
4. Look for **`_gcl_aw`**. Its value should end with `test123`.
5. Now **pause** the Conversion Linker, clear your cookies, and repeat.

The cookie still appears with your test code? Then you don't need the linker.

The cookie is missing? Turn the linker back on. No harm done, because you haven't published anything.

If your cookie banner blocks ads storage, accept it for this test. With a "no", the cookie shouldn't be there.

### Step 4: Publish, then watch

Publish with a clear version name, such as "Paused Conversion Linker". Watch your Google Ads conversions for two weeks before you delete the paused tag.

If they fall, go back to the previous version in one click.

## What about the server container?

Leave it there. Google's guides for Google Ads in a server container list the Conversion Linker as a requirement, and it should fire on every page view that reaches the server.

This is where people will make mistakes in the coming months. They read "legacy", clean up both containers, and break their server-side Google Ads tracking.

> **Recommended article:** [Google Ads server-side tracking](/blog/google-ads-server-side-tracking)

## What if conversions are missing anyway?

The linker is only one part. Check these too:

- **Auto-tagging is off** in Google Ads, so there's no GCLID to save.
- **A redirect removes the GCLID** before your page loads. Click your own test link and look at the address.
- **Checkout is on another domain** and the domains aren't linked.
- **Consent was denied,** so the cookie isn't stored. That's correct behavior.

## How do you set this up with Tagioo?

If you use Tagioo's server template, **keep the Conversion Linker in your server container**. It's part of the Google Ads setup, together with the purchase and remarketing tags.

You can check it quickly in your server preview: open a `page_view` event and confirm that the linker is under Tags Fired. The [docs](/docs) explain the preview, and you can test on the [Free plan](/pricing).

## Sources and further reading

- [Google: Conversion Linker](https://support.google.com/tagmanager/answer/7549390): what it stores and when you don't need it
- [Google: Optimize your Tag Manager container](https://support.google.com/tagmanager/answer/16659369): the upgrade behind this change
- [Google: Consent mode with server-side Tag Manager](https://developers.google.com/tag-platform/tag-manager/server-side/consent-mode): lists the linker as required for Google Ads on the server

## Related questions

### Does the Google tag replace the Conversion Linker?

In a web container, yes, if the Google tag for your Google Ads account loads on every page. Google's own help page says you don't need both.

### Will my tracking break if I keep the Conversion Linker?

No. Legacy tags keep working. You can take your time and test first.

### Which trigger should the Conversion Linker use?

All Pages. People can land on any page after clicking an ad, so the tag must run everywhere.

### Does the Conversion Linker work without cookies?

It needs storage to remember the click. If a visitor denies ads storage in Consent Mode, it respects that and doesn't save the cookie.

### Is the Conversion Linker needed for GA4?

No. It's for Google Ads and Floodlight. GA4 uses its own cookies.
