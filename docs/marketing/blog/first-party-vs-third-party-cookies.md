---
title: "First-Party vs Third-Party Cookies: What Still Works in 2027"
seoTitle: "First-Party vs Third-Party Cookies Explained"
description: "First-party vs third-party cookies in plain words: who sets them, what Safari and Chrome do with them today, and what the difference means for your ads."
category: Privacy
art: marks | + First-party = Your own domain | - Third-party = Someone else's domain | + Consent = Needed for both
keyword: first-party vs third-party cookies
published: 2099-01-01
updated: 2099-01-01
summary: "Third-party cookies were supposed to die in 2022. And 2023. And 2024. Then Chrome changed its mind."
related: server-side-tracking-cookies, first-party-tracking, safari-itp-ios-tracking
featured: false
---
# First-Party vs Third-Party Cookies: What Still Works in 2027

"The end of third-party cookies" has been announced so often that it should have its own holiday.

First 2022. Then 2023. Then 2024. Then Google decided to keep them in Chrome after all.

So what's true now? And does your store even use them?

**What is the difference between first-party and third-party cookies?** In first-party vs third-party cookies, the difference is the domain. A first-party cookie belongs to the website you're visiting, for example your store. A third-party cookie belongs to another domain whose content is loaded on that page, for example an ad network. Safari blocks third-party cookies completely. Chrome still allows them, unless the user turns them off.

> **Key takeaways**
> - "Party" means: **whose domain** is it, compared with the address bar?
> - Safari blocks **all** third-party cookies by default. Firefox isolates them.
> - Chrome **kept** them and leaves the choice to the user.
> - Your store's GA4, Meta and Google Ads cookies are mostly **first-party** already.
> - "First-party" says nothing about **consent**. You still need it for ads.

In this guide, you'll learn to tell them apart in your own browser. We'll also answer *"Do I have to change anything?"*

So, why the wait? Let's begin.

## First-party vs third-party cookies: a simple example

You visit `shoes.com`.

- `shoes.com` saves that there are red shoes in your cart. That's a **first-party cookie**. You're talking to the shop, and the shop remembers.
- On the page, there's a banner from `adnetwork.com`. It saves a number in your browser. That's a **third-party cookie**.
- Tomorrow, you visit `news.com`, which also has a banner from `adnetwork.com`. The network sees its number again and knows: that's the person with the red shoes.

![First-party: shoes.com saves the cart, and only shoes.com reads it. Third-party: adnetwork.com saves a number on shoes.com and reads it again on news.com.](/assets/blog/first-party-vs-third-party-cookies-domains.svg "One stays in the shop. The other one follows you home.")

A cookie isn't first-party or third-party by birth. It depends on where you are. When you visit `adnetwork.com` directly, its cookie is first-party there.

## What are the differences?

| | First-party | Third-party |
|---|---|---|
| **Belongs to** | The domain in the address bar | Another domain |
| **Works on** | This website | Every website that loads that domain |
| **Typical use** | Cart, login, language, analytics | Advertising across websites |
| **Safari** | Allowed, partly shortened | Blocked |
| **Firefox** | Allowed | Kept separate for each website |
| **Chrome** | Allowed, up to 400 days | Allowed, unless the user turns them off |

## What happened to third-party cookies in Chrome?

A short history:

