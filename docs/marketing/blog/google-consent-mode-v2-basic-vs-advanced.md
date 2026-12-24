---
title: "Consent Mode v2: Basic vs Advanced Explained"
description: "Google Consent Mode basic vs advanced: basic blocks tags until a yes, advanced sends cookieless signals after a no. Compare both and choose for your store."
category: Privacy
art: marks | + Basic = nothing before a yes | + Advanced = signals without cookies | - No banner = neither works
keyword: consent mode basic vs advanced
published: 2027-01-03
updated: 2027-01-03
summary: "One sends nothing after a no. The other sends a little. The choice affects your data and your legal position, so make it on purpose."
related: server-side-tracking-consent-mode, first-party-tracking, ga4-server-side-tracking
featured: false
---
# Consent Mode v2: Basic vs Advanced Explained

Your cookie banner tool asks a question: **Basic or Advanced?**

There's a small "recommended" next to one of them. You're in a hurry. You click it.

But what did you just choose? Does it send something about people who said no? Would you be able to explain it to a customer who asks?

**What's the difference between Consent Mode basic vs advanced?** In Consent Mode basic vs advanced, the difference is what happens before and after a "no". Basic blocks Google's tags until the visitor agrees, so a "no" sends nothing. Advanced loads the tags right away with consent denied and sends signals without cookies. Google uses those to estimate missing conversions more precisely.

> **Key takeaways**
> - **Basic:** no yes, no data. Easy to explain.
> - **Advanced:** after a no, Google still gets **signals without cookies**.
> - Advanced gives Google a **model for your own account**. Basic uses a general one.
> - Neither is a cookie banner. You still need one.
> - The legal side isn't only Google's decision. **Ask someone who knows your country's rules.**

In this guide, you'll compare both and test which one you have. We'll also answer *"Is advanced Consent Mode legal?"*

So, why the wait? Let's begin.

## What is Google Consent Mode v2?

It's a way for your cookie banner to tell Google's tags what the visitor decided. It has four main switches:

| Switch | What it controls |
|---|---|
| `ad_storage` | Cookies for ads |
| `analytics_storage` | Cookies for analytics |
| `ad_user_data` | Sending user data to Google for ads |
| `ad_personalization` | Personalized ads, such as remarketing |

The last two came with **v2**. If you advertise to people in the European Economic Area, Google expects these signals.

## Consent Mode basic vs advanced: what happens on your site?

