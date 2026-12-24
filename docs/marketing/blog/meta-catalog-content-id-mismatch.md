---
title: "Meta Catalog Match Rate Low? Fix the Content ID Mismatch"
description: "Meta catalog match rate low or at 0%? Your events and your catalog use different product IDs. Learn to compare them, choose the right ID and fix it."
category: Meta
art: marks | - Event 7891 = Product ID | - Catalog 4455 = Variant ID | + Same ID = Match
keyword: meta catalog match rate
published: 2027-02-18
updated: 2027-02-18
summary: "Your store calls the shoe 7891. Your catalog calls it 4455. Meta has never heard of either."
related: meta-standard-events, meta-capi-parameters, shopify-facebook-data-sharing
featured: false
---
# Meta Catalog Match Rate Low? Fix the Content ID Mismatch

You start a campaign that shows people the shoes they looked at. A classic. It always works.

Except that Meta says: "0% of your events match your catalog."

The shoes are there. The visitors are there. But your store and your catalog use different names for the same shoe, like two relatives who don't speak to each other.

**Why is my Meta catalog match rate low?** A low Meta catalog match rate means that the product IDs in your events don't exist in your catalog in the same form. Usually the event sends a product ID while the catalog lists variant IDs, or one side adds a prefix. Compare `content_ids` from one event with the ID of the same product in Commerce Manager. They must be identical.

> **Key takeaways**
> - Compare **one product** on both sides. That's the whole diagnosis.
> - On Shopify, the usual mix-up is **product ID** against **variant ID**.
> - `content_type` must fit: `product` for single items, `product_group` for groups.
> - Meta says **not** to use `product_group` for AddToCart and Purchase.
> - Fix **one side**, and leave the other alone.

In this guide, you'll find the difference and choose the right side to change. We'll also answer *"Which ID does Shopify use?"*

So, why the wait? Let's begin.

## What does the Meta catalog match rate measure?

Your catalog is a list of products. Each has an ID. Your Pixel or server sends events, and each event says which product it was about.

Meta compares the two. If they match, it can show the right product to the right person. If they don't, catalog ads can't work properly.

![The same shoe with two IDs. The store sends 7891, the product ID. The catalog lists 4455, the ID of size 42. Meta finds no match. When both use 4455, Meta can show the shoe again.](/assets/blog/meta-catalog-content-id-mismatch-ids.svg "Meta doesn't compare names or pictures. Only the ID counts.")

## How do you find the mismatch?

### Step 1: Look at the event

1. Open **Test events** in Events Manager.
2. Open one product in your store.
3. Click the **ViewContent** event.
4. Write down `content_ids`, or the `id` in `contents`, and `content_type`.

### Step 2: Look at the catalog

1. Open **Commerce Manager** and choose your catalog.
2. Under **Items**, search for the same product.
3. Write down the **Content ID**, and the **group ID** if there is one.

### Step 3: Compare

| Event | Catalog | Problem |
|---|---|---|
| `7891` | `4455` | Product ID against variant ID |
| `4455` | `shopify_US_7891_4455` | One side has a prefix |
| `SKU-BLUE-42` | `4455` | SKU against number |
| `gid://shopify/ProductVariant/4455` | `4455` | Long form against short form |
| `4455` | `4455` | The IDs are fine. Look at the catalog connection |

If the last row is yours, check that your Pixel is **connected** to this catalog in Commerce Manager, under **Events**.

## Product ID or variant ID: which one is right?

A shoe in five sizes is **one product** with **five variants**. In a catalog, each size normally has its own ID, and all five share a group ID.