- **2020:** Google announces that they'll be gone within two years.
- **2021 to 2023:** the date is moved several times.
- **2024:** Google plans to ask users instead.
- **April 2025:** Google [writes](https://privacysandbox.com/news/privacy-sandbox-next-steps/) that there will be no separate question. Users can continue to choose in Chrome's settings.
- Later, most of the replacement techniques from the "Privacy Sandbox" were removed too.

So they still exist in Chrome. But Safari has blocked them completely since 2020, and iPhones use Safari's technology in most browsers. For a store with many iPhone customers, third-party cookies have been gone for years.

## Which cookies does your store use?

Look at the typical ones:

| Cookie | From | Type |
|---|---|---|
| Cart and login | Your shop system | First-party |
| `_ga` | GA4 | First-party |
| `_fbp`, `_fbc` | Meta | First-party |
| `_gcl_aw` | Google Ads | First-party |
| `_ttp` | TikTok | Usually both, depending on the setting |
| `IDE` on `doubleclick.net` | Google's ad network | Third-party |

Surprised? The Meta Pixel comes from Facebook, but it saves its cookies on **your** domain. That's why they're first-party.

### See it yourself

1. Open your store in Chrome and press **F12**.
2. Choose **Application → Cookies**.
3. Look at the column **Domain**.
4. Your own domain? First-party. Another one? Third-party.

## Are first-party cookies safe from Safari?

Only partly. Safari knows the trick of saving tracking cookies on the shop's domain.

- Cookies set by **JavaScript** are deleted after 7 days without a visit.
- After a click from some ad networks, it can be **24 hours**.
- Cookies set by **your server** can last longer, if the server really belongs to your website.

That's one reason why stores set up a tracking server on their own domain.

> **Recommended article:** [Does server-side tracking use cookies?](/blog/server-side-tracking-cookies)

## Do first-party cookies need consent?

It depends on the **purpose**, not on the domain.

| Cookie | Consent in Europe? |
|---|---|
| Cart, login, security | Normally no. The shop doesn't work without them |
| Your choice in the cookie banner | Normally no |
| Analytics | Usually yes. Some countries have narrow exceptions |
| Advertising | Yes |

"But it's first-party!" isn't an argument that any authority accepts.

> **Recommended article:** [Is server-side tracking GDPR compliant?](/blog/server-side-tracking-gdpr)

## What does it mean for your ads?

**Remarketing** across websites becomes weaker, because Safari users can't be followed there. Within Facebook, Instagram or YouTube, it works differently: people are logged in, and the platform knows them.

**Conversion tracking** in your store hardly depends on third-party cookies today. It needs:

1. The **click ID** from the ad's address
2. A **first-party cookie** that keeps it
3. **Hashed** customer details from the order, with consent

If you have these three, you're ready, whatever Chrome decides next.

## Do you have to change anything?

Go through these five questions:

1. Do your ads still depend on an old remarketing network? Look at its share in Safari.
2. Does an **embedded** part of your shop, such as a booking form from another domain, lose the login in Safari? Then third-party cookies are the reason.
3. Do [click IDs survive](/blog/missing-gclid) your **redirects**?
4. Are your analytics cookies set by JavaScript only? In Safari, returning visitors then look new after 7 days.
5. Does your cookie list describe who sets which cookie?

For most stores, points 3 and 4 are worth the most.

## How do you set this up with Tagioo?

Tagioo works with **first-party cookies on your own domain**. It doesn't use third-party cookies.

1. Add a tracking subdomain, for example `track.yourstore.com`.
2. Import the container files.
3. Connect your cookie banner.
4. **Cookie Keeper** renews cookies such as `_ga` and `_fbp` from your server.
5. Check the dates in Safari. They depend on how your website and the tracking server are connected.

It can't bring back remarketing across foreign websites, and it doesn't track people who refuse. The [Free plan](/pricing) shows you what it does on your store.

## Sources and further reading

- [Privacy Sandbox: Next steps](https://privacysandbox.com/news/privacy-sandbox-next-steps/): Google's decision about Chrome
- [WebKit: Tracking prevention](https://webkit.org/tracking-prevention/): what Safari blocks and shortens
- [MDN: Third-party cookies](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/Third-party_cookies): technical explanation

## Related questions

### Are third-party cookies dead?

In Safari, yes. In Chrome, they still work unless the user turns them off.

### Is the Meta Pixel cookie first-party?

`_fbp` and `_fbc` are first-party cookies, because they're saved on your store's domain.

### What are second-party cookies?

That isn't a technical type. People use the word for data that one company shares with another.

### Can a cookie be both?

Yes. It depends on the page. A cookie from a video site is first-party there and third-party in an embedded video.

### Do I need consent for GA4?

In Europe, usually yes, although its cookies are first-party.

### Does server-side tracking replace third-party cookies?

No. It makes your own first-party data more reliable. It doesn't follow people across foreign websites.