![Two rows. Basic: page opens and Google's tags are blocked. After a yes they load and measure. After a no nothing is sent. Advanced: page opens and tags load with consent denied. After a yes they measure fully. After a no they send signals without cookies.](/assets/blog/google-consent-mode-v2-basic-vs-advanced-flow.svg "The difference is in the last box of each row.")

| | Basic | Advanced |
|---|---|---|
| **Before the visitor decides** | Nothing is sent | Tags load. Cookieless signals can be sent |
| **After "no"** | Nothing is sent | Cookieless signals continue |
| **After "yes"** | Full measurement | Full measurement |
| **Conversion estimates in Google Ads** | General model | Model for your account |
| **Easy to explain to customers** | Very | Less so |
| **Setup** | Simpler | Needs care with tag order |

This follows [Google's own comparison](https://developers.google.com/tag-platform/security/concepts/consent-mode).

## What does advanced send after a "no"?

According to Google, these signals can include the time, the browser type, the page the visitor came from, whether there was an ad click in the address, the consent choice, and a random number made for each page.

No cookies are read or written. But something does leave the browser.

That's the point where privacy experts disagree. Some say it's fine, because there's no cookie. Others say that even this needs a yes in some countries.

## Is advanced Consent Mode legal?

We can't answer that for you, and neither can Google's setup screen. It depends on your country, your regulator and how you explain it.

Do these three things:

1. **Ask your privacy adviser** and show them the paragraph above.
2. **Describe it** in your cookie policy, in words people understand.
3. **If you're unsure, choose basic.** You lose some estimates. You don't lose sleep.

## Will you get modeled conversions?

Not automatically. For Google Ads, [Google asks for](https://support.google.com/google-ads/answer/10548233) a correct setup and at least **700 ad clicks in 7 days** for each country and domain group.

A small store with 40 clicks a day doesn't reach that. Then advanced mode's main benefit isn't there for you yet.

| Your store | A sensible choice |
|---|---|
| **Small, EU customers, few ad clicks** | Basic |
| **Larger ad budget, legal advice in place** | Advanced can be worth it |
| **No customers in regions with consent rules** | Check your local rules. You may still want a banner |
| **Sensitive products**, such as health | Basic, and ask a lawyer |

## How do you check which one you have?

1. Open your store in a private window. **Don't touch the banner.**
2. Open developer tools, then **Network**, and type `google` in the filter.
3. Reload.

**No requests to Google Analytics or Google Ads?** You have basic, or no tags at all.

**You see requests with `gcs=G100`?** You have advanced. The code means that ads and analytics are both denied.

Now click **Reject** and visit another page. With basic, it stays quiet.

Then click **Accept** in a new private window and confirm that everything starts. A banner that blocks people who said yes is a common and expensive mistake.

> **Recommended article:** [Server-side tracking and Consent Mode](/blog/server-side-tracking-consent-mode)

## What are the most common mistakes?

- **The default comes too late.** The default "denied" must be set before any Google tag loads. Otherwise, the first page view goes out as if there had been a yes.
- **Everything is "granted" by default.** Some tools do this for all countries. Check yours.
- **Only Google's tags are connected.** Consent Mode doesn't stop your Meta or TikTok Pixel by itself. Those need their own rule.
- **Two banners.** One from your theme and one from an app. They argue with each other.

Google's own channel shows the setup here:

@[youtube](MqAEbshMv84 "Set up consent mode in Google Analytics (Google Analytics)" 2023-05-08)

## What about Meta and TikTok?

They don't read Google's consent signals from your page the way Google's tags do. In Tag Manager, open the tag, then **Consent settings**, and require `ad_storage` before it can fire.

On the server, the same choice must travel with the event. If not, your browser respects the "no" and your server doesn't.

## How do you set this up with Tagioo?

You need a banner that sets Consent Mode. Then:

- Tagioo's server tags for **Meta and TikTok** don't send an event when the event says that ad consent was denied.
- On [Shopify](/shopify), the choice comes from your store's own privacy settings.
- The [WooCommerce plugin](/woocommerce) has a **Cookie consent** setting. It's **off by default**, so switch it on if you need it. You can use the built-in banner or connect your own.
- The visitor's choice is also sent with the backend purchase.

Test a "no" and a "yes" before you go live. You can do that on the [Free plan](/pricing).

## Sources and further reading

- [Google: Consent mode concepts](https://developers.google.com/tag-platform/security/concepts/consent-mode): basic and advanced compared
- [Google Ads Help: Consent mode modeling](https://support.google.com/google-ads/answer/10548233): requirements for estimates
- [Google Ads Help: About consent mode](https://support.google.com/google-ads/answer/10000067): how it works with your banner

## Related questions

### Do I need Consent Mode if I'm in the United States?

If you only sell to US customers, Google's European requirement doesn't apply to you. Several states have their own privacy laws, so check those.

### Is Consent Mode a cookie banner?

No. It only passes on the choice. You need a banner or a consent tool to ask for it.

### Can I switch from advanced to basic later?

Yes. Your tool or Tag Manager controls it. Expect fewer signals and different estimates afterwards, and note the date.

### Does basic mode hurt my ads?

You'll see fewer conversions than with advanced modeling, because people who say no aren't counted individually. Your store's real sales don't change.

### What does gcs=G111 mean?

Ads and analytics storage are both granted. G100 means both are denied.
