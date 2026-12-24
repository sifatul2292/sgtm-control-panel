---
title: "Meta CAPI with Google Tag Manager: Setup Guide (2027)"
seoTitle: "Meta CAPI with Google Tag Manager: Setup (2027)"
description: "Set up Meta CAPI with Google Tag Manager step by step: the GA4 tag, the server container, Meta's tag, one event ID for both sides, and how to test each part."
category: Meta
art: flow | Web container = GA4 event | Server container = Meta tag | Meta = one Purchase
keyword: meta capi with google tag manager
published: 2027-02-21
updated: 2027-02-21
summary: "Four parts, one event ID. Build the server route from your web container to Meta, then test where it breaks."
related: server-side-gtm-setup, meta-capi-deduplication-checklist, conversions-api-access-token
featured: false
---
# Meta CAPI with Google Tag Manager: Setup Guide (2027)

Your Meta Pixel already runs in Google Tag Manager. Now everyone tells you to add the Conversions API.

So you open GTM, search for a Conversions API tag, and get stuck.

Does it go in the container you have? Where does the access token go? And why does nobody mention a second container?

Let's sort it out, one part at a time.

**How do you set up Meta CAPI with Google Tag Manager?** You need two containers. Your web container sends a GA4 event to a server container on your own subdomain. In the server container, the GA4 client reads that event and Meta's Conversions API tag sends it to Meta. The Pixel and the server tag must share one event ID.

You can't do it safely with a web container alone. The access token would sit in the browser, where anyone can read it.

> **Key takeaways**
> - You need a **web container and a server container**. The access token lives only in the server one.
> - Your **GA4 event carries the data**. If email or value isn't in that event, Meta can't get it.
> - Send the **same event ID** from the Pixel and the server, or purchases can count twice.
> - Test from left to right: **web preview, server preview, Test events**.
> - Take the **test event code out** before you publish.

In this guide, you'll build the full route and learn what to check when an event doesn't arrive. We'll also answer *"Do I still need the Pixel?"* and *"Why does the tag say Failed?"*

So, why the wait? Let's begin.

## How does Meta CAPI with Google Tag Manager work?

