---
title: "WooCommerce Payment Gateway Tracking: Why Local Payments Go Missing"
seoTitle: "WooCommerce Payment Gateway Tracking (How to Fix)"
description: "WooCommerce payment gateway tracking fails when customers pay on another page and never return. See how iDEAL, bKash or PayPal orders get counted anyway."
category: Ecommerce
art: flow | Shop = Order made | Payment page = Paid | Backend = Still knows
keyword: woocommerce payment gateway tracking
published: 2027-01-09
updated: 2027-01-09
summary: "Your customer paid in the bank's app and never came back. Did the sale happen? Ask your backend."
related: missing-purchases-thank-you-page, woocommerce-bank-transfer-conversion-tracking, ga4-payment-gateway-referrals
featured: false
---
# WooCommerce Payment Gateway Tracking: Why Local Payments Go Missing

Your customer chooses the payment method that everybody in your country uses. iDEAL, bKash, SSLCommerz, Paytm, PayPal.

They leave your shop, pay in an app, see a green check and put the phone away.

They never see your thank-you page. And Meta never sees your sale.

**Why does WooCommerce payment gateway tracking miss orders?** WooCommerce payment gateway tracking misses orders when the customer pays on another page or in an app and doesn't return to your shop. Most pixels only fire on the thank-you page. But your shop still learns about the payment, because the gateway sends a message directly to WooCommerce. To count these sales, send the purchase from the backend when WooCommerce marks the order as paid.

> **Key takeaways**
> - The gateway tells your **shop** about the payment, not your **pixel**.
> - The more customers pay in an app, the more purchases you lose in the browser.
> - Look at the loss **per payment method**. The average hides it.
> - The backend purchase needs the **click details from the checkout**, or no ad gets the credit.
> - Test with **each** payment method, and close the page after paying.

In this guide, you'll find the method that loses the most sales. We'll also answer *"Which gateways are the worst?"*

So, why the wait? Let's begin.

## What happens when a customer pays outside your shop?

![One payment, two messages The gateway tells the customer and your shop. Only one message is reliable. The customer's way back: Pays in the app (sees a green check), then Should return to your shop (many don't), then Thank-you page (the pixel fires here). The gateway's message to your shop: Payment confirmed (at the bank or wallet), then Message to WooCommerce (from server to server), then Order marked as paid (no browser needed).](/assets/blog/woocommerce-local-payment-gateways-tracking-ways.svg "The upper way depends on a person. The lower one doesn't.")

This second message has many names: callback, webhook or IPN. It exists because no shop could work without it. Imagine you had to wait for every customer to come back before you ship.

