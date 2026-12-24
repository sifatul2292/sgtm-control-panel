---
title: "GTM Server-Side Preview Not Working? How to Debug It Step by Step (2027)"
seoTitle: "GTM Server-Side Preview Not Working? Fix It (2027)"
description: "GTM server-side preview empty or tags not firing? Follow four checks from left to right, with real screenshots, to find where your event stops and fix it."
category: Troubleshooting
art: steps | Request arrives | Client claims it | Tag fires | Platform accepts it
keyword: gtm server side preview
published: 2027-02-25
updated: 2027-02-25
summary: "An empty preview has a short list of causes. Four checks show you exactly where your event stops."
related: server-side-gtm-setup, enhanced-conversions-not-working, test-shopify-conversion-tracking
featured: false
---
# GTM Server-Side Preview Not Working? How to Debug It Step by Step (2027)

You click Preview in your server container. A new tab opens. You visit your store, click around, come back, and the window is still empty.

*"No tags were evaluated in this container."*

Is your server down? Is your web container wrong? Or are you just looking at the wrong row?

**Why is GTM server-side preview not working?** GTM server-side preview is usually empty because your events go to a different address than the one you're previewing, or because the preview link was lost. Ad blockers, an unpublished web container, or an old GA4 setup can cause it too. Check four things in order: the request arrives, a client claims it, the tag fires, and the platform accepts it.

The order matters. If nothing arrives, there's no point in checking your tags.

> **Key takeaways**
> - Work **from left to right**: arrives, claimed, fires, accepted.
> - An empty screen can be normal. The first row, **Summary**, never shows tags. Click an event.
> - **"Fired" doesn't mean "accepted".** Open the tag and read the platform's reply.
> - Backend events, such as order webhooks, **don't show up by themselves** in Preview.
> - After you import or change a container, **close Preview and open it again**.

In this guide, you'll fix an empty preview, then follow one event through the whole chain. We'll also answer *"Why do my purchases not show?"* and *"Can I leave Preview open?"*

So, why the wait? Let's begin.

## What does GTM server-side preview show you?

Web preview shows what happens in the browser. Server preview shows what your **server** received and what it sent on.

| Part of the screen | What it tells you |
|---|---|
| **Left list** | Every request that arrived, with its events under it |
| **Request** | Which client claimed it, plus the requests your server sent out |
| **Tags** | Which tags fired, failed or didn't fire |
| **Variables** | The value each tag used |
| **Event Data** | Everything that came with the event |
| **Console** | Errors from your tags |

![Diagram of four checks: the request arrives, a client claims it, the tag fires, the platform accepts it. Under each is the cause if it fails: wrong URL or preview window, no matching client, trigger or consent stopped the tag, or bad data explained in the response body.](/assets/blog/gtm-server-side-preview-order.svg "The first check that fails is your problem.")

## Why is your server preview empty?

![GTM server preview showing the message No tags were evaluated in this container. Please select another message in the left navigation bar to continue.](/assets/blog/screens/server-preview-empty.webp "This message is normal on the Summary row. It's only a problem if there are no events on the left.")

Look at the left side first. **Are there any events under Summary?** If yes, click one. You're fine.

If the list is empty, go through these:

### 1. Test your server first

Open `https://track.yourstore.com/healthy` in your browser, with your own subdomain. Google's tagging server image answers with **ok** there. Some hosts handle that address differently, so if you see something else, check your host's status page before you panic.

An error about the domain or the certificate means your DNS record or SSL isn't ready.

### 2. Check that the addresses match

The **server container URL** in your container settings and the address your website sends to must be the same.

![GTM container settings with target platform Server and a cursor on Add URL under Server container URLs.](/assets/blog/screens/gtm-server-container-url.webp "Admin → Container Settings. Your tracking subdomain belongs here.")

A small difference is enough: `track.` and `www.track.`, or an old test address left in your web container.

### 3. See where your site really sends events

1. Open your store in Chrome.
2. Open **Developer tools → Network**.
3. Type `collect` in the filter and reload the page.

| Where the request goes | What it means |
|---|---|
| Your tracking subdomain | Good. Go on to the next check |
| `google-analytics.com` | Your site isn't using the server, or an old GA4 snippet wins |
| No request at all | The tag doesn't fire, consent isn't given, or an extension blocks it |

Two GA4 setups on one site often cause this. The second one takes over and sends everything straight to Google. It also creates [unassigned traffic in GA4](/blog/ga4-unassigned-traffic).

### 4. Publish your web container

Your website only uses the **published** version. If you changed the server URL and didn't publish, visitors still use the old one.

### 5. Use a clean browser window

Preview works through a cookie in **your** browser. Privacy extensions, blocked cookies or a second browser break that link.

- Use the same Chrome window for Preview and your store.
- Turn off ad blockers for the test.
- Allow pop-ups for Tag Manager.

