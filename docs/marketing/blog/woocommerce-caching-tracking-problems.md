---
title: "WooCommerce Caching Problems That Break Your Tracking"
description: "WooCommerce caching can delay, freeze or drop your tracking. See which settings to change, which pages to exclude and how to prove that the cache is guilty."
category: Troubleshooting
art: marks | - Delay JavaScript = Waits for a click | - Cached checkout = Old order data | + Excluded scripts = Tracking runs
keyword: woocommerce caching
published: 2027-01-21
updated: 2027-01-21
summary: "Your speed score went from 54 to 96. Your conversions went the other way."
related: ga4-not-tracking-purchases, woocommerce-purchase-tracking-checklist, gtm-tag-not-firing
featured: false
---
# WooCommerce Caching Problems That Break Your Tracking

On Monday, you installed a speed plugin. The score went from 54 to 96. You took a screenshot. Of course you did.

On Thursday, you noticed that Meta reports 30% fewer page views, and three orders have no purchase event.

The plugin did what it promised. It made your page faster by asking some scripts to wait outside. Your tracking was one of them.

**How does WooCommerce caching break tracking?** WooCommerce caching breaks tracking in two main ways. Speed plugins can delay JavaScript until the visitor moves or clicks, so tracking scripts start late or never. And a cached cart, checkout or thank-you page can show old data. Exclude those pages from the cache, and exclude your tracking scripts from delay and combine settings.

> **Key takeaways**
> - **"Delay JavaScript"** is the usual suspect, not the cache itself.
> - Cart, checkout and My Account must **never** be cached.
> - The **thank-you page** is part of the checkout. Protect it as well.
> - Test with one setting off at a time, so you know which one it was.
> - Test **logged out**. Many caches skip logged-in users.

In this guide, you'll find the setting that did it. We'll also answer *"Does excluding tracking make my shop slow again?"*

So, why the wait? Let's begin.

## Is WooCommerce caching the cause? A two-minute test

1. Open your shop in a private window and **don't touch anything**. No mouse, no scrolling.
2. Open the developer tools with the keyboard (F12), and choose **Network**.
3. Reload the page with the keyboard and wait five seconds.
4. Search the list for `collect`, `gtm.js` or `facebook`.
5. Now move the mouse.

**Requests appear only after you move the mouse?** Your speed plugin delays the scripts.

**They appear right away?** The delay isn't your problem. Go on to the cached pages below.

![Two timelines of the same visit. Without delay, the tracking script runs when the page opens and the page view is counted. With delayed JavaScript, the script waits for a click or a scroll. A visitor who leaves first is never counted.](/assets/blog/woocommerce-caching-tracking-problems-delay.svg "The visitor who reads and leaves without scrolling doesn't exist for your tracking.")

## Which settings cause trouble?

| Setting | What it does | Effect on tracking |
|---|---|---|
| **Delay JavaScript** | Loads scripts after the first move, touch or click | Late or missing page views. Purchases missing if the customer closes the thank-you page |
| **Combine JavaScript** | Puts many files into one | One error can stop everything after it |
| **Minify JavaScript** | Shortens code | Usually fine. Sometimes breaks inline code |
| **Defer JavaScript** | Runs scripts after the page is built | Usually fine |
| **Page cache** | Saves a finished copy of a page | Bad on cart, checkout and thank-you page |
| **Remove query strings** | Cleans addresses | Can hurt if it touches the visitor's page address |

