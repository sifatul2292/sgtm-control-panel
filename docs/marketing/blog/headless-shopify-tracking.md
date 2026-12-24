---
title: "Headless Shopify Tracking: How to Follow a Visitor Into Checkout"
seoTitle: "Headless Shopify Tracking: From Store to Checkout"
description: "Headless Shopify tracking breaks where your storefront ends and the checkout begins. Learn who sends each event, what gets lost and how to test it."
category: Ecommerce
art: flow | Your storefront = Your own code | *Checkout = Shopify's pixels | One visitor = Same IDs
keyword: headless shopify tracking
published: 2027-02-20
updated: 2027-02-20
summary: "You built a beautiful storefront. Your tracking stands in front of the checkout and has lost its ticket."
related: shopify-web-pixels-checkout-tracking, ga4-cross-domain-tracking, server-side-gtm-custom-domain
featured: false
---
# Headless Shopify Tracking: How to Follow a Visitor Into Checkout

Your new storefront is fast. The designer is happy. The developer is very happy.

Then marketing opens GA4. Every purchase comes from "direct". Add to cart is empty. And Meta has forgotten what a product is.

Nothing is broken, exactly. You moved out of Shopify's house, and the tracking stayed there.

**How does headless Shopify tracking work?** In headless Shopify tracking, your own storefront code must send the events before the checkout, such as product views and add to cart. Shopify still runs the checkout, so its pixels send checkout and purchase events. The two halves only belong together if the visitor's IDs and consent travel from your storefront into the checkout.

> **Key takeaways**
> - **Before the checkout:** your code sends the events.
> - **From the checkout on:** Shopify's web pixels do.
> - App pixels **don't automatically run** on your custom storefront.
> - Put storefront and checkout under **the same main domain**.
> - Test the **handover**, not only the two halves.

In this guide, you'll see who is responsible for what. We'll also answer *"Why do all my purchases come from direct?"*

So, why the wait? Let's begin.

## Who sends which event in headless Shopify tracking?

"Headless" means that you build the visible store yourself, for example with Hydrogen or Next.js. Shopify provides products, cart and checkout through its APIs.

| Step | Runs on | Who sends the event |
|---|---|---|
| Page and product view | Your storefront | **Your code** |
| Add to cart | Your storefront | **Your code** |
| Checkout started | Shopify's checkout | Shopify web pixels |
| Payment info | Shopify's checkout | Shopify web pixels |
| Purchase | Shopify's thank-you page | Shopify web pixels |

![The visitor starts on your storefront at www.yourstore.com, where your own code sends product views and add to cart. The visitor then moves to the checkout at checkout.yourstore.com, where Shopify web pixels send checkout and purchase events. The visitor ID and the click ID must cross the border.](/assets/blog/headless-shopify-tracking-handover.svg "The border between the two halves is where data gets lost.")

Many teams discover the first two rows after launch. In a normal theme, an app did that job. In your storefront, nobody does until someone writes it.

## How do you send the storefront events?

