---
title: "Shopify Web Pixels Explained: Checkout Tracking After Scripts"
seoTitle: "Shopify Web Pixels: Checkout Tracking Explained"
description: "Shopify web pixels are now the way to track the checkout. Learn what app pixels and custom pixels can see, which events they get and how to test them."
category: Ecommerce
art: flow | Shopper = Checkout | Web pixel = Runs in a sandbox | Platforms = Meta, Google, TikTok
keyword: shopify web pixels
published: 2027-01-01
updated: 2027-01-01
summary: "Your tracking code used to run around freely. Now it lives in a box with a window."
related: shopify-server-side-tracking, test-shopify-conversion-tracking, shopify-customer-privacy-consent
featured: false
---
# Shopify Web Pixels Explained: Checkout Tracking After Scripts

You used to paste a script into the "Additional scripts" box, and it ran on the thank-you page.

Now the box is read-only. Someone says "use a pixel". Someone else says "custom pixel, not app pixel". And your old script reads the page, which suddenly doesn't work.

Let's sort this out without a computer science degree.

**What are Shopify web pixels?** Shopify web pixels are small tracking scripts that run in a protected area, called a sandbox, on your store, checkout and thank-you page. Shopify hands them events such as product viewed, checkout started and checkout completed. There are two kinds: app pixels, which apps install for you, and custom pixels, which you write yourself under **Settings → Customer events**.

> **Key takeaways**
> - Web pixels are the **official way** to track the Shopify checkout.
> - **App pixels** come with an app. **Custom pixels** are your own code.
> - They **can't read the page**. They only get what Shopify gives them.
> - The purchase event is called **`checkout_completed`** and fires once per checkout.
> - They still run in the **browser**, so blockers and closed tabs matter.

In this guide, you'll learn what pixels see and how to check yours. We'll also answer *"Why does my old script return nothing inside a custom pixel?"*

So, why the wait? Let's begin.

## Why did Shopify change this?

Old scripts could do anything on your checkout: read every field, slow down the page, or break it. That's a lot of trust for a copied snippet from 2019.

Web pixels live in a box. Shopify passes events through a small window. The pixel can send them on, but it can't touch your checkout.

![A shopper moves through the store and the checkout. Shopify creates events and passes them into the sandbox. The web pixel inside receives them and sends them to Meta, Google and TikTok. It cannot read or change the page itself.](/assets/blog/shopify-web-pixels-checkout-tracking-sandbox.svg "Events go in. Nothing else does.")

## App pixel or custom pixel: which one do you need?

| | App pixel | Custom pixel |
|---|---|---|
| **Who writes it** | The app's developer | You or your developer |
| **How you install it** | Install the app | Paste code under Customer events |
| **Who fixes it** | The app | You. Shopify doesn't support your code |
| **Privacy settings** | Set by the app | Set by you |
| **Sandbox** | Strict | A little looser |
| **Good for** | Almost everyone | Special cases, Tag Manager |

Start with an app pixel. Write a custom pixel only when no app does what you need. Shopify gives the same advice.

## Which events do Shopify web pixels get?

These are the ones you need for ads and analytics:

| Shopify event | In plain words | GA4 name | Meta name |
|---|---|---|---|
| `page_viewed` | A page opens | `page_view` | PageView |
| `product_viewed` | A product opens | `view_item` | ViewContent |
| `collection_viewed` | A collection opens | `view_item_list` | (custom) |
| `product_added_to_cart` | Added to cart | `add_to_cart` | AddToCart |
| `cart_viewed` | The cart opens | `view_cart` | (custom) |
| `checkout_started` | Checkout begins | `begin_checkout` | InitiateCheckout |
| `payment_info_submitted` | Payment details entered | `add_payment_info` | AddPaymentInfo |
| `checkout_completed` | Order placed | `purchase` | Purchase |

