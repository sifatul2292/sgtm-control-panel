---
title: "GA4 Cross-Domain Tracking: Setup and Testing"
description: "GA4 cross-domain tracking keeps one shopper as one person when your store and checkout use two domains. Set it up in ten minutes and test it with one click."
category: Google
art: flow | shop.com = visitor 123 | _gl = carries the ID | checkout.com = still visitor 123
keyword: ga4 cross-domain tracking
published: 2027-01-17
updated: 2027-01-17
summary: "Your store is on one domain and your checkout on another. Without one small setting, every buyer looks like two people."
related: ga4-payment-gateway-referrals, ga4-direct-traffic, server-side-gtm-setup
featured: false
---
# GA4 Cross-Domain Tracking: Setup and Testing

Your store lives on `mystore.com`. Your checkout lives on `mystore-pay.com`.

A shopper goes from one to the other and buys. To you, that's one happy customer.

To GA4, one person left and a stranger arrived with a credit card. The ad that brought the first one gets nothing.

**What is GA4 cross-domain tracking?** GA4 cross-domain tracking keeps the same visitor ID when someone moves between two domains you own. GA4 adds a code called `_gl` to the link, and the second site reads it. You set it up in your data stream under **Configure your domains**. Both sites must use the same Measurement ID. Subdomains usually don't need it.

> **Key takeaways**
> - You need it when **you own both domains** and shoppers move between them.
> - Both domains must use the **same `G-` Measurement ID**.
> - The link should contain **`_gl=`** after the click. That's your test.
> - **PayPal and Stripe don't belong here.** Use unwanted referrals for those.
> - It doesn't work if a **redirect removes `_gl`**.

In this guide, you'll set it up and test it. We'll also answer *"Do I need cross-domain tracking for subdomains?"*

So, why the wait? Let's begin.

## Do you need cross-domain tracking?

| Your setup | Cross-domain tracking? |
|---|---|
| `mystore.com` and `mystore-pay.com` | **Yes** |
| `mystore.com` and `mystore.co.uk`, with shoppers switching between them | **Yes** |
| `www.mystore.com` and `shop.mystore.com` | Usually no. One cookie works for both |
| `mystore.com` and PayPal | **No.** You can't put your tag on PayPal |
| Two stores that never link to each other | No |

For subdomains, Google notes that you may need extra care if they use different cookie domains. The normal GA4 setup shares one cookie across all of them.

> **Recommended article:** [PayPal shows as a referral in GA4](/blog/ga4-payment-gateway-referrals)

## How does it work?

GA4 keeps the visitor's ID in a cookie. A cookie belongs to one domain. The second domain can't read it.

![Two rows. Without cross-domain tracking, the shopper is visitor 123 on mystore.com and visitor 987 on mystore-pay.com, so GA4 sees two people and a referral. With it, the link carries the ID in _gl, and the shopper stays visitor 123.](/assets/blog/ga4-cross-domain-tracking-flow.svg "The _gl code is a note passed from one site to the other: this is still visitor 123.")

So GA4 writes the ID into the link when the shopper clicks. The second site reads it and saves its own cookie with the same ID.

## How do you set up GA4 cross-domain tracking?

### Step 1: Use one Measurement ID

Open both sites and check the `G-` code. It must be the same one, from the same web data stream. Two different codes can't be joined.

### Step 2: Add your domains

These steps follow [Google's help page](https://support.google.com/analytics/answer/10071811). You need the Editor role.

1. Open **Admin**, then **Data streams**, and choose your web stream.
2. Click **Configure tag settings**.
3. Click **Configure your domains**.
4. GA4 may recommend domains it has already seen. Click **Add**.
5. To add one yourself, click **Add condition**, choose **Contains**, and enter `mystore-pay.com`.
6. Add **both** domains, then click **Save**.

### Step 3: Do the same for Google Ads

GA4's setting covers GA4. Google Ads has its own click cookie. If your ads land on the first domain and the sale happens on the second, link the domains there too. You'll find that in your Google tag, your destination tag, or the Conversion Linker.

> **Recommended article:** [Conversion Linker is now legacy: keep or remove it?](/blog/google-ads-conversion-linker)

## How do you test it?

This takes one minute:

1. Open your first site in a private window. Accept cookies if you're asked.
2. Click the link or button that goes to the second domain.
3. Look at the address bar.

You should see something like this:

```
https://mystore-pay.com/checkout?_gl=1*1a2b3c*_ga*MTIzNDU2...
```

**`_gl` is there?** Good. Now check the ID. Open developer tools, then **Application**, then **Cookies**. The `_ga` cookie should have the same numbers on both domains.

Analytics Mania shows the full setup:

@[youtube](u4kBqTijBVo "Cross-domain tracking in Google Analytics 4 (Analytics Mania)" 2021-03-30)

## Why isn't it working?

| What you see | Cause | Fix |
|---|---|---|
| **No `_gl` in the link** | The domain isn't in the list, or a script opens the page | Check the list. Ask your developer how the button works |
| **`_gl` appears, then vanishes** | A redirect drops it | Keep the full address in the redirect |
| **`_gl` is there, IDs differ** | The second site has another `G-` code, or its tag loads too late | Use the same code on both |
| **Page shows an error with `_gl`** | The checkout refuses unknown codes in the address | Ask the checkout provider |
| **It works in your test, but reports look the same** | You're looking at old dates | Check new visits only |

One more: `_gl` only works for a short time after the click. If you copy the link and open it an hour later, the IDs won't match. That isn't a bug. Test with a fresh click.

## What about your server container?

If you use server-side tagging, each domain should send its events to a tracking address on **its own** domain:

- `track.mystore.com` for the first site.
- `track.mystore-pay.com` for the second.

Otherwise, one of the two sites sends data to a domain that isn't its own, and its server-set cookies don't belong to it.

> **Recommended article:** [Server-side GTM setup guide](/blog/server-side-gtm-setup)

## How do you set this up with Tagioo?

First ask yourself whether you need two domains at all. On WooCommerce, the checkout is normally on your own domain, so you can skip this whole article.

If you do need it, set up the domains in GA4 as shown above. Tagioo's containers use your GA4 stream's settings. Then place a test order across both domains, and check in **Event Logs** that the purchase arrives with the correct page address.

The [docs](/docs) show how to connect your tracking subdomain. You can test one site on the [Free plan](/pricing).

## Sources and further reading

- [Google Analytics Help: Set up cross-domain measurement](https://support.google.com/analytics/answer/10071811): the official steps
- [Google Analytics Help: Identify unwanted referrals](https://support.google.com/analytics/answer/10327750): for payment pages you don't own

## Related questions

### Do I need cross-domain tracking for subdomains?

Usually not. GA4 sets its cookie for the main domain, so `www` and `shop` share it. You only need it if someone changed the cookie settings.

### Is cross-domain tracking the same as unwanted referrals?

No. Cross-domain tracking joins two sites that you own. Unwanted referrals tells GA4 to ignore a site you don't own, such as PayPal.

### What is _gl in my URL?

It's the code Google uses to pass the visitor ID to another domain. It's harmless, and shoppers can ignore it.

### Does it work without cookies?

The ID comes from the GA4 cookie. If a visitor refuses analytics cookies, there's nothing to pass on.

### How many domains can I add?

Google allows up to 100 conditions. If you need more than a few, check first whether they really belong together.