### 6. Open Preview again

After importing a file or changing many tags, an open Preview may keep showing the old version or stop listing new hits. We've seen this on our own test store. Close it and click Preview again.

## The request arrives, but no client claims it?

A client is the part that understands a request. Only one client can claim each one.

Click the request and look at the **Client** box. For normal GA4 events, you want your GA4 client there.

If nobody claimed it, your container has no client for that kind of request. If the wrong one claimed it, check the client priorities.

## Why does your tag not fire?

![GTM server preview for a product view. Tags fired: TikTok Events API, Meta CAPI, Conversion Linker and GA4 Forward Events, each fired one time. Tags not fired: Google Ads Add to Cart, Begin Checkout and Purchase.](/assets/blog/screens/server-preview-tags-fired.webp "This is correct for a product view. The three Google Ads tags wait for their own events.")

Before you fix anything, ask: **should** this tag fire on this event? A purchase tag doesn't fire on a product view.

If it should have fired, click it. You'll see which trigger condition failed. The usual reasons:

- **The event name is different.** `Purchase` and `purchase` aren't the same.
- **Consent was denied.** Then the tag is right to stay quiet.
- **An exception blocks it.** Look for a blocking trigger.

## The tag fired, but the platform shows nothing?

This is where most people stop too early.

Click the tag, then open its **outgoing request** and read the response.

| What you see | What it means | What to do |
|---|---|---|
| A 2xx status and a success message | Accepted | Check the platform's test screen |
| 400 | Something in the data or the token is wrong | Read the message. It often names the field |
| A message about the access token | The token is wrong, cut off or lost access | Make a new one. See [how to get a token](/blog/conversions-api-access-token) |
| A 2xx status with an error inside | Received, but rejected | Trust the message, not the status |

The last row is a real trap. On our own test store, TikTok once rejected every server event because of one wrong field. The tags had fired, and everything looked healthy until we read the reply.

> **Recommended article:** [TikTok Events API guide](/blog/tiktok-events-api)

## Why do your purchases not show in Preview?

If your store sends orders from its **backend**, those requests don't come from your browser. They don't carry the preview cookie, so Preview can't see them.

That's normal. They're still being processed.

To see one, open the menu in the server preview window and copy the **preview header** (`X-Gtm-Server-Preview`). Add it to a test request from your backend. Remove it afterwards.

Or skip Preview and look in your platform's test screen or your host's logs.

Analytics Mania has a good video on debugging and monitoring:

@[youtube](CVc3tqY6bBM "How to debug and monitor server-side tracking configuration? (Analytics Mania)" 2026-10-06)

## What should you check before you publish?

1. **View a product, add it to the cart, and buy it** with Preview open.
2. **Purchase fires one time** per platform.
3. **The value and currency** match the order.
4. **The event ID** is the same one your browser pixel uses.
5. **Each platform answered with success.**
6. **Submit and publish** the server container, then test once more without Preview.

## How do you debug this with Tagioo?

Preview is great for one test visit. It doesn't help you with yesterday's orders.

![Tagioo Conversion Inspector listing purchases with time, value, transaction ID, domain, status 200 and request count. Some rows are marked re-sent x2.](/assets/home-panel-inspector.webp "The Conversion Inspector shows past purchases by order ID, and how often each one arrived. Demo data.")

- **Event Logs** show requests as they reach your container, with status and address.
- **Conversion Inspector** lets you search one order and see if it arrived, and how many times.
- **Run tracking test** checks that your GA4 setup is published and that your Meta credentials work.

So you can start with "did order 10977 arrive?" and open Preview only when you need the details. Try it with the [Free plan](/pricing), or read the [full setup guide](/blog/tagioo-server-side-tracking-setup). Stuck? Our [docs](/docs) list common setup problems.

## Sources and further reading

- [Google: Preview and debug server containers](https://developers.google.com/tag-platform/tag-manager/server-side/debug): what each tab shows
- [Google: Custom domain for server-side tagging](https://developers.google.com/tag-platform/tag-manager/server-side/custom-domain): subdomain setup

## Related questions

### Do I need both web and server preview open?

It helps. With both open, you can follow one event from the page to the server. Google also notes that events aren't bundled together then, so they're easier to read.

### Does Preview affect my live data?

Preview runs your draft container for your own browser, and its tags really send events. Use test codes in Meta and TikTok so test purchases don't mix with real ones.

### Why does Preview say a tag failed?

The platform or the tag returned an error. Click the tag, then read the response and the Console tab.

### Can I leave Preview open all day?

You can, but it goes stale. Open a fresh one for each test, and always after an import.

### Does server preview work with Shopify checkout?

Yes. It shows what reaches your server, including checkout events. Web preview is less reliable there, because Shopify runs pixels in a sandbox. See [how to test Shopify tracking](/blog/test-shopify-conversion-tracking).