Shopify keeps the [complete list](https://shopify.dev/docs/api/web-pixels-api/standard-events) in its developer docs.

## When exactly does the purchase fire?

Usually on the **thank-you page**, once per checkout. Three details matter:

1. **With a post-purchase upsell**, it fires on the first offer page instead, and not again later.
2. **If that page fails to load**, the event isn't sent at all.
3. **"Completed" isn't always "paid".** A bank transfer or cash on delivery order is also a completed checkout.

> **Recommended article:** [Shopify post-purchase upsell tracking](/blog/shopify-post-purchase-upsell-tracking)

## Why does my old script return nothing?

Because it looks for things that aren't in the box.

**Old way, doesn't work in a pixel:**

```js
document.querySelector('.total').innerText
```

**New way:**

```js
analytics.subscribe('checkout_completed', (event) => {
  const checkout = event.data.checkout;
  console.log(checkout.order.id, checkout.totalPrice.amount, checkout.currencyCode);
});
```

The pixel doesn't see your page. It sees the **event**. Everything you need for a purchase is inside: order ID, total, currency, products, and the customer details that you're allowed to use.

The same rule explains other surprises: a click ID in the page's address comes from the event's page information, and pop-ups or chat widgets don't belong in a pixel at all.

## How do you test a pixel?

1. Open **Settings → Customer events**.
2. Check that the pixel says **Connected**. A saved pixel isn't automatically a connected one.
3. Choose your custom pixel and click **Test**. Shopify opens your store with the **Pixel Helper**.
4. View a product, add it to the cart, and place a test order.
5. Look at each event and its data.
6. Check that the event **arrived** in GA4 or Meta. The Pixel Helper only shows what happened on Shopify's side.

Google Tag Assistant is of limited use here. Shopify says that its troubleshooting feature doesn't detect tags inside custom pixels.

> **Recommended article:** [How to test Shopify conversion tracking](/blog/test-shopify-conversion-tracking)

## Why do some orders have no pixel event?

- **The visitor refused cookies.** Pixels wait for permission in regions with a banner.
- **An ad blocker** stopped the request to Meta or Google.
- **The page closed** before the event went out.
- **No browser was involved:** renewals, phone orders, orders created by an app.
- **The pixel is disconnected**, or an app update changed it.

The first one is a decision. The others can partly be covered by a server.

## Pixel or server-side tracking?

It's not a fight. A pixel **collects** the events. Server-side tracking changes **where they go next**.

| | Pixel sends straight to Meta | Pixel sends to your server first |
|---|---|---|
| Ad blockers | Often block the request | Block it less often on your own subdomain |
| Copies per event | One per platform, all from the browser | One from the browser, the server does the rest |
| Orders without a browser | Missing | Possible, if the server also reads paid orders |
| Effort | Low | A setup of its own |

> **Recommended article:** [Shopify server-side tracking: the complete guide](/blog/shopify-server-side-tracking)

## How do you set this up with Tagioo?

The [Tagioo app for Shopify](/shopify) installs an app pixel, so you don't write code.

1. Install the app from the Shopify App Store and connect it.
2. Open **Settings → Customer events** and check that the Tagioo pixel is connected.
3. Import the container files and add your IDs.
4. Place a test order. You'll find each step of the funnel in **Event Logs**.

On paid plans, Tagioo also reads paid orders from Shopify and sends a backup copy of the purchase with the same order ID, in case the browser copy never came.

## Sources and further reading

- [Shopify developer docs: Standard events](https://shopify.dev/docs/api/web-pixels-api/standard-events): every event and its data
- [Shopify developer docs: checkout_completed](https://shopify.dev/docs/api/web-pixels-api/standard-events/checkout_completed): when the purchase fires
- [Shopify Help Center: How pixels work](https://help.shopify.com/en/manual/promoting-marketing/pixels/overview): sandbox, app pixels and custom pixels
- [Shopify Help Center: Testing custom pixels](https://help.shopify.com/en/manual/promoting-marketing/pixels/custom-pixels/testing): the Pixel Helper

## Related questions

### Where do I find web pixels in Shopify?

Under **Settings → Customer events**. App pixels and custom pixels have their own tabs.

### Do web pixels work without Shopify Plus?

Yes. App pixels and custom pixels work on normal plans as well.

### Can I run Google Tag Manager in a custom pixel?

Yes. Shopify has a tutorial for it. Tags that read or change the page won't work there.

### Do web pixels slow down my store?

They run apart from your page, which reduces the risk. Each one still sends requests, so remove the ones you don't use.

### Is `checkout_completed` the same as a paid order?

No. It means that the checkout was finished. Some payment methods are paid later.

### Can a web pixel see the customer's email?

It can receive customer details in checkout events, within your privacy settings and Shopify's rules on customer data.
