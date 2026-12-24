---
title: "GTM Ecommerce Data Layer: Examples You Can Copy"
description: "A GTM ecommerce data layer hands product and order details to your tags. Copy tested examples for five events, check yours in the console and fix common errors."
category: Ecommerce
art: flow | Store = knows the order | Data layer = passes it on | Tags = GA4, Ads, Meta
keyword: gtm ecommerce data layer
published: 2027-03-02
updated: 2027-03-02
summary: "Your tags can't guess the price. The data layer tells them. Five examples to copy, and one line people always forget."
related: ga4-ecommerce-events, gtm-tag-not-firing, woocommerce-purchase-tracking-checklist
featured: false
---
# GTM Ecommerce Data Layer: Examples You Can Copy

Your tag is ready to send a purchase to Google. It has one question: how much was the order?

It could read the price from the page. That works until your designer changes the page.

Or your store could simply tell it.

**What is a GTM ecommerce data layer?** A GTM ecommerce data layer is a small, organized list of facts that your store gives to Google Tag Manager, such as the product, price and order number. Your tags read from this list instead of guessing from the page. One `purchase` entry can feed GA4, Google Ads, Meta and TikTok at the same time.

> **Key takeaways**
> - It's a **handover point** between your store and your tags.
> - Use **GA4's event names**. Most tools understand them.
> - Clear the old data with **`ecommerce: null`** before each new event.
> - Prices are **numbers**, without a currency sign.
> - On WooCommerce or Shopify, a plugin or app normally does this for you.

In this guide, you'll get examples for five events and check your own store. We'll also answer *"Do I need a developer for this?"*

So, why the wait? Let's begin.

## How does a GTM ecommerce data layer work?

![Flow diagram. The store pushes a purchase with order ID, value, currency and items to the data layer. Google Tag Manager notices the event, reads the values with variables, and passes them to GA4, Google Ads, Meta and TikTok tags.](/assets/blog/gtm-ecommerce-data-layer-flow.svg "Fill it in once, and use it for every tag.")

Think of a restaurant kitchen. The waiter writes one order slip. The grill, the bar and the dessert station all read from it. Nobody runs to the table to ask again.

## Which events do you need?

Start with these five:

| Event | When | Most important details |
|---|---|---|
| `view_item` | Product page | Product, price |
| `add_to_cart` | Click on "Add to cart" | Product, quantity |
| `begin_checkout` | Checkout opens | All products, value |
| `add_payment_info` | Payment method chosen | All products, value |
| `purchase` | Order is placed | **Order ID**, value, currency, products |

> **Recommended article:** [GA4 ecommerce events: the full list](/blog/ga4-ecommerce-events)

## What does the code look like?

These follow [Google's ecommerce format](https://developers.google.com/analytics/devguides/collection/ga4/ecommerce).

**A product page:**

```
window.dataLayer = window.dataLayer || [];
dataLayer.push({ ecommerce: null });
dataLayer.push({
  event: 'view_item',
  ecommerce: {
    currency: 'USD',
    value: 24.50,
    items: [{ item_id: 'SKU-1', item_name: 'Blue mug', price: 24.50, quantity: 1 }]
  }
});
```

**An order:**

```
dataLayer.push({ ecommerce: null });
dataLayer.push({
  event: 'purchase',
  ecommerce: {
    transaction_id: '1042',
    value: 49.00,
    currency: 'USD',
    tax: 4.00,
    shipping: 0,
    items: [{ item_id: 'SKU-1', item_name: 'Blue mug', price: 24.50, quantity: 2 }]
  }
});
```

`add_to_cart`, `begin_checkout` and `add_payment_info` look like the first one, with the products from the cart.

### Why is there a line with null?

Tag Manager remembers earlier values. Without this line, details from the last event can slip into the next one. Imagine a purchase that still carries a coupon from another product. One short line prevents that.

## How do you read it in Tag Manager?

**For GA4:** open your GA4 event tag, then **More settings**, then **Ecommerce**, and tick **Send ecommerce data**. Choose the data layer as the source. Done.

**For other tags:** create a **Data Layer Variable** for each value:

| Variable name in GTM | Data layer name |
|---|---|
| Order ID | `ecommerce.transaction_id` |
| Order value | `ecommerce.value` |
| Currency | `ecommerce.currency` |
| Items | `ecommerce.items` |

Then create a **Custom Event** trigger with the name `purchase`. It must match exactly.

Google explains the idea in this video:

@[youtube](qFnohYiJ09U "Using the data layer for effective tracking and tag management (Google Analytics)" 2024-09-27)

## How do you check your store's data layer?

1. Open your store and go to a product.
2. Press F12 and open **Console**.
3. Type `dataLayer` and press Enter.
4. Open the list and look for `view_item`.
5. Place a test order and look for `purchase`.

Or use Tag Manager's preview and open the **Data Layer** tab for each event. It's easier to read.

## What are the usual mistakes?

| Mistake | Result | Fix |
|---|---|---|
| Price as text: `"$24.50"` | Revenue is wrong or empty | `24.50` |
| Comma as decimal: `"24,50"` | The same | Use a point |
| No currency | GA4 can't calculate revenue | Add `currency: 'USD'` |
| Page view fires before the push | Values are undefined | Fire on the event, not on page view |
| A new `dataLayer = [...]` in the middle of the page | Earlier events are deleted | Always use `dataLayer.push` |
| Purchase again on reload | Double sales | Push it once per order |
| Personal data for everyone to read | Privacy risk | Add it only where it's needed, after consent |

The fifth one is nasty. One old snippet in your theme can wipe out everything that came before it.

## Do you need a developer?

| Your store | What to do |
|---|---|
| **WooCommerce** | Use a plugin that adds the GA4 data layer. No code |
| **Shopify** | Use an app. The checkout doesn't load your theme's code |
| **Custom store** | Give your developer this article and Google's guide |
| **Landing page builder** | Often only basic events. Test before you spend on ads |

Never run two data layer plugins together. Each pushes its own `purchase`.

> **Recommended article:** [Meta Pixel vs Conversions API](/blog/meta-pixel-vs-conversions-api)

## How do you set this up with Tagioo?

On WooCommerce, the free [Tagioo plugin](/woocommerce) adds Tag Manager to your store and pushes the GA4 ecommerce events with products, value and currency. The web container file from Tagioo already has the variables and triggers that read them.

On [Shopify](/shopify), the Tagioo app sends the events itself, so you don't need a data layer.

Have a custom store? Use the examples above with the GA4 names, and Tagioo's templates will understand them. Test it on the [Free plan](/pricing).

## Sources and further reading

- [Google Analytics: Measure ecommerce](https://developers.google.com/analytics/devguides/collection/ga4/ecommerce): official examples
- [Google Tag Manager: The data layer](https://developers.google.com/tag-platform/tag-manager/datalayer): how it works and what to avoid

## Related questions

### Is the data layer visible to visitors?

Yes. Anyone can open the console and read it. Don't put profit margins, internal notes or other people's details in it.

### Can I use my own event names?

You can, but then every tag needs extra setup. With GA4's names, GA4 fills its ecommerce reports by itself.

### Do I need a data layer for server-side tracking?

You need a reliable source of data. For browser events, that's usually the data layer. Backend orders can go to the server directly.

### What's the difference between ecommerce and eventModel?

`ecommerce` is the object that you push with a data layer. `eventModel` appears when the `gtag()` command is used. Look at which one your store has before you build variables.

### How many products can I send?

Google allows up to 200 items in one event.