**With Hydrogen**, Shopify gives you an analytics system. According to [Shopify's Hydrogen docs](https://shopify.dev/docs/storefronts/hydrogen/analytics), your app publishes events such as page viewed, and the system holds them until the visitor's consent allows delivery. By default, only Shopify's own analytics receives them. For Google Analytics or Meta, you add your own destination.

**With another framework**, such as Next.js, you push the events to a data layer yourself:

```js
window.dataLayer = window.dataLayer || [];
window.dataLayer.push({ ecommerce: null });
window.dataLayer.push({
  event: 'add_to_cart',
  ecommerce: {
    currency: 'USD',
    value: 24.5,
    items: [{ item_id: '7891', item_name: 'Blue mug', price: 24.5, quantity: 1 }]
  }
});
```

Two things to agree on with your developer:

1. **The product ID.** Storefront APIs return long IDs such as `gid://shopify/Product/7891`. Your Meta catalog and Google feed use a different form. Use the form from your **feed**.
2. **Page views.** A headless store often changes pages without reloading. Your code has to send a new page view for each one.

> **Recommended article:** [Ecommerce data layer for GTM](/blog/gtm-ecommerce-data-layer)

## Why do all purchases come from direct?

Because the checkout doesn't know this visitor.

The visitor arrives from an ad on `www.yourstore.com`. A cookie remembers it. Then the checkout opens on another domain, such as `yourstore.myshopify.com`. That domain can't read your cookie. GA4 sees a new visitor from nowhere.

**The fix, in this order:**

1. **Use one main domain.** Storefront on `www.yourstore.com`, checkout on `checkout.yourstore.com`. Cookies set for `yourstore.com` then work on both.
2. **Use the same GA4 property** and the same cookie settings in both halves.
3. **Keep the click IDs.** If a visitor lands with `gclid`, `fbclid` or `ttclid`, save it on arrival.
4. **If you can't share a domain**, set up cross-domain measurement in GA4.

> **Recommended article:** [GA4 cross-domain tracking](/blog/ga4-cross-domain-tracking)

## How do you carry click IDs into the order?

A useful trick: write them into the **cart attributes**. Your storefront adds them to the cart, and they stay with the order.

For example, an attribute `_gclid` with the click ID as its value. The checkout events can contain these attributes, and you can see them on the order in Shopify.

Do this only for visitors who agreed to marketing cookies, where the law requires consent.

## What about consent?

You have one visitor and two systems that need the answer.

- If the visitor chooses on your storefront, **pass the choice to Shopify** through the Customer Privacy API. Otherwise, the checkout pixels may stay silent.
- Don't show a **second banner** in the checkout.
- Test "no" as well as "yes".

In Hydrogen, the docs describe how to connect this. In your own framework, it's a task for your list.

> **Recommended article:** [Shopify customer privacy and tracking consent](/blog/shopify-customer-privacy-consent)

## How do you test the handover?

Use one visitor from start to end.

1. Open your store in a private window with `?gclid=test123&utm_source=test&utm_medium=cpc`.
2. Accept the cookies.
3. View a product and add it to the cart. Check that both events are sent.
4. In the browser's developer tools, copy the value of the `_ga` cookie.
5. Go to the checkout and look at `_ga` again. **It must be the same.**
6. Finish the order.
7. In GA4, find the transaction ID the next day. The source should be your test, not direct.

If step 5 fails, stop there. Everything after it will be wrong too.

## Where does a server container help?

It gives both halves one place to send to. Your storefront and Shopify's checkout both talk to `track.yourstore.com`. The server then sends each event to GA4, Meta, Google Ads and TikTok.

You write each platform's tag once, not twice. For a headless store with two codebases, that's the real benefit.

It won't invent missing events. If your storefront doesn't send add to cart, the server can't know about it.

> **Recommended article:** [Custom domain for server-side GTM](/blog/server-side-gtm-custom-domain)

## How do you set this up with Tagioo?

- **Checkout and purchase:** the [Tagioo app for Shopify](/shopify) works in Shopify's checkout, because its pixel runs there.
- **Your storefront:** the app can't see it. Your developer adds the Tag Manager snippet and pushes the ecommerce events, as shown above.
- **Both halves** send to the same Tagioo tracking domain, so they end up in the same container.

Plan a day for your developer and half a day for testing. Look for all steps of one test visitor in **Event Logs** before you go live.

## Sources and further reading

- [Shopify developer docs: Hydrogen analytics](https://shopify.dev/docs/storefronts/hydrogen/analytics): events, destinations and consent
- [Shopify developer docs: Web pixels standard events](https://shopify.dev/docs/api/web-pixels-api/standard-events): what the checkout sends
- [Google Analytics Help: Cross-domain measurement](https://support.google.com/analytics/answer/10071811): when you can't use one domain

## Related questions

### Do Shopify apps work on a headless store?

Tracking apps usually work in the checkout, because Shopify hosts it. Parts that rely on the theme don't run in your storefront.

### Does the Facebook & Instagram app track my headless storefront?

Not the pages you built yourself. You need to add the Pixel or a server-side setup for those.

### Can I track the purchase from my own server?

Yes, for example with Shopify's order webhooks. Use the same order ID as the browser event, so it isn't counted twice.

### Is Hydrogen easier to track than Next.js?

Hydrogen brings an analytics system for Shopify's own reports. For ad platforms, you have to add something in both.

### Which product ID should I send?

The one in your product feed. If the IDs don't match, catalog ads can't show the right product.
