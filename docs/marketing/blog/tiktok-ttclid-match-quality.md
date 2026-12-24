---
title: "TikTok Click ID (ttclid) and Match Quality Explained"
seoTitle: "TikTok Click ID (ttclid) and Match Quality"
description: "The TikTok click ID, ttclid, tells TikTok which ad click led to a sale. See where it gets lost, how to pass it to your server and what else helps matching."
category: TikTok
art: flow | Ad click = ttclid added | *Your site = Must keep it | Purchase = TikTok finds the ad
keyword: tiktok click id
published: 2027-03-07
updated: 2027-03-07
summary: "It's a long, ugly string at the end of your link. It's also the reason TikTok knows that the ad worked."
related: missing-gclid, tiktok-events-api, event-match-quality
featured: false
---
# TikTok Click ID (ttclid) and Match Quality Explained

Click one of your own TikTok ads and look at the address of your page.

After the `?`, there's a long string that looks like a cat walked over the keyboard. It starts with `ttclid=`.

Your developer calls it ugly. Your SEO tool calls it a duplicate page. TikTok calls it the most important part of the whole link.

**What is the TikTok click ID?** The TikTok click ID, or `ttclid`, is a code that TikTok adds to your link when someone clicks your ad. When you send it back with a purchase, TikTok knows exactly which click led to the sale. The Pixel reads it automatically. If you send events from a server, you have to pass it along yourself, unhashed and unchanged.

> **Key takeaways**
> - `ttclid` connects **one click** with one sale.
> - **Redirects** and link cleaners love to delete it.
> - Send it **as it is**. Never hash, shorten or lowercase it.
> - No click ID? **Email and phone** can still help to match.
> - A good match means that TikTok recognizes the buyer. It doesn't create sales.

In this guide, you'll test whether your click ID survives. We'll also answer *"Why do only some visitors have a ttclid?"*

So, why the wait? Let's begin.

## How does the TikTok click ID work?

1. A person taps your ad.
2. TikTok adds `?ttclid=E.C.P.abc123…` to your link.
3. The TikTok Pixel on your page reads it and keeps it in a first-party cookie.
4. Days later, the person buys.
5. The purchase event carries the click ID back to TikTok.

![The way of the TikTok click ID. TikTok adds it to the link, the landing page receives it, a cookie keeps it, and the purchase sends it back. A redirect or refused cookies can break the chain.](/assets/blog/tiktok-ttclid-match-quality-way.svg "It has to survive every stop. Your redirect is the most dangerous one.")

It's the same idea as Google's `gclid` and Meta's `fbclid`.

## Where does it get lost?

| Place | What happens | Fix |
|---|---|---|
| **Redirect** | `http` to `https`, or an old link to a new one, drops everything after the `?` | Set the redirect to keep parameters |
| **Link in bio tools** | The tool opens your page without the ID | Link your ad directly to your store |
| **Consent** | The visitor refuses, so nothing is stored | That's their choice |
| **Another domain** | The landing page is on one domain and the shop on another | Pass the ID in the link to the shop |
| **In-app browser** | The person starts in TikTok and buys later in Safari | Email or phone can help |
| **Late Pixel** | A speed plugin delays the script, and the person has clicked on | Exclude the Pixel from delay |

## How do you test it?

You don't need to pay for a click.

1. Open your landing page with `?ttclid=test123` at the end. Use the **exact address** from your ad, including `http` or `www`.
2. Look at the address after the page has loaded. Is `ttclid=test123` still there?
3. Accept the cookies. Open the browser's developer tools, then **Application → Cookies**.
4. Search the cookie list for `test123`.
5. Go to a product, then to the checkout. Search again.
6. Place a test order, and look for the click ID in the purchase event.

If step 2 fails, you have a redirect problem. Fix that first, because Google's and Meta's click IDs disappear in the same place.

> **Recommended article:** [Missing GCLID: where click IDs get lost](/blog/missing-gclid)

## How do you send it from your server?

In TikTok's Events API, the click ID is part of the user information. Here is a shortened example:

