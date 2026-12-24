---
title: "Shopify GA4 Setup: Connect Google Analytics the Right Way"
seoTitle: "Shopify GA4 Setup: Connect It the Right Way"
description: "Shopify GA4 setup in 20 minutes: create the property, connect it with the Google & YouTube app, test one order and avoid the double purchases many stores have."
category: Ecommerce
art: flow | Shopify = Your store | *Google app = Sends events | GA4 = Your reports
keyword: shopify ga4 setup
published: 2027-02-13
updated: 2027-02-13
summary: "The setup takes 20 minutes. Finding out that you did it twice takes three months."
related: ga4-duplicate-purchases, ga4-ecommerce-events, shopify-server-side-tracking
featured: false
---
# Shopify GA4 Setup: Connect Google Analytics the Right Way

You want to know where your sales come from. Shopify shows you some of it. Everyone says you also need Google Analytics.

So you search for a guide. The first one says "paste this code into your theme". The second one says "use the app". The third one says "use Tag Manager".

If you follow all three, every order counts three times. Pick one.

**How do I set up GA4 on Shopify?** For a normal Shopify GA4 setup, create a GA4 property with a web data stream, install Shopify's Google & YouTube app, and connect your property there. The app then sends the main shopping events, including purchase. Remove old Google tags from your theme first, place a test order and check that it appears once.

> **Key takeaways**
> - Use **one** method: the app, or Tag Manager. Never both.
> - You **don't** need a Merchant Center account for GA4.
> - Remove old Google code from your **theme** before you connect.
> - Test with a **real order**, then compare the order ID.
> - Set the **data retention** to 14 months on day one.

In this guide, you'll connect GA4, test it and fix the usual mistakes. We'll also answer *"Why does GA4 show less revenue than Shopify?"*

So, why the wait? Let's begin.

## Which Shopify GA4 setup fits you?

| Method | Good for | Watch out for |
|---|---|---|
| **Google & YouTube app** | Most stores | Limited control over what is sent |
| **Tag Manager in a custom pixel** | Teams that need their own events | Needs JavaScript. Shopify doesn't support your code |
| **Server-side tracking** | Stores that also send data to ad platforms | One more tool to set up |
| **Code in the theme** | Nobody anymore | Theme code doesn't run in the checkout, so purchases are missing |

![Three ways from a Shopify store to GA4: the Google and YouTube app, Tag Manager in a custom pixel, or a server-side setup. Each one works alone. Using two at the same time counts every purchase twice.](/assets/blog/shopify-ga4-setup-choose.svg "Each road leads to GA4. Take one.")

Not sure? Take the app.

## How do you connect GA4 with the app?

### Step 1: Create the property

1. Open [Google Analytics](https://analytics.google.com/), then **Admin → Create → Property**.
2. Set the **time zone** and the **currency** to the same values as in Shopify. This saves you a lot of head scratching later.
3. Create a **web data stream** with your store's address.
4. Copy the **measurement ID**. It starts with `G-`.

### Step 2: Clean up the old code

Look for old Google tags before you connect the new one.

- **Online Store → Themes → Edit code**: search `theme.liquid` for `G-`, `UA-`, `gtag` and `GTM-`.
- **Settings → Customer events**: look for a custom pixel that sends GA4 events.
- **Apps**: some feed and tracking apps add their own GA4 events.

Copy your theme before you delete anything.

### Step 3: Connect the app

1. Install the **Google & YouTube** app from the Shopify App Store.
2. Sign in with the Google account that has access to your property.
3. Find the Google Analytics section, choose your property and connect.

Shopify says that you don't have to connect Merchant Center to finish the GA4 part. So skip it if you don't sell through Google.

### Step 4: Open your store

If your online store still has a password, Google Analytics can't track events. Remove the password first.

## What does the app track?

You get the events you need for a shopping report: product views, add to cart, checkout steps and purchases.

[Google's help page](https://support.google.com/google-ads/answer/12183125) also lists newer ones:

| What the shopper does | Event |
|---|---|
| Opens a collection | `view_item_list` |
| Opens the cart | `view_cart` |
| Removes an item | `remove_from_cart` |
| Enters shipping or address details | `add_shipping_info` |

> **Recommended article:** [GA4 ecommerce events: the full list](/blog/ga4-ecommerce-events)

## How do you test it?

1. Open your store in a private window, accept the cookies and look at one product.
2. In GA4, open **Reports → Realtime**. You should see yourself within a few minutes.
3. Place a real order with a cheap product or a 100% discount code. A free order has a value of 0, so a cheap product tests more.
4. The next day, open **Explore**, add **Transaction ID** as a row and **Purchases** as a value.
5. Find your order. It must be there **once**.

If it shows 2, something else sends purchases too. Go back to step 2 of the setup.

> **Recommended article:** [GA4 duplicate purchases: find the second tag](/blog/ga4-duplicate-purchases)

## What should you set up on day one?

GA4 has a few switches that only help from the day you flip them.

- **Data retention:** **Admin → Data collection and modification → Data retention**. Choose 14 months. The default is 2.
- **Key event:** make sure that **purchase** is marked as a key event.
- **Internal traffic:** exclude your own visits.
- **Unwanted referrals:** add your payment providers, so PayPal doesn't get credit for your sales.
- **Google Ads:** link your account if you advertise.

> **Recommended article:** [PayPal as a referral in GA4: how to fix it](/blog/ga4-payment-gateway-referrals)

## Why does GA4 show less than Shopify?

It always will. Shopify counts orders in its own database. GA4 counts visits that it was allowed and able to see.

| Reason | What you can do |
|---|---|
| The visitor refused cookies | Nothing. Respect it |
| An ad blocker stopped the event | Server-side tracking can help with some of these |
| The order didn't come from your online store | Draft orders, phone orders and point of sale may be missing |
| A different time zone | Set the same one in both tools |
| Taxes and shipping | Compare the same kind of revenue |

A small, steady gap is normal. A gap that jumps from one day to the next means that something broke.

## How do you set this up with Tagioo?

If you want GA4 and your ad platforms from one setup, install the [Tagioo app for Shopify](/shopify).

1. Connect your store and add your GA4 measurement ID.
2. Import the container files.
3. Disconnect GA4 in the Google & YouTube app. Remember: one road.
4. Place a test order and look for it in **Event Logs** and in GA4.

The same event then also feeds Meta, Google Ads and TikTok. The [Free plan](/pricing) includes 15,000 events per 30 days, which is enough for a proper test.

If you only need Google Analytics, the free Google app does the job.

## Sources and further reading

- [Shopify Help Center: Setting up Google Analytics 4](https://help.shopify.com/en/manual/reports-and-analytics/google-analytics/google-analytics-setup): the official steps
- [Google Ads Help: Shopify, set up your Google tag](https://support.google.com/google-ads/answer/12183125): the app's screens and the newer events
- [Google Analytics Help: Data retention](https://support.google.com/analytics/answer/7667196): what the 2 and 14 months mean

## Related questions

### Is GA4 free with Shopify?

Yes. Google Analytics is free for normal stores, and so is the Google & YouTube app.

### Can I still paste the GA4 code into my theme?

You can, but the theme code doesn't run in the checkout. You'd see visits without purchases.

### Do I need Google Tag Manager?

Not for a basic setup. It helps if you want your own events or many tags.

### How long until I see data?

Realtime shows you within minutes. The normal reports can need a day or two.

### Should the time zone in GA4 match Shopify?

Yes. Otherwise, orders around midnight fall on different days in the two tools.

### Does the app track refunds?

Don't count on it. Check with a test refund, or keep using Shopify for net sales.
