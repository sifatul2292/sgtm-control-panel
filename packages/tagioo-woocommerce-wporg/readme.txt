=== Tagioo Server-Side Tracking for WooCommerce ===
Contributors: sifatul92
Tags: woocommerce, server side tracking, conversions api, facebook pixel, ga4
Requires at least: 6.0
Tested up to: 7.1
Requires PHP: 8.0
Stable tag: 2.7.4
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

WooCommerce server-side tracking for Meta Conversions API, GA4 & TikTok. Recover paid orders ad blockers hide, with a GA4 dataLayer.

== Description ==

**Your store got the order. Meta, GA4 or TikTok never heard about it.**

Ad blockers, Safari's tracking limits and closed browser tabs all stop WooCommerce purchases from reaching your ad and analytics platforms. The sale is real, but your reports miss it and your ads learn from incomplete data.

**Tagioo Server-Side Tracking for WooCommerce sends every paid order from your WordPress server to your own server-side Google Tag Manager (sGTM) container**, so the sale is recorded even when the browser pixel never fires. Your container then passes it on to the Meta Conversions API, GA4 and the TikTok Events API.

It also gives your Google Tag Manager web container a complete GA4 ecommerce dataLayer, so you don't need a separate GTM plugin.

= Why server-side tracking for WooCommerce =

* **Recover missed purchases.** The order is sent by your server, not the shopper's browser, so an ad blocker or a closed tab can't stop it.
* **Better Meta and TikTok matching.** Each purchase carries the billing email, phone, name and address plus the Meta and TikTok click and browser IDs saved at checkout, which helps the platforms connect the sale to the right ad.
* **Deduplication via order ID.** The browser and server purchase share the WooCommerce order ID, so Meta and TikTok can keep one and drop the other.
* **Cash on delivery and bank transfer covered.** These orders are sent when they reach Processing, with no online payment needed.

= Key features =

* **Server-side purchase hit.** When an order is paid or reaches Processing, the plugin sends a GA4 purchase event from your server to your sGTM container. It runs in the background, so checkout is never slowed down, and it tries again if your sGTM server is briefly unavailable.
* **GA4 ecommerce dataLayer.** Pushes `view_item`, `view_item_list`, `search`, `add_to_cart`, `remove_from_cart`, `view_cart`, `begin_checkout`, `add_shipping_info`, `add_payment_info` and `purchase` with items, value and currency. Works with the classic checkout and the Cart and Checkout Blocks, including AJAX add to cart and quantity changes.
* **Customer data for matching.** Purchase events include the billing details, with the phone number in international format, so your server tags can hash them and send them to Meta and TikTok. Logged-in shoppers' details are added to earlier events too.
* **Longer-lasting Meta identifiers.** Turns the `fbclid` from an ad click into the `_fbc` cookie on the landing page, keeps `_fbp` and `_fbc` as first-party cookies set by your server, and saves them on the order.
* **Google Tag Manager snippet.** Adds your GTM container to every page. Turn it off if your theme or another plugin already loads GTM.
* **Cookie consent (optional).** Show Tagioo's Accept / Reject banner with Google Consent Mode v2, or read the shopper's choice from CookieYes, Complianz, Cookiebot, OneTrust or the WP Consent API. The choice is sent with the server-side purchase hit so your sGTM tags can respect it.
* **Custom Loader (optional).** Loads `gtm.js` from your sGTM domain instead of googletagmanager.com, for servers set up to serve it (Tagioo-hosted servers are).
* **HPOS ready.** Compatible with WooCommerce High-Performance Order Storage.

Every feature in the plugin is free. Nothing is locked behind a licence or account, and it works with any server-side GTM container, not only Tagioo's.

= What you need =

