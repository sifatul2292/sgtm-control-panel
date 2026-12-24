---
title: "Cross-Device Tracking for Stores: Phone Click, Laptop Order"
seoTitle: "Cross-Device Tracking for Stores Explained"
description: "Cross-device tracking connects a phone click with a laptop order. See what GA4, Google Ads and Meta can recognize, how to use User-ID and where it ends."
category: Google
art: flow | Phone = Sees the ad | *Same person? = Login or email | Laptop = Places the order
keyword: cross-device tracking
published: 2027-03-27
updated: 2027-03-27
summary: "She found you on the bus and bought on the sofa. Your report thinks they were two people."
related: ga4-direct-traffic, meta-advanced-matching, attribution-windows-meta-google-tiktok-ga4
featured: false
---
# Cross-Device Tracking for Stores: Phone Click, Laptop Order

Maria sees your ad on the bus. She clicks, looks at a lamp, and puts the phone away.

In the evening, she opens her laptop, types your shop's name and buys the lamp.

Your report says: "One visitor from Instagram, no purchase. One direct visitor, $89." Then you lower the Instagram budget. Poor Instagram.

**What is cross-device tracking?** Cross-device tracking means recognizing the same person on several devices, such as a phone and a laptop. Cookies can't do this, because each browser has its own. It works through something the person uses on both: a login in your shop, a Google or Meta account, or an email address. Without that, one person counts as two.

> **Key takeaways**
> - A cookie lives in **one browser**. It never moves to the next device.
> - Meta and Google often recognize people because they're **logged in** there.
> - GA4 needs a **User-ID** from your shop to do the same.
> - A hashed **email with the order** helps the ad platforms to connect it.
> - Many people buy as guests. Some gaps will **stay**.

In this guide, you'll see what each tool can do. We'll also answer *"Should I force people to log in?"*

So, why the wait? Let's begin.

## Why can't cookies do cross-device tracking?

A cookie is a note in one browser. Maria's phone has one note, her laptop another. They don't talk to each other.

It's even stricter: the browser **inside** the Instagram app and Safari on the same phone don't share notes either. So one phone can already look like two people.

