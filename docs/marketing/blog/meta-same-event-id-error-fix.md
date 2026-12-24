---
title: "Same Event ID Received for Many Event Instances: What Meta Means and How to Fix It"
seoTitle: "Same Event ID Received for Many Events: Meta Fix"
description: "Meta warns about the same event ID received for many event instances? See what it means, which mistakes cause it and how to give each event its own ID."
category: Meta
art: pair | One ID = 50 events | New ID each time = 1 event | Unique per action
keyword: same event id received for many event instances
published: 2027-01-12
updated: 2027-01-12
summary: "An event ID is like a ticket number. Yours has been copied fifty times."
related: meta-capi-deduplication-checklist, meta-pixel-helper-errors, event-match-quality
featured: false
---
# Same Event ID Received for Many Event Instances: What Meta Means and How to Fix It

You open Events Manager. There's a yellow triangle, and a sentence that sounds like a riddle:

*Same event ID received for many event instances.*

What's an instance? Which ID? And is it eating your purchases?

Let's translate it, and then fix it.

**What does "same event ID received for many event instances" mean?** "Same event ID received for many event instances" means that Meta got one event ID for many different actions. Each action, such as one add to cart, needs its own ID. Meta uses the ID to find copies, so it can treat your real events as duplicates and count only one of them. The fix is to create a new ID for each action and share it only between its browser and server copy.

> **Key takeaways**
> - One action, **one ID**. Its browser copy and server copy share it. Nobody else.
> - The usual reason is an ID that's **fixed**: typed in, stored in a cookie, or saved in a cached page.
> - Real events can be **thrown away** as duplicates. So don't ignore it.
> - For purchases, use the **order number**. It's unique by nature.
> - The warning can stay for some days **after** the fix.

In this guide, you'll find the wrong ID in ten minutes. We'll also answer *"Is it bad if it's only AddToCart?"*

So, why the wait? Let's begin.

## What is an event ID for?

Think of a ticket at the cloakroom. You get number 42, and your coat gets number 42. With both parts, nobody hands out the coat twice.

Meta works in the same way. Your website sends an event from the browser, and your server sends a copy. Both carry the same ID. Meta sees the pair and counts **one**.

Now imagine that all guests get number 42. That's your warning.

![Three add-to-cart clicks, three ways to number them The ID must be shared inside a pair, and only there. Right: browser and server share it: Click 1 atc-81f3, Click 2 atc-c20a, Click 3 atc-9e57. Wrong: one ID for everything: Click 1 addtocart, Click 2 addtocart, Click 3 addtocart. Wrong: a new ID for each copy: Click 1 Browser a1, server b1, Click 2 Browser a2, server b2, Click 3 Browser a3, server b3.](/assets/blog/meta-same-event-id-error-fix-ids.svg "Row two causes this warning. Row three causes double counting.")

Row three is a different problem. Then Meta can't find the pairs and counts too much. We cover it in the [deduplication checklist](/blog/meta-capi-deduplication-checklist).

## Is this warning dangerous?

It can be. Meta's rule says that events with the same name and the same ID, received within 48 hours, are treated as copies. The first one counts, and the rest can be dropped.

So what you lose depends on the event:

| Event | What can happen |
|---|---|
| **Purchase** | Real sales can disappear. Fix it today |
| **InitiateCheckout, AddToCart** | Your funnel looks too small, and audiences miss people |
| **ViewContent, PageView** | Less harmful, but still wrong |

Meta's message normally names the event. Write it down, because you need it for the next step.

## Same event ID received for many event instances: the usual reasons

We found no official list from Meta. These are the mistakes that create exactly this picture:

**1. A fixed value in Google Tag Manager.** Someone typed `purchase` or `event1` into the event ID field, maybe for a test.

**2. A variable that never changes.** The ID is created once and then stored in a cookie or in the browser. Each event of this visitor gets the same number.

**3. A cached page.** Your shop's server writes the ID into the page. Then a cache stores the page and shows it to 500 visitors, with the same ID.

**4. The product ID as event ID.** It looks clever. But 30 people who add product 1187 to their cart all send the ID `1187`.

**5. The user's ID as event ID.** One person who views ten products sends the same ID ten times.