```json
{
  "event": "Purchase",
  "event_id": "1042",
  "user": {
    "ttclid": "E.C.P.abc123",
    "ttp": "2Qx…",
    "email": "<SHA-256>",
    "phone": "<SHA-256>",
    "ip": "203.0.113.10",
    "user_agent": "Mozilla/5.0 …"
  }
}
```

Two different rules in one block:

- **Hash:** email, phone and your customer number
- **Don't hash:** `ttclid`, `ttp`, IP address and browser

If you hash the click ID by mistake, you get no error message. TikTok just receives a code that it has never seen.

## What is the _ttp cookie?

`_ttp` is TikTok's own first-party cookie on your site. It recognizes the browser, not the click.

It helps when there's no click ID, for example when a person comes back a week later by typing your address.

In the Pixel's settings in Events Manager, check that **first-party cookies** are turned on. TikTok's help says that they're on by default, and that its cookies expire after 13 months.

## What if there's no click ID?

Then TikTok tries other ways. This is where match quality comes in: how well TikTok can connect your event with a person.

| Information | How much it helps |
|---|---|
| Click ID | Very strong. It names the exact click |
| Email, phone | Strong, if the person uses the same ones on TikTok |
| `_ttp` cookie | Good on the same browser |
| Your customer number | Helps to connect several visits |
| IP address and browser | Weak on their own |

This order is our practical summary, not an official ranking. TikTok shows you its own rating for each event in Events Manager.

**Phone numbers** need the international form with a plus sign before they are hashed: `+14155550123`. That differs from Meta, which wants digits only.

> **Recommended article:** [Phone number format for ad platforms](/blog/phone-number-format-enhanced-conversions)

## Why do only some visitors have a ttclid?

Because only ad clicks get one. These visitors arrive without it, and that's fine:

- People from your normal videos and your profile link
- People who saw the ad, remembered your name and searched for it
- People who come back later by themselves

So don't expect a click ID on every purchase. Expect it on purchases after a **paid click**.

## Does a better match mean more sales?

No. It means that TikTok **sees** more of the sales that already happen.

That can help your campaigns to learn, and your reports become more honest. But a perfect match rate can't sell a product that nobody wants.

> **Recommended article:** [Event match quality explained](/blog/event-match-quality)

## How do you set this up with Tagioo?

Tagioo's server container reads the TikTok click ID and cookie from the visit and sends them with the event. Email and phone come from the order and are hashed.

1. Set up TikTok with your Pixel code and access token.
2. Test your landing page with `?ttclid=test123`, as above.
3. Place an order and look at the purchase in **Test Events**.

On paid plans, there's also the **Click ID Restorer**. It saves click IDs such as `ttclid`, `gclid` and `fbclid` for up to 90 days on your own domain, so a later purchase can still carry them. It works for visitors who allow it, and it can't bring back an ID that your redirect has already deleted.

[See the plans](/pricing) or read more about [server-side tracking for TikTok](/blog/tiktok-events-api).

## Sources and further reading

- [TikTok Business Help: Cookies and the Pixel](https://ads.tiktok.com/help/article/using-cookies-with-tiktok-pixel): first-party cookies and how long they last
- [TikTok Business Help: Advanced Matching](https://ads.tiktok.com/help/article/advanced-matching-web): email, phone and hashing
- [TikTok Business Help: Pixel Helper](https://ads.tiktok.com/help/article/tiktok-pixel-helper-2.0): checking cookies and formats

## Related questions

### Should I remove ttclid from my links for SEO?

No. Use a canonical tag, which most shop systems add by themselves. Search engines then know the main address.

### Is ttclid personal data?

It can be linked to a person's click, so treat it as personal data. Store and send it only as your consent rules allow.

### How long is a TikTok click ID valid?

What counts is your attribution window. A sale after the window isn't credited, even with a valid ID.

### Can I see the ttclid in GA4?

You could store it as your own parameter, but you don't need it there. Use UTM parameters for GA4.

### Do I need UTM parameters as well?

Yes. The click ID is for TikTok, UTM parameters are for your own analytics.

### What if I use a link shortener?

Test it. Many keep the parameters and some don't. For ads, link directly.
