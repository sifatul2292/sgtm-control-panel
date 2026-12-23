# Video 2: Shopify server-side tracking, done by yourself in 10 minutes (founding offer)

Status: script written 2026-12-22. Not recorded yet. About 7 minutes.

**Goal:** show a Shopify owner that they can set up server-side tracking for Meta, Google Ads,
TikTok and GA4 on their own, without an agency or a developer. Then sell the founding offer
(tagioo.com/founding): **$3 first month on any plan, free setup if they'd rather not do it, price
locked after month 1, first 25 stores**.

**How it differs from Video 1** (`shopify-setup-video.md`, the 12-minute tutorial): Video 1 teaches
every click for GA4 + Meta. This one is a promo. It moves fast, shows all four ad platforms
working (as tested on alurkohv on 2026-12-22), compares the effort with "the usual way", and
ends on the offer. Both can link to each other.

**Model:** the long Shopify server-side tagging tutorials (the Stape + GTM walkthrough the owner
shared, about 37 minutes). We don't name Stape, other channels or their templates. We describe
"the usual way" in general terms only, and we say nothing about it that we can't show is true.

## What the viewer must come away with

1. "The usual way" is long: two GTM containers, a hosting account, a store plugin, custom pixel
   code, filling variables by hand, fixing checkout URLs, testing that breaks at checkout.
2. With Tagioo it's an app install, one DNS record, and importing files that are already filled in.
3. It works: every event reaches Meta, TikTok, Google Ads and GA4, with no double counting.
4. Founding offer: $3 for the first month. And if you'd still rather not do it, we do it free.

## Packaging

**Title (pick one):**
1. Shopify Server-Side Tracking in 10 Minutes, No Developer (Meta, Google Ads, TikTok)
2. I Set Up Shopify Server-Side Tracking Without an Agency. Here's How
3. Stop Losing Shopify Sales in Meta & TikTok: Easy Server-Side Setup

Recommended: **1**. It's the search phrase plus the two objections (time, needing help).

**Thumbnail:** left side, a long messy checklist with a red X: "37 MIN · 2 CONTAINERS · CUSTOM
CODE". Right side, a short list with a green tick: "10 MIN · NO CODE". Small Meta, Google Ads,
TikTok and GA4 logos along the bottom. Corner sticker: "$3 FIRST MONTH".

**Search tags:** shopify server side tracking, shopify conversions api, meta capi shopify, tiktok
events api shopify, google ads enhanced conversions shopify, server side gtm shopify, shopify
tracking without developer, shopify purchases not showing in meta

## Before you record (checklist)

- **Do a full dry run first** on the recording store. Today's end-to-end proof (2026-12-22) was on
  alurkohv, which was set up through the Tagioo dashboard's **Setup guide** (web + server
  templates). Check on the recording store, before filming:
  - Does **Download server container template** in the app already include Google Ads and TikTok
    once they're added in the Setup guide? The local `server.js` doesn't have that handler (the VPS
    runs newer code), so this wasn't confirmed. If it doesn't, film section 3:50 as written
    (Setup guide → Generate templates). If it does, cut 3:50 to "add the IDs in the Setup guide,
    download the template again".
  - After importing, open the variable **Tagioo - Google Ads phone (E.164 hash)** in the server
    container. Its type must be **Tagioo Phone E.164 Hash**. On 2026-12-22 a re-import linked it
    to the TikTok template, which broke TikTok (400s) and the Ads phone hash. If it's wrong, fix
    it before filming, and keep that fix off camera.
- Use a **development store** where Tagioo was never installed, with a custom domain you can add a
  DNS record to. Use a neutral subdomain on screen (`go.yourstore.com`), not `track`/`sgtm`.
- Have ready: GA4 Measurement ID, Meta Dataset ID + a fresh CAPI token, Google Ads conversion ID
  + Purchase/Add to Cart/Begin Checkout labels, TikTok Pixel ID + a fresh access token.
- **Test codes for the proof shots:** Meta Test Event Code and TikTok Test Event Code go in the
  Setup guide fields. In Meta's Test events page you must first pick **Website** in the channel
  dropdown, or nothing shows.
- **Never show a token, Container Config, or the downloaded template file on screen** (the server
  template contains the Meta and TikTok tokens). Blur every paste. Revoke the tokens after
  recording.
