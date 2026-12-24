---
title: "WooCommerce GA4 Setup: Free, Tested and Without Double Sales"
seoTitle: "WooCommerce GA4 Setup: A Step-by-Step Guide"
description: "WooCommerce GA4 setup with the free official plugin: add your ID, pick the events, connect consent, test one order and avoid counting each sale twice."
category: Ecommerce
art: flow | WooCommerce = Your orders | *One plugin = Sends events | GA4 = Your reports
keyword: woocommerce ga4 setup
published: 2027-02-21
updated: 2027-02-21
summary: "You need one plugin for this. The search finds more plugins than you have products."
related: ga4-not-tracking-purchases, ga4-duplicate-purchases, woocommerce-purchase-tracking-checklist
featured: false
---
# WooCommerce GA4 Setup: Free, Tested and Without Double Sales

You type "Google Analytics" into the WordPress plugin search. It finds more plugins than you have products.

They all promise insights. Some want $99 a year. One has a rocket in its logo.

You need one plugin, one ID and ten minutes of testing. That's it.

**How do I set up GA4 in WooCommerce?** For a basic WooCommerce GA4 setup, install the free Google Analytics for WooCommerce plugin, paste your measurement ID under **WooCommerce → Settings → Integration → Google Analytics**, and choose which shop events to track. Then remove any other Google tag from your site, and place a test order while logged out.

> **Key takeaways**
> - The **official plugin** is free and covers the main shop events.
> - Test **logged out**. The plugin doesn't track page views of logged-in admins.
> - The purchase needs the customer to **return to your thank-you page**.
> - The plugin has **no cookie banner**. You need one for Europe.
> - A theme, a second plugin or Tag Manager can **double** your sales.

In this guide, you'll set it up and prove that it works. We'll also answer *"Why are some orders missing in GA4?"*

So, why the wait? Let's begin.

## Which WooCommerce GA4 setup should you choose?

| Method | Good for | Watch out for |
|---|---|---|
| **Google Analytics for WooCommerce** | Most stores | Only Google Analytics |
| **Tag Manager plugin** | Stores with several platforms | You build and maintain the tags |
| **Server-side tracking** | Stores that advertise on several platforms | One more service |
| **Site Kit by Google** | Blogs and simple sites | Check that you get all shop events you need |

Choose one row. If you already use Tag Manager for GA4, don't add the official plugin.

## How do you set it up step by step?

### Step 1: Create a GA4 property

1. In Google Analytics, open **Admin → Create → Property**.
2. Set the time zone and currency to the same as in WooCommerce.
3. Add a **web** data stream with your shop's address.
4. Copy the **measurement ID**, which starts with `G-`.

### Step 2: Look for old tags first

Open your shop, right-click, choose **View page source**, and search for `G-` and `GTM-`.

If you find something, find out where it comes from: the theme settings, a header plugin, an SEO plugin or Tag Manager. Remove the old Google Analytics tag before you add a new one.

### Step 3: Install and connect the plugin

1. **Plugins → Add New** and search for **Google Analytics for WooCommerce**.
2. Install and activate it.
3. Open **WooCommerce → Settings → Integration → Google Analytics**.
4. Paste your measurement ID.

### Step 4: Choose the events

Turn on what helps you see the way to a sale:

- Product impressions and clicks from listing pages
- Product detail views
- Add to cart and remove from cart
- Checkout started
- **Purchase transactions**

![The way to a sale in WooCommerce: product view, add to cart, checkout and purchase. Each step sends one GA4 event. The purchase event needs the customer to reach the order received page.](/assets/blog/woocommerce-ga4-setup-steps.svg "Four steps, four events. The last one depends on the thank-you page.")

### Step 5: Choose the product ID

The plugin asks how to identify products: by **product ID** or by **SKU**.

Do you have a product feed for Google or Meta? Choose the same kind of ID as in the feed. WooCommerce warns that a later change can affect how older data is grouped. So choose once.

## How do you test it?

1. **Log out** of WordPress, or use a private window. Page views of logged-in admins aren't tracked.
2. Accept your cookie banner.
3. In GA4, open **Reports → Realtime** in another window.
4. Look at a product, add it to the cart and place an order with a real payment method.
5. Do you see `view_item`, `add_to_cart`, `begin_checkout` and `purchase`?
6. The next day, search for the order number under **Explore** with the **Transaction ID** dimension. It must be there **once**.

You can also use [Google Tag Assistant](https://tagassistant.google.com/) and look at the "Hits Sent" tab. WooCommerce recommends it too.

> **Recommended article:** [Google Tag Assistant: test your tags](/blog/google-tag-assistant)

## Why are some orders missing in GA4?

WooCommerce's documentation has the most important hint: purchase tracking needs a payment gateway that sends the customer **back to the order received page**.

| Cause | How to notice it |
|---|---|
| The customer pays at PayPal and closes the tab | Missing orders share one payment method |
| The visitor refused cookies | Missing orders come from Europe |
| An ad blocker | A steady small gap |
| A cache or "delay JavaScript" plugin | Started after a speed update |
| A custom thank-you page | Started after a page builder change |
| A JavaScript error | Look at the browser console |

> **Recommended article:** [GA4 not tracking purchases? Find the cause](/blog/ga4-not-tracking-purchases)

## What about cookies and consent?

The plugin works with Google's consent mode, but it doesn't bring a banner. You add a banner plugin that supports the **WP Consent API**. The two then talk to each other.

Test both answers. Refuse the cookies once, place an order, and check that GA4 doesn't treat you like someone who agreed.

> **Recommended article:** [Consent Mode v2: basic vs advanced](/blog/google-consent-mode-v2-basic-vs-advanced)

## What should you set in GA4 on day one?

- Data retention to **14 months**
- **purchase** as a key event
- Your payment providers as **unwanted referrals**
- Your own team as **internal traffic**

Ten minutes now. You'll thank yourself in a year.

## How do you set this up with Tagioo?

If you only want Google Analytics, the free plugin above is enough.

If the same shop events should also go to Meta, Google Ads and TikTok, the [Tagioo plugin for WooCommerce](/woocommerce) sends them through your own tracking domain:

1. Install the plugin and connect your workspace.
2. Import the web and server container files, and add your measurement ID.
3. Turn off the other GA4 plugin.
4. Place a test order and look at it in **Event Logs**.

On paid plans, WooCommerce also sends the order from the backend. That helps when a customer pays and never comes back to the thank-you page. You can start on the [Free plan](/pricing).

## Sources and further reading

- [WooCommerce: Google Analytics for WooCommerce](https://woocommerce.com/document/google-analytics-integration/): settings, events and testing
- [Google Analytics Help: Set up Analytics for a website](https://support.google.com/analytics/answer/9304153): property and data stream
- [WordPress.org: Google Analytics for WooCommerce](https://wordpress.org/plugins/woocommerce-google-analytics-integration/): the free plugin

## Related questions

### Is there an official GA4 plugin for WooCommerce?

Yes. Google Analytics for WooCommerce is made by WooCommerce and is free.

### Why don't I see my own visits?

You're probably logged in as an admin, or your ad blocker is active. Use a clean private window.

### Can I use the plugin together with Tag Manager?

Only if Tag Manager doesn't also send GA4 events. Otherwise you count double.

### How long does it take until data appears?

Realtime shows it within minutes. WooCommerce notes that the connection can take up to 48 hours to start.

### Does the plugin track refunds?

Don't rely on it for net revenue. Use the WooCommerce reports for that.

### Do I need the paid Pro version?

Not to measure products, carts and purchases. Compare the feature lists if you miss something specific.
