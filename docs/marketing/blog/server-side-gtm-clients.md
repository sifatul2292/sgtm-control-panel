---
title: "Server-Side GTM Clients, Tags and Triggers"
description: "Server-side GTM clients receive requests and turn them into events for your tags. Understand the whole chain in plain words and fix the no client claimed error."
category: Google
art: flow | Client = opens the letter | Trigger = decides who needs it | Tag = sends it on
keyword: server-side gtm clients
published: 2099-01-01
updated: 2099-01-01
summary: "There's one new word in a server container: client. It isn't your customer. Learn it in five minutes, and the rest makes sense."
related: server-side-gtm-setup, gtm-server-side-preview, server-side-gtm-transformations
featured: false
---
# Server-Side GTM Clients, Tags and Triggers

You open your first server container. Tags, you know. Triggers, you know. Variables, fine.

And then there's **Clients**.

Who are they? Your customers? Google's customers? Do you need more of them? (Yes, but not here.)

**What are server-side GTM clients?** Server-side GTM clients are the receptionists of your server container. When a request arrives, a client checks whether it understands the format. If it does, it claims the request, turns it into an event, and hands it to your tags. Without a client, a request is ignored. New containers come with clients for Google Analytics and the Measurement Protocol.

> **Key takeaways**
> - A client is **the front door**. Tags are the back door.
> - **One request, one client.** The first one that claims it wins.
> - Clients turn different formats into the **same kind of event**.
> - Most stores only need the **GA4 client**.
> - "No client claimed the request" means that **nobody understood the format**.

In this guide, you'll follow one purchase through the container. We'll also answer *"Do I need a client for Meta?"*

So, why the wait? Let's begin.

## What happens to one purchase?

![Four stations in a server container. 1: the request arrives from the browser. 2: the GA4 client claims it and turns it into a purchase event. 3: triggers check which tags should run. 4: the GA4, Meta, Google Ads and TikTok tags each send their own request.](/assets/blog/server-side-gtm-clients-chain.svg "One request comes in. Several can go out.")

1. **The request arrives.** The shopper's browser sends a purchase to `track.yourstore.com`.
2. **The client claims it.** The GA4 client says: "I know this format."
3. **The event is created.** The client fills the **event data**: order ID, value, items, page address, IP address and more.
4. **Triggers check it.** Is the event name `purchase`? Then these four tags should run.
5. **Tags send it on.** Each tag translates the event for its platform.
6. **The client answers the browser.** It says thank you and can set a cookie.

## Client, tag, trigger, variable: who does what?

| Part | In plain words | Example |
|---|---|---|
| **Client** | Receives and translates | GA4 client |
| **Trigger** | Decides when | Event name equals `purchase` |
| **Tag** | Sends to a platform | Meta Conversions API tag |
| **Variable** | Holds one value | Order value |
| **Transformation** | Changes the event before tags see it | Remove the email address |

In a web container, there's no client, because the browser itself is the source.

> **Recommended article:** [Server-side GTM transformations](/blog/server-side-gtm-transformations)

## Which server-side GTM clients exist?

| Client | What it receives |
|---|---|
| **GA4** (Google Analytics) | Events from your Google tag or GA4 tags |
| **Measurement Protocol** | Events sent from other servers in Google's older format |
| **Web container client** | Requests for the `gtm.js` file, so you can load Tag Manager from your own domain |
| **Custom clients** | Webhooks or data from other systems |

[Google says](https://developers.google.com/tag-platform/tag-manager/server-side/intro) that new containers include the first two.

For a normal store, the GA4 client does nearly all the work. Your web container sends GA4 events, and the server uses them for **all** platforms.

## Do you need a client for Meta or TikTok?

Usually not, and this confuses many people.

You don't send a "Meta request" to your server. You send one GA4 event. The Meta **tag** reads it and builds Meta's format from it. `purchase` becomes `Purchase`, `value` stays value, and so on.

So: one client, many tags.

## Why does the order of clients matter?

Each client has a **priority**. Google Tag Manager asks the one with the highest number first. As soon as one claims the request, the others don't get it.

This matters if you add a custom client that is too greedy. If it claims everything, your GA4 client never gets a turn, and all your tags go quiet. Let custom clients claim only one specific path, such as `/webhook/orders`.

## What does "No client claimed the request" mean?

In preview, you see a request without an event, and the browser gets a 400 error. The usual reasons:

| Cause | Fix |
|---|---|
| **You opened the server address in your browser** | Nothing to fix. A plain visit isn't an event |
| **The GA4 client was deleted or paused** | Add it again: **Clients**, **New**, **Google Analytics: GA4** |
| **The path is wrong** | GA4 events go to `/g/collect`. Check the address in your web tag |
| **The format is wrong** | Another system sends JSON that no client understands. You need a custom client |
| **A redirect changed the request** | Send directly to the final `https` address |

> **Recommended article:** [GTM server-side preview: how to debug it](/blog/gtm-server-side-preview)

## How do you look inside an event?

1. Open **Preview** in the server container.
2. Load a page in your store.
3. Click the event, then **Event Data**.

![Event data in the server container's preview, listing fields such as the event name, value, currency and page location.](/assets/blog/screens/server-preview-event-data.webp "This list is what your tags can use. If a value isn't here, no tag can send it.")

If your Meta tag has no value for the purchase, look here first. The problem is often in what came in, not in the tag.

Analytics Mania explains the whole server setup in this tutorial:

@[youtube](vm8u4BckuRI "Google Tag Manager Server-side Tagging Tutorial 2026 (Analytics Mania)" 2025-09-23)

## What should you leave alone?

- Don't delete a client because "nothing uses it" until you've checked the preview.
- Don't switch on **server-managed cookies** in the GA4 client without a plan. It gives visitors a new kind of ID, and you should know how the change from the old one works.
- Don't install custom clients from someone you don't know. A client sees **everything** that comes in.

## How do you set this up with Tagioo?

Tagioo's server container file includes the GA4 client, the triggers and the tags for GA4, Meta, TikTok and Google Ads. You import it, add your IDs and publish. You don't have to build a client.

Backend orders from the [WooCommerce plugin](/woocommerce) arrive in GA4's format too, so the same client understands them.

You can look at each part in your own container on the [Free plan](/pricing).

## Sources and further reading

- [Google: Introduction to server-side tagging](https://developers.google.com/tag-platform/tag-manager/server-side/intro): clients explained with a toaster
- [Google: Send data to server-side Tag Manager](https://developers.google.com/tag-platform/tag-manager/server-side/send-data): how events reach the container

## Related questions

### Is a client the same as a website visitor?

No. In a server container, a client is a piece of software that understands incoming requests.

### How many clients do I need?

Most stores need one, the GA4 client. Add others only when another system sends data to your container.

### Can one request create several events?

Yes. A client can turn one request into more than one event, for example when GA4 sends events in a batch.

### Why do my tags fire for page views but not purchases?

The client works, or you'd have no events at all. Check whether the purchase request reaches the server, and then its trigger.

### Can I use server-side GTM without GA4?

Yes, with another client. But GA4's format is the easiest way to feed all your tags, even if you rarely open GA4.
