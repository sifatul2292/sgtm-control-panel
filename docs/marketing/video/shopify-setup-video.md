# Video 1: Shopify server-side tracking setup with the Tagioo app

Status: script written 2026-12-04, **updated 2026-12-08 to the current app flow** (all setup now
happens inside the Shopify app; no connection code, no Setup Assistant; plans billed by Shopify
with the $3 founding first month), then **re-ordered the same day to follow the chapter structure
of the Analytics Mania Stape video** the owner is using as a model (see "Model video" below). Not
recorded yet. Long-form YouTube tutorial, about 12 minutes. It doubles as the promo video for the Shopify App Store listing (use the first 2 minutes
plus the result screen).

What changed from the 2026-12-04 draft (checked against app branch `feat/billing-api-live`
4f6487c = live image, and the panel's Shopify app endpoints):

| Old script | Now |
|---|---|
| Listing called "Tagioo Tracking" | Listing title is **Tagioo Server‑Side Tracking** (apps.shopify.com/tagioo-tracking) |
| Add container + DNS in the Tagioo dashboard | In the app: **Add a tracking container for this store** form → **Add container and connect** |
| Setup Assistant → Generate templates → server.json | In the app: **Finish setup → 2. Server container template → Download server container template** (file `tagioo-server-template.json`) |
| Generate connection code, paste it in Shopify | Removed (Oct 27, Shopify review). The form connects the store directly |
| "Google Ads and TikTok work the same way" | The app template has **GA4 + Meta only** (Meta optional). Don't promise Google Ads/TikTok in this video |
| Meta shows Purchase from "Browser and Server" | The app pixel sends to your sGTM, so Meta receives **server** events only. Dedup proof = Tagioo **Conversion Inspector** row "Browser + Server" (1 order = 1 purchase) |
| "Free for 15,000 events every month" | Free = first **15,000 events per 30-day cycle**, tracking **pauses** at the limit. Paid plans chosen **in the app**, billed by Shopify; founding stores pay **$3 first month** on any plan |

## Packaging

**Title (pick one):**
1. Shopify Server-Side Tracking Setup (Meta CAPI + GA4) in 10 Minutes
2. How to Set Up Facebook Conversions API on Shopify (Server-Side, 2026)
3. Stop Losing Shopify Purchases in Meta Ads: Server-Side Tracking Setup

Recommended: **1**. It matches what people search for ("shopify server side tracking",
"conversions api shopify") and promises a result with a time.

**Thumbnail:** Shopify bag logo → arrow → Meta + GA4 logos. Big text: **"FIX MISSING PURCHASES"**.
Small corner tag: "10 MIN SETUP". Your face optional; if used, looking at the text.

**Search tags:** shopify server side tracking, shopify conversions api, facebook conversions api
shopify, meta capi shopify, shopify ga4 server side, server side gtm shopify, shopify tracking
2026, shopify purchases not tracking

## Before you record (checklist)

- Use a **development store where Tagioo has never been installed**, not a customer's store and
  not `tagioo-test-store` (it is already linked to the review workspace, so you would not see
  "Create my free Tagioo workspace"). Charges on development stores are automatic test charges.
- Install with the store's **owner** login, and make sure that store email is **not** already a
  Tagioo account (otherwise the app asks you to sign in instead of creating a workspace).
- Have one cheap product and the **Bogus Gateway** (Settings → Payments → test gateway) for the
  test order. Card `1`, any future date, any CVV.
- A **domain you can add a DNS record to**, whose DNS panel shows nothing private. The tracking
  subdomain does not have to match the dev store's domain. Use a **neutral subdomain** on screen
  (this script uses `go.yourstore.com`), not `track`/`sgtm`/`analytics` (see 4:10). Note the CNAME target your account gets (the app shows it after the container is added).
- Prepare a **new Google Tag Manager Server container** (empty) — you create it on camera, but
  have the GTM account ready and signed in.
- Have your **GA4 Measurement ID** and **Meta Pixel ID** ready. Create a fresh Meta **Conversions
  API access token** for the recording, then **revoke it after recording**. The app form has no
  test event code field, so Meta's **Test events** tab will not show these server events; plan
  to show **Overview** after the wait instead.
- Fresh browser profile at 1920×1080, zoom 110–125% so text reads on a phone. Hide bookmarks bar,
  extensions and notifications.
- **Never show a real access token, connection code or Container Config on screen.** The Container
  Config box in the app is plain text: blur it in the edit or cut while pasting. The Meta token
  field is masked, but blur the paste anyway. **The downloaded server template contains the Meta
  token**: never open the file on screen, and don't open the Meta tag in GTM after the import.
- Turn off the Shopify **Facebook & Instagram** channel's data sharing for the test, or explain it
  (section 10:50), so the test order doesn't double count.
- Container creation and SSL can take a few minutes after DNS. Record in one sitting and cut the
  waits.
- Do the plan step (10:20) last. Choosing a plan on a development store creates a **test** charge;
  cancel it afterwards ("Cancel paid plan") so the dev workspace doesn't stay on a paid plan.
- Install the **ModHeader** (or similar) extension in the recording profile only if you film the
  optional Server Preview part (6:40); hide its icon.

## Model video: Analytics Mania "Server-side Tagging for Shopify (2026) | SGTM for Shopify with Stape"

https://www.youtube.com/watch?v=bDgKcolJfJ0 (37:38, 2025-10-07). We follow its chapter order so
viewers who know that tutorial can follow ours, but **use our own words and screens** — don't
copy its narration, visuals or the Stape templates. Don't name Stape or Analytics Mania in the
video. Its steps mapped to Tagioo:

| Their chapter | What they do | Tagioo version (this script) |
|---|---|---|
| 00:00 Intro | Store needs a custom domain | Same requirement: say it in the intro |
| 00:14 Create account + container | Sign up on the host's site, pick region and plan, create GTM server container (manual provisioning), paste Container Config | Install the app → **Create my free Tagioo workspace** (no sign-up, no card) → GTM server container (manual provisioning) → paste Container Config in the app form |
| 03:02 Map custom domain | Neutral subdomain (not `sgtm`/`analytics`), **2 CNAME records**, Cloudflare proxy off, verify | Same naming advice, **1 CNAME**, Cloudflare DNS only, **Check DNS** in the app |
| 06:55 Install the Shopify plugin | Plugin injects a **web GTM container**; enter web container ID; custom domain | Not needed: **no web GTM container**. The app pixel sends events straight to your subdomain |
| 09:01 Data Layer | Enable ecommerce data layer, paste a **Custom Pixel** in Customer events | Not needed: the app installs its own pixel. Show it in **Settings → Customer events** |
| 10:26 Import templates + configure | Import a web **and** a server template, fill GA4 ID, Meta pixel ID, Meta token, server URL and Google Ads ID/labels by hand | One **server** template from the app, IDs already filled in; Merge → publish. Google Ads is **not** in the app template — out of scope |
| 17:15 Testing | Server + web Preview, GA4 DebugView, web Preview fails at checkout → publish, DevTools network "collect", `debug_mode` trick on the server GA4 tag | Test order → app **Last backend order**, Tagioo **Event Logs** + **Conversion Inspector**, DevTools network "collect" (requests go to your subdomain, checkout included), GA4 Realtime, Meta Overview. Optional: Tagioo **Start Server Preview** + GTM Server Preview |
| 25:45 Fixing page_location | Checkout events carry a sandbox URL; add data-layer variable + trigger change | Not needed: the app pixel sends the **real page URL** (incl. checkout) as `dl`. Show it in the network request |
| 32:18 Custom Loader + Cookie Keeper | Paid power-ups against blockers and short cookie lifetimes | Short note: no GTM/gtag script loads in the browser at all for the Shopify app; don't promise a cookie feature in this video (not verified for the app flow) |
| 35:31 Summary | Recap of ~10 steps | Recap of 5 steps, plan choice, double-count warning |


## Chapters (paste in the YouTube description)

```
0:00 Why Shopify loses purchases in Meta and GA4
0:50 What we're setting up (and what you need)
1:40 Install Tagioo from the Shopify App Store
2:15 Create your free Tagioo workspace
2:40 Create the GTM server container
3:30 Add your tracking container in the app
4:10 Map your tracking subdomain (one DNS record)
5:10 No data layer or custom pixel needed
5:40 Import the server template into GTM and publish
6:40 Testing: test order, Event Logs, GA4 and Meta
9:10 Checkout page URLs: already correct
9:40 Ad blockers and the browser
10:20 Choose a plan
10:50 Avoid double counting with the Facebook & Instagram app
11:30 Recap
```

## Script and shot list

Voiceover is written to be read aloud: short sentences, about 150 words per minute. **[SCREEN]**
= what to record. **[EDIT]** = what to add in the edit. Button and heading names in **bold** are
the exact words on screen.

### 0:00 Hook: why purchases go missing (≈50 s)

**[SCREEN]** Side by side: Shopify Orders (say 120 orders) and Meta Ads Manager purchases (say 94).
Use your test or demo numbers, or a mock-up clearly labelled "example".

> Your Shopify admin says 120 orders. Meta says 94. GA4 says something else again.
>
> Those missing sales aren't gone. Your ads just never heard about them. Browser pixels get
> blocked by ad blockers, cut short by Safari and iOS, and lose the purchase when the thank-you
> page doesn't load.
>
> In this video I'll set up server-side tracking on a Shopify store, so every paid order reaches
> Meta and GA4 from your own tracking domain. No code, no web container, no custom pixel. Let's go.

**[EDIT]** Red "-26 purchases" label between the two numbers. Quick zoom on each number. Label
"example numbers".

### 0:50 What we're setting up, and what you need (≈50 s)

**[SCREEN]** Simple diagram (same SVG as the blog post):
Shopify store → app pixel + paid-order webhook → `go.yourstore.com` (Tagioo-hosted GTM server
container) → Meta CAPI, GA4. Then a "You need" card.

> Here's the plan. The Tagioo app adds two things to your store. A Shopify app pixel, for page
> views, product views, add to cart and checkout. And a paid-order webhook, so Shopify itself tells
> us about every paid order, even if the customer closes the tab.
>
> Both go to a subdomain of your own store domain. That runs a Google Tag Manager server
> container, which Tagioo hosts for you. From there, events go to Meta's Conversions API and GA4.
>
> You need four things: a custom domain on your store, a Google Tag Manager account, access to
> your domain's DNS, and your GA4 and Meta pixel IDs.

**[EDIT]** "You need" card: custom domain · GTM account · DNS access · GA4 ID + Meta pixel ID +
CAPI token.

### 1:40 Install the app (≈35 s)

**[SCREEN]** apps.shopify.com → search "Tagioo" → **Tagioo Server‑Side Tracking** listing →
**Install** → pick the dev store → approve the permissions screen.

> Start in the Shopify App Store. Search for Tagioo and open Tagioo Server-Side Tracking. Click
> Install.
>
> Shopify shows what the app can access: orders, so paid purchases reach your ad platforms, and
> customer events, so it can add the tracking pixel. Approve it.

**[EDIT]** Callout on the permissions: "orders = paid-order webhook · pixels = storefront events".
(Check the exact permission wording on the day and match the callout to it.)

### 2:15 Create your free Tagioo workspace (≈25 s)

**[SCREEN]** Embedded app, section **Set up Tagioo for this store** → click **Create my free
Tagioo workspace** → green banner **Tagioo workspace: …** → the **Add a tracking container for
this store** form appears.

> The app opens inside Shopify. Click "Create my free Tagioo workspace". No separate sign-up, no
> region to pick, no card.
>
> Now the app asks for a tracking container. For that we need one thing from Google Tag Manager.

**[EDIT]** Pin a 4-step checklist in the corner for the rest of the video and tick it off:
"1 Container · 2 DNS · 3 Template · 4 Test".

### 2:40 Create the GTM server container (≈50 s)

**[SCREEN]** New tab: tagmanager.google.com → your account → **Create container** → name it →
target platform **Server** → Create → **Manually provision tagging server** → copy the
**Container Config** (blur it).

> In a new tab, open Google Tag Manager. Create a container, give it your store's name, and choose
> Server as the target platform.
>
> Google offers to set up the server on Google Cloud for you. Choose "Manually provision tagging
> server" instead, because Tagioo hosts it. Copy the Container Config. That long string tells
> Tagioo which container to run. Treat it as private.
>
> You only need this one server container. No web container.

**[EDIT]** Blur the config. Arrow on "Manually provision tagging server". Note on screen: "Lost
it? Admin → Container settings".

### 3:30 Add the tracking container in the app (≈40 s)

**[SCREEN]** Back to the Shopify tab. Fill the form:
**Tracking subdomain** `go.yourstore.com` → **Server container config** (paste, blurred) →
**GA4 Measurement ID** → **Meta Pixel ID (optional)** → **Meta Conversions API access token
(optional)** (masked) → **Add container and connect** → page changes to **Tracking is connected**.

> Back in Shopify. Type your tracking subdomain; more on the name in a second. Paste the Container
> Config and add your GA4 Measurement ID.
>
> For Meta, add your Pixel ID and a Conversions API access token. You create the token in Meta
> Events Manager: open your pixel, Settings, Generate access token.
>
> Click "Add container and connect". Tagioo creates the server container and connects this store
> in one step.

**[EDIT]** Blur the Container Config and any visible token characters. Tick "1 Container".

### 4:10 Map your tracking subdomain (≈60 s)

**[SCREEN]** Zoom on the subdomain. Then **Finish setup → 1. Tracking domain**: "add a CNAME record
for go.yourstore.com that points to …". Copy the target. DNS provider: add CNAME `go` → target.
Cloudflare: **DNS only** (grey cloud). Back in the app: **Check DNS** → status badge turns live.

> About the name. The field suggests "track", but pick something neutral, a short word that
> doesn't say tracking or analytics. Some blockers look for names like that.
>
> Under Finish setup, the app shows one DNS record. At your domain provider, add a CNAME. Name: go.
> Target: the address shown here. If you use Cloudflare, set it to DNS only, the grey cloud, not
> proxied. One record, that's all.
>
> Back in the app, click Check DNS. Tagioo then starts the server and issues the SSL certificate.
> With Cloudflare it's usually a minute or two; some DNS providers take longer.
>
> Your own subdomain makes the tracking first-party. Ad blockers and Safari treat it far better
> than a third-party pixel.

**[EDIT]** Cut the wait. If DNS isn't seen yet, show the message, wait, click Check DNS again.
Show the final live badge. Tick "2 DNS".

### 5:10 No data layer or custom pixel needed (≈30 s)

**[SCREEN]** Shopify admin → **Settings → Customer events**: the Tagioo app pixel listed as
connected. No custom pixel.

> If you've followed other server-side guides, this is where you'd add a web container, a data
> layer and a custom pixel with pasted code. You can skip all of that.
>
> Here in Customer events, the Tagioo app pixel is already connected. It sends page views, product
> views, add to cart, checkout and purchase straight to your subdomain.

### 5:40 Import the server template into GTM (≈60 s)

**[SCREEN]** App: **2. Server container template** → **Download server container template**
(don't open the file). GTM server container → **Admin → Import container** → choose the file →
existing workspace → **Merge** (Rename conflicting) → **Confirm** → **Submit** → **Publish**.
Then the tag list (names only).

> Next, the app's server container template. Click "Download server container template". It
> already has your GA4 and Meta settings inside, so there are no variables to fill in. Keep the
> file private, like a password.
>
> In Google Tag Manager, open the server container. Admin, Import container, choose the file. Pick
> your existing workspace and choose Merge. Confirm, then Submit and Publish.
>
> The GA4 and Meta Conversions API tags are now live.

**[EDIT]** Card: "One template · IDs already filled in · no web container". Tick "3 Template".
Don't open the Meta tag.

### 6:40 Testing (≈150 s)

**[SCREEN]**, in this order:
1. Store front with DevTools open → **Network**, filter `collect` → view a product → add to cart
   → checkout → pay with Bogus Gateway. Click one request: it goes to `go.yourstore.com/g/collect`,
   `en=view_item`, `add_to_cart`, `begin_checkout` … `purchase`.
2. Shopify app: **Last backend order** shows the order time.
3. **Open Tagioo dashboard** (signs you in, new tab) → **Event Logs**: the funnel events. Then
   **Conversion Inspector**: the order as one row labelled **Browser + Server**.
4. GA4 **Realtime**: purchase with the order value.
5. Meta Events Manager → **Overview** (after the wait): Purchase, connection method **Server**.
6. *(Optional, only if the dry run works)* Tagioo **Container Settings → Server Preview → Start
   Server Preview**; GTM server container **Admin → Container settings → Server container URL**
   = `https://go.yourstore.com`; GTM **Preview**; with ModHeader sending the
   `X-Gtm-Server-Preview` header from GTM's "Send requests manually", the store's hits and the
   firing GA4/Meta tags appear in the debugger.

> Now let's test. I'll open the browser's developer tools, Network tab, and filter for "collect".
>
> View a product, add it to the cart, and check out. Every event goes to our own subdomain,
> including the checkout steps. There's no preview mode that breaks at checkout here, because
> nothing runs in the browser except Shopify's own pixel. Pay with the test gateway.
>
> In the app, "Last backend order" now shows our order. That came from Shopify's paid-order
> webhook.
>
> Click "Open Tagioo dashboard". Event Logs shows the funnel: page view, view item, add to cart,
> begin checkout, purchase. In the Conversion Inspector, the order shows once, marked Browser plus
> Server: the pixel and the webhook both sent it, and it counted once.
>
> In GA4 Realtime, there's our purchase with the right value. Meta takes a little longer; after
> about twenty minutes, Events Manager shows the Purchase arriving from the server.

Optional Server Preview voiceover (use only if step 6 worked in the dry run):

> Want to see the tags fire? In your Tagioo dashboard, start Server Preview, set the server
> container URL in GTM, and click Preview. Every hit from the store shows up, with the GA4 and
> Meta tags firing.

**[EDIT]** Highlight the request URL (own subdomain), "Browser + Server", the value in GA4 and
the Meta connection method. Cut the Meta wait ("Meta can take up to 20 min"). Tick "4 Test".
**Do a dry run first**: Meta/GA4 receipt via the app has not been filmed before, and Server
Preview on an auto-enabled container is untested (the recording container would be the first).
If GA4 Realtime is slow, the model video's `debug_mode` tip (add an event parameter
`debug_mode` = `true` to the GA4 tag in the server container) makes DebugView work; remove it
after recording.

### 9:10 Checkout page URLs: already correct (≈30 s)

**[SCREEN]** DevTools: click the `begin_checkout` request → payload `dl` = the real
`https://yourstore.com/checkouts/…` URL. Then GA4 Realtime/DebugView page_location for the same
event if visible.

> One thing that trips up many Shopify setups: on checkout pages, tracking often reports a strange
> sandbox URL instead of your page, which breaks GA4 page reports. Here, the app pixel sends the
> real page address on every event, checkout included. Nothing to fix.

### 9:40 Ad blockers and the browser (≈30 s)

**[SCREEN]** Store front page source / Network: no googletagmanager.com, no gtag.js requests.
Only the requests to `go.yourstore.com`.

> And since the app pixel talks to your subdomain directly, the browser doesn't load Google Tag
> Manager or gtag scripts for this setup at all. There's simply less for blockers to catch, and
> paid orders still arrive through the webhook either way.

**[EDIT]** Only say "no gtm.js" if the store has no other GTM/GA install: check Network on the
dev store first.

### 10:20 Choose a plan (≈30 s)

**[SCREEN]** App: plan cards Starter / Pro (Recommended) / Enterprise with the pill **★ Founding
offer · $3 first month** → click **Start Pro for $3** → Shopify's approval page → Approve → app
shows **You're on Pro**.

> Your free workspace covers the first fifteen thousand events in each thirty-day cycle, which is
> plenty to test. When you're ready, pick a plan right here. It's billed on your Shopify invoice,
> and founding stores pay three dollars for the first month on any plan.

**[EDIT]** Lower-third: "Prices and offer as of Dec 2026 — see the app for current pricing." If
the founding offer ends, cut the "$3" sentence and the approval shots. On a dev store this is a
test charge; cancel it after recording.

### 10:50 Don't double count (≈40 s)

**[SCREEN]** Shopify admin → **Settings → Customer events**: the Tagioo app pixel and the
Facebook & Instagram pixel. Then the Facebook & Instagram channel's data sharing setting.

> One thing before you go. If you also use Shopify's Facebook and Instagram app, it may send its
> own Purchase events with a different ID. Meta can't merge those with ours, so the sale counts
> twice.
>
> Pick one owner for Meta events. If Tagioo sends them, lower the data sharing in the Facebook and
> Instagram channel, and keep the channel for your catalog and shop. The same goes for GA4: only
> one app should send the purchase. Check Customer events for old pixels too.

### 11:30 Recap and call to action (≈30 s)

**[SCREEN]** Back on the **Tracking is connected** screen, then the Tagioo Server‑Side Tracking
App Store listing.

> So: install the app, create the free workspace, add your server container and one DNS record,
> import one template, and test an order. No web container, no data layer, no custom pixel. Your
> purchases now reach Meta and GA4 from your own domain.
>
> The link to the app is in the description. If you get stuck, leave a comment and we'll help.
> And if you want to know why Meta still shows fewer sales than Shopify, watch this video next.

**[EDIT]** End screen: link to the "Meta purchases not matching Shopify" video (when made) and
subscribe button. Lower-third with the App Store URL.

## App Store promo cut (first ~2 minutes)

Use 0:00–1:40 (hook + diagram), then jump to the **Tracking is connected** screen and the Conversion
Inspector "Browser + Server" row (≈15 s), end on the listing. Keep the "$3" line out of the promo
cut so it never goes stale on the listing.

## YouTube description

```
Set up server-side tracking on Shopify in about 12 minutes: Meta Conversions API and GA4 from
your own tracking subdomain, with each purchase counted once. No code.

Install Tagioo Server-Side Tracking (free workspace, no card):
https://apps.shopify.com/tagioo-tracking

Written step-by-step guide: https://tagioo.com/blog/shopify-server-side-tracking
Why Meta shows fewer purchases than Shopify: https://tagioo.com/blog/meta-purchases-not-matching-shopify

What you need:
- Shopify admin access
- A Google Tag Manager account (free)
- Access to your domain's DNS (one CNAME record)
- Your GA4 Measurement ID, Meta Pixel ID and a Conversions API access token

<chapters from above>
```

## Pinned comment

> Stuck at a step? Reply here with the step number (and no tokens or Container Config, please) and
> we'll help. Most issues are the DNS record: in Cloudflare, make sure it's set to "DNS only".

## Shorts to cut from this video (9:16)

1. **"Why Meta shows fewer Shopify sales"** (0:00–0:50 hook + diagram). Ends: "Full setup on our
   channel."
2. **"Is your Shopify purchase counted twice?"** (10:50 section). Ends on the "one owner per event"
   line.
3. **"Proof it works"** (6:40 testing section: own-subdomain requests + Conversion Inspector "Browser + Server").

Use the motion-graphics style from the Tagioo ads for the Short intros if time allows.

## After recording

- Revoke the Meta access token used on screen.
- Cancel the test plan on the dev store; disconnect the store if you won't reuse it.
- Upload, then send the video ID so it can be embedded in the blog post and the App Store listing
  (Partner Dashboard → listing → promotional video; it currently uses the 2:35 reviewer video
  i9tUEC1NUtQ).
- Add the video to the panel's setup video slot if it replaces the current guide video
  (LX7BDDENcII, "How to Set Up Tagioo with Shopify in 10 Minutes" — older flow).
