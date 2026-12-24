---
title: "Shopify Draft Orders and Conversion Tracking: What Gets Counted?"
seoTitle: "Shopify Draft Orders and Conversion Tracking"
description: "Shopify draft orders can inflate your ad results or go missing, depending on how the customer pays. See what each kind sends and how to keep reports clean."
category: Ecommerce
art: marks | + Invoice paid online = Tracked like an order | - Marked as paid = No browser | - Test drafts = Pollute reports
keyword: shopify draft orders
published: 2027-02-16
updated: 2027-02-16
summary: "Some draft orders look like ad sales. Others leave no trace. It depends on one click."
related: shopify-web-pixels-checkout-tracking, meta-purchases-not-matching-shopify, conversion-tracking-discrepancies
featured: false
---
# Shopify Draft Orders and Conversion Tracking: What Gets Counted?

A wholesale customer calls. You create a draft order for $4,000 and email the invoice. They pay.

The next morning, Meta reports a $4,000 purchase. Your $30 campaign suddenly has the best ROAS in history.

You didn't become a genius overnight. A phone call did that.

**Are Shopify draft orders tracked as conversions?** Shopify draft orders can be tracked as conversions when the customer pays through the invoice link, because they go through your normal checkout, where pixels run. If you mark the draft as paid yourself, no customer browser is involved, so pixels see nothing. Tools that read orders from Shopify's backend may still send it.

> **Key takeaways**
> - Paid through the **invoice link**: usually tracked like any order.
> - **Marked as paid** by you: invisible for browser pixels.
> - **Backend tools** can send both kinds, even without a browser.
> - Big wholesale drafts can **distort** your ROAS and your bidding.
> - Don't use drafts to **test your checkout** if you run ads.

In this guide, you'll learn which drafts count where. We'll also answer *"Can I exclude draft orders from Meta?"*

So, why the wait? Let's begin.

## Which Shopify draft orders get tracked?

It depends on who finishes the order.

| How the draft is paid | Browser pixel | Backend order event |
|---|---|---|
| Customer opens the **invoice link** and pays | Fires in the checkout | Yes |
| Customer uses a shared **checkout link** | Fires in the checkout | Yes |
| You **mark it as paid** | Nothing. No customer browser | Yes, once Shopify counts it as paid |
| You enter the **card** for the customer | Nothing from the customer | Yes |
| Not paid yet | Nothing | No |

![Two ways to pay a draft order. With the invoice link, the customer goes through the normal checkout and the pixel sends a purchase. When staff mark the draft as paid, there is no customer browser and the pixel sends nothing.](/assets/blog/shopify-draft-orders-tracking-ways.svg "The invoice link leads to your normal checkout. Your pixels are already waiting there.")

Merchants have noticed this. In a [Shopify Community thread](https://community.shopify.com/t/tracking-draft-orders-in-a-custom-web-pixel/370390), one store used draft orders to test its checkout and found out that the pixel counted them as well.

## Is it bad if drafts are tracked?

Not always. Ask yourself one question: **did an ad start this sale?**

**Good to track:** a shopper saw your ad, asked in the chat for a custom size, and you sent an invoice. The ad earned that.

**Not good to track:** a wholesale customer of five years orders by phone, like every month. If that person clicked an ad last week, the platform claims $4,000.

That second kind hurts twice. Your report is wrong, and Smart Bidding looks for more people like your wholesaler.

## How do you find drafts in your reports?

1. In Shopify, open **Orders** and look for orders that came from drafts. The order's timeline shows how it was created.
2. Write down the order numbers and totals of the last 30 days.
3. In GA4, open **Explore**, use **Transaction ID** as the row, and search for those numbers.
4. In Meta and Google Ads, look for days with unusually high values.

> **Recommended article:** [Why your conversion numbers don't match](/blog/conversion-tracking-discrepancies)

Compare. Now you know whether drafts are a rounding error or the whole story.

## How do you keep them out?

### 1. Mark wholesale drafts as paid

If a customer pays by bank transfer, mark the order as paid in Shopify. No invoice link, no pixel. This is the simplest filter there is.

But remember the table: backend tools can still see the order.

### 2. Use a separate way for wholesale

A separate wholesale store, or Shopify's B2B features on plans that have them, keeps those orders away from your shop's ads.

### 3. Filter in your own pixel

If you use a custom pixel, a developer can check the order before it sends the event. Shopify's checkout event doesn't document a simple "this was a draft" field. Many teams use a rule instead, for example a discount code, a customer tag that is passed along, or a maximum order value.

### 4. Filter on the server

In a server container, you can add a condition to the purchase trigger, such as "value is under $1,000". It's rough, but it stops the $4,000 surprise.

> **Recommended article:** [Clients, triggers and tags in server-side GTM](/blog/server-side-gtm-clients)

## How should you test your checkout instead?

Don't use draft orders for tests in a store that runs ads. Better:

- Turn on **test mode** in Shopify Payments for a few minutes, or use the test gateway.
- Do it when few people are shopping. Real customers can't pay normally while test mode is on.
- Use **Test events** in Meta, so you can tell your own order apart.
- Write down the order number, and delete or cancel the order afterwards.

> **Recommended article:** [How to test Shopify conversion tracking](/blog/test-shopify-conversion-tracking)

## What about phone and chat orders that an ad started?

You want credit for those. Three practical ways:

1. **Send the invoice link** and ask the customer to open it on the same phone where they saw your ad. The click ID may still be there.
2. **Upload the sale later** as an offline conversion with email or phone number.
3. **Ask the customer** "How did you hear about us?" and write it into the order note. Old school, and it works.

> **Recommended article:** [Import offline conversions into Google Ads](/blog/google-ads-offline-conversion-import)

## How do you set this up with Tagioo?

Tagioo treats the two kinds of drafts differently, so here it is without decoration.

- **Paid by invoice link:** the app pixel sends the purchase from the checkout, like any other order.
- **Marked as paid:** on paid plans, Tagioo also listens to Shopify's paid orders. If you completed the draft yourself in Shopify admin, no purchase is sent to Meta or GA4.

Two cases are still sent. A wholesale customer who pays through the invoice link counts as a normal purchase, because they used your checkout. And a draft that another app completes can look like a normal order.

If you do a lot of wholesale through invoice links, add a value condition to the purchase triggers in your server container, or write to hello@tagioo.com and we'll look at your case together.

You can check it yourself. **Event Logs → Conversion Inspector** shows the purchases that were sent. In the Day view, it also tells you how many of today's orders were left out, and why.

## Sources and further reading

- [Shopify Help Center: Creating draft orders](https://help.shopify.com/en/manual/fulfillment/managing-orders/create-orders/create-draft): invoice links and marking as paid
- [Shopify developer docs: checkout_completed](https://shopify.dev/docs/api/web-pixels-api/standard-events/checkout_completed): when the purchase event fires
- [Shopify Community: Tracking draft orders in a custom web pixel](https://community.shopify.com/t/tracking-draft-orders-in-a-custom-web-pixel/370390): a merchant's experience

## Related questions

### Do draft orders count as sales in Shopify?

A draft becomes a normal order once it's paid or marked as paid. Until then, it isn't a sale.

### Can I exclude draft orders from Meta?

Not with a simple switch in the Facebook & Instagram app. A custom pixel or a server container gives you conditions.

### Why did a phone order show up in Google Ads?

The customer probably paid through the invoice link and had clicked one of your ads before.

### Do draft orders trigger the thank-you page?

Yes, when the customer pays through the link. Not when you mark them as paid.

### Should I track B2B orders at all?

Yes, but in their own reports. Mixing them with ad sales makes both harder to read.
