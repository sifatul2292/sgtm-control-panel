---
title: "Meta Health and Wellness Restrictions: What Stores Can Do"
seoTitle: "Meta Health and Wellness Restrictions Explained"
description: "Meta health and wellness restrictions can hide your purchase events. Learn the three levels, how to find yours in Events Manager and what you may still do."
category: Meta
art: marks | - Purchase event = May be blocked | - Hiding it = Breaks Meta's terms | + Check your category = First step
keyword: meta health and wellness restrictions
published: 2027-02-06
updated: 2027-02-06
summary: "You sell vitamins. Meta sees a health company. Your purchase event paid the price."
related: meta-standard-events, server-side-tracking-explained, meta-attribution-settings
featured: false
---
# Meta Health and Wellness Restrictions: What Stores Can Do

You sell magnesium, sleep tea or knee supports. Your ads ran well for two years.

Then an email arrives. Your data source was put into a category. A week later, Purchase can't be chosen for your campaign anymore.

You didn't break anything. Meta changed how it treats data that could say something about a person's health.

**What are Meta health and wellness restrictions?** Meta health and wellness restrictions limit which data websites in this category can share with Meta. There are three levels: Core Setup removes custom parameters and page addresses, the second blocks certain standard events such as Purchase or Lead, and the third blocks all events in some or all regions. You see your level in Events Manager, under your dataset's settings.

> **Key takeaways**
> - There are **three levels**. Find out which one you have before you act.
> - **Core Setup** alone doesn't block purchases.
> - Meta **doesn't publish** a list of blocked events. Look at your own dataset.
> - Wrong category? You can ask for a **review**.
> - Renaming a purchase to hide it isn't a clever trick. It can cost you the account.

In this guide, you'll find your level and your options. We'll also answer *"Does server-side tracking get around this?"*

So, why the wait? Let's begin.

*This is an overview, not legal advice. Meta's rules change. Always check the notice in your own Events Manager. Meta's help pages on this topic are only partly public, so for the levels we also use a specialist's summary, linked below.*

## What are the three levels?

