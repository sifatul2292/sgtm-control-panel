---
title: "Meta CAPI Parameters: fbp, fbc, external_id and More"
seoTitle: "Meta CAPI Parameters: fbp, fbc, external_id (2026)"
description: "Meta CAPI parameters for online stores: what to hash, what to leave alone, how to build fbc from fbclid, and a full example purchase to compare with yours."
category: Meta
art: marks | + em, ph = hash them | + fbp, fbc = leave as they are | - Phone without country code = no match
keyword: meta capi parameters
published: 2027-02-08
updated: 2027-02-08
summary: "Which fields are required, which ones to hash, and how to build the click ID. With a full example purchase you can compare against yours."
related: event-match-quality, meta-conversions-api, meta-capi-deduplication-checklist
featured: false
---
# Meta CAPI Parameters: fbp, fbc, external_id and More

You open your purchase event and see a wall of short codes. `em`. `ph`. `fbp`. `fbc`. `external_id`.

Which ones do you need? Which ones do you hash? And what happens if you get one wrong?

Good questions, because Meta often won't shout at you. A badly formatted phone number doesn't cause an error. It just never matches.

**What are Meta CAPI parameters?** Meta CAPI parameters are the fields you send with each server event. They fall into three groups: event details such as name and time, customer details such as email and click ID, and order details such as value and currency. Personal details must be cleaned and hashed. Technical IDs must stay exactly as they are.

> **Key takeaways**
> - Every website event needs a **name, time, source, page address and browser user agent**.
> - **Hash** email, phone, name and address. **Never hash** `fbp`, `fbc`, IP address or user agent.
> - `fbc` comes from **`fbclid` in the ad link**. Don't change its capital letters.
> - `event_time` is in **seconds**. The time inside `fbc` is in **milliseconds**.
> - One event older than 7 days makes Meta **reject the whole request**.

In this guide, you'll get the full list, the right format for each, and an example to compare with yours. We'll also answer *"What is the difference between fbp and fbc?"*

So, why the wait? Let's begin.

## Which Meta CAPI parameters are required?

| Parameter | Required? | What to send |
|---|---|---|
| `event_name` | Yes | `Purchase`, `AddToCart`, and so on |
| `event_time` | Yes | When it happened, as Unix time in **seconds** |
| `action_source` | Yes | `website` for your online store |
| `event_source_url` | Yes, for website events | The page address |
| `user_data` | Yes | At least one customer detail |
| `client_user_agent` | Yes, for website events | The shopper's browser, inside `user_data` |
| `event_id` | Recommended | Your order number for purchases |
| `value`, `currency` | Send both for purchases | `49.00` and `USD` |

This follows Meta's [server event reference](https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/server-event).

`event_id` is marked optional. If you also run the Pixel, treat it as required. It's how Meta knows that two copies are one sale.

## Which customer details do you hash?

![Two groups of parameters. Clean and hash: email, phone, first name, last name, city, state, zip and country. Send as they are: fbp, fbc, client IP address and client user agent. Hashing is recommended for external ID.](/assets/blog/meta-capi-parameters-hash.svg "If it describes a person, hash it. If it's a technical ID, leave it alone.")

Clean first, then hash with SHA-256. If you hash first, the cleaning is impossible.

| Field | Clean it like this | Customer typed | Before hashing |
|---|---|---|---|
| `em` email | Trim spaces, lowercase | ` John_Smith@gmail.com` | `john_smith@gmail.com` |
| `ph` phone | Only digits, with country code | `(650) 555-1212` | `16505551212` |
| `fn`, `ln` name | Lowercase, no punctuation | `Mary` | `mary` |
| `ct` city | Lowercase, no spaces | `New York` | `newyork` |
| `st` state | Two letters in the US | `California` | `ca` |
| `zp` zip | No spaces or dash, first 5 digits in the US | `94035-1234` | `94035` |
| `country` | Two letters, lowercase | `United States` | `us` |

Meta's [customer information page](https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/customer-information-parameters) lists the rules for every country and field.

Send the country even if you only sell in one. Meta says it matches across the whole world, so "everyone here is American" isn't something it knows.

## What is the difference between fbp and fbc?

They look alike, so people mix them up.

| | `fbp` | `fbc` |
|---|---|---|
| **Means** | This browser | This ad click |
| **Comes from** | The Pixel's `_fbp` cookie | `fbclid` in the ad link, saved in `_fbc` |
| **Everyone has it?** | Most visitors with the Pixel | Only people who clicked an ad |
| **Example** | `fb.1.1596403881668.1116446470` | `fb.1.1554763741205.AbCdEf…` |

