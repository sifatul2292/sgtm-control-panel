---
title: "Shopify Google Ads Conversion Tracking: Set It Up Once"
seoTitle: "Shopify Google Ads Conversion Tracking Setup"
description: "Shopify Google Ads conversion tracking, step by step: connect the Google app, keep one primary purchase action, turn on enhanced conversions and test it."
category: Ecommerce
art: flow | Ad click = Google | *Order = Shopify | Conversion = Counted once
keyword: shopify google ads conversion tracking
published: 2027-02-14
updated: 2027-02-14
summary: "One order, one conversion. Sounds easy, until three apps want to help."
related: google-ads-duplicate-conversions, google-ads-primary-vs-secondary-conversions, enhanced-conversions-not-working
featured: false
---
# Shopify Google Ads Conversion Tracking: Set It Up Once

You start your first campaign. Google asks: which conversion should we optimize for?

You look at the list. There's "Google Shopping App Purchase". And "Purchase". And "Shopify purchase (1)". Someone before you was very thorough.

Which one is the real one? Let's build it properly, and then clean up the rest.

**How do I set up Google Ads conversion tracking on Shopify?** For Shopify Google Ads conversion tracking, install the Google & YouTube app, connect your Google Ads account and confirm the suggested purchase action. Then keep only one purchase action as primary, turn on enhanced conversions, and place a test order. If you use another tracking app, let only one of them send purchases.

> **Key takeaways**
> - The **Google & YouTube app** is the simplest route.
> - Google suggests purchase, add to cart and checkout. Only **purchase** should be primary.
> - Send a **transaction ID**, so a reload doesn't count twice.
> - Turn on **enhanced conversions** in Google Ads too.
> - The app links **one** Ads account directly. Others need an ID and label.

In this guide, you'll set up one clean purchase conversion. We'll also answer *"Should I import conversions from GA4 instead?"*

So, why the wait? Let's begin.

## Which way of Shopify Google Ads conversion tracking is right?

| Method | Good for | Watch out for |
|---|---|---|
| **Google & YouTube app** | Most stores | Check which actions it creates |
| **Import from GA4** | Stores that want one source | Can arrive later, and GA4 gives credit its own way |
| **Custom pixel with Tag Manager** | Teams with a developer | You maintain the code |
| **Server-side tracking** | Stores with several ad platforms | Turn off the other purchase tags |

Choose one for **bidding**. The others can stay as secondary actions, or go.

## How do you set it up with the app?

