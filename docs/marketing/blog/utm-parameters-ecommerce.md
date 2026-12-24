---
title: "UTM Parameters for Ecommerce: A Simple System"
description: "UTM parameters show which email, post or ad brought a sale. Copy a simple naming system for your store, with ready links for Meta, TikTok, email and flyers."
category: Ecommerce
art: flow | Link = utm_source=instagram | Visit = GA4 reads it | Sale = you know the source
keyword: utm parameters
published: 2099-01-01
updated: 2099-01-01
summary: "Facebook, facebook, FB and fb_ads. Four names, one channel, one messy report. Fix it with a small table you can copy."
related: ga4-direct-traffic, ga4-unassigned-traffic, missing-gclid
featured: false
---
# UTM Parameters for Ecommerce: A Simple System

You open GA4 to see how Instagram did last month. You find:

- `instagram`
- `Instagram`
- `ig`
- `insta_bio`

Four rows. Is that one channel or four? You add them up by hand and hope that you didn't miss one.

It isn't GA4's fault. Everyone on your team made up their own names.

**What are UTM parameters?** UTM parameters are small tags at the end of a link that tell your analytics where a visitor came from. The three you always need are `utm_source` (the platform), `utm_medium` (the type of traffic) and `utm_campaign` (the promotion). When someone clicks the link and buys, GA4 can connect the sale to that exact email, post or ad.

> **Key takeaways**
> - Always use three: **source, medium and campaign**.
> - Write everything in **lowercase**. GA4 treats `Meta` and `meta` as two sources.
> - Tag **every link you control** outside your store.
> - **Never** tag links inside your own store.
> - Leave **Google Ads** to auto-tagging.

In this guide, you'll get a naming table you can copy today. We'll also answer *"Do UTM parameters hurt SEO?"*

So, why the wait? Let's begin.

## What does a UTM link look like?

```
https://yourstore.com/summer?utm_source=newsletter&utm_medium=email&utm_campaign=summer_sale_2027
```

![A tagged link split into its parts. The page address comes first, then a question mark. utm_source says which platform, utm_medium says what type of traffic, and utm_campaign says which promotion.](/assets/blog/utm-parameters-ecommerce-link.svg "Everything after the question mark is a label. The page itself stays the same.")

| Tag | The question it answers | Example | Needed? |
|---|---|---|---|
| `utm_source` | **Where** did they click? | `instagram` | Always |
| `utm_medium` | **What kind** of link was it? | `paid_social` | Always |
| `utm_campaign` | **Which** promotion? | `summer_sale_2027` | Always |
| `utm_content` | Which ad or button? | `video_blue_shoes` | Useful for ads |
| `utm_term` | Which keyword? | `running_shoes` | Rarely |

## Which UTM parameters should a store use?

Copy this table. Change it once, and then don't change it again.

| Channel | utm_source | utm_medium |
|---|---|---|
| **Facebook ads** | `facebook` | `paid_social` |
| **Instagram ads** | `instagram` | `paid_social` |
| **TikTok ads** | `tiktok` | `paid_social` |
| **Instagram bio or story** | `instagram` | `social` |
| **Newsletter** | `newsletter` | `email` |
| **Abandoned cart email** | `cart_reminder` | `email` |
| **SMS or WhatsApp** | `whatsapp` | `sms` |
| **Creator or blogger** | `creator_anna` | `affiliate` |
| **Flyer or package insert** | `package_insert` | `print` |

Why these mediums? GA4 sorts visits into channels by looking for words it knows. `email`, `sms`, `affiliate`, and names that start with `paid` on a social site fit its rules. Invented words like `blast` end up in Unassigned.

> **Recommended article:** [Unassigned traffic in GA4](/blog/ga4-unassigned-traffic)

## How do you add UTMs to Meta ads?

Don't type a new link for each ad. Use Meta's own placeholders. They fill themselves in.

In your ad, open **Tracking**, then **URL parameters**, and paste:

```
utm_source={{site_source_name}}&utm_medium=paid_social&utm_campaign={{campaign.name}}&utm_content={{ad.name}}
```

One warning: `{{site_source_name}}` gives short names, such as `fb` and `ig`. That's fine, as long as you use the same short names everywhere. If you'd rather see `facebook`, type it by hand.

Also, clean up your campaign names first. "Copy of Copy of NEW test 3" looks just as bad in GA4.

TikTok has similar placeholders. You'll find them in the ad's URL parameter settings.

## Should you tag Google Ads?

Usually not. Google Ads adds its own click ID, the GCLID, when auto-tagging is on. GA4 reads all the details from it.

Google also says that in GA4, auto-tagging wins over manual tags. So UTMs on Google Ads won't replace it. They can help other tools, such as your email platform or CRM.

> **Recommended article:** [Missing GCLID in Google Ads](/blog/missing-gclid)

## Where should you never use UTMs?

**On links inside your store.** Your homepage banner says `utm_source=homepage`. A shopper from a Google ad clicks it. Now GA4 has a new source for the visit, and Google's credit is gone.

If you want to know which banner people click, use an event such as `select_promotion`.

And never put personal details in a link. An email address in a URL ends up in reports, logs and other people's screenshots.

## How do you check your links?

Do this before you send an email to 5,000 people:

1. Click your own link.
2. Look at the address bar **after** the page loads. Are the UTMs still there?
3. If they vanished, a redirect or a link shortener removed them.
4. Open GA4, then **Realtime**, and look for your source.

A day later, check **Reports**, then **Acquisition**, then **Traffic acquisition**, with **Session source / medium**.

This video shows UTM links from an ecommerce point of view:

@[youtube](FM2Yq16LltQ "How to Use UTM Parameters in Google Analytics 4 (Clicks Don't Lie)" 2024-06-17)

## How do you keep it clean?

- Keep **one shared sheet** with every link you've made.
- Allow **underscores only**. No spaces, no capital letters.
- Put the **year** in campaign names. You'll run another summer sale.
- Once a month, look for new spellings in GA4 and tell the person who made them. Kindly.

## How do you set this up with Tagioo?

UTMs are free, and they work without Tagioo. Do them first.

Tagioo passes the full page address, with its UTM tags, along with your GA4 events. So your server-side setup keeps the campaign details from the landing page.

If you're not sure that GA4 loads on your landing pages, run them through the free [tracking checker](/website-tracking-checker). You can test the rest on the [Free plan](/pricing).

## Sources and further reading

- [Google Analytics Help: Collect campaign data with custom URLs](https://support.google.com/analytics/answer/10917952): all UTM tags and best practices
- [Google Analytics Help: Default channel group](https://support.google.com/analytics/answer/9756891): which words GA4 knows
- [Google Ads Help: About auto-tagging](https://support.google.com/google-ads/answer/3095550): why Google Ads doesn't need UTMs

## Related questions

### Do UTM parameters hurt SEO?

Not if your page has a canonical tag that points to the clean address. Shopify and most WooCommerce SEO plugins add one. Don't use UTMs on links between your own pages.

### Are UTM parameters case sensitive?

Yes. `Email` and `email` become two rows. Lowercase only.

### What's the difference between utm_source and utm_medium?

Source is the name of the place, such as Instagram. Medium is the type of link, such as paid social or email.

### Can I change old UTM data in GA4?

No. GA4 doesn't rewrite it. You can build a custom channel group to sort old names together in your reports.

### Do I need UTMs if I use the Meta Pixel?

Yes, for GA4. The Pixel tells Meta about the sale. UTMs tell your own reports.
