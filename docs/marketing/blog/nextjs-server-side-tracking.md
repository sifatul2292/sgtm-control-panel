---
title: "Next.js Server-Side Tracking: GA4 and Meta Without Double Events"
seoTitle: "Next.js Server-Side Tracking: GA4 and Meta"
description: "Next.js server-side tracking step by step: load GTM, track page changes, send purchases once, call Meta's Conversions API from a route and test it all."
category: Getting started
art: flow | Next.js app = dataLayer event | *Your server = Same event ID | GA4 and Meta = One purchase
keyword: next.js server-side tracking
published: 2027-03-13
updated: 2027-03-13
summary: "Your shop renders on the server, so tracking is server-side already? Sorry. Nice try."
related: headless-shopify-tracking, gtm-ecommerce-data-layer, meta-capi-parameters
featured: false
---
# Next.js Server-Side Tracking: GA4 and Meta Without Double Events

"We use Next.js. Everything runs on the server. So we already have server-side tracking, right?"

It's a logical thought. It's also wrong.

Server-side **rendering** builds the page on the server. Server-side **tracking** sends events from a server. You can have one without the other, and most Next.js shops do.

**How does Next.js server-side tracking work?** For Next.js server-side tracking, your app sends events from the browser to your own tagging server, or calls an ad platform's API from a Next.js route. Purchases should start in your backend, after the payment is confirmed. If the browser sends a copy too, both need the same event ID, so the platforms count one order.

> **Key takeaways**
> - Rendering on the server **isn't** tracking on the server.
> - Use `@next/third-parties` to load Google Tag Manager.
> - Page changes don't reload the page. Check that each one is counted **once**.
> - Send purchases after the **payment**, not when a component renders.
> - Access tokens never belong in `NEXT_PUBLIC_` variables.

In this guide, you'll get a working path for page views and purchases. We'll also answer *"Why do my events fire twice in development?"*

So, why the wait? Let's begin.

*The code uses the App Router and TypeScript. It shows the idea in a short form. Add your own error handling and tests before you go live.*

## Which way of Next.js server-side tracking should you choose?

| | Tagging server (sGTM) | Direct call from a route |
|---|---|---|
| **Good for** | Several platforms | One platform, usually Meta |
| **You write** | One data layer event | One API call per platform |
| **Changes later** | In Tag Manager | In your code |
| **You need** | A server container | Only your app |

![Two ways. Way one: the Next.js app pushes an event into the data layer, the tagging server receives it and sends it to GA4, Meta and TikTok. Way two: after the payment, a Next.js route calls Meta's Conversions API.](/assets/blog/nextjs-server-side-tracking-ways.svg "Many shops use both: the first for the funnel, the second for paid orders.")

## Step 1: Load Google Tag Manager

Next.js has a [package for Google's scripts](https://nextjs.org/docs/app/guides/third-party-libraries). Its documentation still calls it experimental, so keep an eye on updates.

```tsx
// app/layout.tsx
import { GoogleTagManager } from '@next/third-parties/google'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <GoogleTagManager gtmId="GTM-XXXXXXX" />
      <body>{children}</body>
    </html>
  )
}
```

If your tagging server also delivers the GTM script, use the `gtmScriptUrl` option with its address.

## Step 2: Send events

```tsx
'use client'
import { sendGTMEvent } from '@next/third-parties/google'

export function AddToCart({ product }: { product: Product }) {
  return (
    <button
      onClick={() => {
        addToCart(product)
        sendGTMEvent({
          event: 'add_to_cart',
          ecommerce: {
            currency: 'USD',
            value: product.price,
            items: [{ item_id: product.id, item_name: product.name, price: product.price, quantity: 1 }],
          },
        })
      }}
    >
      Add to cart
    </button>
  )
}
```

Use GA4's event names. Meta's and TikTok's names can be translated in the container.

> **Recommended article:** [The ecommerce data layer explained](/blog/gtm-ecommerce-data-layer)

## Step 3: Get page views right

A click on `<Link>` changes the page without loading it again. That causes one of two mistakes:

- **Too few:** only the first page is counted.
- **Too many:** GA4 counts the change by itself, and your code sends another one.

GA4 can count page changes based on the browser's history. You find the setting in your data stream under **Enhanced measurement → Page views**.

**Choose one way.** Either let GA4 do it, or turn that option off and send `page_view` from your own code. Then click through five pages and count: five page views, not four, not ten.

## Step 4: Send the purchase from the backend

Don't send the purchase because a "thank you" component was rendered. People reload that page. They bookmark it. They send it to friends.

The right moment is when your payment provider says: paid. With Stripe, for example, that's the webhook.

```ts
// lib/meta.ts
import { createHash } from 'node:crypto'

const sha = (v?: string) =>
  v ? createHash('sha256').update(v.trim().toLowerCase()).digest('hex') : undefined

export async function sendMetaPurchase(order: Order) {
  if (!order.marketingConsent) return

  const res = await fetch(
    `https://graph.facebook.com/${process.env.META_API_VERSION}/${process.env.META_PIXEL_ID}/events`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        access_token: process.env.META_CAPI_TOKEN,
        data: [{
          event_name: 'Purchase',
          event_time: Math.floor(order.paidAt.getTime() / 1000),
          event_id: order.id,
          action_source: 'website',
          event_source_url: order.checkoutUrl,
          user_data: {
            em: [sha(order.email)],
            fbp: order.fbp,
            fbc: order.fbc,
            client_ip_address: order.ip,
            client_user_agent: order.userAgent,
          },
          custom_data: { value: order.total, currency: order.currency },
        }],
      }),
    }
  )
  if (!res.ok) console.error('Meta event failed', res.status, await res.text())
}
```

Four details decide whether this works:

1. **Save the visitor's data with the order.** A webhook comes from Stripe, not from your customer. Cookies, IP address and browser must be stored at checkout.
2. **Save the consent too.** The webhook can't see your banner.
3. **Webhooks can arrive twice.** Mark the order as "sent", or rely on the same event ID.
4. **Tracking must never stop an order.** If Meta doesn't answer, your customer still gets the confirmation.

## Step 5: Keep the browser copy, with the same ID

On the thank-you page, you may send the purchase from the browser too. It brings browser information that your server doesn't have.

```tsx
'use client'
import { useEffect } from 'react'
import { sendGTMEvent } from '@next/third-parties/google'