[Meta's documentation](https://developers.facebook.com/docs/marketing-api/audiences/guides/dynamic-product-audiences/) gives you the rule:

| You send | `content_type` | Use it for |
|---|---|---|
| The ID of the **variant** (size 42) | `product` | AddToCart, Purchase, ViewContent |
| The ID of the **group** (the shoe) | `product_group` | ViewContent, when no size is chosen yet |

Meta also says not to use `product_group` with AddToCart or Purchase. That makes sense. Nobody buys "a shoe in all sizes".

So the safest choice is the **variant ID** everywhere, with `content_type: 'product'`.

If you leave out `content_type`, Meta tries to match the ID with any item that has it. That can work, but don't build your ads on luck.

## Which ID does Shopify use?

The catalog that [Shopify's Facebook & Instagram app](/blog/shopify-facebook-data-sharing) creates usually has the **variant ID** as its content ID, and the product ID as the group.

Other tools differ. Feed apps let you choose, and many Google feeds use the long form `shopify_US_7891_4455`.

So don't believe a list on the internet, including this one. Look at **your** catalog.

## How do you fix it?

Change one side. Which one?

**Change the events** if your catalog is clean and other campaigns already use it. In your pixel, Tag Manager or server container, choose the variant ID or add the missing prefix.

**Change the catalog** if you use a feed app anyway and can pick the ID format there. Careful: new IDs mean new items. The history of the old items is lost, and running catalog ads need time to recover.

In most cases, changing the events is the smaller operation.

### Example: add a prefix in Tag Manager

If your catalog says `shopify_US_7891_4455`, and your data layer has both numbers, a small variable can build the ID:

```js
function() {
  var item = ({{DL - items}} || [])[0];
  if (!item) return undefined;
  return 'shopify_US_' + item.product_id + '_' + item.variant_id;
}
```

This handles one product. For carts with several products, you need the whole list.

## How do you test it?

1. View one product and look at the ID in Test events.
2. Search for exactly this ID in Commerce Manager. One result? Good.
3. Repeat with a product that has **several variants**, and with one that has none.
4. Add two products to the cart and place an order. Both IDs must be there.
5. Check the match rate again after some days. It's an average over time, so it climbs slowly.

> **Recommended article:** [Meta standard events and their parameters](/blog/meta-standard-events)

## The rate isn't 100%. Is that bad?

Not always. These leave a gap in healthy stores:

- Products that you **don't list** in the catalog, such as gift cards
- **Sold out** or deleted products that people still open
- Pages in **another market** with other IDs
- A Pixel that is also used on a **second shop**

If the rate is high for the products that you advertise, you're fine.

## How do you set this up with Tagioo?

Please read this part if you run catalog ads on Shopify.

Today, Tagioo's Shopify app sends the **product ID**, together with `content_type: product`. If your catalog lists **variant IDs**, the two won't match without a change.

You can check it in two minutes: open a product view in **Event Logs**, and compare the item ID with your catalog.

If they differ, you have two options:

- Keep catalog events on Shopify's own Facebook & Instagram app, and let Tagioo handle the other platforms.
- Write to hello@tagioo.com before you switch your catalog campaigns, and we'll look at your setup.

On [WooCommerce](/woocommerce), compare in the same way. Your feed plugin decides whether the catalog uses the product number, the variation number or the SKU.

> **Recommended article:** [Meta CAPI parameters: what to send](/blog/meta-capi-parameters)

## Sources and further reading

- [Meta for Developers: Dynamic product audiences](https://developers.facebook.com/docs/marketing-api/audiences/guides/dynamic-product-audiences/): product against product group
- [Meta for Developers: Pixel for catalog ads](https://developers.facebook.com/docs/meta-pixel/get-started/advantage-catalog-ads): required fields and matching IDs
- [Meta for Developers: Catalog reference](https://developers.facebook.com/docs/marketing-api/catalog/reference/): ID and item group ID

## Related questions

### What is a good catalog match rate?

The closer to 100% for the products you advertise, the better. A sudden drop matters more than the exact number.

### Why is my match rate 0% although events arrive?

The IDs have a different format. Compare one event with one catalog item.

### Can I use SKUs as content IDs?

Yes, if your catalog uses the same SKUs and each SKU exists only once.

### Does the match rate affect normal purchase campaigns?

Mostly catalog ads. Normal campaigns can still use your Purchase events.

### Do I need content IDs if I don't use catalog ads?

They aren't required then. They're still useful if you want to start later.

### Do Google and Meta need the same ID?

No. Each compares with its own feed. It's simpler, though, if both feeds use the same format.