The [WooCommerce docs](https://developer.woocommerce.com/docs/features/payments/payment-gateway-api/) tell gateway makers what to do when the message arrives: call `payment_complete()`. This sets the right status and reduces the stock.

That's the moment when a sale is real. And that's where your tracking should listen.

## Which payment methods lose the most purchases?

Nobody can give you an honest percentage for all shops. But the way of paying tells you a lot:

| Way of paying | Examples | Risk |
|---|---|---|
| Card form in your checkout | Stripe, WooPayments | Low. The customer never leaves |
| Another website, then back | PayPal, SSLCommerz, many bank pages | Medium |
| An app on the phone | iDEAL, bKash, Paytm and other wallets | High. The way back crosses two apps |
| Pay later by hand | Bank transfer, cash | Different problem, see below |

*The risk levels are our assessment, based on how many steps lead back to your shop.*

Money that arrives later is its own topic. We have guides for [bank transfer](/blog/woocommerce-bank-transfer-conversion-tracking) and [cash on delivery](/blog/cash-on-delivery-conversion-tracking).

## How do you find out what you lose?

Take 14 days and count:

1. In WooCommerce, open **Orders** and filter for paid orders (Processing and Completed).
2. Write down the payment method of each order.
3. Search for the order numbers in GA4, for example with the transaction ID, or in your event log.
4. Calculate the share per method.

An example, with invented numbers:

| Method | Paid orders | Found in GA4 | Share |
|---|---|---|---|
| Card | 80 | 72 | 90% |
| Wallet app | 60 | 36 | 60% |
| **All** | **140** | **108** | **77%** |

The average says 77%. That doesn't sound terrible. But the wallet loses four of ten sales, and that's where you have to work.

The other 10% on cards? Those are usually blockers and visitors who said no to cookies.

## Why is this bad for your ads?

Meta and Google look for more people like your buyers. If the wallet customers are missing, the platforms don't know them.

You'd then pay for ads that look for card customers. In a country where most people pay with a wallet, that's the wrong group.

## How do you fix WooCommerce payment gateway tracking?

### 1. Check the way back first

Sometimes it's only a setting. Open your gateway's settings and check:

- Is the **return URL** your WooCommerce thank-you page, or your homepage?
- Is there an option such as "return automatically after payment"? Turn it on.
- Is the **callback or webhook URL** correct? Without it, orders stay on "Pending payment".

### 2. Send the purchase from the backend

This is the real fix. When WooCommerce marks an order as paid, your shop's server sends the purchase to your tracking server or directly to the platforms.

It doesn't matter if the customer came back, closed the app or lost the connection.

### 3. Save the click before the customer leaves

At the moment of payment, you only know the order. The ad click, Meta's cookies and the browser details have to be saved **at checkout**, with consent.

Ask your plugin's maker: *"Do you save fbc, fbp and gclid with the order?"* If the answer is no, the sale arrives without its ad.

### 4. Use one ID for both copies

If the customer does come back, the pixel fires as well. Now there are two copies of one sale. With the same event ID, Meta can merge them. For GA4, use the order number as transaction ID.

> **Recommended article:** [Meta CAPI deduplication checklist](/blog/meta-capi-deduplication-checklist)

## What if your gateway does things differently?

Some gateways, especially small local ones, don't follow the rules. These are the usual cases:

![What does your gateway do after the payment? Look at the order notes in WooCommerce. They show every step. Order goes to Processing: What it means Everything is normal, What to do Backend tracking works. Order goes straight to Completed: What it means Some tools only listen to Processing, What to do Test it, or change the setting. Order stays Pending, but the money is there: What it means The callback doesn't arrive, What to do Fix the webhook URL first. Order goes to On hold: What it means The gateway waits for a check, What to do Counts when you set it to Processing.](/assets/blog/woocommerce-local-payment-gateways-tracking-cases.svg "Open three recent orders and read the notes. It takes two minutes.")

A good gateway calls `payment_complete()`, even if the order then goes to Completed, for example for downloads. A tool that listens to this call won't miss it.

## How do you test each payment method?

1. Make a list of your active payment methods.
2. Place one cheap order with each of them, on a **phone**.
3. **Close the browser right after paying.** Don't go back to the shop.
4. Wait ten minutes.
5. Look for the order number in your event log, GA4 and Meta.

Point 3 is the whole trick. If you test politely and wait for the thank-you page, everything will look fine.

## How do you set this up with Tagioo?

The [Tagioo plugin for WooCommerce](https://wordpress.org/plugins/tagioo-for-woocommerce/) doesn't need to know your gateway. It listens to WooCommerce:

- **At checkout,** it saves the click ID, Meta and TikTok cookies and browser details with the order, in the classic and the block checkout.
- **On the thank-you page,** the browser purchase is sent if the customer returns.
- **In the backend (paid plans),** the purchase is sent when WooCommerce reports a completed payment or the order reaches Processing. If your tracking server doesn't answer, the plugin tries again.

If a gateway moves orders to Completed by hand, without the normal payment call, the backend purchase isn't sent. The test above shows you if that's the case.

You find each order in **Event Logs**. Start on the [Free plan](/pricing) to check the browser side, and add the backend when your numbers show that you need it. Comparing tools? See the [best WooCommerce tracking tools](/blog/best-woocommerce-server-side-tracking-tools) and [Tagioo vs Stape vs Elevar](/blog/tagioo-vs-stape-vs-elevar).

## Sources and further reading

- [WooCommerce: Payment Gateway API](https://developer.woocommerce.com/docs/features/payments/payment-gateway-api/): callbacks and payment_complete
- [WooCommerce: Order statuses](https://woocommerce.com/document/managing-orders/order-statuses/): Pending, On hold, Processing, Completed
- [Meta: Deduplicate events](https://developers.facebook.com/docs/marketing-api/conversions-api/deduplicate-pixel-and-server-events/)

## Related questions

### Does this work with every WooCommerce gateway?

With every gateway that reports the payment to WooCommerce correctly. That's the normal way. Test yours once.

### Why does GA4 show my bank as the traffic source?

Because the customer came back from the bank's page. Add its domain to the unwanted referrals. Here's [how to do it](/blog/ga4-payment-gateway-referrals).

### Can I just add my pixel to the payment page?

Almost never. The page belongs to the bank or the wallet.

### My orders stay on "Pending payment". Is that a tracking problem?

No, it's a payment problem. The callback doesn't reach your shop. Fix this first, because your customers are waiting, too.

### Do failed payments count as purchases?

They shouldn't. A backend purchase is only sent for paid orders. If you see failed payments in Meta, something fires too early.

### Do I need this if most people pay by card?

Probably not right away. Count your orders per method, then decide.