![Maria clicks an ad on her phone and buys on her laptop. With cookies only, the store sees two visitors. If she's logged in to the shop or enters the same email, the two visits can be connected.](/assets/blog/cross-device-tracking-maria.svg "Same Maria, same lamp. The connection is her login or email.")

## Who can recognize Maria?

| Tool | How | Works if |
|---|---|---|
| **GA4** | User-ID from your shop | She's logged in on both devices |
| **Google Ads** | Google account and enhanced conversions | She's logged in to Google, or orders with her email |
| **Meta** | Facebook or Instagram account | She uses the app, and your order carries her email or phone |
| **TikTok** | TikTok account | Same idea, with email or phone |
| **Your shop** | Customer account | She uses the same email |

This explains a common fight between reports. Meta knows that Maria clicked and that Maria bought. GA4 sees a stranger. Meta claims the sale, GA4 says "direct". Both report honestly what they can see.

> **Recommended article:** [Why your conversion numbers don't match](/blog/conversion-tracking-discrepancies)

## How does cross-device tracking work in GA4?

GA4 can use up to three ways to recognize people. [Google calls it](https://support.google.com/analytics/answer/10976610) the reporting identity:

- **User-ID:** the number that you give to logged-in customers. The most exact way.
- **Device ID:** the cookie. One browser, one person.
- **Modeling:** estimates for people who refused cookies, if you have enough data.

You choose the combination under **Admin → Data display → Reporting identity**:

| Setting | Uses |
|---|---|
| **Blended** | User-ID, then device, then modeling |
| **Observed** | User-ID, then device |
| **Device-based** | Only the device |

You can switch without losing data. Only the reports change.

### How do you send a User-ID?

When a customer is logged in, send your own **customer number**:

```js
gtag('config', 'G-XXXXXXX', {
  user_id: 'C-48213'
});
```

Three rules:

1. **No email, name or phone number** as the ID. Google forbids it.
2. Send it only while the person is **logged in**. Otherwise leave the field out. Don't send `"guest"` or `"null"`, or all your guests become one very busy person.
3. Mention it in your **privacy policy**, and respect consent.

## How do ad platforms do it?

They have an advantage: billions of people are logged in there every day.

You help them with the **order**. When Maria buys on her laptop and enters her email, your shop sends it in hashed form to Meta or Google. They compare it with their accounts and find: that's the Maria from the bus.

- **Meta:** advanced matching and the Conversions API
- **Google Ads:** enhanced conversions
- **TikTok:** advanced matching and the Events API

For this, you need her consent, correctly formatted data and the same email address in both places. If she uses `maria.work@…` in your shop and `maria.fun@…` on Instagram, it doesn't work.

> **Recommended article:** [Meta advanced matching explained](/blog/meta-advanced-matching)

## Should you force people to log in?

Please don't. A required account costs you customers. That's a high price for a nicer report.

Better reasons to log in:

- **A saved cart** that appears on the laptop again
- **Order status** and invoices
- **Points** or a small discount
- **"Send me my cart by email."** That's useful for Maria. And the link in the email carries UTM parameters, so you see where she came from

The last one is underrated. It makes a jump between devices visible without any trick.

## What about "fingerprinting"?

Some tools promise to recognize people on several devices from their IP address and other signs, without a login.

Be careful:

- It's **guessing**. A family with one internet connection becomes one person. A company with 200 people as well.
- In Europe, you usually need the **same consent** as for cookies.
- Safari and other browsers actively work against it.

## How do you estimate your own gap?

1. In GA4, open **Reports → Tech → Overview**. Compare phones and computers: visits and purchases.
2. If phones have 75% of the visits but only 45% of the purchases, people may switch. Or your mobile checkout is bad. Test it yourself, with your thumb, on a bus.
3. Look at **direct** purchases on computers. Many of them were probably somewhere else before.
4. Ask after the order: **"How did you hear about us?"**

Number 4 costs nothing and is better than any model. Maria will choose "Instagram".

> **Recommended article:** [GA4 direct traffic explained](/blog/ga4-direct-traffic)

## How should you decide about your budget then?

- Don't turn off a phone campaign just because **GA4** shows few direct sales from it.
- Don't believe **Ads Manager** alone either. It likes to praise itself.
- Watch the **total**: all sales divided by all ad spend, per week.
- Test it: lower the budget in one region for two weeks. Do the total sales there drop?

## How do you set this up with Tagioo?

Tagioo can't connect two devices by itself. It has no accounts with millions of people. It passes on the right signals to the platforms that do:

- The order goes to Meta, TikTok and Google Ads with **hashed email and phone**, if the customer has allowed it.
- The phone number is brought into the right format for the country.
- Click IDs are kept, for the part of the way that happens on one device.

A **User-ID** for GA4 isn't part of our standard templates. You can add it in Tag Manager if your shop provides the customer number in the data layer.

Look at one order in **Event Logs** to see which signals it carries. That works on the [Free plan](/pricing).

## Sources and further reading

- [Google Analytics Help: Reporting identity](https://support.google.com/analytics/answer/10976610): User-ID, device and modeling
- [Google Analytics Help: User-ID](https://support.google.com/analytics/answer/9213390): rules for your own IDs
- [Google Ads Help: Enhanced conversions](https://support.google.com/google-ads/answer/9888656): orders with hashed customer details

## Related questions

### Does GA4 track across devices automatically?

Not in detail. Without a User-ID, each browser is its own visitor.

### Can I see how many people switch devices?

Only for logged-in customers. For others, you can estimate, but not count.

### Is cross-device tracking allowed?

With a login and clear information, often yes. For advertising, you usually need consent in Europe.

### Does UTM tracking work across devices?

No. The parameters stay in the browser where the person clicked. A link in an email can help.

### Why does Meta show more sales than GA4?

One reason is exactly this: Meta recognizes people on several devices. It also counts sales after a view, depending on your settings.

### Is a phone app a separate device?

For tracking, yes. The app and the browser on the same phone need a shared User-ID.