[WP Rocket's documentation](https://docs.wp-rocket.me/article/1349-delay-javascript-execution) explains its delay option openly: all JavaScript waits until there is a user interaction, such as moving the mouse, touching the screen or scrolling. Great for a speed test, which never moves a mouse. Not so great for counting visitors.

## How do you fix it?

### Step 1: Exclude your tracking from "delay"

Look for a field like **Excluded JavaScript files** or **Excluded from delay**. Add words that appear in your tracking scripts:

```
gtm.js
gtag
dataLayer
googletagmanager.com
fbevents.js
analytics.tiktok.com
```

If your scripts load from your own tracking domain, add that domain too, for example `track.yourstore.com`.

WP Rocket also has **one-click exclusions** for known tools, and a `nowprocket` attribute for developers.

### Step 2: Keep the shop pages out of the cache

[WooCommerce's guide](https://woocommerce.com/document/configuring-caching-plugins/) says that these pages need to stay dynamic:

- Cart
- Checkout, including the order received page
- My Account

Most cache plugins do this for you. But check it if you use a **custom checkout page**, a **translated** checkout such as `/kasse/`, or a page builder's thank-you page.

### Step 3: Look beyond the plugin

You can have three caches without knowing it:

1. The WordPress plugin
2. Your **host's** cache
3. **Cloudflare** or another network in front of your site

A rule such as "cache everything" in the third one ignores all your careful settings in the first.

### Step 4: Clear all of them and test again

Change one thing, clear every cache, test. If you change five things at once, you'll be happy but not wiser.

## How do you test the thank-you page?

1. Log out, open a private window, and place a real order.
2. On the thank-you page, **don't move the mouse**.
3. Look at **Network**. Does the purchase request go out?
4. Compare the order number and total in the request with your order.

If you see **someone else's** order number or total, the page is cached. Fix this today. It's a privacy problem too, not only a tracking one.

> **Recommended article:** [WooCommerce purchase tracking checklist](/blog/woocommerce-purchase-tracking-checklist)

## Does excluding tracking make your shop slow again?

A little slower in the test, perhaps. Usually less than you fear. Tag Manager loads in the background and doesn't block the page.

A better question is **how many** tags you run. Three chat tools, two heatmaps and a forgotten affiliate pixel cost more than one clean tracking setup.

- Delay the chat widget, the reviews widget and the videos.
- Don't delay the tools that count your sales.

> **Recommended article:** [Clean up a messy GTM container](/blog/gtm-container-audit)

## Can server-side tracking help here?

Partly. With [WooCommerce server-side tracking](/blog/woocommerce-server-side-tracking), the first event still starts in the browser. If the script never runs, there's nothing to send.

Two things do get better:

- **Fewer scripts in the browser.** One event can feed several platforms.
- **Orders from the backend.** WooCommerce can report the paid order itself. No browser, no cache, no mouse needed.

## How do you set this up with Tagioo?

The [Tagioo plugin for WooCommerce](/woocommerce) works next to cache plugins, with the same rules as above:

1. Add your Tagioo tracking domain and `dataLayer` to the exclusions of your speed plugin.
2. Clear all caches after you install or update the plugin.
3. Place a test order without moving the mouse.
4. Look for the purchase in **Event Logs**.

On paid plans, the backend order is a safety net if a delayed script misses the purchase. It carries the same order ID as the browser event, so a platform that gets both can merge them.

## Sources and further reading

- [WooCommerce: Configuring caching plugins](https://woocommerce.com/document/configuring-caching-plugins/): pages, cookies and settings to exclude
- [WP Rocket: Delay JavaScript execution](https://docs.wp-rocket.me/article/1349-delay-javascript-execution): what the option does and how to exclude scripts
- [WP Rocket: Using WP Rocket on your ecommerce site](https://docs.wp-rocket.me/article/27-using-wp-rocket-on-your-ecommerce-site): automatic exclusions

## Related questions

### Should I turn off caching for WooCommerce?

No. Product and category pages profit a lot from a cache. Only the personal pages must stay out.

### Why does tracking work for me but not for visitors?

You're probably logged in, and your cache skips logged-in users. Test in a private window.

### Does LiteSpeed Cache have the same problem?

It has similar options to delay and combine JavaScript. Look for its exclusion fields and test in the same way.

### Why did the problem start after an update?

Updates can turn on new options or reset exclusions. Test one order after each update of a speed plugin.

### Can a cache cause duplicate purchases?

Yes. If the thank-you page is cached or opened again from the browser's memory, the event can fire again. A transaction ID limits the damage.

### Is "defer" safer than "delay"?

For tracking, yes. Deferred scripts still run without waiting for the visitor to do something.