The three levels are described in detail by [Coast Studio](https://coast.studio/meta-health-wellness-restriction-tiers), which works with health brands. In short:

| Level | What Meta limits | What still works |
|---|---|---|
| **1. Core Setup** | Custom parameters, and everything in the address after your domain | Standard events with standard parameters. Purchase too |
| **2. Certain standard events** | Some events in the middle and at the end, for example Purchase, Lead or AddToCart | Other standard events, and approved custom events |
| **3. Full restriction** | All events, in some regions or everywhere | Campaigns that need no website data, such as awareness, engagement and traffic |

A dataset can have more than one of these, and they can differ by region.

![Three levels of restriction. Core Setup shortens addresses and removes custom parameters. The second level blocks certain events such as Purchase. The third level blocks all events in some or all regions.](/assets/blog/meta-health-wellness-restrictions-levels.svg "Find your level first. The right answer is different for each one.")

## How do you find your level of Meta health and wellness restrictions?

1. Open **Events Manager** and choose your dataset.
2. Open **Settings**.
3. Look for **Manage data source categories** and click **Manage**.
4. Note the category, the status and the restriction.
5. Search your inbox for Meta's message. It names the date and the region.

**Clues in your events:**

- Addresses end after the domain, and your own parameters are gone: probably Core Setup.
- Page views arrive, but purchases don't: maybe level two.
- Nothing can be used for ads in one region: maybe level three.

They're only clues. A broken tag or missing consent looks the same. Trust the setting, not the guess.

## Which stores are affected?

Meta doesn't publish a complete list. The category is about products and services that say something about a person's health.

A supplement shop, a clinic, a therapy app or a store for medical devices is a likely candidate. A shop for running shoes or yoga mats usually isn't, but the texts on your pages and your event names play a role too.

Meta describes sensitive information widely: illnesses, treatments, mental health, reproductive health and more. An event called `diabetes_quiz_done` tells a story on its own.

## What can you do at each level?

### If the category is wrong

Ask for a **review** in the same screen. Explain what you sell, with a link. Do it once and carefully, not ten times a day.

If somebody in your own team chose the category, you can change it there. You can't edit one that Meta assigned.

### Level 1: Core Setup

Good news: your campaigns should continue to work.

- Use **standard events** and standard parameters. Don't put important information into custom ones.
- Audiences based on **page addresses** stop working well. Build them on events instead.
- Remove health words from your **addresses, event names and parameters**.

### Level 2: some events are blocked

- See in your dataset **which** events are affected.
- Choose an **earlier** event for your campaign that isn't blocked, such as ViewContent, if Meta still offers it.
- Judge success **outside** Meta: orders in your shop, GA4 with UTM parameters, a survey after the purchase. Here's why [platforms never agree on numbers](/blog/conversion-tracking-discrepancies) anyway.
- Compare your total sales in weeks with more and less ad spend.

### Level 3: all events are blocked

- Use campaign goals that need no website data.
- Put more work into the ad itself, your email list and your landing pages.
- Don't put all your money into one platform. Google, search and email have their own rules, and it helps to have more than one leg.

## Does server-side tracking get around this?

**No.** The restriction belongs to your dataset. It applies to the Pixel and to the Conversions API.

You'll find offers that promise otherwise: rename Purchase to "Event_7", send it through a proxy, use a new domain with a harmless name.

Please think twice. You accepted Meta's Business Tools Terms, which forbid sending health information. If you hide what an event means, you risk your ad account. And your customers trusted you with something private.

What a server **can** do is help you share **less**: remove addresses, words and parameters before anything leaves your shop.

> **Recommended article:** [Transformations in server-side GTM](/blog/server-side-gtm-transformations)

## How do you clean up your data?

Go through this list, even if you have no restriction yet. It may keep you out of trouble.

| Look at | Example of a problem | Better |
|---|---|---|
| Page addresses | `/products/depression-relief-tea` | `/products/evening-tea` |
| Event names | `anxiety_quiz_finished` | `quiz_finished` |
| Parameters | `condition: "migraine"` | Don't send it |
| Search terms | Your site search sends the words | Don't send them |
| Product names in events | "Diabetes sock" | An ID only |

Changing product addresses has effects on Google search, so redirect the old ones.

## How do you measure success without Meta's purchases?

1. **UTM parameters** on all ads. GA4 then shows the sales per campaign.
2. A question after the order: "How did you hear about us?"
3. **Discount codes** for each campaign.
4. A simple table: ad spend per week, new customers per week.

It's less comfortable than a ROAS column. But it can't be switched off by a platform.

> **Recommended article:** [UTM parameters for ecommerce](/blog/utm-parameters-ecommerce)

## How do you set this up with Tagioo?

Tagioo can't remove a restriction, and we won't help to hide health data. Here's what it can do for a health store:

- Send your purchases to [GA4 from your server](/blog/ga4-server-side-tracking) and to other platforms that you're allowed to use.
- Remove parameters and shorten page addresses in the **server container** before they reach Meta.
- Show each event in **Event Logs**, so you can see what leaves your store.

If you work with patient data, for example as a clinic, talk to a specialist first. Tagioo doesn't offer a contract for medical data under HIPAA.

## Sources and further reading

- [Coast Studio: The three restriction tiers](https://coast.studio/meta-health-wellness-restriction-tiers): how the levels work and how to tell them apart
- [Meta Business Help Center: About sensitive health information](https://www.facebook.com/business/help/361948878201809): what Meta doesn't want to receive
- [Meta for Developers: Custom conversions](https://developers.facebook.com/docs/marketing-api/reference/custom-conversion/): limits for conversions that suggest health conditions

## Related questions

### Do I get my purchase event back if I wait?

Not automatically. The category stays until Meta reviews or changes it.

### Can I create a new Pixel?

A new dataset on the same website will probably end up in the same category. It also starts without any history.

### Are supplements always restricted?

No fixed rule is public. Some supplement shops are affected and others aren't. Check your own dataset.

### Can I still run ads for health products?

Often yes, within Meta's ad policies. The restriction is about data from your website, which is a separate topic.

### Do these rules apply outside the US?

Restrictions can differ by region. Events Manager shows which regions are affected for you.

### Is GA4 a good replacement?

It helps you to compare campaigns. But don't send health information to Google either. Its rules forbid that too.