**6. A plugin with a bug.** Users of WooCommerce plugins have [reported this warning](https://wordpress.org/support/topic/same-event-id-received-for-many-event-instances-4/) for AddToCart. An update may solve it.

## How do you find the wrong ID?

![Find the reason in ten minutes Open your shop with Test events in Events Manager next to it. 1. Add two different products to the cart. Same event ID? If yes: Fixed value or stored ID, Look at reasons 1, 2 and 5. 2. Do it again in a private window. Same ID as before? If yes: Cached page or product ID, Look at reasons 3 and 4. 3. Is the ID fine in the browser, but not from the server? If yes: Server tag or plugin, It creates its own fixed value. 4. Is everything unique now? If yes: Already solved, Wait some days and look again.](/assets/blog/meta-same-event-id-error-fix-find.svg "Two products and two windows. That's the whole test.")

Step by step:

1. In Events Manager, open your dataset and go to **Test events**.
2. Enter your website's address and open it from there.
3. Add **two different products** to the cart.
4. Click on each event and compare the **event ID**.
5. Repeat this in a private window.

Then you know if the ID changes per click, per visitor, or never.

## How do you fix it?

### In Google Tag Manager

Create the ID once per event, and use the same variable in the browser tag and in the data that goes to your server.

The cleanest way is to do it where the event is born, in the data layer:

```js
window.dataLayer.push({
  event: 'add_to_cart',
  event_id: 'atc-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9)
  // plus your product data
});
```

Then read `event_id` as a data layer variable, and put it in both tags. Don't create the ID in a variable of its own, because Tag Manager may calculate it again for each tag. Then the copies don't match.

### For purchases

Use the order number. It's unique, and your server knows it as well. If a retry sends the same order again, the same ID is exactly right.

### In WooCommerce with a cache

Don't let PHP write a random ID into a cached page. Create it in the browser, or exclude the page from the cache. The cart, checkout and thank-you page shouldn't be cached anyway.

> **Recommended article:** [WooCommerce caching and tracking problems](/blog/woocommerce-caching-tracking-problems)

### With a plugin or app

1. Update it.
2. Check if a second plugin sends the same event.
3. Still there? Send the maker your two screenshots from the test above. That's all they need.

## How do you know it's fixed?

Repeat the test with two products. The IDs are different? Then you're done with the work.

The warning itself may stay for some days, because Meta looks at a period of time and not at the last minute. Don't change anything else while you wait. If it's still there after a week or so, check the event name in the message again. It may be another event.

Then look at your numbers. If AddToCart goes **up** after the fix, that's no miracle. Those events existed before. Meta just threw them away.

## How do you set this up with Tagioo?

Tagioo's ready-made containers take care of the IDs:

- **Purchase:** the order ID, for the browser copy and the server copy.
- **Other events:** the event gets its own ID, and both copies share it.

You can check it. Open **Event Logs**, click on two add-to-cart events and compare. If you still see the warning, look for a second sender, such as an old pixel in your theme or another plugin. That's the most common reason after a move.

There's a [Shopify app](https://apps.shopify.com/tagioo-tracking), a [WooCommerce plugin](https://wordpress.org/plugins/tagioo-for-woocommerce/) and a [free plan](/pricing). If you'd rather compare first, read [Tagioo vs Stape vs Elevar](/blog/tagioo-vs-stape-vs-elevar).

## Sources and further reading

- [Meta: Deduplicate Pixel and server events](https://developers.facebook.com/docs/marketing-api/conversions-api/deduplicate-pixel-and-server-events/): how the ID is used
- [Meta: Server event parameters](https://developers.facebook.com/docs/marketing-api/conversions-api/parameters/server-event): what the event_id field is
- [WordPress.org: a report of this warning](https://wordpress.org/support/topic/same-event-id-received-for-many-event-instances-4/): the full message for AddToCart

## Related questions

### Is it bad if only AddToCart is affected?

It's less urgent than purchases. But your audiences and your funnel get smaller than they are, so fix it.

### Can Purchase and AddToCart have the same event ID?

Meta looks at the name and the ID together, so it wouldn't mix them up. It's still cleaner to use different IDs.

### Should the browser and the server have the same ID?

Yes, for the same action. That's the purpose of the ID.

### Can I leave the event ID empty?

If you only send events from one side, yes. If you use the Pixel and the Conversions API together, you need it.

### Does the ID have to be a number?

No. It's a text. An order number or a random text both work.

### Do I lose old data when I change the IDs?

No. The new IDs only apply to new events.