No `fbc` on an event is normal if the shopper came from Google or typed your address. Don't invent one.

## How do you build fbc from fbclid?

If the Pixel runs, read the `_fbc` cookie. Done.

If there's no cookie but the page address contains `fbclid`, you can build the value yourself. [Meta's format](https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/fbp-and-fbc) has four parts:

```
fb.1.1554763741205.AbCdEfGhIjKlMnOp
```

1. **`fb`** never changes.
2. **`1`** describes the domain level. Use 1 when a server creates the value.
3. **`1554763741205`** is the time you first saw the click, in **milliseconds**.
4. **`AbCdEf…`** is the `fbclid`, copied exactly.

Two things break it. Someone turns the whole address into lowercase, or a redirect drops `fbclid` before your code reads it. Meta warns that the value is case sensitive.

Meta also suggests keeping the click ID for 90 days, and replacing it when a new click arrives.

## What should you use as external_id?

Any ID that stays the same for one customer: a customer number, a loyalty number or your own visitor ID.

Use the same value in the Pixel and on the server. Meta recommends hashing it. If you hash it on one side, do it on both.

Don't use the order number here. It changes with every order, so it can't connect two visits by one person.

## What does a complete Purchase event look like?

```
{
  "data": [{
    "event_name": "Purchase",
    "event_time": 1798790400,
    "action_source": "website",
    "event_source_url": "https://example.com/checkout/thank-you",
    "event_id": "1042",
    "user_data": {
      "em": ["<hashed email>"],
      "ph": ["<hashed phone>"],
      "country": ["<hashed country>"],
      "client_ip_address": "<shopper's IP>",
      "client_user_agent": "<shopper's browser>",
      "fbp": "fb.1.1596403881668.1116446470",
      "fbc": "fb.1.1554763741205.AbCdEfGhIjKlMnOp"
    },
    "custom_data": {
      "currency": "USD",
      "value": 49.00,
      "content_type": "product",
      "content_ids": ["SKU-1", "SKU-2"]
    }
  }]
}
```

The `content_ids` must match the product IDs in your catalog. If they don't, Meta can count the sale but can't connect it to the right product.

## Why does Meta reject or ignore an event?

| Problem | What happens | Fix |
|---|---|---|
| Event is older than 7 days | The **whole request** fails | Send sooner, or split old events out |
| `event_time` in milliseconds | Meta gets a time it can't use | Divide by 1,000 |
| Only broad details, such as country and gender | Meta treats it as invalid | Add email, phone or a click ID |
| Email hashed twice | Accepted, matches nobody | Hash in one place only |
| Server's IP address on every event | Accepted, poor matching | Pass on the shopper's IP |

The last two rows hurt the most, because everything looks fine.

![Server container preview with the Event Data tab open for a view_item event. It lists currency, event_id, fbp, ip_override and items, with the private values covered.](/assets/blog/screens/server-preview-event-data.webp "In a server container, the Event Data tab shows what your tag has to work with. Private values are covered.")

> **Recommended article:** [How to improve Meta Event Match Quality](/blog/event-match-quality)

## How do you set this up with Tagioo?

You don't fill in these fields by hand. Tagioo's Meta server tag:

- cleans and hashes email, phone, name and address,
- adds the country code using the order's country or your store country,
- sends `fbp`, `fbc`, IP address and user agent unhashed,
- uses the order ID as the event ID.

Then open **Event Logs** to see what arrived. Start on the [Free plan](/pricing) with the [WooCommerce plugin](/woocommerce) or [Shopify app](/shopify).

## Sources and further reading

- [Meta: Customer information parameters](https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/customer-information-parameters): formats and hashing
- [Meta: ClickID and the fbp and fbc parameters](https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/fbp-and-fbc): how to build and store the click ID
- [Meta: Server event parameters](https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/server-event): required fields

## Related questions

### Should I hash fbp and fbc?

No. Meta needs both values exactly as they are. A hashed click ID can't be linked to an ad click.

### Why is fbc missing on most of my events?

Because most visitors didn't click a Meta ad on that visit. If it's missing for visitors who did, check whether a redirect or consent tool removes `fbclid` or the cookie.

### Is external_id required?

No, but it helps. It gives Meta a steady ID for one customer, and it can also help remove duplicates when used the same way in the Pixel and on the server.

### Should event_time be the time I send the event?

No. Send the time the order happened. A backend job may run minutes or hours later, and Meta needs the real moment.

### Can I send events without an email?

Yes. Page views usually have none. Meta can still use the browser ID, click ID, IP address and user agent together.
