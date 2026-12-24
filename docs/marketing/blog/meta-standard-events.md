---
title: "Meta Standard Events for Ecommerce: Which to Send"
description: "Meta standard events for online stores: which ones you need, what each one must carry, how they match GA4 names, and mistakes that break catalog ads."
category: Meta
art: steps | 1 = ViewContent | 2 = AddToCart | 3 = Purchase
keyword: meta standard events
published: 2027-02-24
updated: 2027-02-24
summary: "Meta has a long list of standard events. Your store needs about six. Here's what to send with each one, ready to compare with your setup."
related: meta-capi-parameters, meta-pixel-vs-conversions-api, meta-conversions-api
featured: false
---
# Meta Standard Events for Ecommerce: Which to Send

Meta lists more than a dozen standard events. `CustomizeProduct`. `FindLocation`. `Donate`.

Do you need all of them? Will your ads suffer if you skip a few?

No, and no. A normal store needs about six. The hard part isn't the name. It's what you send along with it.

**What are Meta standard events?** Meta standard events are actions with fixed names that Meta understands, such as `ViewContent`, `AddToCart` and `Purchase`. You can use them for reporting, audiences and campaign optimization without extra setup. For an online store, `Purchase` matters most, and it must include a value and a currency. Names are case sensitive.

> **Key takeaways**
> - A store needs about **six events**. Start with Purchase and work backwards.
> - **Purchase must have `value` and `currency`.**
> - For catalog ads, send **product IDs that match your catalog**.
> - Spelling counts: `Purchase` works, `purchase` is a different event.
> - Send the **same event name and ID** from the Pixel and the server.

In this guide, you'll get the list, the details for each event, and a quick test. We'll also answer *"What's the difference between standard and custom events?"*

So, why the wait? Let's begin.

## Which Meta standard events does a store need?

![The shopping path in order: PageView on every page, ViewContent on a product page, AddToCart, InitiateCheckout, AddPaymentInfo and Purchase. Purchase is highlighted because it must include value and currency.](/assets/blog/meta-standard-events-path.svg "Six events cover the path from first visit to paid order.")

| Event | When it fires | What to send |
|---|---|---|
| **PageView** | Every page | Nothing extra |
| **ViewContent** | Product page | Product ID, price, currency |
| **AddToCart** | Item goes into the cart | Product ID, value, currency |
| **InitiateCheckout** | Checkout opens | Products, number of items, value |
| **AddPaymentInfo** | Payment details are chosen | Products, value |
| **Purchase** | Order is placed | Products, **value**, **currency**, order ID |

Useful extras: `Search`, `AddToWishlist` and `CompleteRegistration`. Add them if you'll really use them for an audience.

The full list is in [Meta's Pixel reference](https://developers.facebook.com/documentation/meta-pixel/reference).

## What must each event contain?

Meta requires `value` and `currency` for **Purchase**. For catalog ads, it also needs `contents` or `content_ids` with ViewContent and Purchase, and `contents` with AddToCart.

Here's a complete one:

```
fbq('track', 'Purchase', {
  value: 49.00,
  currency: 'USD',
  content_type: 'product',
  contents: [
    { id: 'SKU-1', quantity: 2 }
  ]
}, { eventID: '1042' });
```

Three details people get wrong:

- **The value is a number.** `49.00`, not `"$49.00"`.
- **The ID must be the catalog's ID.** If your catalog says `shopify_US_123_456` and your event says `123`, Meta can't connect them.
- **`content_type` must fit.** Use `product` when you send a variant's ID, and `product_group` when you send the parent's ID.

## How do Meta events match GA4 events?

If you use Tag Manager, your store probably sends GA4 names. This is how they translate:

| GA4 event | Meta event |
|---|---|
| `page_view` | `PageView` |
| `view_item` | `ViewContent` |
| `add_to_cart` | `AddToCart` |
| `begin_checkout` | `InitiateCheckout` |
| `add_payment_info` | `AddPaymentInfo` |
| `purchase` | `Purchase` |
| `generate_lead` | `Lead` |
| `sign_up` | `CompleteRegistration` |

In a server container, Meta's own tag translates the common names for you.

> **Recommended article:** [Meta CAPI with Google Tag Manager](/blog/meta-capi-google-tag-manager)

## What's the difference between standard and custom events?

| | Standard event | Custom event |
|---|---|---|
| **Name** | Fixed by Meta | You choose it |
| **Example** | `Purchase` | `OrderDelivered` |
| **Meta knows what it means** | Yes | No |
| **Optimize a campaign for it** | Yes | Through a custom conversion |
| **Use it for** | The normal shopping path | Something special to your store |

Always choose a standard event if one fits. Don't invent `OrderComplete` when `Purchase` exists.

## Which event should your campaign optimize for?

Choose **Purchase** if you want sales. It sounds obvious, but many people pick AddToCart because it's cheaper.

You get what you ask for. Ask for add to carts, and Meta finds people who love filling carts.

If your store is new and has only a few sales, you can start one step earlier, with InitiateCheckout. Move to Purchase when sales become regular.

## How do you check your events?

1. Open **Events Manager** and choose your dataset.
2. Open **Test events** and enter your store's address.
3. View a product, add it to the cart, start the checkout and place a test order.
4. Click each event and look at the details.

![Meta Test events screen listing server events received from a test store, with event names, processing status and time.](/assets/blog/screens/meta-test-events-server.webp "Each step should appear once per source, with the right name.")

| What you see | Problem | Fix |
|---|---|---|
| **An event appears twice from the browser** | Two Pixels or two plugins | Remove one |
| **Browser and server have different IDs** | They'll count as two | Send one shared event ID |
| **Purchase without a value** | The tag fires before the data is ready | Fire it after the order details load |
| **AddToCart on every page** | The trigger is too broad | Tie it to the button |

> **Recommended article:** [Meta CAPI parameters explained](/blog/meta-capi-parameters)

## How do you set this up with Tagioo?

Tagioo sends PageView, ViewContent, AddToCart, InitiateCheckout, AddPaymentInfo and Purchase for you, with products, value and currency. The Pixel and the server use the same event ID.

Install the [WooCommerce plugin](/woocommerce) or the [Shopify app](/shopify), then remove your old Meta plugin so nothing counts twice. Place one test order, and look at it in **Purchase Inspector**.

You can do all of this on the [Free plan](/pricing).

## Sources and further reading

- [Meta: Pixel reference](https://developers.facebook.com/documentation/meta-pixel/reference): every standard event and its fields
- [Meta: Conversion tracking](https://developers.facebook.com/documentation/meta-pixel/implementation/conversion-tracking): standard events, custom events and custom conversions
- [Meta: Handling duplicate events](https://developers.facebook.com/documentation/ads-commerce/conversions-api/deduplicate-pixel-and-server-events): the shared event ID

## Related questions

### Are Meta standard events case sensitive?

Yes. `Purchase` is a standard event. `purchase` becomes a custom event, and your sales campaign won't see it.

### What's the difference between Purchase and Subscribe?

Use Purchase for a paid order. Use Subscribe when someone starts a paid subscription. If you send both for one order, don't add them together in your reports.

### Do I need ViewContent for retargeting?

Yes, if you want to show people the products they looked at. It needs a product ID that matches your catalog.

### Can I send standard events with the Conversions API?

Yes. Use the same names as the Pixel. The event name and the event ID must match so that Meta counts each action once.

### Is Lead only for service businesses?

No. A store can use it for a quote request or a wholesale form. Don't use it for add to cart or newsletter popups if you also run real lead campaigns.