- Remove Shopify's Facebook & Instagram pixel, Google & YouTube app and TikTok app tracking on the
  test store, or events count twice (and you'd be filming a double-count).
- Pay with Bogus Gateway (dev store) or COD, and cancel the test order after.
- 1920×1080, zoom 110–125%, clean browser profile, no bookmarks bar or extension icons.
- Check the founding offer is still live on the day (countdown on /founding). If it has ended,
  re-cut the 6:10 section.

## Chapters (paste in the YouTube description)

```
0:00 Why Meta, TikTok and Google Ads miss your Shopify sales
0:35 The usual server-side setup (and why most stores give up)
1:20 Step 1: Install Tagioo and create your free workspace
1:50 Step 2: Your server container and one DNS record
3:00 Step 3: Import one template and publish
3:50 Add Google Ads and TikTok
4:40 Proof: a real test order in Meta, TikTok, Google Ads and GA4
5:50 No double counting
6:10 Founding offer: $3 first month + free setup
6:50 Recap
```

## Script and shot list

Voiceover is written to be read aloud: short sentences, about 150 words per minute. **[SCREEN]** =
what to record. **[EDIT]** = what to add in the edit. **Bold** button names are the exact words on
screen; check them on the day.

### 0:00 Hook (≈35 s)

**[SCREEN]** Shopify Orders page next to Meta Ads Manager purchases for the same week. Use the test
store, or a mock-up clearly labelled "example".

> Shopify says you made a hundred and twenty sales this week. Meta says ninety-four. TikTok says
> even fewer.
>
> Your ads didn't fail. They just never heard about those sales. Ad blockers, Safari and iOS all
> cut off the browser pixel.
>
> The fix is server-side tracking. And in this video I'll show you how to set it up on Shopify
> yourself, in about ten minutes, without a developer.

**[EDIT]** Red "-26 sales" between the two numbers. Label "example numbers".

### 0:35 The usual way (≈45 s)

**[SCREEN]** Animated checklist that keeps growing and scrolling. No screenshots of other tools,
just the list, ticking up a timer to "≈ 37 min".

> If you've looked into this before, you've probably seen the usual setup.
>
> Create a hosting account. Create two Google Tag Manager containers, a web one and a server one.
> Add two DNS records. Install a store plugin. Paste custom pixel code into Shopify. Download two
> templates and fill in every ID and token by hand. Then find out the GTM preview doesn't work on
> checkout, and fix the checkout page URLs yourself.
>
> That's a forty-minute tutorial if everything goes right. Most store owners hire someone, or give
> up.
>
> Here's the Tagioo way.

**[EDIT]** Checklist items (on screen, not narrated in full): hosting account · web container ·
server container · 2 DNS records · store plugin · custom pixel code · 2 templates · fill variables
by hand · preview breaks at checkout · fix checkout URLs. Then a hard cut to a short list:
**"Install app · 1 DNS record · Import · Done"**.

### 1:20 Step 1: Install and create your workspace (≈30 s)

**[SCREEN]** apps.shopify.com → search "Tagioo" → **Tagioo Server‑Side Tracking** → **Install** →
approve → app opens → **Create my free Tagioo workspace** → workspace banner appears.

> Step one. Install Tagioo Server-Side Tracking from the Shopify App Store.
>
> The app opens right inside Shopify. Click "Create my free Tagioo workspace". No sign-up form, no
> card. It already added its tracking pixel and a paid-order webhook to your store, so you don't
> paste any code.

**[EDIT]** Pin a 3-step tracker in the corner: "1 Install · 2 Domain · 3 Import". Tick 1. Callout:
"No custom pixel code".

### 1:50 Step 2: Server container and one DNS record (≈70 s)

**[SCREEN]**
1. New tab: tagmanager.google.com → **Create container** → target **Server** → **Manually provision
   tagging server** → copy Container Config (blurred).
2. Back in the app, **Add a tracking container for this store**: **Tracking subdomain**
   `go.yourstore.com`, **Server container config** (blurred), **GA4 Measurement ID**, **Meta Pixel
   ID**, **Meta Conversions API access token** (masked) → **Add container and connect**.
3. Setup → **1. Tracking domain**: copy the CNAME target → DNS provider: CNAME `go` → target
   (Cloudflare: DNS only) → back in the app → **Check DNS** → status turns live.

> Step two. In Google Tag Manager, create one container and choose Server. Pick "Manually provision
> tagging server", because Tagioo hosts it for you. Copy the config.
>
> Back in Shopify, paste it, choose a subdomain of your store, and add your GA4 and Meta IDs. Pick
> a neutral name for the subdomain. Blockers look for names like "track" or "analytics".
>
> Click "Add container and connect". Tagioo starts your server.
>
> Now one DNS record. Copy the address the app shows, and add it as a CNAME at your domain
> provider. On Cloudflare, set it to DNS only. Back in the app, click Check DNS.
>
> That's your own first-party tracking domain. Blockers and Safari treat it far better than a
> third-party pixel.

**[EDIT]** Cut the waits. Blur the config and token. Callout: "Only 1 DNS record · only 1 container".
Tick 2.

### 3:00 Step 3: Import one template and publish (≈50 s)

**[SCREEN]** App Setup → **2. Server container template** → **Download server container template**
(don't open the file) → GTM server container → **Admin → Import container** → choose file →
existing workspace → **Merge** → **Confirm** → **Submit** → **Publish**. Then the tag list, names
only.

> Step three. Download the server container template. Your IDs and tokens are already inside, so
> there are no variables to fill in. Keep this file private.
>
> In Tag Manager: Admin, Import container, choose the file, Merge, then Submit and Publish.
>
> That's it. Meta's Conversions API and GA4 are live, from your own domain.

**[EDIT]** Card: "No variables to fill in". Tick 3. Don't open any tag that shows a token.

### 3:50 Add Google Ads and TikTok (≈50 s)

Film per the dry run (see the checklist). Version A, the path tested on 2026-12-22:

**[SCREEN]** App → **Open Tagioo dashboard** → **Setup guide** → platform Shopify → **Select
Destinations**: tick **Google Ads** and **TikTok Events API** → fill **Google Ads Conversion ID**,
**Google Ads Purchase Label**, Add to Cart and Begin Checkout labels, **TikTok Pixel ID**,
**TikTok Access Token** (blurred) → **Generate templates** → **server.json** (and **web.json** if
the dry run needs it) → import with Merge → publish.

> Running Google Ads or TikTok too? Open your Tagioo dashboard from the app and go to the Setup
> guide. Tick Google Ads and TikTok, paste your conversion ID, your labels and your TikTok pixel
> and token, and generate the templates.
>
> Import them the same way: Merge, then publish.
>
> Tagioo also prepares your customer data for matching: emails, names and phone numbers are hashed
> on your server, and phone numbers get the right country code. That's what Google Ads enhanced
> conversions and TikTok need to match a sale to an ad click.

**[EDIT]** Callout: "Enhanced conversions ready". Blur the token.

### 4:40 Proof: a real test order (≈70 s)

**[SCREEN]**, all from the 2026-12-22 run, re-filmed on the recording store:
1. Store: view a product → **Add to cart** → checkout → place the test order.
2. Meta Events Manager → **Test events** (channel **Website**): PageView, View content, Add to cart
   from **Browser** and **Server** with the same Event ID and a **Deduplicated** badge; then
   Initiate checkout, Add payment info and **Purchase** from Server. Open the Purchase: value,
   currency, content_ids, and the list of user data keys.
3. TikTok Events Manager → Test events: View content, Add to cart, Initiate checkout, Add payment
   info, Purchase, all **Server**. Open Initiate checkout: the real `/checkouts/…` URL and the value.
4. GTM server Preview (app **Test & debug → Start GTM Preview**): the purchase event, Tags tab shows
   **Google Ads - Purchase** succeeded, and the Request tab shows googleadservices.com **200**.
5. GA4 → **Realtime**: the purchase with its value.

> Now the part that matters: does it work? I'll view a product, add it to the cart and place a
> test order.
>
> Meta. Every storefront event arrives twice, from the browser and from the server, with the same
> event ID, so Meta merges them and counts it once. Checkout and purchase come from the server,
> with the value, the currency, the product and eleven pieces of customer data for matching.
>
> TikTok. Every step of the funnel, from the server. Even the checkout page shows its real address,
> which a lot of Shopify setups get wrong.
>
> Google Ads. The purchase conversion was accepted. Add to cart and begin checkout too.
>
> And GA4 shows the sale in real time.
>
> One order. Four ad platforms. Counted once each.

**[EDIT]** Highlight the matching Event IDs and the "Deduplicated" badge, the Purchase value, and
the TikTok checkout URL. A 2×2 grid of ticks (Meta · TikTok · Google Ads · GA4) to close the
section. Don't show Google Ads Remarketing rows on checkout events: they show "Failed" by design
(Shopify's checkout sandbox) and would confuse viewers.

### 5:50 No double counting (≈20 s)

**[SCREEN]** Shopify **Settings → Customer events**: only the Tagioo app pixel.

> One rule: let one tool send each platform's events. If Shopify's Facebook, Google or TikTok apps
> also send purchases, turn their tracking off, or every sale counts twice.

### 6:10 Founding offer (≈40 s)

**[SCREEN]** tagioo.com/founding: hero, the $3 card, the "Only 25 stores" badge. Then the app's
**Plan & billing** page with the **Founding offer · $3 first month** pill.

> And now the offer. We're looking for our first twenty-five Shopify and WooCommerce stores.
>
> As a founding store, your first month on any plan is three dollars. After that you pay the
> normal price, locked for as long as you stay. Cancel anytime.
>
> And if after this video you'd still rather not do it yourself, that's fine. Book a free setup
> call and we'll set the whole thing up for you, at no cost.
>
> All we ask is honest feedback after two weeks.

**[EDIT]** Big "$3" on screen. Lower-third: "Offer as of Dec 2026 · details at tagioo.com/founding".
If the offer ends, cut this section and the thumbnail sticker.

### 6:50 Recap and call to action (≈20 s)

**[SCREEN]** The app's Home page with **Tracking is on** and setup progress all done. End on the
/founding page.

> So: install the app, add one DNS record, import a template that's already filled in. Your sales
> now reach Meta, TikTok, Google Ads and GA4 from your own domain.
>
> The links are in the description. Claim your three-dollar month at tagioo.com/founding.

**[EDIT]** End screen: Video 1 (full tutorial) and subscribe. Lower-third: tagioo.com/founding.

## YouTube description

```
Set up server-side tracking on your Shopify store yourself, in about 10 minutes, with no developer:
Meta Conversions API, TikTok Events API, Google Ads enhanced conversions and GA4, from your own
tracking domain, each sale counted once.

Founding offer (first 25 stores): $3 first month on any plan, free done-for-you setup, price
locked after month 1. Cancel anytime.
https://tagioo.com/founding

Install Tagioo Server-Side Tracking (free workspace, no card):
https://apps.shopify.com/tagioo-tracking

Full step-by-step tutorial: <Video 1 link>
Written guide: https://tagioo.com/blog/shopify-server-side-tracking

What you need:
- A custom domain on your Shopify store, and access to its DNS (one CNAME record)
- A Google Tag Manager account (free)
- Your Meta, GA4, Google Ads and/or TikTok IDs

<chapters from above>
```

## Pinned comment

> Want us to do it for you instead? Founding stores get free setup: https://tagioo.com/founding
> Stuck on a step? Reply with the timestamp (never paste a token or Container Config) and we'll help.

## Shorts to cut (9:16)

1. **"Why Meta shows fewer Shopify sales"**: 0:00–0:35 hook. Ends: "Full setup on our channel."
2. **"37 minutes vs 10 minutes"**: 0:35–1:20, the growing checklist vs the short one.
3. **"Proof: one order, four ad platforms"**: 4:40 section, the 2×2 tick grid at the end.
4. **"$3 first month"**: 6:10 section only. Pin the /founding link.

## After recording

- Revoke the Meta and TikTok tokens used on screen. Cancel the test order and the test plan.
- Upload, then add the video ID to `content/marketing.json` if it should appear on the site, and
  link it from /founding (hero or FAQ) and from Video 1's end screen.
- Check for every claim that the recording proves it: "Deduplicated" badge, Purchase value, the
  TikTok checkout URL, the Google Ads Purchase 200. Re-film any section that didn't.
