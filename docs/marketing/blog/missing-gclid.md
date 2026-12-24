---
title: "Missing GCLID? Why It Disappears and How to Fix It"
description: "A missing GCLID means Google Ads can't connect a sale to its click. Test your landing page in two minutes and find what removes it, from redirects to settings."
category: Troubleshooting
art: flow | Ad click = gclid in the link | Redirect = gclid is lost | Sale = nobody gets credit
keyword: missing gclid
published: 2027-02-09
updated: 2027-02-09
summary: "One small code in your ad link connects a sale to a click. A single redirect can throw it away. Test yours in two minutes."
related: google-ads-conversion-linker, google-ads-server-side-tracking, utm-parameters-ecommerce
featured: false
---
# Missing GCLID? Why It Disappears and How to Fix It

You pay $2 for a click. The visitor lands on your page and buys.

Google Ads says: no conversion.

The sale happened. The ad worked. But somewhere between the ad and your page, a small piece of text got lost. Without it, Google can't connect the two.

**Why is my GCLID missing?** A missing GCLID usually means auto-tagging is off or something on your site removes it from the link. The GCLID is the click ID that Google Ads adds to your ad's address. Redirects, link trackers, security plugins and some themes can drop it. Test it: open your landing page with `?gclid=test123` at the end and see if it's still there.

> **Key takeaways**
> - The GCLID is the **link between a click and a sale**.
> - **Auto-tagging** must be on. Without it, there's no GCLID to lose.
> - **Redirects** are the most common thief.
> - On iPhones you may see **`wbraid` or `gbraid`** instead. That's normal.
> - Your site should **save** the ID on the landing page, because the next page doesn't have it.

In this guide, you'll find where yours disappears. We'll also answer *"What are wbraid and gbraid?"*

So, why the wait? Let's begin.

## What does the GCLID do?

When someone clicks your ad, Google adds a code to your address:

```
https://yourstore.com/shoes?gclid=EAIaIQobChMI...
```

Your Google tag reads it and saves it in a cookie called `_gcl_aw`. When the person buys, the conversion tag sends it back. Google recognizes the click and gives your ad the credit.

![Five stops of a GCLID: ad click, redirect, landing page, cookie and purchase. At each stop something can go wrong: auto-tagging off, redirect drops it, tag missing, consent refused or cookie expired, checkout on another domain.](/assets/blog/missing-gclid-stops.svg "The ID has to survive every stop. Test them from left to right.")

## How do you test your landing page?

It takes two minutes:

1. Copy the exact final URL from your ad.
2. Add `?gclid=test123` at the end. If the address already has a `?`, add `&gclid=test123`.
3. Open it in a private window and accept cookies.
4. Look at the address bar **after** the page loads.
5. Open developer tools, **Application**, **Cookies**, and look for `_gcl_aw`.

| Result | What it means | Go to |
|---|---|---|
| `gclid` is **gone from the address** | A redirect or plugin removed it | Fix 2 and 3 |
| It's there, but **no cookie** | Tag missing, late, or consent refused | Fix 4 |
| **Both are there** | Your landing page is fine | Fix 1 and 5 |

Test the URL **from your ad**, not your homepage. Many stores pass on the homepage and fail on a campaign page.

## How do you fix a missing GCLID?

### Fix 1: Turn on auto-tagging

In Google Ads, open **Admin**, then **Account settings**, then **Auto-tagging**. Tick the box and save.

[Google says](https://support.google.com/google-ads/answer/3095550) that it's on by default for new accounts. Older ones may still have it off.

### Fix 2: Repair your redirects

Common ones that drop the ID:

- `http://` to `https://`
- `yourstore.com` to `www.yourstore.com`
- An old product page to a new one
- A language or country redirect
- A link shortener or click tracker in the ad

The best fix is no redirect at all. Put the final address in your ad. If you need the redirect, set it to keep the full query string. Your developer or host will know what that means.

### Fix 3: Look at your plugins

Some security, cache and "clean URL" plugins remove unknown codes from addresses. Pause them one at a time on a staging copy and repeat the test.

Your server may also reject long addresses. If your page shows an error with a GCLID, ask your host.

### Fix 4: Save it on the first page

The ID is only in the address of the **first** page. Your tag must run there.

- Put your Google tag on **all pages**, not only on the thank-you page.
- If your store asks for consent, the cookie can only be stored after a yes. Don't work around that.
- If your checkout is on another domain, link the two domains.

> **Recommended article:** [Conversion Linker is now legacy: keep or remove it?](/blog/google-ads-conversion-linker)

### Fix 5: Check how long it lives

Safari limits some cookies that scripts create. If a visitor clicks an ad today and buys in ten days, the cookie may be gone. A cookie set by your own server on your own domain can last longer.

> **Recommended article:** [Safari ITP and your cookies](/blog/safari-itp-ios-tracking)

## What are wbraid and gbraid?

They're click codes for iPhones and iPads. Because of Apple's privacy rules, Google sometimes uses these instead of a GCLID:

| Code | Used for | Identifies one click? |
|---|---|---|
| `gclid` | Most clicks | Yes |
| `wbraid` | iOS, app to website | No, it's grouped |
| `gbraid` | iOS, website to app | No, it's grouped |

So a missing GCLID on some iPhone visits is **not** a mistake. Make sure your redirects keep all three.

## Can you still track a sale without a GCLID?

Sometimes. With **enhanced conversions**, your tag sends the customer's hashed email or phone number. Google can compare it with signed-in Google users who clicked your ad.

It's a helpful second route, not a replacement. Keep the GCLID working and use both.

> **Recommended article:** [Enhanced conversions not working](/blog/enhanced-conversions-not-working)

## How do you set this up with Tagioo?

Tagioo can't bring back an ID that your redirect threw away. So do the test above first.

Once the ID reaches your page:

- Your web tag stores it, and your server container receives it with the event.
- On paid plans, the **Click ID Restorer** keeps `gclid`, `fbclid`, `ttclid` and `msclkid` for 90 days in a first-party cookie, so a later order can be matched to the click.
- The server template includes the Conversion Linker and enhanced conversions for purchases.

See the [plans](/pricing), or test the basics for free.

## Sources and further reading

- [Google Ads Help: GCLID definition](https://support.google.com/google-ads/answer/9744275): what it is
- [Google Ads Help: About auto-tagging](https://support.google.com/google-ads/answer/3095550): how to turn it on
- [Google Ads Help: How Google Ads tracks website conversions](https://support.google.com/google-ads/answer/7521212): cookies, redirects and linked domains

## Related questions

### Is the GCLID case sensitive?

Yes. Don't let a plugin or spreadsheet turn it into lowercase. It won't match anymore.

### Should I remove the GCLID from my URLs for SEO?

No. A canonical tag tells search engines which address is the real one. The GCLID does no harm.

### How long is a GCLID valid?

It has to fit inside your conversion window, which is 30 days by default and up to 90. For uploads, Google also has its own time limits.

### Do Performance Max campaigns use the GCLID?

Yes, with auto-tagging on. The same test works for their landing pages.

### Can I see GCLIDs in GA4?

Not in the standard reports. GA4 uses them in the background to show your campaign names.