* WooCommerce.
* A Google Tag Manager web container whose tags (for example GA4, Meta Pixel and TikTok Pixel) use the dataLayer events above.
* A server-side GTM container on your own subdomain, such as `sgtm.yourstore.com`, with a GA4 client and the server tags you want (for example GA4, Meta Conversions API and TikTok Events API). You can host it yourself or use [Tagioo](https://tagioo.com), which sets up both containers for you.
* Your GA4 Measurement ID and a GA4 Measurement Protocol API secret.

= 10-minute setup =

With your two GTM containers ready, connecting the store takes about 10 minutes:

1. Install and activate the plugin, then open **WooCommerce → Tagioo**.
2. Enter your GTM container ID.
3. Enter your sGTM domain, GA4 Measurement ID and API secret.
4. Choose a cookie consent option and click **Save Settings**.
5. Place a test order and look for the purchase in GA4 Realtime.

The Installation tab explains each step in detail.

== External services ==

This plugin connects to the following services. Nothing is sent until you enter the matching setting on WooCommerce → Tagioo.

= Google Tag Manager =

When a GTM Container ID is set and "Inject GTM snippet" is on, every front-end page loads `https://www.googletagmanager.com/gtm.js` (and the `ns.html` noscript iframe) from Google. Google receives the visitor's IP address, user agent and the page URL, and the tags you configure inside GTM decide what else is sent. If cookie consent is set to "Wait for consent", GTM loads only after the visitor accepts.
Google Terms of Service: https://policies.google.com/terms
Google Privacy Policy: https://policies.google.com/privacy

= Your server-side GTM container (sGTM domain) =

When an sGTM domain, GA4 Measurement ID and API secret are set and "Server-side purchase hit" is on, the plugin sends one request per paid order from your server to `<your sGTM domain>/g/collect`. The request contains the order number and ID, total, tax, shipping, currency, coupon codes, line items, and the customer's billing email, phone, first and last name, city, state, postcode and country, customer ID, IP address, user agent, Meta `_fbp`/`_fbc` values, TikTok `_ttp`/`ttclid` values, the shopper's Google Analytics client ID and session ID and (when consent is enabled) the shopper's marketing consent. Your sGTM container then forwards this data to the destinations you configure there, such as Google Analytics 4, the Meta Conversions API or the TikTok Events API.
The sGTM domain is chosen by you. If it is hosted by Tagioo, the Tagioo terms and privacy policy apply:
Tagioo Terms: https://tagioo.com/terms
Tagioo Privacy Policy: https://tagioo.com/privacy

= Custom Loader =

When "Custom Loader" is on, `gtm.js` and `ns.html` are loaded from `<your sGTM domain>/tagioo-loader/` instead of googletagmanager.com. The request goes to your sGTM domain, which passes it on to Google Tag Manager. The same Google and Tagioo terms above apply.

= Destinations configured in your containers =

Data forwarded by your GTM or sGTM containers is governed by those services' own terms, for example:
Meta: https://www.facebook.com/legal/terms and https://www.facebook.com/privacy/policy
TikTok: https://ads.tiktok.com/i18n/official/policy/terms and https://www.tiktok.com/legal/privacy-policy

== Privacy ==

The plugin sets these cookies on the store's own domain:

* `_fbp`, `_fbc` — Meta browser and click identifiers (90 days). With the Tagioo consent banner they are only set after the shopper accepts.
* `tagioo_ttclid` — the TikTok click ID from an ad click's landing page (90 days). With the Tagioo consent banner it is only set after the shopper accepts.
* `tagioo_consent` — the shopper's choice in the Tagioo consent banner (180 days).
* `tagioo_q` — a short-lived flag (10 minutes) that tells the page an add/remove-to-cart event is waiting to be sent.

It saves the shopper's `_fbp`, `_fbc`, `_ttp`, `ttclid`, Google Analytics client ID and session ID (from the `_ga` cookies and your container's `FPID` cookie), IP address, user agent and consent choice as order meta so the server-side purchase hit can send them later.

You are responsible for telling shoppers about this tracking in your privacy policy and for choosing the cookie consent option your store needs.

== Installation ==

1. Make sure WooCommerce is installed and active.
2. In WordPress, go to **Plugins → Add New Plugin**, search for "Tagioo Server-Side Tracking", click **Install Now**, then **Activate**.
3. Go to **WooCommerce → Tagioo**.
4. **GTM:** enter your GTM container ID (`GTM-XXXXXXX`). If your theme or another plugin already adds GTM, untick **Inject GTM snippet** so it doesn't load twice.
5. **Server-side GTM:** enter your sGTM domain (for example `https://sgtm.yourstore.com`), your GA4 Measurement ID (`G-XXXXXXXXXX`) and a GA4 Measurement Protocol API secret. To create the secret, go to GA4 → Admin → Data streams → your web stream → Measurement Protocol API secrets → Create. The server-side purchase hit only runs when all three are filled in.
6. **Events:** all events are on by default. Untick any you don't want.
7. **Cookie consent:** leave it **Off**, choose **Show Tagioo consent banner**, or choose **Use my own cookie banner plugin** if your store already has one.
8. Click **Save Settings**.

= Check that it works =

1. Open a product page with GTM Preview mode (Tag Assistant) running. You should see a `view_item` event with the product's name, price and currency.
2. Place a test order and make sure it is paid or Processing. Within a few minutes the purchase should appear in GA4 Realtime, and in Meta Events Manager as a server event if your sGTM container sends to Meta.
3. If it doesn't, check **WooCommerce → Status → Logs** for entries with the source `tagioo`.

The server-side purchase hit is sent by WP-Cron, which runs when your site gets visits. On a store with very little traffic, a real server cron job makes the hit arrive sooner.

== Frequently Asked Questions ==

= Do I need a Tagioo account? =

No. The plugin works with any server-side GTM container you control. Tagioo is one way to host one.

= Does it work with HPOS (High-Performance Order Storage)? =

Yes. The plugin declares HPOS compatibility and reads and saves order data only through WooCommerce's own order functions.

= Does it work with the Cart and Checkout Blocks? =

Yes. Events fire on both the classic shortcode cart and checkout and on the Cart and Checkout Blocks, and the server-side purchase works the same way for both.

= Will a caching plugin stop the server-side purchase? =

