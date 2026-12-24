---
title: "PayPal Shows as a Referral in GA4? How to Fix It"
description: "PayPal, Stripe or Klarna gets credit for your sales in GA4? Add them as unwanted referrals in five minutes, check that it worked, and avoid one common mistake."
category: Troubleshooting
art: flow | Shopper = clicks your ad | PayPal = takes the payment | GA4 = credits PayPal
keyword: paypal referral in ga4
published: 2027-02-01
updated: 2027-02-01
summary: "Your best traffic source is suddenly paypal.com. It didn't send you a single customer. Here's how to give the credit back."
related: ga4-unassigned-traffic, conversion-tracking-discrepancies, ga4-direct-traffic
featured: false
---
# PayPal Shows as a Referral in GA4? How to Fix It

You open GA4 to see which channel sells best. The winner is `paypal.com / referral`.

Funny. PayPal has never sent you a customer in its life. It only took their money.

Meanwhile, your Google ads and your emails look weaker than they really are.

**Why does PayPal show as a referral in GA4?** PayPal shows as a referral in GA4 because shoppers leave your store to pay and then come back. GA4 sees them arriving from paypal.com and treats it as a new traffic source. To fix it, add PayPal to **List unwanted referrals** in your GA4 data stream settings. The change only affects new visits, not old reports.

> **Key takeaways**
> - The payment page **steals the credit** from the ad or email that brought the shopper.
> - The fix is in GA4: **List unwanted referrals**. It takes five minutes.
> - Add **every** payment service you use, not only PayPal.
> - Old reports **don't change**.
> - Don't add websites that really send you visitors.

In this guide, you'll fix it and check that it worked. We'll also answer *"Why is PayPal still there after I excluded it?"*

So, why the wait? Let's begin.

## Why do you see a PayPal referral in GA4?

![Flow diagram. A shopper clicks a Google ad, visits your store, goes to paypal.com to pay, and returns to your thank-you page. Without the fix, GA4 credits paypal.com for the sale. With the fix, GA4 credits the Google ad.](/assets/blog/ga4-payment-gateway-referrals-flow.svg "Same shopper, same order. One setting decides who gets the credit.")

GA4 looks at the page a visitor came from. When the shopper returns from PayPal, that page is paypal.com. So GA4 writes down a new source, right before the most important event of all.

## Which domains should you add?

First, find out what's in **your** data:

1. Open **Reports**, then **Acquisition**, then **Traffic acquisition**.
2. Change the main dimension to **Session source / medium**.
3. Search for `referral`.
4. Look for payment, bank and login pages with an unusually high number of purchases.

These are common ones:

| Service | Domain to look for |
|---|---|
| PayPal | `paypal.com` |
| Stripe Checkout | `checkout.stripe.com` |
| Klarna | `klarna.com` |
| Afterpay | `afterpay.com` |
| Shop Pay | `shop.app` |
| Card checks (3D Secure) | Your customers' bank domains |

Only add what you see in your own report. If you sell in several countries, you may find local banks and wallets too.

## How do you exclude PayPal in GA4?

These steps follow [Google's help page](https://support.google.com/analytics/answer/10327750). You need the Editor role.

1. Open **Admin**. Under **Data collection and modification**, click **Data streams**.
2. Choose your **Web** stream.
3. At the bottom, click **Configure tag settings**.
4. In **Settings**, click **Show all**.
5. Click **List unwanted referrals**.
6. Choose the match type **Referral domain contains**.
7. Enter `paypal.com`, without `https://` or `www`.
8. Click **Add condition** for the next service.
9. Click **Save**.

You can add up to 50 domains per data stream.

This short video shows the same screens:

@[youtube](kolYzKjIghk "GA4: How to Ignore Referrals from Payment Providers (Ate Keurentjes)" 2023-06-10)

## How do you check that it worked?

1. Open your store through a test link, such as `yourstore.com/?utm_source=test&utm_medium=email`.
2. Add a product and pay with PayPal.
3. Wait a day.
4. Look for your order in GA4. Its source should be `test / email`.

After a week, compare the PayPal row with the week before. It should shrink quickly, but it may not reach zero right away. The next section explains why.

## Why is PayPal still there after you excluded it?

- **You're looking at old dates.** GA4 doesn't rewrite the past.
- **Returning shoppers.** Google explains this one: if PayPal got the credit for an earlier visit and the shopper comes back directly, GA4 can still give the credit to PayPal. This fades with time.
- **You typed it wrong.** Check for `https://`, spaces or the wrong match type.
- **You have two data streams.** The setting belongs to one stream. Add it to the others too.
- **Your country uses another domain.** Look at the exact name in your report.

## What should you never add to this list?

**Real traffic sources.** If you add `facebook.com` or a blog that writes about you, their visitors lose their source. Your reports will show more direct traffic, and you'll never know who sent them.

**Your own second domain.** If your checkout runs on another domain that you own, you need cross-domain tracking instead.

> **Recommended article:** [How to set up GA4 cross-domain tracking](/blog/ga4-cross-domain-tracking)

## Does this change your ad platforms?

No. Google Ads, Meta and TikTok use their own click IDs. They don't care what GA4 thinks about PayPal.

But PayPal can cause a second problem that does affect them. Some shoppers pay and **never come back** to your thank-you page. Then the browser can't report the sale to anyone.

That isn't a referral problem. It's a missing purchase, and it needs a backend source.

> **Recommended article:** [WooCommerce purchase tracking checklist](/blog/woocommerce-purchase-tracking-checklist)

## How do you set this up with Tagioo?

Exclude the payment domains in GA4 first. No tracking tool replaces that setting.

Then Tagioo helps with the second problem. The [WooCommerce plugin](/woocommerce) on paid plans and the [Shopify app](/shopify) can send the paid order from your store's backend, even if the shopper closes the PayPal tab. Both copies use the same order ID, so the sale counts once.

Compare the plans on the [pricing page](/pricing).

## Sources and further reading

- [Google Analytics Help: Identify unwanted referrals](https://support.google.com/analytics/answer/10327750): the official steps and limits
- [Google Analytics Help: Set up cross-domain measurement](https://support.google.com/analytics/answer/10071811): for your own second domain

## Related questions

### Should I add Stripe to unwanted referrals?

Yes, if shoppers leave your site for Stripe's hosted checkout page. If the card form is inside your own checkout, they never leave, and you won't see Stripe as a referral.

### Does the exclusion fix old reports?

No. It works from the moment you save it. Make a note of the date so you can explain the change later.

### Will PayPal traffic become direct?

Usually not. GA4 keeps the source the shopper had before. It becomes direct only if there was no earlier source.

### How many domains can I exclude?

Up to 50 for each data stream.

### Do I need this on Shopify?

Check your report first. Many Shopify payments stay inside the checkout, but PayPal and some wallets can still appear.
