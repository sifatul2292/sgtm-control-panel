---
title: "Does Server-Side Tracking Use Cookies? Yes, and Here's Why"
seoTitle: "Does Server-Side Tracking Use Cookies?"
description: "Does server-side tracking use cookies? In most stores, yes. See which cookies remain, how long they last in Safari and Chrome, and what works without them."
category: Privacy
art: marks | + Cookie = Same visitor again | - No cookie = Every visit is a stranger | + Order data = Works without cookies
keyword: does server-side tracking use cookies
published: 2027-03-17
updated: 2027-03-17
summary: "\"Cookieless\" sounds modern. Then you ask how it knows that you've been here before."
related: first-party-vs-third-party-cookies, safari-itp-ios-tracking, first-party-tracking
featured: false
---
# Does Server-Side Tracking Use Cookies? Yes, and Here's Why

A sales page promises "cookieless server-side tracking".

You look into your browser after the setup. There they are: `_ga`, `_fbp`, and a new one called `FPID` that you've never seen before.

So was that a lie? Let's say somebody was very creative with one word.

**Does server-side tracking use cookies?** Yes, server-side tracking uses cookies in most stores. A server receives single events and needs something that says "this is the same visitor as before". That's usually a first-party cookie. The difference is that your own server can set it, which can make it last longer in Safari. Only some events, such as an order with an email address, can work without one.

> **Key takeaways**
> - A server has **no memory** of a visitor without an ID.
> - Most setups use **first-party cookies**, set by JavaScript or by your server.
> - Server-set cookies can last longer than JavaScript cookies in **Safari**.
> - Chrome caps every cookie at **400 days**.
> - Cookies from a server need the **same consent** as other cookies.

In this guide, you'll see which cookies stay and what they do. We'll also answer *"Is there tracking without cookies at all?"*

So, why the wait? Let's begin.

## Why does server-side tracking use cookies?

Imagine a waiter who forgets every guest after each sentence.

"A table for two, please." Who are you? "We just talked." Did we?

A web server is like that. Each request comes alone. The cookie is the little number on your table.

![Two requests from the same visitor. Without a cookie, the server sees two strangers. With a cookie that carries ID 77, the server knows that the visitor from Monday bought on Wednesday.](/assets/blog/server-side-tracking-cookies-memory.svg "One small number makes two visits into one story.")

Without it, your report shows a visitor who clicked an ad on Monday, and another person who bought on Wednesday. With it, you see one customer.

## Which cookies will you find?

| Cookie | Who uses it | What it does |
|---|---|---|
| `_ga` | GA4 | Recognizes the browser |
| `_ga_XXXX` | GA4 | Remembers the session |
| `FPID` | Server container for GA4 | Same job as `_ga`, but set by your server. JavaScript can't read it |
| `_fbp` | Meta | Recognizes the browser |
| `_fbc` | Meta | Remembers the ad click |
| `_gcl_aw` | Google Ads | Remembers the ad click |
| `_ttp` | TikTok | Recognizes the browser |

All of them are **first-party cookies**: they belong to your domain. Third-party cookies from other domains aren't needed for this.

## What's the difference when a server sets the cookie?

JavaScript can set a cookie. A server can do it as well, in its answer to the browser. For Safari, that's a big difference.

| | Set by JavaScript | Set by your server |
|---|---|---|
| **Safari** | Deleted after 7 days without a visit, 24 hours after some ad clicks | Can last longer, if the server really belongs to your site |
| **Chrome** | Up to 400 days | Up to 400 days |
| **Can scripts read it?** | Yes | Not if it's marked as HttpOnly |

[WebKit's page](https://webkit.org/tracking-prevention/) explains the condition: if your tracking subdomain leads to a **different network** than your website, Safari can limit these cookies to 7 days too. So a subdomain alone isn't a guarantee.

> **Recommended article:** [Custom domains for server-side GTM](/blog/server-side-gtm-custom-domain)

## Is there tracking without cookies at all?

A little. These things work without a cookie:

- **Orders with customer details.** The shop's backend sends an order with a hashed email address. Meta or Google may recognize the person.
- **A click ID in the address,** if the person buys during the same visit and you pass it from page to page.
- **Counting without people.** "This page was opened 400 times" needs no visitor ID.
- **Google's signals without cookies.** With [advanced Consent Mode](/blog/google-consent-mode-v2-basic-vs-advanced), Google gets anonymous-looking pings from people who refused, and calculates estimates.

What doesn't work well: knowing that Monday's click and Wednesday's order belong together, when the person left no email address on Monday.

Some tools use a **fingerprint** instead: a mix of IP address, browser and screen size. It's unreliable, because many people share the same phone model and network. And in Europe, it usually needs the same consent as a cookie. So it's not a clever way out.

## Do cookies from your server need consent?

If they're used for advertising or analytics, normally yes, wherever a cookie from JavaScript needs it.

The rules in Europe talk about storing and reading information on the device. They don't ask who carried the cookie there.

Your banner must therefore control both. And in your cookie list, `FPID` needs a line just like `_ga`.

> **Recommended article:** [Is server-side tracking GDPR compliant?](/blog/server-side-tracking-gdpr)

## How can you check your own cookies?

1. Open your store in Safari or Chrome in a private window.
2. Accept the banner.
3. In Chrome, press **F12** and open **Application → Cookies**. In Safari, turn on the developer menu first, then open **Storage**.
4. Look at the column **Expires**.
5. Compare: `_ga` in Safari often shows 7 days. A cookie from your server may show more.
6. Now do the same with "Reject". Marketing cookies shouldn't appear.

## Should you make cookies last as long as possible?

Not automatically. Ask first how long your customers need to decide.

- You sell phone cases: most people buy within days. Seven days cover a lot.
- You sell sofas: people think about them for weeks. Longer cookies help you to see the whole way.

And a cookie that lives longer isn't a better cookie if the visitor said no.

## How do you set this up with Tagioo?

Tagioo uses first-party cookies on your own tracking subdomain.

- **Cookie Keeper** is part of all plans. It renews cookies such as `_ga`, `_fbp` and `_gcl_aw` from your server, for up to 400 days. Safari may still shorten them, depending on how your website and the tracking server are connected.
- **Click ID Restorer**, on paid plans, saves click IDs for 90 days.
- Connect your **cookie banner** in the setup, so a refusal counts for the server too.

Afterwards, look at the dates in your browser as described above. You can test this on the [Free plan](/pricing).

## Sources and further reading

- [WebKit: Tracking prevention](https://webkit.org/tracking-prevention/): Safari's rules for cookies
- [Chrome for Developers: Cookie lifetime](https://developer.chrome.com/blog/cookie-max-age-expires): the limit of 400 days
- [MDN: Using HTTP cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies): how servers set cookies, and what HttpOnly means

## Related questions

### What is the FPID cookie?

It's an ID for GA4 that your server container sets. JavaScript can't read it, which protects it a bit better than `_ga`.

### Is server-side tracking cookieless?

Rarely. When a provider uses the word, ask how it connects two visits by the same person.

### Do I need third-party cookies?

Not for tracking in your own store. First-party cookies are enough.

### Why does my cookie only last 7 days?

You're probably looking in Safari, and JavaScript set the cookie, or your tracking server runs in another network.

### What happens if someone deletes the cookies?

They appear as a new visitor. If they order with the same email address, ad platforms may still connect the order.

### Do ad blockers delete cookies?

Most block requests or scripts. Some browsers and extensions also delete cookies when you close them.