No. The purchase is sent by a background task on your server when the order is paid, not by a page in the shopper's browser. The task uses WP-Cron, so on a quiet or heavily cached store a real server cron job makes it arrive sooner.

Page caching can affect ad click IDs: the plugin saves `fbclid` and `ttclid` when WordPress builds the landing page, and a page served from cache skips that. For the best matching, set your caching plugin not to cache URLs that contain `fbclid` or `ttclid`.

= What about cash on delivery and bank transfer orders? =

They are covered. A cash on delivery order is sent when it reaches Processing, which WooCommerce normally does as soon as it is placed. A bank transfer order stays On hold until you confirm the payment, and is sent when you move it to Processing.

= Is it GDPR friendly? Does it support Consent Mode? =

It gives you the tools, but how you use them is up to you. You can show Tagioo's Accept / Reject banner with Google Consent Mode v2 (denied until the shopper accepts) or read the choice from CookieYes, Complianz, Cookiebot, OneTrust or the WP Consent API.

Consent is off by default, so turn it on if your store needs it. The server-side purchase is still sent to your own sGTM container after a refusal, marked with the shopper's choice, and your container decides what to forward. Tagioo's Meta and TikTok server tags skip purchases marked as denied. If you use other tags, set them up to respect the `consent_marketing` value, or skip the hit with the filter described below. No plugin makes a store compliant by itself, so check with your legal adviser.

= Will purchases be counted twice? =

No. The browser purchase event and the server-side hit share the same `event_id` (the WooCommerce order ID), which Meta and TikTok use to keep only one of them. Make sure your browser pixel tags in GTM pass the `event_id` from the dataLayer. Both hits also carry the same GA4 `transaction_id`.

= Does it send to Meta and TikTok directly? =

No. The plugin sends the purchase to your own server-side GTM container, and the tags in that container send it to the Meta Conversions API, the TikTok Events API, GA4 or anywhere else you choose. You need those tags in your container for the data to arrive.

= Can I change or skip the server-side hit? =

Yes. Use the `tagioo_server_purchase_params` filter. Return modified parameters, or `false` to skip the hit for an order.

= Where do I see errors from the server-side hit? =

The plugin tries each purchase up to five times, waiting a little longer each time (1, 2, 3 and 4 minutes). Failed attempts are logged in WooCommerce → Status → Logs under the source `tagioo`.

== Screenshots ==

1. Purchases still reach Meta, GA4 and TikTok when the browser pixel is blocked.
2. Setup in WooCommerce: add your GTM container, sGTM domain and GA4 IDs.
3. A complete GA4 ecommerce dataLayer, including Cart and Checkout Blocks.
4. Cookie consent with Google Consent Mode v2, or your existing consent plugin.
5. Orders by ID in the optional Tagioo dashboard: check that each paid order was sent once.

== Changelog ==

= 2.7.4 =
* The server-side purchase now carries the shopper's own Google Analytics client ID and session ID, saved at checkout, so GA4 can connect the order to the visit that led to it instead of listing it as Unassigned. Orders without those cookies are sent as before.
* Added a review notice on the Tagioo settings page only.

= 2.7.3 =
* Phone numbers typed with the country code but without "+" are no longer given the code twice in countries with short numbers, such as Singapore, Hong Kong, Qatar or Norway.
* Order values are rounded to the store currency's own decimals (3 for KWD, BHD, OMR and JOD; none for JPY).

= 2.7.2 =
* The server-side purchase now carries the shopper's TikTok identifiers: the TikTok Pixel's _ttp cookie and the ttclid from the ad click's landing page, so TikTok can match and attribute the order.

= 2.7.1 =
* Tested with WooCommerce 11.3 and WordPress 7.1.

= 2.7.0 =
* Renamed to Tagioo Server-Side Tracking for WooCommerce.
* Inline scripts and styles now use the WordPress script and style APIs.
* Escaping and input sanitizing hardened throughout.
* Phone numbers sent for ad matching now get the right country code for every country (WooCommerce's calling-code table), including Bangladesh (+880), North America and the Caribbean (+1), Russia and Kazakhstan (+7) and Italian landlines. The store's base country is used when an order has no billing country.
* Server-side hit errors now go to WooCommerce → Status → Logs.

= 2.6.0 =
* Optional cookie consent: Tagioo banner with Google Consent Mode v2, or read an existing banner plugin.
* Optional "wait for consent" GTM loading.

= 2.5.0 =
* Added `view_item_list`, `search`, `view_cart`, `remove_from_cart`, `add_shipping_info` and `add_payment_info` events.

== Upgrade Notice ==

= 2.7.3 =
More accurate phone matching for shoppers outside Bangladesh, and correct values for 3-decimal and 0-decimal currencies.

= 2.7.2 =
Better TikTok matching for server-side purchases. No settings change.

= 2.7.1 =
Compatibility update for WooCommerce 11.3. No settings change.

= 2.7.0 =
Security hardening and a fix for Bangladesh phone numbers sent to Meta.
