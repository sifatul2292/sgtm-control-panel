---
title: "GA4 Ecommerce Events: Full List With Priorities"
description: "All GA4 ecommerce events in one table: when each one fires, what it must contain, and which five to set up first. Includes a simple funnel you can build today."
category: Google
art: steps | 1 = view_item | 2 = add_to_cart | 3 = purchase
keyword: ga4 ecommerce events
published: 2027-03-03
updated: 2027-03-03
summary: "Google lists 14 ecommerce events. You can start with five. Here's which ones matter and what they tell you."
related: gtm-ecommerce-data-layer, meta-standard-events, ga4-not-tracking-purchases
featured: false
---
# GA4 Ecommerce Events: Full List With Priorities

100 people looked at your best product. 3 bought it.

What happened to the other 97? Did they not like the price? Did they add it to the cart and get lost? Did the shipping cost scare them away?

GA4 can tell you, but only if your store reports each step.

**What are GA4 ecommerce events?** GA4 ecommerce events are actions with fixed names that describe a shopping trip, such as `view_item`, `add_to_cart` and `purchase`. Each one carries product details, a value and a currency. GA4 uses them to fill its ecommerce reports. GA4 doesn't collect them by itself, so your store, a plugin or Tag Manager has to send them.

> **Key takeaways**
> - Start with **five**: view_item, add_to_cart, begin_checkout, add_payment_info, purchase.
> - Every event needs an **items** list.
> - If you send a **value**, you must also send a **currency**.
> - Names must be **exact**. GA4 won't recognize `AddToCart`.
> - Use the events to build a **funnel** and find your weakest step.

In this guide, you'll see all events, their priority and how to use them. We'll also answer *"Are GA4 ecommerce events automatic?"*

So, why the wait? Let's begin.

## What are all the GA4 ecommerce events?

| Event | When it fires | Priority |
|---|---|---|
| `view_item` | Someone opens a product | **Start here** |
| `add_to_cart` | A product goes into the cart | **Start here** |
| `begin_checkout` | The checkout opens | **Start here** |
| `add_payment_info` | Payment details are sent | **Start here** |
| `purchase` | The order is placed | **Start here** |
| `view_cart` | The cart page or drawer opens | Next |
| `add_shipping_info` | A shipping method is sent | Next |
| `remove_from_cart` | A product leaves the cart | Next |
| `refund` | You return money | Next |
| `view_item_list` | A category or search result is shown | Later |
| `select_item` | A product in a list is clicked | Later |
| `add_to_wishlist` | A product is saved | Later |
| `view_promotion` | A banner is shown | Later |
| `select_promotion` | A banner is clicked | Later |

You'll find every field in [Google's event reference](https://developers.google.com/analytics/devguides/collection/ga4/reference/events).

## What must each event contain?

![The parts of a GA4 ecommerce event: the event name, value and currency for the whole event, and an items list with item ID, name, price and quantity. Purchase also needs a transaction ID.](/assets/blog/ga4-ecommerce-events-parts.svg "Every ecommerce event has the same shape. Only purchase needs one more thing: the order ID.")

| Part | Example | Notes |
|---|---|---|
| `currency` | `USD` | Needed when you send a value |
| `value` | `49.00` | Sum of price × quantity |
| `items` | List of products | Up to 200 |
| `item_id` or `item_name` | `SKU-1` | At least one of them. Better both |
| `price`, `quantity` | `24.50`, `2` | Numbers only |
| `transaction_id` | `1042` | For purchase and refund |

Useful extras for each product: `item_category`, `item_brand`, `item_variant`, `coupon` and `discount`. They let you ask better questions later.

## Which GA4 reports use them?

- **Monetization, Ecommerce purchases:** views, carts and sales for each product.
- **Monetization, Purchase journey:** how many people make it from visit to purchase.
- **Monetization, Checkout journey:** where people leave the checkout.
- **Explore, Funnel exploration:** your own version, with your own steps.

Google renames and moves reports from time to time. If one is missing, look in the **Library**.

## How do you find your weakest step?

Build a funnel. It takes five minutes:

1. Open **Explore**, then **Funnel exploration**.
2. Add these steps: `view_item`, `add_to_cart`, `begin_checkout`, `add_payment_info`, `purchase`.
3. Choose the last 28 days.
4. Break it down by **Device category**.

Here's a made-up example:

| Step | People | Continue |
|---|---|---|
| View a product | 10,000 | |
| Add to cart | 800 | 8% |
| Begin checkout | 480 | 60% |
| Add payment | 300 | 63% |
| Purchase | 240 | 80% |

What do you do with this? Look at each step and ask **why**:

- **Few add to cart?** Look at price, photos, sizes and stock.
- **Many leave between cart and checkout?** Maybe the shipping cost appears there for the first time.
- **Many leave at payment?** Test each payment method yourself, on a phone.

Is one step at **zero**, or higher than the step before? Then it isn't your shoppers. It's your tracking.

## Are GA4 ecommerce events automatic?

No. GA4 collects page views, scrolls and outgoing clicks by itself. It doesn't know what a cart is.

| Your store | How to get them |
|---|---|
| **WooCommerce** | A plugin with GA4 ecommerce support |
| **Shopify** | An app, such as Google's own or a tracking app |
| **Custom store** | Code or a data layer with Tag Manager |

> **Recommended article:** [GTM ecommerce data layer: examples to copy](/blog/gtm-ecommerce-data-layer)

## How do you test them?

1. Connect your store with **Tag Assistant**.
2. View a product, add it, check out and place a test order.
3. In GA4, open **Admin**, then **DebugView**.
4. Click each event and open **Items**.
5. Check that each event appears **once**.

> **Recommended article:** [GA4 DebugView not working](/blog/ga4-debugview-not-working)

## What are the usual mistakes?

- **Your own names.** `product_view` won't show up in ecommerce reports. Use `view_item`.
- **Value without currency.** GA4 can't calculate revenue.
- **Purchase without an ID.** Google removes repeats by transaction ID. Empty IDs all look like the same order.
- **Shipping in one event, but not in another.** Decide once what `value` includes.
- **Two sources.** A plugin and Tag Manager both send `add_to_cart`. Your cart rate looks wonderful, and it isn't true.

## How do you set this up with Tagioo?

Tagioo's setup covers the main shopping path from product view to purchase, and sends the same events to GA4, Meta, TikTok and Google Ads in each platform's own format.

- **WooCommerce:** the [free plugin](/woocommerce) sends the events with product details.
- **Shopify:** the [app](/shopify) does it, including the checkout steps.

You then see the events in **Event Logs**. Try it on the [Free plan](/pricing).

## Sources and further reading

- [Google Analytics: Recommended events](https://developers.google.com/analytics/devguides/collection/ga4/reference/events): every event and field
- [Google Analytics: Measure ecommerce](https://developers.google.com/analytics/devguides/collection/ga4/ecommerce): code examples

## Related questions

### What's the difference between view_item and view_item_list?

`view_item` is one product page. `view_item_list` is a page that shows many products, such as a category or search results.

### Do GA4 ecommerce events work for Meta?

Meta uses other names. `add_to_cart` becomes `AddToCart`, and `begin_checkout` becomes `InitiateCheckout`. A server container can translate them.

### Is purchase a key event?

Yes, GA4 treats it as one by default.

### Can I add my own details to these events?

Yes, for example a size or a subscription type. Create a custom dimension in GA4 so you can see it in reports.

### Should value include tax and shipping?

Google describes value as the sum of price times quantity for the items, and has separate fields for tax and shipping. Whatever you choose, do the same everywhere.