![Flow diagram. The store page pushes a purchase to the data layer. The web container sends a GA4 event with an event ID to the tagging server, and the Pixel sends the same event ID from the browser. The server container's GA4 client reads the event and the Conversions API tag sends it to Meta, which counts one purchase.](/assets/blog/meta-capi-google-tag-manager-route.svg "The GA4 event is the delivery van. Whatever you don't load into it never reaches Meta's server tag.")

Many people miss this: the server tag doesn't read your website. It only reads the GA4 event that arrives.

| Part | Where it lives | Its job |
|---|---|---|
| **Data layer** | Your store | Holds order value, items and customer details |
| **GA4 event tag** | Web container | Carries the data to your server |
| **GA4 client** | Server container | Turns the request into an event |
| **Conversions API tag** | Server container | Sends the event to Meta |
| **Meta Pixel** | Web container | Sends the browser copy |

## What do you need before you start?

- **A web container** that already fires GA4 events, such as `purchase`.
- **A server container** running on your own subdomain, like `track.yourstore.com`.
- **Your Meta dataset ID**, which is the same number as your Pixel ID.
- **A Conversions API access token.** Treat it like a password.

No server container yet? Build that first with our [server-side GTM setup guide](/blog/server-side-gtm-setup), then come back.

> **Recommended article:** [How to get a Conversions API access token](/blog/conversions-api-access-token)

## How do you set up Meta CAPI in GTM step by step?

Meta has a short walkthrough of the same route:

@[youtube](SHBAtTGPHPU "Setup Meta Conversions API with Google Tag Manager (Meta for Business)" 2024-12-03)

### Step 1: Send GA4 events to your server

In the web container, open your Google tag. Add the setting `server_container_url` and use your tagging address as the value.

![Google tag settings in Google Tag Manager with the server_container_url field filled in with a first-party tracking address.](/assets/blog/screens/gtm-server-container-url.webp "This one field sends your GA4 events to your own server.")

One warning from [Meta's GTM guide](https://developers.facebook.com/documentation/ads-commerce/conversions-api/guides/gtm-server-side): once you change this, all your GA4 traffic goes to the server. You then need a GA4 tag in the server container too, or your Analytics reports go quiet.

### Step 2: Load the customer details into the event

Meta needs something to match. Add these to your GA4 event as `user_data`:

| What | GA4 field | Meta's priority |
|---|---|---|
| Email | `user_data.email_address` | High |
| Click ID | `x-fb-ck-fbc` | High |
| Phone | `user_data.phone_number` | Medium |
| Browser ID | `x-fb-ck-fbp` | Medium |
| Name and address | `user_data.address.*` | Low to medium |

The priorities come from Meta's guide. If your tagging server is on your own domain, the click ID and browser ID travel with their cookies, so you normally don't need to add them by hand.

### Step 3: Create one event ID

The Pixel and the server tag both report the same purchase. Meta needs a shared ID to see that.

For purchases, use the **order number**. For other events, create a random ID once and give the same value to both tags.

In the web container, use that one variable in two places:

1. In the GA4 event tag, as the parameter `event_id`.
2. In the Meta Pixel call, as `eventID`.

```
fbq('track', 'Purchase', {value: 49.00, currency: 'USD'}, {eventID: 'ORDER-1042'});
```

Both tags should fire on the **same trigger**. Different triggers are a common reason for IDs that don't match.

### Step 4: Add Meta's tag to the server container

1. In the server container, open **Templates** and search the gallery.
2. Pick **Conversions API Tag** by **facebookincubator**. That's Meta's own template.
3. Create a tag from it. Add your Pixel ID and access token.
4. Set the action source to **website**.
5. Trigger it on the events your GA4 client receives, such as `page_view`, `add_to_cart` and `purchase`.

Meta's tag translates the standard ecommerce names for you. Your GA4 `purchase` becomes Meta's `Purchase`.

### Step 5: Test before you publish

Open Events Manager, choose your dataset, and copy the code from **Test events**. Paste it in the server tag as `test_event_code`.

Now start preview in **both** containers and place a test order.

![Meta Test events screen listing server events received from a test store, with event names, processing status and time.](/assets/blog/screens/meta-test-events-server.webp "Your server events should appear here within a minute or two of the test.")

When everything looks right, **remove the test code** and publish the web and server containers.

## Why does the Conversions API tag fail?

Open the event in your server preview and look at the tag. It tells you which part broke.

![Server container preview listing the tags that fired for one event, with their status.](/assets/blog/screens/server-preview-tags-fired.webp "Click the tag to see the request it sent and Meta's reply.")

| What you see | What it means | Fix |
|---|---|---|
| **No event in the server preview** | The GA4 event never arrived | Check `server_container_url` and your subdomain |
| **Tag not fired** | Trigger or consent stopped it | Compare the trigger with the real event name |
| **Tag failed** | Meta refused the event | Open the outgoing request and read the response body |
| **Succeeded, but nothing in Test events** | Wrong test code or wrong dataset | Copy the code again and restart preview |
| **Shows in Test events, but twice** | The event IDs differ | Compare both IDs letter by letter |

The response body is your best friend here. Meta writes the actual reason there, such as an expired token or a missing currency.

> **Recommended article:** [GTM server-side preview: how to debug it](/blog/gtm-server-side-preview)

## What mistakes should you avoid?

- **Hashing twice.** If your store already hashes the email and the tag hashes it again, it matches nobody.
- **Leaving old plugins on.** A Shopify or WooCommerce Meta plugin that also sends server events creates a third copy.
- **Phone numbers without a country code.** Meta requires the country code, even if you sell in one country.
- **Skipping consent.** A server tag doesn't replace permission. If a visitor says no to marketing, your setup must respect it.
- **Testing in preview only.** Publish both containers. A half-published setup looks perfect in preview and sends nothing live.

## How do you set this up with Tagioo?

Tagioo gives you the server container and the tags, so you skip most of steps 1 to 4:

1. Create your container and add your subdomain in the dashboard.
2. Enter your Pixel ID and access token in the setup guide.
3. Generate the web and server files, then import them in GTM.
4. Preview, publish, and run the built-in tracking test.

The files already share one event ID per action, and purchases use the order ID. On Shopify you only need the server file, because the [Tagioo app](/shopify) sends the browser events.

You can build and test it on the [Free plan](/pricing), which includes 15,000 events every 30 days.

## Sources and further reading

- [Meta: Conversions API for server-side Google Tag Manager](https://developers.facebook.com/documentation/ads-commerce/conversions-api/guides/gtm-server-side): the official setup and field names
- [Meta: Handling duplicate Pixel and Conversions API events](https://developers.facebook.com/documentation/ads-commerce/conversions-api/deduplicate-pixel-and-server-events): matching rules
- [Google: How server-side tagging works](https://developers.google.com/tag-platform/tag-manager/server-side/intro): clients, tags and triggers

## Related questions

### Can I use the Conversions API without server-side GTM?

Yes. You can turn on Meta's own version in Events Manager, use your store platform's Meta app, or have a developer call the API. Server GTM makes sense when you also want GA4, TikTok or Google Ads to use the same event.

### Do I still need the Meta Pixel?

Yes. Meta recommends sending the same events from the Pixel and the server, with a shared event ID. The Pixel also sets the browser ID cookie that helps with matching.

### Do I need GA4 to use Meta CAPI in GTM?

You need something to carry the event to your server. Meta's official route uses the GA4 tag and GA4 client. Other clients exist, but GA4 is the simplest because server containers include it by default.

### Can I put the access token in my web container?

No. Everything in a web container can be read in the browser. Keep the token in the server container only. If it was ever exposed, create a new one.

### How long until events show in Events Manager?

Test events usually appear within a minute or two. If they don't, check the server preview first. Regular reports can take longer to update.
