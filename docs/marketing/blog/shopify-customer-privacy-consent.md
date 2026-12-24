---
title: "Shopify Customer Privacy Settings: Cookie Banner and Pixels"
seoTitle: "Shopify Customer Privacy: Cookie Banner and Pixels"
description: "Shopify customer privacy settings decide which pixels run and when. Learn how the cookie banner, opt-out page and pixel permissions work, and test them."
category: Privacy
art: marks | + Says yes = Pixels run | - Says no = Pixels wait | - No banner = Nobody was asked
keyword: shopify customer privacy
published: 2027-02-15
updated: 2027-02-15
summary: "One settings page decides whether your tracking runs in Europe. Most people have never opened it."
related: server-side-tracking-consent-mode, google-consent-mode-v2-basic-vs-advanced, shopify-server-side-tracking
featured: false
---
# Shopify Customer Privacy Settings: Cookie Banner and Pixels

Your store sells to Germany. Shopify shows 40 German orders this week. Meta and Google show nine.

You check the pixel. It works. You check your own order from home. It's there.

The answer sits on a settings page that you may never have opened.

**What are Shopify customer privacy settings?** Shopify customer privacy settings control your cookie banner, your data sharing opt-out page and when tracking pixels may run. In regions with a cookie banner, marketing and analytics pixels wait until the visitor agrees. You find the page under **Settings → Customer privacy** in your Shopify admin.

> **Key takeaways**
> - New stores get **automated settings**: a banner for the UK and EEA if you have active markets there.
> - No consent means **no pixel events** in those regions. That's correct, not broken.
> - The **US** usually works the other way around: tracking runs until the visitor opts out.
> - A banner app must **talk to Shopify**, or your pixels may never start.
> - Custom pixels have their own **permission** setting. Check it.

In this guide, you'll check your regions, your banner and each pixel. We'll also answer *"Why do my pixels stay silent after a visitor clicks Accept?"*

So, why the wait? Let's begin.

*This is technical help, not legal advice. Ask a lawyer which rules apply to your store.*

## How do the Shopify customer privacy settings work?

There are two different ideas behind them.

| | Opt-in | Opt-out |
|---|---|---|
| **Typical regions** | EEA and UK | Several US states |
| **What the visitor sees** | A cookie banner | A "Your Privacy Choices" link |
| **Before a choice** | Pixels wait | Pixels run |
| **Tool in Shopify** | Cookie banner | Data sharing opt-out page |

![Two visitors. In an opt-in region, pixels wait until the visitor accepts the cookie banner. In an opt-out region, pixels run until the visitor opts out or the browser sends a Global Privacy Control signal.](/assets/blog/shopify-customer-privacy-consent-regions.svg "The same pixel, two different rules.")

Some browsers also send a signal called **Global Privacy Control**. It says "don't sell or share my data". Shopify treats it as an opt-out in regions where you use the opt-out page.

## How do you check your settings?

1. Open **Settings → Customer privacy**.
2. Click **Cookie banner**. Is **Use automated settings** on?
3. If it's off, look at the **Regions**. Are all the countries that need a banner in the list?
4. Click **Data sharing opt-out page** and check its regions too.
5. Make sure your **privacy policy** is published. The banner needs one.

Automated settings follow your active markets. So if you open a new market, look at this page again.

## Which pixels wait for consent?

**App pixels** declare what they need. Shopify loads them only when the visitor has given every permission that the app asks for. You can't change this, but you can look at it: **Settings → Customer events**, then the menu next to the pixel, then **View customer privacy**.

**Custom pixels** are your job. Each one has two settings:

- **Permission:** does this pixel need consent for marketing, analytics or preferences?
- **Data sale:** does the data count as sold or shared?

If you choose "Not required" for a Meta or TikTok pixel, it runs without asking. In Europe, that's asking for trouble.

**Code in your theme** doesn't know any of this. It runs when the page loads. Shopify says that its banner covers Shopify's own tools, and that code you added by hand may need its own solution. The best solution is usually to move it into a custom pixel.

## Why do pixels stay silent after Accept?

This is the classic with banner apps. The visitor clicks "Accept", the banner disappears, and Shopify never hears about it.

A banner app has to pass the choice to Shopify through the [Customer Privacy API](https://shopify.dev/docs/api/customer-privacy). If it doesn't, Shopify thinks that nobody agreed.

**Check it in one minute:**

1. Open your store in a private window from a region with a banner.
2. Accept the cookies.
3. Open the browser console and type:

```js
Shopify.customerPrivacy.currentVisitorConsent()
```

4. Look at the answer. Marketing and analytics should say `yes`.

If they're empty, your banner didn't tell Shopify. Contact the app's support and mention the Customer Privacy API.

If the console says that `customerPrivacy` is undefined, the API hasn't loaded on that page yet. Try again on a page where the banner is visible.

**Two banners** are another classic. Shopify's own banner and an app's banner ask the same visitor twice. Choose one. If you use an app, set the same regions in Shopify and in the app.

## What happens to the events before the choice?

They aren't always lost. For app pixels, Shopify's documentation says that events registered earlier on the page are replayed once the visitor agrees.

> **Recommended article:** [Shopify web pixels explained](/blog/shopify-web-pixels-checkout-tracking)

So a visitor who lands on a product page and accepts five seconds later can still count as a product view.

A visitor who never touches the banner doesn't count at all. A banner that is easy to read and easy to answer helps more than any tracking trick.

## Does server-side tracking get around this?

No. And don't trust anyone who tells you that it does.

Server-side tracking changes **how** the data travels. It doesn't change **whether** you may send it. Shopify says the same about server pixels: they follow your store's consent settings too.

> **Recommended article:** [Server-side tracking and consent mode](/blog/server-side-tracking-consent-mode)

## How do you set this up with Tagioo?

The [Tagioo app for Shopify](/shopify) installs as an app pixel. It runs under Shopify's customer privacy rules, so your settings above decide when browser events start.

For the server side:

1. Tagioo has its own consent setting. It's **off** by default, because many stores sell only where no banner is needed.
2. Do you sell to the EEA or the UK? Turn it on.
3. With consent denied, the Meta and TikTok server tags skip the event.
4. Test both answers. Accept once, refuse once, and compare the two visits in **Event Logs**.

The [docs](/docs) show where the setting is.

## Sources and further reading

- [Shopify Help Center: Configuring customer privacy settings](https://help.shopify.com/en/manual/privacy-and-security/privacy/customer-privacy-settings/privacy-settings): banner, regions and opt-out page
- [Shopify developer docs: Customer Privacy API](https://shopify.dev/docs/api/customer-privacy): how banner apps pass on the choice
- [Shopify developer docs: Pixel privacy](https://shopify.dev/docs/api/web-pixels-api/pixel-privacy): what app pixels and custom pixels must declare

## Related questions

### Does Shopify have a free cookie banner?

Yes. It's built in under **Settings → Customer privacy**.

### Do I need a cookie banner in the US?

Usually not in the European sense. Several states require a way to opt out. Ask a lawyer for your case.

### Why did my sessions drop after I turned on the banner?

Shopify collects non-essential data in those regions only after consent. Fewer sessions are measured, not necessarily fewer visitors.

### Is Shopify's banner enough for Google Consent Mode?

It depends on how your Google tags are installed. Test it: refuse the cookies and look at the `gcs` value in the Google request.

### Can I turn off the banner to get more data?

Technically, yes. Legally, that can be expensive if you sell to the EEA or the UK.

### Do custom pixels respect consent?

Yes, if you set the right permission. Open the pixel and check it.