These steps follow [Google's guide for Shopify](https://support.google.com/google-ads/answer/12183125):

1. Install **Google & YouTube** from the Shopify App Store.
2. Connect the Google account that has access to your Google Ads account.
3. In the section for Google Ads conversion measurement, click **Get started**.
4. Choose your Google Ads account and click **Connect**.
5. Under **Measure conversions**, check the list. Google suggests **purchase**, **add to cart** and **checkout started**.
6. Click **Manage** if you want to use an action that you already have.
7. Confirm **enhanced conversions**.
8. Confirm the Google tags.

**Two or more Ads accounts?** The app links one account directly. For the others, choose "Add custom conversion ID/label" and enter the text from your event snippet. It looks like `AW-123456789/AbC-dEfGh`.

## Which conversions should be primary?

Google says that the app sets the suggested actions as account defaults. Now think about what that means.

If **add to cart** is primary, Smart Bidding works for people who fill carts. You wanted people who buy.

| Action | Setting |
|---|---|
| Purchase | **Primary** |
| Checkout started | Secondary |
| Add to cart | Secondary |
| Purchase from GA4 | Secondary, or remove it |

![One Shopify order reaches Google Ads. The purchase action is primary and used for bidding. Checkout started, add to cart and the GA4 purchase are secondary and only used for observation.](/assets/blog/shopify-google-ads-conversion-tracking-actions.svg "Google bids for what's primary. Make sure that it's money.")

You find the switch in Google Ads under **Goals → Conversions → Summary**. Open the action, click **Edit settings**, and choose primary or secondary.

> **Recommended article:** [Primary vs secondary conversions in Google Ads](/blog/google-ads-primary-vs-secondary-conversions)

## Why do you need enhanced conversions?

Shoppers click on the phone and buy on the laptop. The click ID stays on the phone.

Enhanced conversions send a hashed version of the customer's email or phone number with the order. Google can compare it with its signed-in users and connect the sale to the click.

You need it in two places:

1. **In Google Ads:** the setting must be on, with the terms accepted.
2. **In your tag:** the app or your tracking tool has to send the data.

Phone numbers need the international format, such as `+14155550123`. A number without the country code won't match.

> **Recommended article:** [Phone number format for enhanced conversions](/blog/phone-number-format-enhanced-conversions)

## How do you test it?

1. Click one of your own ads once, or open your store with `?gclid=test123` at the end of the address. The second way tests the tag without paying for a click. It won't show up as a conversion.
2. Accept the cookies and place an order.
3. In Google Ads, open the purchase action and look at the **status** a day later.
4. Compare the number of purchases with your Shopify orders from Google for a week.

Google Tag Assistant is less helpful here. Shopify says that its "Troubleshoot tag" feature isn't compatible with custom pixels. For those, use the **Shopify Pixel Helper**: open **Settings → Customer events**, choose your custom pixel and click **Test**.

## What goes wrong most often?

**Two purchase tags.** The Google app sends one, and a tracking app sends another. Both are primary. Your ROAS looks wonderful and your bank account doesn't.

**Old code in the theme or checkout.** Shopify made the old "Additional scripts" box view-only. Tags that lived there no longer work as before.

**The value includes tax and shipping.** Decide what you want to optimize for, and use the same value everywhere.

**Consent.** In Europe, no consent means no normal conversion. Check your banner before you blame the tag.

**No clicks from Google.** The status "No recent conversions" can also mean that nobody bought after a click.

> **Recommended article:** [Duplicate conversions in Google Ads](/blog/google-ads-duplicate-conversions)

## Should you import conversions from GA4 instead?

You can. It works, and it saves one tag.

But GA4 may give part of the credit to other channels, and the numbers can take longer to arrive. For bidding, the direct Google Ads tag is the simpler choice. Keep the GA4 purchase as secondary if you want to compare.

## How do you set this up with Tagioo?

The [Tagioo app for Shopify](/shopify) sends purchase, add to cart and checkout to Google Ads through your own server. We tested all three on our own Shopify test store in December 2026.

1. Install the app and connect your store.
2. Import the web and server container files.
3. Add your conversion ID and the label of each action.
4. Turn on **enhanced conversions** in Google Ads.
5. Remove the purchase measurement from the Google & YouTube app. You can keep that app for your product feed.
6. Place a test order.

The template sends the order ID, the value, the products and a hashed email and phone number. If you imported your files before December 20, 2026, import the new version once. It handles phone numbers from more countries.

You can test it on the [Free plan](/pricing).

## Sources and further reading

- [Google Ads Help: Shopify, set up your Google tag](https://support.google.com/google-ads/answer/12183125): every screen of the app
- [Google Ads Help: About enhanced conversions](https://support.google.com/google-ads/answer/9888656): what is sent and how it's matched
- [Shopify Help Center: Google Tag Manager custom pixel](https://help.shopify.com/en/manual/promoting-marketing/pixels/custom-pixels/gtm-tutorial): limits of tags inside a pixel

## Related questions

### Do I need Google Tag Manager on Shopify for Google Ads?

No. The Google & YouTube app works without it.

### Why do I see several purchase actions in Google Ads?

Apps create their own. Keep one as primary, and set the others to secondary or remove them.

### Can I track conversions for two Google Ads accounts?

Yes. The app links one directly. Add the conversion ID and label of the second one by hand.

### How long until conversions show up?

Many appear within hours. Give it a day before you start to repair something.

### Should add to cart be a primary conversion?

Only for a short time, in a new account with almost no sales. Change it back once purchases come in.

### Does it work with Shop Pay?

Yes. Shop Pay is part of Shopify's checkout, and Shopify's pixels run there.