export function PurchaseEvent({ order }: { order: PublicOrder }) {
  useEffect(() => {
    const key = `purchase_${order.id}`
    if (localStorage.getItem(key)) return
    localStorage.setItem(key, '1')
    sendGTMEvent({
      event: 'purchase',
      event_id: order.id,
      ecommerce: {
        transaction_id: order.id,
        value: order.total,
        currency: order.currency,
        items: order.items,
      },
    })
  }, [order])
  return null
}
```

Meta compares the event name and the event ID. Use the order ID in both places, as the same text.

> **Recommended article:** [Meta CAPI deduplication checklist](/blog/meta-capi-deduplication-checklist)

## Why do events fire twice in development?

React's Strict Mode runs effects twice in development on purpose, to find mistakes. In the live version, it doesn't.

If you still see doubles **live**, look for these:

- GTM is loaded in two layouts
- GA4 counts page changes, and you send your own
- The effect depends on an object that's new on every render

## Which mistakes are the expensive ones?

| Mistake | Result |
|---|---|
| Token in `NEXT_PUBLIC_META_TOKEN` | Everyone can read it in your page's code |
| Purchase in a server component | Counts on each render, also for bots and previews |
| No consent check in the webhook | You send data that you may not send |
| Tracking call before the order is saved | An error at Meta can break your checkout |
| Cached page with order data | Customer A sees customer B's order |

Before you go live, search your built files for the first characters of your token. You shouldn't find it.

## How do you test it?

1. Build the live version locally: `next build`, then `next start`. Don't test in development mode.
2. Go through the shop with **GTM preview** open.
3. Count page views, then place a test order.
4. In Meta's **Test events**, you should see the purchase from the browser **and** the server, merged into one.
5. Reload the thank-you page. Nothing new may appear.
6. Send the same webhook again. Still nothing new.

## How do you set this up with Tagioo?

Tagioo is the tagging server in way one. For Next.js, you use it as a **custom site**:

1. Add your store and import the web and server container files.
2. Load the web container as in step 1.
3. Send the data layer events from steps 2 and 5. The names are in the [docs](/docs).
4. Place a test order and look at it in **Event Logs**.

The container then sends the events to GA4, Meta, TikTok and Google Ads, so you don't write an API call for each. The backend part in step 4 stays your own code.

You can try it on the [Free plan](/pricing). If your shop is headless Shopify, read [this guide](/blog/headless-shopify-tracking) too.

## Sources and further reading

- [Next.js: Third-party libraries](https://nextjs.org/docs/app/guides/third-party-libraries): `GoogleTagManager`, `sendGTMEvent` and options
- [Meta for Developers: Using the Conversions API](https://developers.facebook.com/docs/marketing-api/conversions-api/using-the-api): request format
- [React: StrictMode](https://react.dev/reference/react/StrictMode): why effects run twice in development
- [Google: Measure ecommerce](https://developers.google.com/analytics/devguides/collection/ga4/ecommerce): event names and fields

## Related questions

### Can I track in a server component?

You can send events there, but they'd run for bots, previews and repeated renders too. Use clicks and effects for behavior, and webhooks for orders.

### Can I use middleware for tracking?

It's fine for saving a click ID from the address in a cookie. For complete events, it's missing too much information.

### Do I need Google Tag Manager with Next.js?

No. It's useful if you serve several platforms or if marketing wants to change tags without a developer.

### Where do I store fbp and fbc?

Read the cookies `_fbp` and `_fbc` when the checkout starts, and save them with the order.

### Does it work on Vercel?

Yes. Routes and webhooks run there. The tagging server runs elsewhere.

### What about the Pages Router?

The idea is the same. The package also works there. You place the component in `_app`.
