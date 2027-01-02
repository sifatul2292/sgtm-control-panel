# CURRENT_WORK — SGTM Control Panel (Tagioo)

Living status doc. Update after meaningful progress. Last updated: 2027-01-01.
- 2027-01-02 Delete a customer and sign up again with the same email (owner asked), and "Set a password" for customers from the Shopify app. Deleting cancels the Paddle subscription first and stops if Paddle refuses; it runs under the DB lock; the workspace ID goes into `deletedTenantIds` and is never given out again (also not IDs that only have payments left). `account.passwordUnset` marks accounts made by the Shopify app (random password); Account settings > Password then offers an emailed link (`POST /api/customer/me/password-link`, always to the sign-in address). Everyone else gets the same link under Change Password. Shopify-made accounts from before this have no flag, so they see the normal form plus the link. `app.js?v=160`, `styles.css?v=89`. DEPLOYED 2027-01-02 (da59960) with `docs/deploy-2027-01-02e/panel.sh`; backup `/var/backups/tagioo-delete-20270102T074809Z`. Next panel deploy: BASE da59960. Live-only code now also sets `shopifyAppShops` in server.js and has a stricter `findShopifyWorkspace`; `app.js` and `styles.css` answer 302 without a session, so deploy checks must read them from disk. No real delete done live yet. Not done: deleting a store that pays through Shopify does not end its Shopify charge.
- 2027-01-02 `/founding` and `/foundingbd`: a browser signed in to another account is asked which one pays (owner hit "Your plan is managed in the Tagioo app in Shopify admin" with a new email). Before, the form ignored the typed email and used the signed-in account. The signup route answers 409 `signed_in` with that account's email and `shopify`; the checkout route gets the email the page showed and refuses another session; the session of a deleted workspace no longer blocks a sign-up. The pay step has "Use another email". `founding-checkout.js?v=12`, `founding.css?v=29`. DEPLOYED 2027-01-02 (32dec5f) with `docs/deploy-2027-01-02d/panel.sh`; backup `/var/backups/tagioo-account-20270102T072429Z`. 
- 2027-01-01 Shopify app asks for a plan right after the workspace is created (owner: "the app doesn't prompt the customer to pay"). DEPLOYED 2027-01-01, panel (44187c1) then app (405716f), with `docs/deploy-2027-01-01d/panel.sh` and `app.sh`. Backups `/var/backups/tagioo-plan-first-20270101T141604Z` and `/var/backups/tagioo-app-20270101T141646Z`; the old app container is kept stopped as `tagioo-shopify-app-before-405716f`. Panel: branch `feat/shopify-plan-first` (worktree `.claude/worktrees/plan-first`). App: branch `feat/plan-first-onboarding` (worktree `../tagioo-shopify-app-plan-first`, from `feat/bangladesh-starter-price`).
  - Flow: Workspace, Plan (skippable: "Continue free, 15,000 events", remembered in the browser), Connect store. Free setup call (Calendly and WhatsApp from `content/marketing.json`) on the form, Setup and the help box. Home on Free shows events used and a plan button.
  - A plan can now be approved BEFORE a container is connected. The app sends it with the app-signed workspace intent `store-billing`; the panel keeps it in `tenant.shopifyStoreBilling` (`syncShopifySubscription(tenantId, null, state)`) until the store connects. Uninstall, cancel and "Use a different Tagioo account" end it.
  - `billing-offer` also returns `usage`, `help` and `planBeforeConnect`. The app starts a charge before connecting only when `planBeforeConnect` is true, so the panel must always be deployed first.
  - New owner email when a Shopify store on Free approves its first paid plan (`notifyOwnerShopifyPlan`).
  - Fixed on the way: Polaris drops `variant="primary"` buttons inside a banner, so "Choose a plan" was missing from the "Tracking is paused" banner.
  - Checked: app tests 98/98, panel 372 pass with the same 30 older failures, and a browser walk of the real app and panel with a stand-in Shopify. The container calls (`create-container` and others) are live-only, so those were stand-ins too. Live: Home and Plan seen in the alurkohv Shopify admin (connected store on Free). Still to do: a fresh install on a test store, with a real plan approval before connecting. Next panel deploy: BASE = 44187c1.
- 2027-01-01 One design for every email (owner: "make all of the emails more professional"). DEPLOYED 2027-01-01 (ac88567) with `docs/deploy-2027-01-01c/panel.sh`; backup `/var/backups/tagioo-emails-20270101T073404Z`. Not yet seen in a real Gmail or Outlook inbox.
  - The live-only review email (`review-ask.js`, branch `feat/review-prompt`, still dry-run) gets the new frame but keeps its old button colour: move it to `email-template.js` before turning it on.
  - `email-template.js` holds the layout and the parts (`mailTitle`, `mailText`, `mailButton`, `mailDetails`, `mailBox`, ...). Build new emails from these, never with own inline styles; `sendEmail({ internal: true })` marks a notice for the owner (short footer). Tests that run an email function need `...mail` in their context.
  - The old footer "Server-side tracking for Bangladesh ecommerce" is gone: "Shopify and WooCommerce stores". No emojis, dashes or purple; dates and countries written out. Logo for emails: `public/assets/tagioo-logo-email.png` (thin white edge for dark mode), must be live before the emails are.
  - Sif's personal plain-text emails (refused payment, day 3, day 7) keep their own wording; only the refused-payment sign-off became "Founder, Tagioo".
- 2027-01-01 Payment fixes after three unpaid South African sign-ups (owner: "fix everything"). DEPLOYED 2027-01-01 (f7f6664) with `docs/deploy-2027-01-01b/panel.sh`; backup `/var/backups/tagioo-payfix-20270101T054914Z`. Google Pay is ON in the live Paddle account (owner approved).
  - Paddle's payment links (`/checkout?_ptxn=txn_...`, used by its reminder emails) opened `/login`. They now open `paymentLinkPage` without signing in; Paddle.js opens the window by itself.
  - A refused payment: help box under the form (`#claimFix`), one plain email from Sif to the customer (owner's own text, `paymentRefusedEmail`; names PayPal when it was PayPal), one alert to the owner. Closing the window only shows the help box; Paddle's own reminder covers the email. `tenant.paymentProblem` = `failed` or `closed`, shown in the customer list.
  - Owner alert for website sign-ups still unpaid after 30 minutes (`unpaidSignupTick`, once per customer, `tenant.unpaidAlertAt`). Goes to the payment notify email, else `CUSTOMER_SUPPORT_EMAIL`, else hello@tagioo.com.
  - `/founding` form: nothing preselected, store address required (`tenant.signupStoreUrl`), WhatsApp optional (saved with country code). Price with the visitor's own tax comes from Paddle.PricePreview; if it can't be read, a general tax note stays. `founding-checkout.js?v=9`, `founding.css?v=27`, `app.js?v=156`.
  - Tests: 360 pass, same 30 older failures. Browser run with a stand-in Paddle and mail; the tax figures were read from live Paddle (ZA $3.45 then $57.50 on Pro). No real payment made.
- 2026-12-31 Global `/founding` now has every section of the Bangla page, in English (owner asked) — DEPLOYED 2027-01-01 (97fedfd) with `docs/deploy-2027-01-01/panel.sh`; backup `/var/backups/tagioo-founding-20270101T045819Z`. Real $3 Paddle payment not tried on the new page. Page changes only; `server.js` differs by one CSS version number.
  - Added: free check under the form, Stape comparison, lit-up statement, own-store numbers, 4-step loop with the ROAS example, setup videos, moving from another service, "check us" cards, price cards that pick a plan (`data-plan`), after payment, 13 questions (JSON-LD must match), full footer, WhatsApp box and floating button, popup. The explainer video stays in the hero.
  - Shared by both pages: `founding-bd.css?v=12` (Bangla-only rules start with `html[lang="bn"]`) and `founding-bd.js?v=10` (`t(Bangla, English)`). `founding.js?v=16` adds the sales Meta misses.
  - Abroad Stape is cheaper per month ($20 or $17 against $30), and the page says so. Compare setup cost, not the monthly price. No links to the app listings (paid visitors stay on the page). Shopify video = LX7BDDENcII, the one the homepage uses.
- 2026-12-30 Bangladesh founding offer: Starter ৳499 first month, then ৳1,200/month, paid through EPS (owner asked) — DEPLOYED 2026-12-31 (panel 3371440, app bfdf857), EPS OFF. Hidden until EPS is on for everyone in production (`bdOfferPublic`; also shows on localhost).
  - Deploy 2026-12-31: `docs/deploy-2026-12-31/app.sh`, then `panel.sh` (`check | go | rollback`). While EPS is off `/foundingbd` goes to `/founding`, prices stay as before and Bangladesh Shopify stores pay $30. The live server still has code this branch lacks (`live-events.js`, `readShopifyHandoff`, `paused` in the Shopify billing offer) and 9 newer blog posts: `panel.sh` shows how to keep them. The offer tests must also pass against the live blog posts. Logged-in dashboard not looked at after the deploy.
  - Rules (`bdOfferAmount` in `eps-billing.js`): Bangladesh, Starter, monthly only, before any payment, once per workspace, first 25 stores (`BD_OFFER_LIMIT`, counted apart from the $3 offer). Pro/Enterprise stay ৳2,900/৳5,900.
  - Once EPS is on, Bangladesh gets no Paddle checkout; other countries get no EPS (except accounts already paying in BDT). Bangladesh Shopify stores still pay $3 then $30 on their Shopify bill, so `/founding` sends them to `/shopify`.
  - Pages: `marketing-region.js` markers `data-bd-offer` / `data-no-bd-offer` plus `withBdOfferPrices`. Write new "$3" text normally; Bangladesh gets ৳499 in its place ("US$3" is left alone).
  - Bangla page = `/foundingbd` (`public/founding-bd.html` + `founding-bd.css`), own URL since 2026-12-31 (owner asked). `/founding` sends Bangladesh there (302, query kept) while the offer is open; when it is closed `/foundingbd` goes to `/founding`. Opening it from abroad sets `tg_currency=BDT`, same as `/bd`. Bangladesh links and the top banner point to it. `founding.js?v=15`, `founding-checkout.js?v=6`; Bangla form messages are in `BANGLA` there (a test checks none is missing).
  - Rewritten 2026-12-31 after the owner said the first Bangla was wrong: everyday words (অর্ডার, হিসাব, অ্যাড, পেমেন্ট), never "খবর" for data, no letter story. Added for careful buyers: free checker box, "check us first" cards, full cost, who needs it and who doesn't, what we need and never ask for, 9 questions. No testimonials and no money-back promise: none exists yet.
  - Second round 2026-12-31 (owner's notes): two ways to pay. One month ৳499 (`monthly`, own setup with the guide) or two months together ৳1,699 = 499 + 1,200 (`bimonthly`, 60 days, setup call included); then ৳1,200 a month. Prices in `BD_OFFER` (`eps-billing.js`); `tenant.foundingOffer.months` tells which. In Bangladesh free setup now needs 2 months or more: `FREE_SETUP` in `marketing-region.js` rewrites the "free setup with every plan" lines on all pages and blog posts while the offer is open (tested).
  - Order on the page: form, then Stape comparison right under it, then the rest. Motion and the buttons that pick 1 or 2 months: `founding-bd.js`; everything shows without it or with reduced motion.
  - Stape facts checked on stape.io 2026-12-31: Pro $20/month ($17 yearly), setup from $1,100, card or PayPal by country. Dollar at ৳125 (Bangladesh Bank 124.98 on 12-23).
  - Third round 2026-12-31: Shopify stores in Bangladesh pay $3, then $12 a month for Starter (`BD_OFFER.shopifyMonthlyUsd`). The panel sends `offer.monthlyUsd` on `billing-offer` when the workspace country is BD and the offer is open; the Shopify app charges it. App change: `planPrices()` on branch `feat/bangladesh-starter-price`, worktree `../tagioo-shopify-app-bd-price` (from fix/recovery-order-source), deployed 2026-12-31 before the panel. Other countries stay $30.
  - `#proof`: owner's own two stores, unnamed, screenshots of 2026-12-31 in `public/assets/founding/store-*.webp`; campaign names and some rows/columns cut out. The ROAS example (6.1 vs 9.1, owner's numbers) is labelled an example.
  - Fourth round 2026-12-31: `.bd-capi` card (Meta CAPI +113.6%, chart values traced from the owner's screenshot), `#easy` setup video (Shopify 496jgAE1MUQ, WooCommerce 9PGfxptCQtk as second link), one popup `#bdPop` for pictures and videos, Stape logo cut from a stape.io screenshot, words rise one by one in headings. All in `founding-bd.js` / `founding-bd.css`.
  - Fifth round 2026-12-31: required mobile number on `/foundingbd` (`bdMobile` in `eps-billing.js`, saved as `+8801...`, sent to EPS as `01...`, hashed to Meta with the sign-up). The redrawn CAPI chart is gone: `.bd-capi` shows the owner's real screenshot (`capi-*.webp`). WhatsApp box under the pay button plus a floating button. New `.bd-say` statement (words light up on scroll, destinations roll).
  - Sixth round 2026-12-31: `#switch` section on `/foundingbd` (move over from Stape or another service: old setup stays on, Purchase off/on in one go, compare for 7 days). `#trust` shows the WordPress plugin and the Shopify app as two large cards (`plugin-*.webp`, drawn from `assets-src/banner.html`), plus WhatsApp, Meta and ৳ logos. Four animated tab icons. Homepage footer in Bangla: keep it in step with `landing.html` (tested). The free check now answers on the page in Bangla (`founding-bd.js`), with the English report one click away. `tracking-checker.js`: a fourth simultaneous scan waits up to 15 s (`takeScanSlot`) instead of getting "busy". `founding-bd.css?v=8`, `founding-bd.js?v=6`.
  - Seventh round 2026-12-31: free check directly under the form; two months (৳1,699 with setup) is preselected and first everywhere (form, price cards, header button), ৳499 one tap away. Shorter page (phone 22.5 to 17.4 screens): `#simple` merged into `#before-after`, `#who` became an FAQ answer, the strip under the comparison and the repeated steps/price table removed; on phones the two stores swipe and the moving steps are folded (`.bd-more`). Owner skipped: founder photo/name/Facebook link, moving Stape lower or naming its free plan, changing the ROAS example, outside-customer proof. `founding-bd.css?v=9`, `founding-bd.js?v=7`.
  - Eighth round 2026-12-31: the free check no longer ends flat when nothing is wrong. With tracking seen and no critical or high issue it says so, then offers a two-number comparison (store orders and Events Manager purchases, last 7 days; stays in the browser): more than 10% missing shows the count and the button for 2 months with setup, more than 10% extra explains double counting, about equal says there is no need to switch. Code: `.bd-match` in `founding-bd.js`. `founding-bd.css?v=10`, `founding-bd.js?v=8`. Bangla Shopify setup video approved by the owner and in `#easy` on `/foundingbd`, played from our own server (`setup-bangla.mp4` 18.6 MB, `.vtt` subtitles off by default, `.webp` cover; new `.vtt` type in `server.js`). WooCommerce link still opens the English YouTube video. Master and build scripts: `artifacts/shopify-setup-video/bangla/` (never commit). `founding-bd.css?v=11`, `founding-bd.js?v=9`.
  - Font: Anek Bangla (OFL, two variable files, 130 KB). It has narrow spaces, so the page uses `word-spacing: .1em`.
  - No video on it yet: the 120-orders picture stands in until `EXPLAINER_VIDEO_URL_BD` is set in `content/marketing.json`. The old Bangla ad was not used: it says free setup needs a 3-month plan, shows the old dashboard and a real container config code. WhatsApp message in Bangla: `WHATSAPP_URL_BD`; the number is also written on the page (a test compares them).
  - The Stape prices on it are the ones in `compare.html` (checked 2026-12-23): change both together.
  - Pictures of the page: `artifacts/bangla-founding/` (never commit). Second Bangla wording not yet read by the owner.
  - Tests: full suite 378, same 30 older failures. Browser: sign-up, cancel, retry and ৳499 payment through the local stand-in only.
- 2027-01-02 EPS is LIVE for everyone in Bangladesh, `/foundingbd` is open (owner asked to open it before a real payment was made). Tagioo's own EPS account, keys pasted by the owner.
  - Real EPS sandbox passed: ৳1,699 and ৳499 (bKash), closed tab, failed, cancelled, retried with Nagad. Live so far: keys accepted, the live page shows the Tagioo name, bKash's login page opens. NO real payment seen yet: watch the first one (Admin → Payments, `[eps]` in the pm2 log).
  - The live account has cards, bKash, Upay, OK Wallet, mCash, Islamic Wallet, Meghna Pay, Islami Bank and Southeast Bank, but NO Nagad and NO Rocket. Every EPS text says "bKash, Upay or card"; logo strips `eps-methods*.webp`. If EPS adds Nagad, change both.
  - Switch off: `node scripts/eps-keys.mjs --off` on the server (`/foundingbd` closes, Bangladesh gets Paddle or the manual form again).
  - Deploy scripts: `docs/deploy-2027-01-02b/panel.sh` (2e3621e) and `docs/deploy-2027-01-02c/panel.sh` (text and logos, `app.js?v=159`, `founding-bd.css?v=14`).
- 2026-12-30 EPS payments for Bangladesh, replacing the manual bKash/Nagad form (owner asked) — DEPLOYED 2026-12-31 (panel 3371440, app bfdf857), EPS OFF (`EPS_ENABLED` is not set on the server); `app.js?v=155`; no nginx or container change.
  - `eps-billing.js` (API client + `eps-checkouts.db`) and the "EPS checkout" block in `server.js`. The customer pays on the EPS page; only EPS's status API activates a plan (`settleEpsCheckout`), never the return URL. A background check catches people who paid and closed the tab (every minute at first, up to 72 h). Money that cannot be applied stays pending in Admin → Payments with a note, plus an owner email.
  - EPS has NO confirmed automatic monthly charge: each month is a new payment from the reminder email or the "Renew now" button (last 7 days). Early renewal adds to the remaining days.
  - Offered to BD workspaces and accounts already paying in BDT, never Shopify or a live Paddle plan. Sandbox works on localhost or for `EPS_TENANTS` only.
  - Two billing fixes that also apply with EPS off: renewal/upgrade amounts now include paid extra containers, and a live BDT plan that renews opens the payment window instead of `/checkout` (which sent it back to the dashboard when Paddle is on).
  - Tests: `test/eps-billing.test.js` (15) run the real server against `test/helpers/eps-stand-in.mjs`. Full suite: same 30 older failures as before. NOT tested against the real EPS sandbox: request fields come from EPS's public packages.
  - Before go-live: EPS written approval for tagioo.com; sandbox test with real EPS test keys; then production with `EPS_TENANTS` = one own workspace and one real payment; then blank it for everyone. The Bangladesh page texts then switch by themselves.
- 2026-12-25 New `/founding` explainer video from the owner (79.5 s) — DEPLOYED 2026-12-25 15:01 UTC (5f3aee8, `docs/deploy-2026-12-25/founding-video.sh`), backup `/var/backups/tagioo-video-20261225T150125Z`. Checked live: page load 0.5 s, glimpse starts after it, full video plays, desktop and phone width. Same path, `explainer.mp4?v=2` (18.5 → 11.2 MB, voice track untouched), new poster `?v=2`, `founding.css?v=25`, `founding-checkout.js?v=4`.
  - `EXPLAINER_GLIMPSE` in `content/marketing.json`: a silent 4 s clip (170 KB) loops 4 times behind the play button. It loads after the page's `load` event; skipped on data saver, 2G/3G and reduced motion; the full video still loads only on tap.
  - The voice says the form is "right below this video": true on phones, but on desktop the form is on the left.
- 2026-12-25 Owner plan change showed "Dashboard failed to load." — FIXED LIVE 14:41 UTC. The live `server.js` used `ownerPlanChangeBlocker` without importing it (lost in a merge, already missing in the 2026-12-23 backup). GitHub always had the import, so only the live line changed; backup `/var/backups/tagioo-planfix-20261225T144108Z`. `node --check` does not catch a missing import: after merging into the live `server.js`, also check that every exported helper it uses is imported.
- 2026-12-25 Live check after deploying f852752: `/founding` right at 1440 and 375px, 35/35 tests on the server, 18 of 18 sGTM containers still running, backup `/var/backups/tagioo-hero-20261225T142818Z`. The live panel already served its own `app.js?v=153`, so this one is v=154; compare with the live `?v=` before choosing the next number. The three messages waiting in the live Paddle inbox are the owner's October test payments (`tagioo-test`, `sohan`), not customers. `/signup` shows Cloudflare's human check to automated browsers; `POST /api/public/founding/signup` passes. The live owner dashboard was not looked at (needs the owner's login).
- 2026-12-25 `/founding` desktop hero (owner asked: form left, video right) — DEPLOYED 2026-12-25 14:28 UTC (f852752, `docs/deploy-2026-12-25/incomplete-and-hero.sh`). `founding.css?v=24`. From 1161px wide, `.fo-hero` puts the form on the left and headline plus video on the right; the button is visible without scrolling at 1161x720 and up. Phones and tablets keep the single column. Checked at 375, 820, 1024, 1161, 1280 and 1440px, dark mode, video playing and the paid card.
- 2026-12-25 Card payments matched the wrong workspace (owner asked to fix) — DEPLOYED 2026-12-25 14:28 UTC (f852752, `docs/deploy-2026-12-25/incomplete-and-hero.sh`). One Paddle customer paying for a second workspace was matched to the first one, so the payment was refused and the new plan never started.
  - `findPaddleTenantIndex` in `paddle-billing.js` now decides: live subscription, tenant ID from the checkout, ended subscription; the Paddle customer ID counts only when the event names no workspace. Cancel and plan-change events already used the subscription ID only.
  - Refused payments stay in the Paddle inbox and are retried, so one stuck on the live server for this reason should go through after the deploy. Whether there are any was NOT checked.
  - Tests: two new ones in `paddle-billing.test.js`; its older activation test had one outdated line (GA4 start_trial comes from the checkout page) and passes again. `test/shopify-payment-boundary.test.js` got the new helper. Signed payment on a local server with a reused customer ID.
- 2026-12-25 Owner dashboard: "Incomplete registration" (owner asked) — DEPLOYED 2026-12-25 14:28 UTC (f852752, `docs/deploy-2026-12-25/incomplete-and-hero.sh`). `app.js?v=154`, `styles.css?v=88`.
  - Lists accounts that picked a paid plan and never paid (`isIncompleteSignup` in `server.js`), with email link, chosen plan, "Email (not) confirmed" and a "Copy N emails" button. An account leaves the list after a payment, a submitted bKash/Nagad claim, or a move to Free. They no longer count as Inactive or Needs attention. The segment cards now sit four per row below 1800px.
  - Not listed: normal `/signup` visitors who never enter the emailed code (that record expires), and people who later continue on Free (they are under Free).
  - Tests: `test/incomplete-registration.test.js`, plus a local run with founding signups and one signed test payment.
- 2026-12-25 Own web container GTM-MCR3FD4W cleanup — PUBLISHED as version 7 on 2026-12-25 with the owner's OK: 11 changes. Paused `REDDIT-…-Web-Tag-GA4_Config` and `…-GA4_Event`; Reddit pixel now sends only Page Visit on All Pages (was every GTM event); 3 `Founding - Meta Pixel …` tags with triggers and 2 variables merged from `docs/gtm/`. Checked by replaying the live page with a changed copy of gtm.js and all hits blocked: GA4 hits per page load went from 7 to 1. Live check after publishing (hits blocked): 1 GA4 page_view and 1 Meta PageView with the same event ID, 1 Reddit PageVisit, no `gtm.*` events. Rollback: publish version 6 again.
  - 2026-12-25 GTM Preview of the draft on the live `/founding`: every expected tag fired exactly once (GA4 Config + page_view, Reddit, Meta Pixel Base; then the 3 Founding tags, and GA4 + Meta for sign_up, begin_checkout, purchase) with matching event IDs; the two paused tags did not fire. Outgoing hits were stubbed, so Meta Test Events and real delivery are NOT tested. The owner's Chrome has `tg_internal=1` (site skips GTM) and an ad blocker that stops `fbevents.js`: load the container by hand to preview there.
  - gtag now sends `event_id` as the short query parameter `evnid`, not `ep.event_id` (seen 2026-12-25 on tagioo.com; same value as the Meta pixel's `eid`). OPEN: `server.js` does not read `evnid` anywhere, and it is not checked whether the tagging-server image passes it on as `event_id` for Meta deduplication (applies to customer containers too). Check in server Preview.
- 2026-12-25 `/founding` DEPLOYED 12:04 UTC (7b5077e, backup `/var/backups/tagioo-founding-20261225T120454Z`; undo on the VPS: `NEW=7b5077e bash /root/founding.sh rollback`). Live check: pages 200, files identical to GitHub, video plays in Chrome with byte ranges, 18 containers before and after. NOT done: a real signup and $3 payment, a real iPhone, Meta Events Manager. Deploy script: `docs/deploy-2026-12-25/founding.sh` (check | go | rollback; run on the VPS with `NEW=<commit>`). It merges into the live files, needs a panel restart, and does not touch `.env`, nginx or containers.
- 2026-12-25 `/founding` text cut and explainer video added (owner: "where is the explainer video and why too much text") — DEPLOYED 2026-12-25 (7b5077e) (`founding.css?v=23`, `founding-checkout.js?v=3`, `founding.js?v=13`). This replaces the phone-pass details below about plan cards and the hidden video box.
  - Video: `public/assets/founding/explainer.mp4` (78 s, 8 MB, re-encoded from `artifacts/founding-explainer-video/`) and `explainer-poster.webp`, set in `content/marketing.json`. `serveStatic` now knows `.mp4` and answers byte ranges, because iPhones do not play video without them: deploy `server.js` (restart) together with the video. Loads only on play.
  - Text: visible words 852 -> 371. Plan cards show price, stores and events only; one-line hero text; no bullet lists beside the diagram; one-line pain cards (no swiping); shorter FAQ answers (schema matches).
  - Checked in headless Chrome at 320, 390, 1280px and dark: play, seek, ViewContent on play, signup with a stand-in Paddle. NOT on a real iPhone (no Xcode on this Mac).
- 2026-12-25 `/founding` phone pass (DEPLOYED 2026-12-25 (7b5077e), `founding.css?v=22`, `founding-checkout.js?v=2`): on phones only the chosen plan is open (the others show who it is for, events and stores), the "coming soon" video box is hidden until `EXPLAINER_VIDEO_URL` is set, dashboard screens are cropped closer, tap targets are about 44px. On every screen: email/password errors show under the field, and three plan lines are a little shorter. Measured at 390px: email field 1,443 -> 1,032px from the top, pay button 1,701 -> 1,286px. Checked in headless Chrome at 320, 360, 390 and 1280px; NOT on a real iPhone or in the Facebook/Instagram in-app browser.
- 2026-12-25 `/founding` rebuilt for cold Meta Ads traffic: sign up, pay $3 and get the confirmation on one page (owner asked) — DEPLOYED 2026-12-25 (7b5077e).
  - Page: logo + one button, headline, 16:9 explainer slot, `#claim-form` (Pro preselected; email, password, store platform), badges as plain text, diagram, dashboard + founder note, 3 pain cards, 5 FAQs. All CTAs go to the form. Files: `public/founding.html`, `public/founding-booked.html`, `public/assets/founding-checkout.js`, `founding.css` v20, `founding.js` v12, `founding-funnel.js`.
  - Owner-editable in `content/marketing.json` → `founding`: `EXPLAINER_VIDEO_URL` (YouTube or mp4), `EXPLAINER_POSTER`, `SETUP_VIDEO_URL`, `FOUNDER_AVATAR` (empty = letter S). The founder note is draft wording.
  - Copy update 2026-12-25 (owner's wording): new subhead, line under the form heading, takeaway under the diagram. Founder photo: put a square `sif-avatar.webp` or `sif-avatar.jpg` in `public/assets/`; until then the letter S shows. The owner chose to keep the "20–30% of sales" and ROAS wording on 2026-12-25 after hearing that the page gives no source for it: don't soften it.
  - Routes: `POST /api/public/founding/{event,signup,checkout}` (same-origin JSON, rate limited), `GET /founding/booked` (noindex). The account opens before the email is confirmed; choosing Free asks for the emailed code first. Cloudflare's "Challenge signup" rule does not cover the new signup route.
  - Tracking: one UUID per event for the dataLayer and Meta CAPI. Purchase (`event_id`, `order_id`, GA4 `transaction_id`) is now the Paddle transaction ID for EVERY Paddle purchase, and the first founding month is reported as 3 USD.
  - Before ads: (1) import `docs/gtm/founding-meta-pixel-events.json` into GTM-MCR3FD4W (merge) and publish, because that container has no pixel tag for ViewContent, Contact and Schedule; (2) set Calendly's redirect to `https://tagioo.com/founding/booked`; (3) optional `TAGIOO_GTM_LOADER_URL=https://server.tagioo.com/tagioo-loader` (answers 200; `track.tagioo.com` does not resolve); (4) optional re-import of the server Meta template, for `content_name` on server events; (5) one real $3 payment.
  - Not built: Calendly webhook. Schedule counts the click, or the booked page when no click came first.
  - Tests: `test/founding-offer.test.js` rewritten (12). Headless Chrome run on a local server with stand-ins for Paddle, GTM and Meta: signup, plan switch, reload, signed webhook, replay, phone and desktop. The 31 older failing tests fail the same way on a clean copy of 0c11751.
  - Policy point for the owner: Shopify stores that sign up here pay through Paddle and move to Shopify billing when they connect the app (existing handover).
- 2026-12-25 New blog calendar and 22 new posts (owner approved the plan and one swap on 2026-12-24) — DEPLOYED 2026-12-25 by the owner (0c11751); all 100 images on the live site match GitHub. Calendar: `docs/marketing/blog-schedule.md` (replaces the dates in `content-plan-100-days.md`). Wave 1 is 2026-12-30 to 2027-01-12, two posts a day.
  - All waiting posts have new dates. 26 are off the calendar with the date 2099-01-01 (files stay). `black-friday-tracking-checklist` moved to 2027-09-01.
  - Deploy before 2026-12-29 New York time with `docs/deploy-2026-12-25/blog-wave1.sh` (after commit and push). It refuses to run if a post that is already live would get a future date. Rehearsed on copies of both possible server states, day by day to 2027-01-13. It also carries the edits of 2026-12-24 to seven older posts.
  - Corrected in older waiting posts: Tagioo doesn't wait and compare before every backup purchase (WooCommerce sends a second copy with the same order ID; on Shopify the comparison depends on `ORDER_RECOVERY_DEDUP_TENANTS`). Titles that said 2026 and now publish in 2027. Stray asterisks in 22 cover drawings.
  - Next: Wave 2 (from 2027-01-13) has written posts only on one slot a day; the NEW rows in the schedule still have to be written. Look at Search Console after Wave 1 first.
- 2026-12-24 New comparison post `tagioo-vs-stape-vs-elevar` (from the owner's draft) — ON GITHUB, NOT DEPLOYED YET. Date 2026-12-28 (owner's choice), shared with `ga4-unassigned-traffic`. Deploy before that day with `docs/deploy-2026-12-24/comparison-post.sh`; the daily publisher then puts it live. Prices and limits were checked on stape.io, audiense.com and the app stores on 2026-12-24: check them again on publish day.
  - New: 3 diagrams, cover, links from `stape-alternative` and `stape-vs-elevar` (hidden until the post is live), rows in the brief and the keyword table, and the video script in `docs/marketing/youtube-tagioo-vs-stape-vs-elevar.md` (not recorded).
  - Changed from the draft: Elevar was bought by Buxton in 2024, not acquired in 2026; "only one with a WooCommerce plugin and hosting" removed (Stape has both); the Shopify backup purchase names the orders it skips; Tagioo has no app store reviews yet.
- 2026-12-24 LinkedIn video (owner asked, modelled on a Contra Labs video). Owner rejected version 1 (33 s, abstract story, now in `version-1/`); version 2 tells the falling ROAS → blocked pixel → server-side tracking story: `tagioo-roas-video.mp4`, 41 s, 1920x1080, in `artifacts/tagioo-story-video/` (untracked, never commit artifacts). Posted on the Tagioo LinkedIn page 2026-12-24 at the owner's request: https://www.linkedin.com/feed/update/urn:li:activity:7541922954528575488/ . Vertical 29 s cut published as a YouTube Short on the Tagioo channel the same day: https://youtube.com/shorts/5fpFzTkoai8 `build/film.js` draws every frame, `build/music.cjs` makes the soundtrack, `build/render.cjs full <dir>` renders. Art is CC0 (The Met, Cleveland Museum of Art).
- 2026-12-24 WordPress.org readme rewrite and WooCommerce review notice (owner asked) — RELEASED 2026-12-24 with plugin 2.7.4 (017ac3c, svn r3890261: trunk, assets, tags/2.7.4). API shows 2.7.4 and the download matches the commit byte for byte. Rollback: set `Stable tag: 2.7.3` in the trunk readme and commit. `packages/tagioo-woocommerce-wporg/readme.txt`: new tags, short description, Description, FAQ (10 answers) and 5 screenshot captions; External services, Privacy and Installation are unchanged; Changelog 2.7.4 gained one line about the notice. `tagioo-woocommerce.php`: `tagioo_review_notice()` shows only on WooCommerce → Tagioo, after the first accepted server purchase, or 7 days after install when an older version already sent one. Options: `tagioo_installed_at`, `tagioo_first_server_purchase_at`, `tagioo_review_notice_dismissed_at`, `tagioo_review_notice_done`. Both files are also in `svn/trunk`.
  - Screenshots 1-5 match the captions: source `assets-src/screenshots.html` + `assets-src/screens/` (real captures of a demo store and a local dashboard), rendered by `render-assets.sh` into `svn/assets`. Number 5 is the Tagioo dashboard, not a plugin screen; image and caption both say so.
  - STILL OPEN: one real order on a store with 2.7.4, checked in GA4 (source not Unassigned, one purchase). Released on the owner's request before that test; in WordPress Playground (PHP 8.0 and 8.3) the hit carried the client ID, session ID and FPID from the cookies. The panel's own download copy on the VPS is not updated (the dashboard links to WordPress.org).
  - Tests: run in WordPress Playground with WooCommerce, order storage HPOS and legacy, and each button over HTTP. 3 older tests in `test/woocommerce-plugin-events.test.js` fail with and without this change.
- 2026-12-24 Shopify review collection (owner asked) — DEPLOYED 2026-12-24 by the owner (panel f53969b, app 856be48), two repos (panel `fix/shopify-founding-emails`, app `fix/recovery-order-source`). Follows App Store requirement 1.3.1: same neutral request for every store, no rating filter, nothing offered in return.
  - App (worktree `tagioo-shopify-app-order-source`): banner on Home, "Leave a review" in the Home footer and in the Setup page's completed state. Answers live in a new `ReviewPrompt` table (`reviewPromptShownAt`, `reviewPromptDismissedAt`, `reviewPromptClickedAt`) because Disconnect deletes `StoreConnection`; shop/redact deletes the row. "Not now" hides it for 90 days, a review click ends it for good. Needs a Prisma migration (`20261224000000_add_review_prompt`, run by the image's `setup`).
  - Panel: `shopify-review-flow.js` (rules and email copy) plus `server.js`: workspace intent `review-status`, a plain-text option in `sendEmail`, hourly `founderEmailTick`. Emails go to connected stores only: day 3 to 4 (`day3EmailSentAt`) and day 7 to 10 (`day7ReviewEmailSentAt`), marked before sending. History is in `data.shopifyFounderEmails` under a hash of the store domain, dates only.
  - `TAGIOO_FOUNDER_EMAILS` = off | dry-run (default, logs only) | on.
  - Deployed with `docs/deploy-2026-12-24/review-panel.sh` (1a3fa28), then `review-app.sh`. From outside: the live app serves the banner code; the panel answers, but its new code can't be seen from outside. Founder emails are in dry-run. STILL OPEN: look at Home in Shopify admin, read the first `[founder-email] dry-run` log lines, then the owner decides on `TAGIOO_FOUNDER_EMAILS=on`. Both take `check`, `go`, `rollback`, and restore the old version by themselves if the new one does not answer. The panel script also takes Shopify out of the older review requests on the live server (`reviewCandidates` in server.js, `reviewPlatform` in app.js; WooCommerce keeps both), refuses to run while `TAGIOO_FOUNDER_EMAILS=on`, and needs no `.env` change. The app script needs the panel live, and runs the migration on a copy of the database first. An app rollback leaves the `ReviewPrompt` table in place; the old version starts fine with it (tested with Prisma).
  - Rehearsed on a stand-in for the live panel (branch plus the older review code) with a real start of the patched server, and on a fake Docker for the app. The real live files and a real image build are only checked when the scripts run on the VPS.
  - Known gap: stores that install but never connect a container get no email, because the panel can't tell whether they still have the app.
  - Tests: `test/shopify-review-flow.test.js` (11), app 90/90, a signed call to a local server, and the banner clicked through with real Polaris components. Not seen inside Shopify admin; no real email sent.
- 2026-12-24 Shopify backup purchase now skips orders that were never a browser sale (owner's task) — DEPLOYED 2026-12-24 (panel 04:16 UTC, app 04:21 UTC), in two repos. App image `release-b2ef336` (in-image tests 84/84), backup `/var/backups/tagioo-app-20261224T041651Z`, rollback `bash /root/shopify-app-20261224.sh rollback`. Panel backup `/var/backups/tagioo-panel-20261224T041559Z`, rollback `bash /root/panel-20261224.sh rollback`. 18 sGTM containers untouched. App repo: branch `fix/recovery-order-source`, on top of `a467cc3` (the live line; the main app checkout is on an older branch). The order queue and `sendOrderToTagioo` now pass Shopify's `source_name`. Panel: `orderRecoverySourceSkipReason` in `server.js` skips `pos` (`pos_order`), `shopify_draft_order` (`draft_marked_paid`: staff completed the draft in the admin) and `subscription_contract*` (`subscription_renewal`). It runs when the webhook arrives, so it also covers tenants outside `ORDER_RECOVERY_DEDUP_TENANTS`, whose backup is sent at once. The reason is stored on the order (`recoverySkippedAt`, `recoverySkipReason`), logged as `[orders] purchase recovery skipped`, and shown in Conversion Inspector, Day view (`app.js?v=152`). Everything else is still recovered: `web` (includes invoice-paid drafts and first subscription orders), app IDs such as headless storefronts, and orders without the field.
  - Evidence: `web`, `pos` and `shopify_draft_order` come from Shopify's docs and staff (community.shopify.dev/t/24060); invoice-paid drafts arriving as `web` from Shopify staff in 2021 (community.shopify.com/t/42140). The renewal value is NOT in Shopify's reference: developers reported it, and staff confirmed the October 2025 change to `subscription_contract_checkout_one` and that it is unversioned (community.shopify.dev/t/23868). `selling_plan_id` can't replace it: first orders have it too, and it can be null on renewals (community.shopify.dev/t/23920).
  - Known gaps: a few renewals reported with source `web`, renewals that an app creates as plain API orders, and drafts completed by an app under its own channel name are still sent as purchases.
  - Tests: `test/order-recovery-source.test.js`, plus a local run of the real app function against the real server. On alurkohv all 16 real online orders have the source `web`. Drafts, POS and renewals are not tested with real Shopify orders. Checked on the VPS with the deployed code and sample orders only. Deploy scripts: `docs/deploy-2026-12-24/panel.sh` and `shopify-app.sh`. Live `server.js` (Shopify retry code) and `app.js` ("Sent from" column) still have code this branch lacks: never copy the branch files over them.
  - Articles reworded 2026-12-24, NOT DEPLOYED YET. Live posts: `meta-purchases-not-matching-shopify`, `shopify-server-side-tracking`, `tagioo-server-side-tracking-setup`. Queued posts: `subscription-order-tracking`, `shopify-draft-orders-tracking`, `missing-purchases-thank-you-page`, `server-side-tracking-mistakes`. The brief has the new facts. `public/features.html` and `public/founding.html` still say every paid order is sent (owner's call).
  - Found, NOT FIXED: the backup purchase is sold as a paid-plan feature, but the order routes in `server.js` and the Shopify app have no plan check.
- 2026-12-24 Found, NOT FIXED: 31 older tests fail on a clean checkout too (for example `order-recovery-dedup` and `tiktok-order-forward`: their harness lacks the newer country helpers such as `storeCountry`).
- 2026-12-24 100-article plan (owner asked for all 100) — 87 WRITTEN, DEPLOYED 2026-12-24 (f1e75ca, live check: 21/21 pages and 180 image files match, 94 waiting posts return 404). Dates 2027-01-01 to 2027-03-28, one a day, after the 7 already queued. Plan and status: `docs/marketing/content-plan-100-days.md`. The other 13 (refunds, Klaviyo, Google Cloud, LinkedIn, Microsoft, Pinterest, Snapchat, Reddit, WhatsApp, profit, apps, Magento, n8n/Zapier) need a real test first: don't write them as if tested. Checked: 0 checker errors, page check on desktop and phone, publishing rehearsal over 95 days with 0 failures. `scripts/build-blog.mjs` now stops with "Cannot parse this Markdown line" instead of looping forever (quotes inside an image caption did that). Older live posts corrected: Shopify's Meta data sharing levels are gone since 2026-11-11, Meta Pixel Helper is now Meta Ads Data Advisor.
- 2026-12-24 Found while writing: the Shopify backup purchase treats subscription renewals, manually paid drafts and POS orders as missed sales (fixed, see the entry above). NOT FIXED: the Shopify app sends product IDs while Meta catalogs from Shopify usually list variant IDs. `meta-catalog-content-id-mismatch` says this openly: update it when fixed.
- 2026-12-24 Live check after the owner ran the ec31cf4 deploy block: 26/26 changed assets identical to the commit, 14 pages 200, the 7 queued posts still 404, sitemap 34 URLs, live checker scan of alurkohv.com = confirmed 100. The publish cron can't be seen from outside; first post is due 2026-12-25 08:21 New York.
- 2026-12-24 Seven new blog guides plus a daily publisher (owner asked: study competitors, write better posts, one a day at random times) — DEPLOYED 2026-12-24. Posts queued 12-25 to 12-31: conversions-api-access-token, google-tag-gateway-vs-server-side-tagging, event-match-quality, ga4-unassigned-traffic, enhanced-conversions-not-working, gtm-server-side-preview, test-shopify-conversion-tracking. Real screenshots in `public/assets/blog/screens/` come from the owner's setup recording with IDs, IP, test code and order link covered. `scripts/publish-blog.sh install` (on the VPS) checks every 10 minutes and builds the blog on a post's day at a different time between 08:00 and 17:59 New York; it restores the previous files if a build fails and never touches pm2, nginx or Docker. `build-blog.mjs`: webp image sizes, sitemap dates never move back. Tested in a copy: all 7 days, no double publishing, rollback. Competitor list and next topics: `docs/marketing/seo-keyword-research.md`.
- 2026-12-24 Website Tracking Checker, Shopify verdicts (owner asked) — DEPLOYED 2026-12-24. `tracking-checker.js` now reads the Tagioo Shopify app's tracking domain from the public app-pixel settings and health-checks it, so Tagioo stores show as confirmed (alurkohv.com 93 -> 100). Other Shopify stores with no visible server get "can't confirm" (status `unverified`) instead of "browser-only". Non-Shopify verdicts unchanged (compared old and new on 4 sites). Needs `pm2 restart sgtm-control-panel` (server module) and `tracking-checker.js?v=10`.
- 2026-12-24 WooCommerce plugin 2.7.4 (owner asked) — RELEASED to WordPress.org 2026-12-24. Backend purchase now sends the shopper's real GA4 client ID and session ID, saved on the order at checkout, plus the container's FPID cookie. Old placeholder IDs stay as fallback; not stored when consent is refused. Tested by running the plugin file with stubbed WordPress functions on PHP 8.0 and 8.5; NOT yet tested with a real order or against a live container. Test on one WooCommerce store and check GA4 before the SVN release.
- 2026-12-24 Found, NOT FIXED: track.shobaz.com answers 503 on `/healthy`, so the checker reports its server container as down. Other paths answer 400, which a running container also does. Check the container before trusting either.
- 2026-12-24 New social share image in the orange brand (owner asked) — DEPLOYED 2026-12-24. `public/assets/og-tagioo-v2.png` (1200x630) replaces the dark and lime `og-tagioo.png` as og:image on the 10 marketing pages, the blog index and the fallback in `scripts/build-blog.mjs`; new file name because LinkedIn and Facebook cache previews by URL. Keep the old file: already shared links still point to it. Homepage og:image:alt updated. `npm run build:blog` also refreshed `sitemap.xml` lastmod dates for the pages redesigned on 12-23. Static files only, no pm2 restart. Checked locally: 11 pages return the new image, blog posts keep their own covers. After deploy, open the changed links in LinkedIn Post Inspector and Facebook Sharing Debugger to refresh old previews.
- 2026-12-23 Live check after the owner deployed b8dceee: 104/104 page assets, sitemap, robots and llms.txt identical to the commit; 20/20 posts, `/`, `/founding`, `/docs`, `/blog`, `/login` on the new design; no phone overflow or broken images on 14 pages; `server.tagioo.com` answers (400 on `/`, 503 on `/healthz`, both normal). Not checked: the panel after login, a real signup, live customer events. Open: `/signup` (all main CTAs) shows Cloudflare's "Verify you are human" box, from the intentional "Challenge signup" rule and present before this deploy. Still on the old design: `/pricing`, `/shopify`, `/woocommerce`, `/features`, `/how-it-works`, `/compare`, `/website-tracking-checker`, legal pages. HTML was `cf-cache-status: DYNAMIC` with `private, no-cache`, so no purge was needed.
- 2026-12-23 All of today's work pushed to `fix/shopify-founding-emails` (owner asked). Deploy with `docs/deploy-2026-12-23/deploy.sh` (check | go | rollback) on the VPS: it merges `server.js`, `founding-bar.js`, `app.js` and `styles.css` into the drifted VPS copies, stops on any overlap, backs up, restarts the panel and restores on failure. Do not `git pull` or check out this branch there. Before pushing, the live-only 2026-12-04 edits (Shopify app + WordPress.org plugin in 8 posts, the writing brief and `/how-it-works`) were merged in from `feat/app-store-links`, which this branch lacked; article text was compared with the live posts and matches. Not pushed: `artifacts/` (65 MB of screenshots and drafts; the GitHub repo is public) and `.claude/launch.json`.
- 2026-12-23 `/founding` redesigned with the homepage header, footer and cards (owner asked) — DEPLOYED 2026-12-23 (owner ran deploy.sh) (static files: `founding.html`, `founding.css?v=18`, `founding.js?v=11`; plus `account.js?v=2` with its reference in `auth-chrome.js`, which needs `pm2 restart sgtm-control-panel`). Loads `home.css`; no longer loads `lp.css`, `landing-pages.css` or `lp.js`. Dark mode, page search and a phone tab bar with a `$3 Claim` button come from the shared design. Wording, offer, plans, FAQ + schema, section ids and booking markers kept (the moving platform strip under the hero was removed). The before/after diagram has the same five orders and timing in the homepage's dark card. Header/footer are copies of the ones in `docs.html`: change them there and here together. `founding.html` keeps its own `fo-bar` (links to signup), and `founding.css` repeats the bar CSS from `founding-bar.js`.
- 2026-12-23 Plain-English copy pass after comparing with Stape (owner approved) — DEPLOYED 2026-12-23 (owner ran deploy.sh) (`server.js` sign-in line changed: needs `pm2 restart sgtm-control-panel`; the rest is static). Pages: landing, pricing, shopify, woocommerce, founding, compare, features, how-it-works, blog CTA (`scripts/build-blog.mjs`). `home.css?v=11`, `legacy-pages.css?v=3`. Rules now used everywhere: the free 30-minute setup call comes with **any paid plan**; the $3 first month is what is limited to the first 25 stores (so "+ free setup" was dropped from the BDT 3-month option). Setup steps now name the Google Tag Manager account, DNS record and template import. Removed because the code does not back them: "Listed and reviewed", "which purchases reached your ad platforms", bot *filtering* (nginx only sets `X-Tagioo-Bot`), "Advanced reports" as Pro-only, container monitoring as Enterprise-only (the watchdog covers every plan), "no shared infrastructure". Real plan differences: event volume, container count, server memory/CPU, offline uploads (Pro+). Stape prices on `/compare` rechecked 2026-12-23, setup-service row added from stape.io/care. TODO: `subscriptionPlans` in `public/app.js` (customer billing cards) still lists features that are not plan-gated or not built (per-plan log retention, country/IP block, multi-domain).
- 2026-12-23 Site header, full footer and a readable dashboard picture on the account pages (owner asked) — DEPLOYED 2026-12-23 (owner ran deploy.sh) (needs `pm2 restart sgtm-control-panel`; deploy `server.js` as a patch, plus new `auth-chrome.js`, `public/assets/account.js?v=1`, `public/login.css`, and `home.css`, `docs.html`, `landing.html`, which it reads). Pages: login, forgot/reset, signup, verify, checkout, Shopify notice and hand-off. Templates in server.js carry `<!-- site-header:KIND -->` and `<!-- site-footer -->`; `htmlResponse` fills them through `withSiteChrome` (auth-chrome.js), which takes the header, footer and theme script from `docs.html` and the icons and page list from `landing.html`, so a header change there reaches these pages too. If those files are missing or change shape, sign-in falls back to a plain header instead of failing. Verify and checkout show the help address instead of "Sign in"/"Get started" and have no founding bar; the phone tab bar is only on login and reset (it covered the button on signup). With a plan or store already chosen, the header button goes to the form, not to the Starter plan. The pages now load `/assets/home.css` before `/login.css` and support dark mode. The cropped screenshot is replaced by an HTML/SVG card (`authShot`) with the same demo numbers as `panel-dashboard.webp`; it keeps the "demo store data" label. Form fields, ids, POST routes, payment logic and dataLayer pushes unchanged. Tests: `test/account-pages.test.js` (6); full run 254/283 pass, same 29 failures as before.
- 2026-12-23 Blog redesign (index, all 20 guides, homepage guide slider) — DEPLOYED 2026-12-23 (owner ran deploy.sh) (static files only, no pm2 restart). Same design as the homepage and docs. `scripts/build-blog.mjs` now takes its header, footer and icons from `public/docs.html`, so a top-bar change there needs `npm run build:blog`. Each guide has a small drawing from an optional `art:` line in its front matter (`scripts/blog-art.mjs`, `public/assets/guide-art.css`); the cover JPGs are now only share images (`og:image`, `?v=2`) and were re-rendered in the new look. Index: search over all guides, topic chips with counts, `?topic=` links. Articles: contents list with minutes left, progress line in the top bar, folding questions, copy buttons, larger diagrams, search dialog (`/` or Cmd+K). Titles, descriptions, canonicals, JSON-LD, heading ids and article text unchanged; `sitemap.xml` changed only in lastmod dates of marketing pages. All 67 in-article SVG diagrams were recoloured to the site palette (orange = works or your server, grey and black = lost; no red, green or purple); only colours changed, apart from one label in `shopify-server-side-tracking-flow.svg` moved off its line. Rules in `.claude/skills/tagioo-blog-post/references/diagram-style.md`. `blog.css`/`blog.js` `?v=7`. Deploy together: `public/blog/`, `public/landing.html`, `public/assets/{home,docs,blog,guide-art}.css`, `public/assets/blog.js`, `public/assets/blog/` (diagrams and `covers/`), `public/sitemap.xml`; it needs the new homepage and docs files too.
- 2026-12-23 Offline uploads limited to Pro and Enterprise (owner chose) — DEPLOYED 2026-12-23 (owner ran deploy.sh) (server.js changed: needs `pm2 restart sgtm-control-panel`). `handleOfflineConversionUpload` returns 403 below Pro for both validate and upload, decided on `tenant.plan` (expired plans are already Free; an unpaid upgrade sits in `pendingPlan`). Legacy Growth is refused, legacy Agency allowed. The page shows an upgrade card with "See plans" → Billing; the Pro and Enterprise plan cards there now list "Offline conversion uploads". Cookie life extension stays open to every plan. ALSO FIXED, live since 2026-06-14: a finished upload returned `status: "sent"` as the HTTP status, so orders reached Meta but the customer got a 500 instead of "Uploaded" and might upload again. Also fixed: the background dashboard refresh repainted the page and wiped pasted CSV rows and the result line; both now survive unless the container is switched. After an upload the customer dashboard cache is invalidated and Recent uploads reloads. `app.js?v=151`. Tests: `test/offline-conversions-plan.test.js` (6). Not tested: a real send to Meta (only a stubbed one).
- 2026-12-23 Offline conversions added to the customer menu (owner asked) — DEPLOYED 2026-12-23 (owner ran deploy.sh). `customerNavViews` in `public/app.js` now includes `offlineConversions` (the allow-list predates the feature, so the page was reachable only by URL); menu search picks it up too, owner menu unchanged. Same page: padding, checkbox row and three labels fixed (scoped `#offlineConversionsBody` block at the end of `styles.css`; global `input{min-width:220px}` was the cause). `app.js?v=150`, `styles.css?v=87`. Deploy as a patch onto the VPS copies and check the live `?v=` numbers first: live app.js/index.html are newer than this branch.
- 2026-12-23 `/docs` rebuilt in the homepage design — DEPLOYED 2026-12-23 (owner ran deploy.sh) (static files only: `docs.html`, new `assets/docs.css`, new `assets/docs.js?v=1`, reuses `home.css`). Sticky contents list, search over all sections and questions (`/` or ⌘K), copy buttons, code tabs, a "Your website" field that fills the examples (nothing is stored or sent), dark mode, phone tab bar. All old anchors kept (`#getting-started #woocommerce #shopify #laravel #setup-assistant #domain-ssl #offline-conversions #purchase-gap-alert #troubleshooting`; the Shopify app links to `/docs#shopify`). Content checked against code. Removed or corrected: Shopify "app coming soon"/Custom Pixel path, ten-step Laravel cPanel Bridge guide (pilot note only: `CPANEL_BRIDGE_ENABLED` is off by default; full guide stays in `docs/laravel-customer-setup.md`), "web.json includes Custom Loader + Consent Mode", WhatsApp/10K usage alerts (one email at 12,000), client-side hashing (it is server-side), old CSV columns, "Purchase Inspector" (now Conversion Inspector). Coming-soon tools are not listed. Also fixed old plugin install wording in `/how-it-works` step 6 and one homepage FAQ. This branch does not contain c80d468 (live app/plugin links), so its `index.html`/`app.js` are OLDER than live: deploy marketing files only, never the whole branch.
- 2026-12-23 On-page SEO for the other marketing pages — DEPLOYED 2026-12-23 (owner ran deploy.sh). `/features`, `/pricing`, `/how-it-works`, `/compare` and `/docs` now have WebPage + BreadcrumbList data (`/pricing` also lists the three USD plans: update the JSON-LD there if prices change). Slogan H1s replaced with the page topic; the slogans moved to the eyebrow line. Descriptions shortened on `/shopify`, `/website-tracking-checker` and `/blog` (the blog one also in `scripts/build-blog.mjs`), checker title shortened, `/compare` description now names Stape. `/shopify` has a "Shopify tracking guides" section like `/woocommerce`. NOTE: the Stape prices on `/compare` were last checked 2026-10-19.
- 2026-12-23 Homepage on-page SEO pass — DEPLOYED 2026-12-23 (owner ran deploy.sh). Title, canonical, schema and all 28 internal links are unchanged from before the redesign. H1 now opens with "Server-side tracking for Shopify/WooCommerce stores"; meta/og description cut from 194 to 152 characters; "Meta CAPI", "first-party" and "sGTM hosting" are back in the copy; two H2s name the platforms and the topic; `og:image:alt` added; `scripts/build-blog.mjs` guides heading matches. NEXT: after committing, run `npm run build:blog` so the sitemap picks up new lastmod dates.
- 2026-12-23 `/founding` before/after diagram rebuilt — DEPLOYED 2026-12-23 (owner ran deploy.sh) (static files only: `founding.html`, `founding.css?v=17`, `founding.js?v=10`). One order leaves the store, reaches the middle box (buyer's browser / Tagioo server) and splits to Meta, Google, TikTok and GA4. The same five orders play in both views; Before loses one per platform (20%, next to the 22% stat). All positions come from `render(t)`, wires are measured from the real boxes (sideways from 640px, top to bottom below). Plays Before then After once and stays on After. Pause button added; reduced motion shows the finished result. "-22%/-2% Sales missing" now reads "22%/2%".
- 2026-12-23 Signup + login rewrite — DEPLOYED 2026-12-23 (owner ran deploy.sh) (needs `pm2 restart sgtm-control-panel`, server.js changed). Removed "built for Bangladesh", "BDIX Hosted", "15ms BDIX response", "99.9% Uptime", "No credit card required", "© 2025". Signup shows the real price (from `paddleUsdMonthly`, $3 while `foundingBarEnabled()`), the bKash/Nagad line only for the BD region, and a next-steps card that matches where POST /verify sends the visitor. Login label is "Email or username" (accounts created at signup use the email). `public/login.css` rewritten with the homepage tokens and is shared by login, reset, signup, verify, checkout and the Shopify hand-off pages; legacy `.login-card` rules had no users and are gone. checkoutPage: shell and colours only, payment logic untouched. Field names, ids and dataLayer pushes unchanged, except that signup now also posts `storePlatform=woocommerce` when known. OPEN (owner decision): `/signup?platform=shopify` without the app's hand-off cookie does not post `storePlatform`, so the account is not marked `shopifyBillingRequired` and could be offered Paddle although the page says Shopify bills it. Tests: 242/271 pass, same 29 failures as clean HEAD.
- 2026-12-23 Homepage top bar (owner chose it over the left rail) — DEPLOYED 2026-12-23 (owner ran deploy.sh). The left rail, the phone pills and the right ticket column are gone. `header.bar` is one floating glass bar at every width (links hide at 1160px and below, where the bottom tab bar takes over; the sign-up button also hides at 640px and below). Sections use the full 1240px: platform cards 4 across, plans 3 across, calculator + checker and setup + help side by side (`.duo`). The test-order ticket is a strip under the demo on desktop and still a bottom sheet on phones. Assets now `home.css?v=9`, `home.js?v=5`. The checker bullets match checks in tracking-checker.js. Tests: 242/271 pass, same 29 failures as clean HEAD.
- 2026-12-23 Homepage conversion pass (owner approved 4 changes) — DEPLOYED 2026-12-23 (owner ran deploy.sh). (1) Hero H1 is now the pain ("Find out why Meta shows fewer sales than your store") with the free checker form as the main action (`/website-tracking-checker?url=`) and the $3 sign-up second; the keyword "server-side tracking" stays in the hero text and title. The 120/94/26 hero figure is labelled an example. (2) The resetting 72h countdown is gone everywhere: founding-bar.js, founding.html (bar + final card), founding.js/css (v9/v16). The founding bar module needs `pm2 restart sgtm-control-panel` on deploy. (3) One line under the setup steps explains the free workspace (15,000 events / 30 days, no card) vs the $3 plan; Free stays off the plan cards per the 2026-12-05 decision. (4) Test-order ticket and its phone tab stay hidden until the visitor clicks Add to cart (`html[data-order]`); the right column starts beside the test order (`.feed`), so nothing moves when it appears. The hero live pill was removed. Still open: "first 25 stores" copy is marketing only (real cap 100000), no customer proof yet, no tracking of checker/demo/sign-up steps.
- 2026-12-23 Homepage redesign v2 — DEPLOYED 2026-12-23 (owner ran deploy.sh). Owner asked for the naiemrana.com design language (app shell, glass rail, cards, spring motion). `public/landing.html` rebuilt with `public/assets/home.css` (inlined at serve time) and `public/assets/home.js` (served immutable: bump `?v=` in landing.html on every edit). Layout superseded by the top bar entry above. `html[data-mode]` = shopify | woocommerce re-themes orange/violet and swaps `[data-for]` copy (`?platform=woocommerce` or the switch; a chosen platform is added to /signup links). `html[data-theme=dark]` from the moon button. The test order is a local demo and must never push to dataLayer or the network. Kept: head/SEO/JSON-LD, GTM boot, BD/intl markers, pricing + BDT script hooks, case-studies marker, build-blog guides section. `.site-header`/`.mobile-nav` are gone from this page; home.css handles the founding bar through `--bar`. New images: `home-card-*.webp`, `home-panel-*.webp` (crops of `assets/founding/panel-*.webp`). Removed unused home-hero-only/flow/integrations/homepage-guides CSS and home-hero-motion.js. Checked at 375/820/1200/1440, dark, both platforms, BDT, reduced motion; test failures identical to clean HEAD (29, pre-existing). Other marketing pages still use the old look.
- 2026-12-19 Shopify app nav FIX DEPLOYED 14:41 UTC: first redesign release (9e9b36d) showed Home on every sidebar page (React Router wraps route default exports and passes only loaderData/params/matches, so the `view` prop never arrived; my mock render bypassed the wrapper). f12cd27: Index reads page from useLocation() via pageForPath(); page routes `export { default, loader, action, headers } from "./app._index"`. Verified: SSR of the BUILT route modules at each URL (old code fails 4/5, new passes 5/5), and live in alurkohv Shopify admin — all 5 pages + Home buttons (See plans, Review) open the right page; 0 log errors. Live image release-f12cd27, rollback container tagioo-shopify-app-before-f12cd27 (release-9e9b36d) via `bash /root/deploy-app-nav2.sh rollback`; backup /var/backups/tagioo-appnav-20261219T144126Z.
- 2026-12-19 Shopify app UI redesign (owner: "only Home in nav, confusing") — DEPLOYED 14:33 UTC. App commit 9e9b36d on GitHub feat/app-nav-redesign (from fix/tiktok-shopify-gaps 55f40b0); VPS app repo main cherry-pick 093af66-style on top of cf2203e (tree = 9d6c4e8 + 9e9b36d; 55f40b0 pixel commit still NOT on VPS, needs `shopify app deploy` anyway). Image tagioo-shopify-app:release-9e9b36d (in-image tests 82/82), canary 3201 matched live (root 200, /app 410, /app/plan 410), swapped; connect.tagioo.com 200, no log errors. Rollback container tagioo-shopify-app-before-9e9b36d (release-9d6c4e8); rollback: `bash /root/deploy-app-nav.sh rollback`. Backup /var/backups/tagioo-appnav-20261219T143328Z (DB + previous image/head). Sidebar now Home (rel=home) / Setup / Test & debug / Plan & billing / Settings: thin routes app.setup|tools|plan|settings.jsx re-export app._index loader+action and render `<Index view=…>`; no loader/action/intent changes. Home = status banner + setup-progress checklist + optional extras + tracking facts; Setup = server container steps (always shown, Done badges) + web GTM; Test & debug = tracking test + GTM Preview (needs live domain); Settings = details + Disconnect. Not yet eyeballed inside Shopify admin. Many old -before-* app containers piling up on the VPS (13+), could be pruned.
- 2026-12-19 Pre-ads audit alurkohv (owner asked). GTM-NDJCJRH8 deleted (in GTM Trash 30 days); owner's live web container is GTM-TWDZS68P (other Google account, read via public gtm.js: GA4 G-85ZC4NM8FW, Meta 850687304175773, server_container_url happy.alurkohv.com, 11 GA4 + 6 Meta HTML tags, no Ads/TikTok tags, YOUR_VALUE_HERE placeholders unused). FOUND+FIXED (VPS backup /var/backups/tagioo-p1219b-20261219T113404Z, patch /root/p1219b.mjs, local server.js has the same edits, uncommitted): (1) ingest cursor is per log path, and stale live record req_mv6mpttr_4a0b30 (tenant rahim-hossain-khan, Oct 13, same sgtm-alurkohv) took every alurkohv log line → alurkohv dashboard empty + recovery dedup blind. New accessLogOwners(): newest live record owns a path. Verified new lines land under alurkohv; today's earlier ~245 lines stay under rahim (not backfilled). (2) fbevents.js fires an extra PageView (no eventID, never deduped) on every pushState/replaceState (Shopify variant pick); proven in browser 1→3 vs 1→1 with flag. Template bootstrap now sets fbq.disablePushState before load. Owner must re-import the template into GTM-TWDZS68P (or add the line to Meta Pixel - Base) for it to apply. (3) ORDER_RECOVERY_DEDUP_TENANTS now test-app-dec-6,alurkohv (.env backup /var/backups/tagioo-env-20261219-dedup). Open: GA4 stream setting "page changes based on browser history events" still on → extra GA4 page_view + server Meta PageView per variant pick (owner to untick); COD orders marked paid days later fall outside the today/yesterday dedup window → recovery would resend a Purchase.
- 2026-12-19 Shopify optional web GTM embed: FIRST REAL TEST PASSED on alurkohv (owner asked). New web container "alurkohv.com Web" GTM-NDJCJRH8 in the sifatul.alams GTM account under "Test container" (alurkohv server GTM-MP3KJB4L lives in another Google account). Imported the app's own tagioo-shopify-web-template.json (GA4 G-85ZC4NM8FW + Meta pixel 850687304175773, server URL https://happy.alurkohv.com; copy in artifacts/web-gtm-alurkohv/), published v2; ID saved in the Tagioo app (steps 1-3 Done); embed turned on + saved in live theme Dawn. Storefront: gtm.js + gtag load first-party via happy.alurkohv.com/tagioo-loader, fbq loaded, tagioo_wgtm cookie set. sGTM log, one fresh session: page_view/view_item/add_to_cart only from WEB-GTM (gtm= param), no pixel duplicates; checkout page_view/begin_checkout/add_shipping_info/add_payment_info/purchase only from PIXEL, each once. Test COD order #2EFN5KYQD (৳659, "TEST ORDER - do not ship", tagioo-webgtm-test@example.com) — owner should cancel it. Not checked: Meta browser↔server dedup in Events Manager; app step 5 (GA4 "Page changes based on browser history events") still Needs attention, left for owner.
- 2026-12-19 Server GTM Preview auto-start DEPLOYED (panel side) + ENABLED on alurkohv only. Full 12-19 script (docs/deploy-2026-12-19) aborted in dryrun: VPS already had e2b9fcd as 97a6088, so its 931c57f-based patch no longer fits; owner hub (8b39385) + purchase-recovery dedup (92d0c51) are still NOT on the VPS and need their own script. Shipped only the wake code: 11 anchored server.js edits (from 53139b3) + preview-sessions.js 8e1010c→53139b3, VPS commit 982599b; dryrun +8459 B (same as local), 27/27 preview tests; login 200, wake no-token 404, 0 JS errors, sgtm containers md5 identical. Backup /var/backups/tagioo-wake-20261219T100324Z. Then happy.alurkohv.com vhost (record req_mxs1jwk0_a405a6, sgtm-alurkohv, preview port 18212, PREVIEW_SERVER_URL already set) got the error_page 502 fallback + @tagioo_preview_wake location; nginx -t OK, reloaded 10:08 UTC; backup /var/backups/tagioo-wake-vhost-20261219T100844Z. Test: GET /gtm/debug?id=GTM-MP3KJB4L → 200 debug page in 4 s, tagioo-pv-alurkohv auto-started (log "[preview] auto-started sgtm-alurkohv ... healthy: true"), /healthy 200. No live /g/collect hit after reload yet (quiet store). app.js autoStart card copy NOT deployed (UI unchanged). Other tenants (test store, Amolbooks) still need their own vhost step. Pilot preview container tagioo-preview-sgtm-alukohv-happy REMOVED 10:10 UTC (owner asked; nothing in /etc/nginx referenced 18200; inspect saved /var/backups/tagioo-pilot-preview-20261219T101046Z; tracking container list unchanged; RAM available 4189→5167 MB). Still present: old tagging container sgtm-alukohv-happy (8203, unhealthy, stale record req_mv7fwnt7_9a30fe, not the vhost upstream: happy.alurkohv.com → 8236 sgtm-alurkohv) and exited tagioo-preview-pilot-tagging-test.
- 2026-12-18 Shopify duplicate AddPaymentInfo (alurkohv.com, app pixel + server.json only) — APP PIXEL FIX LOCAL, NOT COMMITTED, NOT DEPLOYED. Cause: Shopify fired `payment_info_submitted` twice for one checkout (2nd carried email = buyer edited + resubmitted); pixel forwarded each with Shopify's own `sh-` event.id, and Meta never dedups two server-only events (dedup needs a browser+server pair). Server template clean (one Meta tag on GA4-client ALWAYS trigger, event_id passthrough). Fix in tagioo-shopify-app-billing (branch fix/tiktok-shopify-gaps, uncommitted): `add_payment_info` + `add_shipping_info` sent once per `checkout.token` (in-memory + browser.sessionStorage), tests in app/web-pixel.test.js, app tests 84/84, eslint clean. Needs commit + `shopify app deploy` (owner asks); no server.json re-import. Panel's manual Custom Pixel generator (server.js ~3149) has the same pattern, unchanged.
- 2026-12-18 Shopify emails carry the founding $3 offer — LOCAL, NOT COMMITTED, NOT DEPLOYED (branch fix/shopify-founding-emails, made from fix/tiktok-template-gaps' working tree). server.js: `emailShopifyWorkspaceReady` (sent when the app creates a workspace) leads with "$3 for your first month + free setup", subject "Your Tagioo workspace is ready: your first month is $3", button "Claim your $3 first month" → app in Shopify admin, prices from `paddleUsdMonthly`, free-setup link = content/marketing.json founding.BOOKING_URL (`foundingSetupUrl()`; blank → "reply to this email"). Offer closed/used → old-style email without $3. `createShopifyAppWorkspace` returns `founding` (shopifyBillingOffer). Free-tier nudge/grace/capped emails pass `shopifyEmailFounding(data, tenant)` → `upgradeCta` adds a founding note + "Claim your $3 first month"; stale "View or change Shopify plan" path removed. Tests: Shopify 46/46 (4 new); full suite only the 3 known old failures. Grace email is part of the uncommitted Free-grace work. Footer "Server-side tracking for Bangladesh ecommerce" left as is (all emails).
- 2026-12-18 Shopify-safe owner plan grants (owner chose) — same branch, LOCAL, NOT COMMITTED, NOT DEPLOYED. Before: admin plan change worked only on unsynced Shopify stores (paymentProvider ""; synced Free stores have "shopify" → 409), then sent bKash/Nagad renewal reminders, and a plan picked in Shopify during it got 409 from the panel while Shopify charged. Now: shopify-billing.js `ownerPlanChangeBlocker` (allows Free Shopify stores incl. provider "shopify", blocks Paddle + paid Shopify + lifetime) and `isShopifyOwnerGrant` (Shopify-billed + plan≠Free + provider "manual", not a pending handover). `changeTenantPlan` on a Shopify store → provider "manual", monthlyAmount 0, `shopifyOwnerGrant {plan, grantedAt, endsAt}`, email `emailShopifyPlanGranted`. `enforcePaidRenewals`: Shopify-billed never gets `emailRenewalReminder`; grant gets one `emailShopifyPlanEnding` at 3 days (`SHOPIFY_GRANT_REMINDER_DAYS`); at expiry → Free, provider "", grant cleared, no invoice staged, `emailShopifyPlanEnded` (founding $3 if open). `syncShopifySubscription`: a Shopify paid plan replaces a grant (clears `shopifyOwnerGrant`). `shopifyFoundingEligible`: a grant keeps $3 eligibility (app shows Free + $3 cards during a grant, since app "current" = Shopify billing). `shopifyBillingOffer` now returns `grant {plan, endsAt}` for the app (app does not use it yet). Tests: test/shopify-owner-grant.test.js 12/12; all Shopify tests 58/58; full suite only the 3 known old failures.
- 2026-12-18 Server GTM Preview auto-start — LOCAL, NOT COMMITTED, NOT DEPLOYED (same working tree). Cause of GTM Preview "502 Bad Gateway (nginx/1.24.0)": tagging proxies Preview to https://<domain>/__tagioo_preview → nginx → 127.0.0.1:<preview port>; the on-demand `tagioo-pv-*` container runs only after dashboard Start (60 min), so nginx's own 502 comes back. Fix: vhost preview location gets `error_page 502 = @tagioo_preview_wake` → panel `/__tagioo/preview-wake/<requestId>` (per-container HMAC token header, 404 without it) → gate (only /gtm/*, x-gtm-server-preview, gtm_auth/debug/preview query/cookie; other GTM-ID refused; /healthy never wakes) → `previewManager.wake` (same start() limits, shared in-flight start, refusals cached 15 s) → waits /healthy → proxies that request to the container (else self-reloading "Starting…" page). Idle shutdown unchanged (session expiry + reaper). Generated vhosts of local-worker containers with a preview port carry the fallback (`PREVIEW_WAKE=off` disables; `PREVIEW_WAKE_UPSTREAM`, `PREVIEW_WAKE_SECRET` default AUTH_SECRET). Owner `GET /api/provisioning/requests/:id/preview-wake` returns the exact lines (+ `live`); `/api/preview/:id` returns `autoStart` (live vhost has it) → app.js v147 card copy. Tests: preview-wake 7/7, preview-sessions 12/12, provisioning 8/8; full suite 275/277 (2 old woocommerce-plugin-events failures). Real server.js smoke-tested locally (token/gate/pages); nginx not run locally. Rollout (owner OK each): panel deploy → test store vhost hand edit + GTM Preview click → Amolbooks. Doc: docs/sgtm-preview-autostart.md.
- 2026-12-17 Amolbooks Server Preview ENABLED on the Tagioo worker. Tested isolated preview and tagging containers before changing the live tenant. Added the scoped HTTPS preview route, recorded port 18202 on the existing provisioning request, and recreated only `sgtm-amolbooks` on its existing image. Tagging responded again after 3 seconds, and subsequent live `/g/collect` requests returned 200. Other tagging container IDs were unchanged. Started a managed preview session (expires 17:40 Asia/Dhaka) and opened the supplied GTM link in Chrome. `GTM-PZPN8VW3` displayed `QUICK_PREVIEW`; preview health returned 200. Future sessions start from Container Settings → Server Preview. Private worker backups: `/var/backups/tagioo-amolbooks-preview-20261217T103739Z`.
- 2026-12-10 optional Shopify web GTM container RELEASED: app v9 + container release-33fbfcd + panel 9a85af6 wording. Untested on a store yet. Theme app embed loads web GTM on storefront, app pixel keeps checkout; pixel skips storefront events only while embed cookie tagioo_wgtm is set. Panel: Shopify app card wording only.
- 2026-12-09 deployed to test store: panel VPS 6180b42 with ORDER_RECOVERY_DEDUP_TENANTS=test-app-dec-6; Shopify app image release-3db246c. Pixel v6 (%20 titles) + v7 (_fbp, _fbc, hashed customer fields) + v8 (gclid/ttclid kept to purchase) released; VPS app repo still needs cherry-pick ee80b32. Next: test order on vaeyoo.com → expect 1 Meta server Purchase, recoverySkipReason=pixel_purchase_seen; then set tenants to *.

## 2027-01-02: India: rupee prices and UPI (branch feat/india-upi) — owner said go live 2027-01-02

- India pays ₹299 the first month, then ₹3,299 / ₹5,499 / ₹10,999 a month, GST included (`paddleInrMonthly`; app.js
  repeats the list, a test compares them). Paddle holds ₹2,795.76 / ₹4,660.17 / ₹9,321.19 and adds 18%.
- Paddle shows UPI only for rupee prices to an Indian address, max ₹15,000 a payment with tax. Dollar discounts fail
  on rupee prices (`transaction_invalid_discount_currency`), so founding discounts are percentages: 90/94/97 abroad,
  90.937/94.563/97.282 for India (three decimals is Paddle's limit: it charges ₹298.95 to ₹298.99, the pages say ₹299).
  The server picks India's by Cloudflare's country header (`foundingDiscountIdsFor`), only when all three are in .env.
- Order that keeps checkout working: code, discounts, .env lines + restart, rupee prices, UPI on. Either by hand in the
  dashboard or with `scripts/paddle-setup.mjs` (its key needs price and discount write). `PADDLE_FOUNDING_DISCOUNT_OLD`
  keeps old founding stores counted.
- /founding and /checkout ask Paddle for the visitor's price. Rupees back means every price on the page is in rupees,
  Stape's too (rounded at ₹94, with a note). Any other answer keeps the dollar page. Payment never depends on it.
- UPI upgrade: `do_not_bill`, new plan at once, no extra charge this month, customer is sent to Paddle's portal to
  approve the new amount. Without that approval the next renewal fails (past_due) and Paddle asks them. A downgrade in
  the same month gives no credit. Method comes from the signed webhook (`tenant.paddlePaymentMethod`, `paddleCurrency`).
- Slow UPI confirmation: both pages keep checking for 15 minutes and say not to pay again. past_due keeps the plan on.
- Also fixed for every country: the customer dashboard showed the old plan on the first view after a Paddle payment.
- LIVE since 2027-01-02: code deployed (docs/deploy-2027-01-02/panel.sh, BASE 44187c1), six discounts made by hand in
  the live dashboard (25 uses each), rupee prices on all six live prices, UPI on. Live founding prices have tax mode
  external, so they hold the amount before GST; the trial prices include tax, so they hold 3299 / 5499 / 10999.
  Checked with live PricePreview: India ₹298.95 to ₹298.99 then full price, upi + card; ZA, GB, US unchanged.
  Undo: remove India from the six prices, or `panel.sh rollback` and /root/env-before-india-20270102 on the VPS.
- PROVEN in Paddle's sandbox on 2027-01-02, from our own /founding page with the visitor's country set to India: rupees
  and UPI appear, other countries keep dollars with the same discount; ₹282 first month (the price planned then) paid with UPI, captured in about
  30 s, next payment ₹2,820; the real `transaction.completed` turned the plan on (`method_details.type` = `upi`);
  upgrade to ₹4,700 with "do not charge now", approved with UPI on the portal's update-payment-method link; that
  approval's ₹0 `transaction.completed` (origin `subscription_payment_method_change`, still `planName: Starter`) leaves
  the customer on Pro; a refused UPI payment fires `checkout.payment.failed` and our email plus the owner alert.
- NOT proven: a real renewal by UPI, the upgrade API call from our server (sandbox API key expired 2026-11-12; the change
  was made in the dashboard instead), `paddle-setup.mjs` against real Paddle, and a real bank in India.
- The sandbox counts GST inside the price (`tax_mode: location`); live prices are `external`, so live adds 18% on top.
  Sandbox leftovers: two "India UPI test" prices, one 90% discount, UPI on, one test subscription.
  Cache versions: app.js 158, founding-checkout.js 11, founding.js 17, founding.css 28.
- The live Paddle API key expires 2027-01-10: plan changes, cancelling and the billing portal need a new one in .env.

## 2026-12-18 — TikTok export fixes from the Amolbooks review — DEPLOYED to panel VPS (931c57f, pushed)

- DEPLOYED 2026-12-17 20:29–20:31 UTC (owner asked) via Hostinger web console: anchored script (server.js 30 edits +9936 B, index.html 2 edits +842 B; both files checked before either is written; proved locally on 563545a → exact 931c57f and on the drifted working tree; dup anchor → nothing written), fetched from throwaway GitHub branch deploy/tiktok-amolbooks (sha256 091c67a1…, deleted after). VPS commit fc6ec52 on feat/saas-phase1-payments (was d1809a8). 4 test files checked out from 931c57f (were identical to 563545a).
- VPS checks: --check OK; node --check OK; TikTok tests 31/31; harness-fixed VPS-only order-recovery-dedup + shopify-purchase-retry 8/9 before AND after (same old #8). pm2 restart 20:30:41, online; /login 200 local + public; 17 sgtm containers, same names+IDs (md5 unchanged); 0 TypeError/ReferenceError/SyntaxError/Unhandled; only dashboard timing lines in logs.
- Backups: /var/backups/tagioo-tiktok-amolbooks-20261217T202947Z (700/600): server.js, public/index.html, 4 test files. Rollback: copy server.js + public/index.html back (or `git revert fc6ec52`), then `pm2 restart sgtm-control-panel --update-env`.
- Live effect: new web.json/server.json downloads only. Running customer containers unchanged until each re-imports both files. Shopify app untouched.

Owner pasted a review written while connecting Amolbooks (Stape-built GTM containers). Amolbooks' own GTM was already patched by hand (see ~/Documents/Amolbooks/Amolbooks-local/CURRENT_WORK.md); these fix Tagioo's generated web.json/server.json + TikTok template for everyone. All in server.js unless noted.
- Pixel Base: TikTok's official loader (`events.js?sdkid=<pixel>&lib=ttq`, consent methods). Bootstrap shared by every TikTok event tag (TIKTOK_PIXEL_BOOTSTRAP_SCRIPT), so an ecommerce event queued before GTM's Page View still lands; pixel loaded once (reuses a site's own ttq). Event tags send once per pixel|event|event_id.
- Event ids (web `Tagioo - event_id`, shared with GA4 + Meta): reads the current message via the `gtm.uniqueEventId` GTM stamps on it (merged model leaked an earlier push's event_id); fallback is now `tagioo-<ms>-<rand>` cached per uniqueEventId (old `tagioo-event-<n>` repeated on every page load). PIXEL_CONTEXT_SCRIPT prefers the newest push of the same event name.
- Page View: one sender. Server tag param `skipPageview`; Setup Assistant bundle sets it (web.json's Pixel does ttq.page()). buildServerGtmTemplate called alone (VPS Shopify-app "server-template" intent: no browser Pixel) keeps the server Pageview.
- ViewCart: web tag on trigger 10 + server map view_cart → ViewCart.
- Stape names: new Setup Assistant select `dataLayerEvents` (index.html step 1). "stape" → web ecommerce triggers listen to `<name>_stape` only (no double fire when a site mirrors both); ignored for shopify/woocommerce. GA4 event names stay standard.
- Data Client: server.json trigger 16 "Tagioo - Data Client purchase" (Client Name contains "Data Client", event purchase) on the TikTok tag (not lead). Sender's event_id (order_<id>) + value pass through. Template skips hits whose action_source is set and not website/web (Amolbooks manual orders).
- Phone: TikTok gets only the E.164 hash: dedicated `phone_e164` / `tiktok_sha256_phone`, else a plain phone normalised (new param `phoneCountryCode`, from defaultCountry/BDT → 880; trunk 0 → +880, BD 10-digit 1XXXXXXXXX → +880), else remembered tph (only while the hit's phone is the same). Hashed phone_number (Meta form) and stored ph are no longer reused. Browser identify does the same (+ sha256_email_address). Node sha256PhoneE164(value, callingCode) for purchase recovery (phoneCallingCode from tracking).
- API response: success only on HTTP 2xx AND body code 0. New `testEventCode` param + server const `Tagioo - tiktok_test_event_code` (index.html TikTok Test Event Code field), sent only when getContainerVersion() says preview/debug (new read_container_data permission).
- Tests: test/tiktok-capi-template.test.js 25/25 (9 new), tiktok-order-forward, tiktok-template.test.js, setup-assistant-destinations (field count 11→12), order-recovery-dedup (added phoneCallingCode slice). Full suite: only the 2 old plugin-version asserts + 1 Paddle test fail, both also on HEAD.
- Commit 931c57f holds only these hunks (others' server.js/index.html WIP left unstaged). NOT done: UI look (setup assistant needs a customer session), real GTM import + TikTok Test Events check. Customers must re-import server.json + web.json. VPS deploy: forwardOrderToSgtm differs there → anchored apply script again; VPS-only tests slicing forwardOrderToSgtm need phoneCallingCode.

## 2026-12-17 — TikTok Events API template gaps fixed + WP plugin 2.7.2 — DEPLOYED (panel, app, pixel v15) + RELEASED to WP.org

- DEPLOYED 2026-12-17 ~14:27–14:36 UTC (owner asked), through the Hostinger web console:
  - Panel: GitHub 563545a applied with an anchored script (18 edits, each found exactly once; proved locally against cacf5d7 and the working tree), committed on the VPS as d1809a8 on feat/saas-phase1-payments; pm2 restart. Also on the VPS: tagioo-woocommerce.php 2.7.2 (panel download serves it now; php 8.3 lint clean) + the 3 TikTok test files. wporg readme on the VPS left as is.
  - Panel checks on the VPS: TikTok tests 17/17; harness-fixed order-recovery-dedup + shopify-purchase-retry 8/9 — the 1 failure ("failed Shopify purchase stays retryable") also fails on the pre-deploy file (its sandbox lacks orderRecoveryDedupEnabled). The VPS copies of those two tests still lack sha256Hex/sha256PhoneE164 in their sandbox (harness only). /login 200 before/after; 0 JS errors in logs; 17 sGTM containers untouched (same uptimes); Nginx untouched.
  - App: VPS repo main was exactly 07a12ce; cherry-picked 9d6c4e8 as cf2203e (tree identical to GitHub 9d6c4e8). Image tagioo-shopify-app:release-9d6c4e8 (fresh node:22-alpine base). Canary on 3201 with a DB copy: same env (runtime-d9fa904.env), same responses as live; in-image tests 19/19. Swapped; old container kept stopped as tagioo-shopify-app-before-9d6c4e8 (release-634c3ba). No pending migrations; connect.tagioo.com 200.
  - Shopify: app version tagioo-server-side-tracking-15 released (only change vs v14: pixel phone_e164).
  - Backups (root-only): /var/backups/tagioo-tiktok-gaps-20261217T1423*Z (server.js, tagioo-woocommerce.php, data/history.json, Shopify app sqlite).
  - Rollback, app: `docker stop tagioo-shopify-app && docker rename tagioo-shopify-app tagioo-shopify-app-failed-9d6c4e8 && docker rename tagioo-shopify-app-before-9d6c4e8 tagioo-shopify-app && docker start tagioo-shopify-app`.
  - Rollback, panel: `git revert d1809a8` on the VPS + `pm2 restart sgtm-control-panel --update-env`. Pixel: release v14 again in the Shopify dev dashboard.
  - WP.org: RELEASED 2.7.2 the same day (owner asked) as svn r3875369 (trunk + tags/2.7.2, svn creds cached on the Mac, `--non-interactive`). Tag files = git 563545a byte-for-byte; API shows 2.7.2 (2:45pm GMT). Before release: php-wasm run of the real file under stubbed WP/Woo (scratchpad harness): consent off → tagioo_ttclid cookie + _tagioo_ttp/_tagioo_ttclid meta + ep.ttp/ep.ttclid on the purchase hit; banner consent denied → no ttclid cookie; order without TikTok data → hit same as 2.7.1; 0 PHP warnings. Still never run on a real WordPress + WooCommerce store — watch the first store that updates.
  - Rollback, WP.org: set readme `Stable tag: 2.7.1` in trunk (tags/2.7.1 is intact) and commit.
  - Customers still need to re-import server.json for the template fixes (their own GTM containers).

Branch fix/tiktok-template-gaps (made from feature/founding-offer's working tree; the other uncommitted work came along, nothing committed).
- Review found: ttclid never reached the server tag (Nginx `$arg_ttclid` only sees top-level query args on the sGTM host; GA4 hits carry the landing URL inside `dl`), Woo backend purchase had no `_ttp`/ttclid, phones hashed raw (spaces/dashes, no +), `content_type` inside contents[], no Search `query`, event_id could be a number, server Pageview had an event_id the browser `ttq.page()` lacks (double count), backend `event_time` ignored. Fake-token call to TikTok returns HTTP 401 → tag fails correctly on bad tokens.
- Template (tagiooTikTokEventsApiTemplateData): reads ?ttclid= from page_location via parseUrl, stores it in HttpOnly `tagioo_ttclid` (domain auto, 90 d, skipped when ad_storage denied; set_cookies permission added). Phone hashed as E.164 (+digits, 00→+). Shared tagioo_ud cookie: `ph` stays Meta-form (unchanged for Meta), new `tph` = TikTok E.164 hash; external_id fallback uses the Meta-form phone hash so both tags remember the same id. `properties.content_type`, `properties.query` from search_term, event_id always a string, Pageview sent without event_id (TikTok dedupes id-less server events on `_ttp`), event_time honors upstream value within 7 days.
- Meta template: only change = keeps `tph` in tagioo_ud while the phone is unchanged (otherwise its rewrite would drop it).
- Plugin 2.7.2 (tagioo-woocommerce.php + wporg readme): init hook stores landing ttclid in `tagioo_ttclid` (consent-gated like _fbc), checkout saves `_ttp` + ttclid as order meta (_tagioo_ttp/_tagioo_ttclid), server purchase sends ep.ttp/ep.ttclid. Readme privacy + changelog updated. php-wasm lint clean. UA was already forwarded via the User-Agent header.
- Tests: test/tiktok-capi-template.test.js +6, woocommerce-plugin-events +1, tiktok-template.test.js updated. Full suite 257/260 (same 3 pre-existing failures: Paddle activation, plugin 2.6.0 version check, cookie-consent default).
- Customers get the template fixes only after re-importing server.json; plugin needs WP.org SVN release + panel file deploy. Not checked in a real sGTM preview yet.
- Open (not done): Meta tag hashes phones with the "+" (plugin sends E.164); Meta expects digits only — check before changing.
- Shopify follow-up (same day):
  - Panel: TikTok template prefers `user_data.phone_e164` (pre-hashed +digits) over phone_number. Order webhook normalizer keeps `ttclid`/`ttp`. forwardOrderToSgtm (purchase recovery) now adds hashed `ep.user_data.email_address`, `phone_number` (Meta digits form), `phone_e164` (TikTok form) and `ep.ttclid`/`ep.ttp`. Before this it carried only IP + UA for the TikTok tag. New helper sha256PhoneE164. Tests: new test/tiktok-order-forward.test.js (3), tiktok-capi-template +1. The untracked order-recovery-dedup test harness also loads sha256Hex/sha256PhoneE164 now (forwardOrderToSgtm needs them).
  - Shopify app, branch fix/tiktok-shopify-gaps (from feat/billing-api-live, worktree tagioo-shopify-app-billing): pixel also sends `ep.user_data.phone_e164`. sendOrderToTagioo sends `ttclid` parsed from order.landing_site (shopifyOrderTtclid in shopify-order-id.js). The setup warning names TikTok's own Shopify app. App tests 82/82, eslint clean. Committed 9d6c4e8; pixel released as v15 and container deployed 2026-12-17 (see above).
  - Recovery still fires immediately for tenants outside ORDER_RECOVERY_DEDUP_TENANTS. It can reach TikTok before the pixel purchase (same event_id), so turning on `*` matters for TikTok too.

## 2026-12-09 — Shopify test-store fixes (dup Purchase, GA4 "+" titles, Setup guide Step 1, app container help) — NOT DEPLOYED

- Meta stats API: 1 test order on vaeyoo.com → 3 SERVER Purchases received (pixel→sGTM, recovery→sGTM, direct CAPI; the last has no test code so Test Events hid it). Meta documents dedup only browser↔server.
- Panel: purchase recovery now waits ORDER_RECOVERY_DELAY_SECONDS (180) via order.recoveryDueAt + runOrderRecovery (30s timer) and skips when the pixel purchase for that transaction_id is in event_lines (eventStore.linesMentioning). When it fires: direct CAPI first, gtag hit gets ep.tagioo_capi_direct=1 only if that worked → one Meta server event. gtagQueryString() sends spaces as %20 (was "+"). Tracking `currency` persisted. Setup guide opens at Step 1 prefilled (saved 2-3 resume, saved 4 → 1). app.js v146. Test: test/order-recovery-dedup.test.js; setup-assistant-state test updated.
- Clean branch fix/shopify-purchase-dedup-wizard 8e067b9 (on deploy/owner-hub). Same edits uncommitted in this checkout. VPS-only extras (create-container currency, Shopify card web.json wording) + runbook: side-session notes shopify-test-store-fixes-2026-12-09.md.
- Shopify app (feat/billing-api-live bd79c53): pixel %20 + checkout items from `variant` (pixel Purchase lacked content_ids); container-creation guidance in app._index.jsx; currency sent with create-container. Pixel needs `shopify app deploy` (ask owner).
- Web GTM for Shopify: recommended NOT shipping web.json; wording only.

## 2026-12-08 — Shared-log phantom events fixed — DEPLOYED 17:44 UTC (VPS 35f426e, GitHub deploy/shared-log-fix f1d391c)

- Bug (old): persistDailySummary "Source 1" gave the shared /var/log/nginx/access.log daily count (~7 hits, no host field) to EVERY tenant → every customer looked active today, ~49 events/7d, Free usage inflated (e.g. `mark`, no container, 293 events/cycle). Now sharedLogCountForTenant(): no host info → default (environment) account only. Test: test/shared-log-attribution.test.js.
- Owner table: tenantBillingUsageMap ignores lastEventDate/events7d for tenants with no container (setup or provisioning) since old stored days still hold phantom counts.
- Live check after deploy: 41 no-container customers → 0 showing events. Container customers still carry the phantom ~7/day for days up to today (stored counts are max-guarded, never lowered) → clears within 7 days; billing usage keeps the old phantom days until each cycle rolls. Check 2026-12-09: quiet container customers (hasan, md-arif, rejaul…) should no longer show "Today".

## 2026-12-08 — Owner dashboard → customer hub + faster owner build — DEPLOYED 2026-12-08 17:30 UTC (VPS 9857021)

- DEPLOYED: GitHub branch deploy/owner-hub 300a0d1 (on 898b2ec; owner hunks only, Shopify Free-grace hunks left out) → VPS `git apply --3way` with conflicts in app.js + index.html resolved on the VPS (/root/resolve-owner-hub.py): kept VPS live-events code; VPS "Review emails" panel (loadReviewAsks, VPS-only) moved from the deleted Customers view into Admin & payments (loads on Admin open). VPS commit 9857021 on feat/saas-phase1-payments. VPS assets now styles v86 / app v145. Backups /root/before-owner-hub-<stamp>/. Patch: artifacts/deploy-owner-hub/owner-hub.patch. After restart: pm2 online, login 200, 18 containers Up (unchanged), /g/collect 200 at 17:31 UTC. Owner UI on the live panel not yet seen by Claude (needs owner login). Local repo does NOT have the review-asks move (VPS-only code).

Replaces the 2026-12-07 owner overview (owner said it "doesn't make any sense").
- Owner nav (original names kept after owner pushback 2026-12-08: "provisioning, have you removed it?"): Customers (dashboard view) · Admin & payments · Provisioning · Support tickets · Notifications, then a "System" group: Error logs · Traffic analytics · Deployment · Integrations · Settings · Docs. Owner SVG icons (ownerNavIcons). Event Logs + My Subscription removed for owner (now in customerOnlyViews → owner #logs/#billing redirect to dashboard). Old separate Customers view + "Tools" toggle + renderOwnerDashboard/hidden admin refs deleted.
- Customer hub (owner dashboard view): 7 segment cards = filters (All, New 7/30d toggle, Paying incl. trial/lifetime/overdue + MRR split $/৳, Free, Paused/capped = free_capped/shopifyPausedAt/expired/cancelled/suspended, Inactive = no login/events 14d+, Needs attention); one table (customer, plan+price, status, billing provider Paddle/Shopify/bKash-Nagad/none + renewal, signed up, last activity, events used bar + last 7d, containers/domains); search (name/email/tenant/domain/provider/status, 80ms debounce); sortable headers; state saved in localStorage tagioo_owner_customers; row → slide-over drawer (existing plan change/lifetime/delete/quick actions + last activity/events facts + attention list). Pending manual payments banner → Payments. Server health collapsed into one strip (Docker list lazy on open). Derived rows cached per payload (WeakMap).
- Server (getDashboardData, owner only): no docker logs, no log tails (fs access check only), no retainedEvents, recentEvents/purchaseEvents stripped, catalog tenants not duplicated (owner.customers is the superset); docker stats moved off the build path (background refresh ≤1/min, 5s timeout, last snapshot merged); SSL probe cached 30 min. tenantBillingUsageMap now also returns lastEventDate + events7d (same per-day data, no new reads). Payload gets timing.stages. Removed dead getDockerLogs/filterDockerLogLines/filterLogLinesForHosts/DOCKER_LOG_TIMEOUT_MS.
- Measured locally (22 seeded tenants, no Docker): rebuild 1030 ms → 7–9 ms, payload 82 KB → 71 KB. On the VPS the build loses the sequential docker-logs call (≤600 ms), docker stats (≤700 ms, likely always timing out), the openssl probe (≤1 s) and two log tails.
- Responsive pass (owner asked "super responsive for all devices"): .oc-card container query → table becomes cards (3 col, 2 col ≤520px, td data-label captions) with a sort select below 860px; owner sidebar keeps text labels at 861–1100px (icon-only rail hid Provisioning); phone rules ≤620px (compact segments, full-width drawer, stacked plan/access rows). Audit at 375px: no horizontal overflow on any of the 11 owner views. Checked 375/768/1024/1440.
- Fresh data after owner actions: invalidateOwnerDashboardCache marks the cache dirty + forces a rebuild (chains one more if a build is in flight); getDashboardDataCached waits ≤3s for it. Verified: plan change → next /api/dashboard shows new plan (21 ms). Payment confirm/reject now also reloads the dashboard.
- customers[].monthlyAmount fallback uses USD plan price (30/50/100) for paddle/shopify tenants (was BDT).
- Assets: app.js v=145, styles.css v=86 (VPS v133/v73 → keep numbers above VPS when applying). npm run check OK; tests 215/217 (same 2 pre-existing woocommerce failures). Verified in local preview (port 3151, launch config tagioo-customer-hub, seed script in session scratchpad): segments, search, sort, drawer, Esc, admin/analytics/deployment views, customer login (Home/Event logs/Billing still present), mobile.
- shopifyPausedAt is read from the tenant row if present (VPS-only field today).
- Next: owner review → commit → deploy (server.js hunk + public/index.html, app.js, styles.css; VPS files differ → git apply --3way, bump ?v= above VPS).

## 2026-12-07 — Server GTM Preview: diagnosis + on-demand preview — PANEL DEPLOYED (VPS 283682b), no tenant enabled

- DEPLOYED 2026-12-06 19:27 UTC: GitHub branch deploy/preview-ondemand (8e1010c on cacf5d7, preview-only) applied on VPS with `git apply --3way --exclude=public/styles.css` + CSS block appended by hand (VPS styles.css end differs); VPS commit 283682b on feat/saas-phase1-payments; VPS assets now styles v73 / app v133 (local repo numbers differ — VPS ahead). Backups /root/*.before-preview-202612061926. VPS tests 14/14; pm2 online; login 200; 18 containers unchanged; amolbooks /g/collect 200 right after reload; reaper wrote data/preview-sessions.json `{}`, no errors. Patch + runbook: artifacts/deploy-preview-ondemand/.
- Found pre-existing: pilot `tagioo-preview-sgtm-alukohv-happy` is Up 7 weeks but Docker "unhealthy" and https://happy.alurkohv.com/__tagioo_preview/healthy → 503 (same before reload). Pilot Preview may not work today; check on next enablement. Stale exited `tagioo-preview-pilot-tagging-test` (Oct clone) still present; harmless.
- 2026-12-06 19:30 UTC test store enablement IN PROGRESS: track-demo.tagioo.com vhost got /__tagioo_preview/ → 127.0.0.1:18201 (nginx -t OK, reloaded); data/provisioning/test-app-dec-6/.env got PREVIEW_SERVER_URL; sgtm-test-app-dec-6 recreated (same image/limits/port, others unchanged). Backups /root/preview-test-app-dec-6/. Port 18201 recorded on req_mxar0y1j_503c54 via owner API.
- 2026-12-06 19:33 UTC FIRST REAL on-demand run PASSED on test store: Start → tagioo-pv-test-app-dec-6 healthy in 3s (RUN_AS_PREVIEW_SERVER=true, same image, 256MB/0.5CPU, restart=no, 127.0.0.1:18201, labels ok, env file 0600, ~14MiB idle); https://track-demo.tagioo.com/__tagioo_preview/healthy 200; slots 2/3 (pilot counts). Stop → container removed, sessions {} , preview path 502, tagging /healthy 200, other containers unchanged. Restarted for owner's GTM Preview test (expires 20:34 UTC). - 2026-12-06 ~19:45 UTC END-TO-END PASSED: owner approved; GTM container "Shopify Review Test Server" GTM-TZHVBPH9 got Server container URL https://track-demo.tagioo.com (was empty; no tags/publish). GTM Preview opened https://track-demo.tagioo.com/gtm/debug → Tag Manager debugger loaded (QUICK_PREVIEW); harmless GET /__tagioo_preview_probe (400, unclaimed) showed up in the debugger. Amolbooks intentionally NOT enabled (owner choice). Preview server expires ~20:34 UTC (Start again from panel).
- Auto-enable for NEW containers (local, not deployed): both creation paths (customer setup + owner provisioning) call allocatePreviewPort → preview.port from 18210..18999 (local worker only; PREVIEW_AUTO_ENABLE=false disables) so first launch carries route + PREVIEW_SERVER_URL. Verified locally (2 new containers got 18210/18211, env + vhost wired). Tests 213/215 (same 2 woocommerce failures). DEPLOYED 2026-12-06 ~19:48 UTC: GitHub deploy/preview-autoenable 898b2ec → VPS commit 6f6538a (clean 3-way apply). Backups /root/*.before-autoenable-202612061948. VPS check OK, tests 16/16, pm2 online, login 200, containers unchanged, amolbooks /g/collect 200 at 19:49:19, test store preview kept running through reload. No PREVIEW_* vars in VPS .env → defaults (auto-enable ON, ports 18210-18999). First real auto-enabled container not yet created.
- Next (owner OK each): record port 18200 on alukohv-happy; enable sgtm-test-app-dec-6 (port, regen nginx that tenant, recreate tagging with PREVIEW_SERVER_URL) and click Start = first real docker run. Delete GitHub branch deploy/preview-ondemand after.

- Why Preview fails (all tenants except pilot alukohv-happy): panel never runs a RUN_AS_PREVIEW_SERVER=true container, never sets PREVIEW_SERVER_URL (customer path hardcodes previewUrl ""), and the vhost has no HTTPS route to a preview server → tagging answers the GTM debugger with 400. `location /` already passes /gtm/debug + x-gtm-server-preview fine. Customers must also set GTM "Server container URL". Full write-up: docs/sgtm-preview-pilot.md.
- Pilot risk found: regen-nginx (Power-Ups) and prepare/launch rebuild vhost/.env from templates and would drop the pilot's /__tagioo_preview/ route + PREVIEW_SERVER_URL.
- server.js (uncommitted): record field `preview.port`; buildNginxConfig adds the pilot's /__tagioo_preview/ location only when set (other vhosts byte-identical); provisioningPlan writes PREVIEW_SERVER_URL from it; owner-only POST /api/provisioning/requests/:id/preview {port|null} records it (no nginx/docker/.env writes); manual previewUrl now https-only. Test: test/sgtm-preview-provisioning.test.js (+ preview-pilot.test.js) pass; npm run check OK.
- Watchdog `--filter name=sgtm-` is a substring match → it does watch tagioo-preview-sgtm-* (doc corrected).
- Same day, on-demand preview: new preview-sessions.js + /api/preview/:requestId[/start|/stop] (customer own container or owner). Starts tagioo-pv-<name> (--restart no, 256MB/0.5CPU, loopback, same image) only if tagging is running and already has PREVIEW_SERVER_URL; max PREVIEW_MAX_CONCURRENT=3 per worker (pilot counts), free-RAM guard (MemAvailable ≥ 256+768MB), 60-min sessions (Start again extends), reaper every minute removes expired/exited/orphan panel-labelled previews only. Customer UI block in Container Settings; app.js v124, styles.css v71. Test: test/preview-sessions.test.js (fake docker). Full suite 211/213 (2 woocommerce-plugin-events failures pre-existing). Not deployed; no real docker run tested yet → first real run on sgtm-test-app-dec-6.
- VPS next (needs owner OK): deploy, then record port 18200 on the alukohv-happy record so regen keeps the pilot. Rollout to other tenants still operator-managed per tenant (preview container + nginx + tagging recreate) — pilot on sgtm-test-app-dec-6 first.

## 2026-12-05 — Shopify Billing API + founding $3 + tagioo.com→Shopify handover — LIVE 2026-12-06 (panel + app)

- 2026-12-06: panel part live (VPS 3b46917, GitHub cacf5d7 on feature/founding-offer); `FOUNDING_OFFER_LIMIT=100000` on VPS (25 is marketing only). Owner switched live app to manual pricing; app deployed same day (image release-5b3e4c7, Shopify version 5, branch feat/billing-api-live on top of fix/shopify-codeless-connect). Details + rollback in docs/shopify-billing-api-rollout.md. Local server.js still holds uncommitted Free-grace work (not deployed).

- Owner chose: move the Shopify app from Managed Pricing (App Pricing) to the Billing API so Shopify founding stores get $3 first month automatically, and a plan paid on tagioo.com carries into Shopify with no second payment (trial days to the paid date, Paddle renewal cancelled on approval). Spec + rollout order: docs/shopify-billing-api-rollout.md.
- App: branch feat/billing-api, worktree ../tagioo-shopify-app-billing, commit 27e5734 (20 tests, lint, typecheck, build OK). Main checkout's uncommitted WIP left untouched.
- Panel: changes UNCOMMITTED (server.js also holds the uncommitted Free-grace work, so not committed separately). Shopify tests + new handover tests pass; npm run check OK.
- Dev-store test PASSED 2026-12-05 with separate app "Tagioo Billing Test" (founding $3, handover trial, Free cancel, webhook sync); fixes in app commit dbb96a9. Live app untouched.
- Before app release: Partner Dashboard → switch live app to manual pricing; confirm Paddle key can cancel subscriptions; delete the test app.

## 2026-12-05 — Founding $3 first month wired into Paddle checkout — DEPLOYED (VPS b504cc1, branch commit a74cf17)

- Deployed with founding page v2 + simpler signup via `git apply --reject` of 4e5bea8..a74cf17 (docs excluded). Signup country-detection hunk re-inserted by hand: VPS signup route uses the signed Shopify handoff. Shopify free-grace work (app.js, enforceFreeTierUsage) NOT deployed, not committed.
- Post-deploy: panel 200 on / /founding /pricing /signup, 17 sGTM containers unchanged, amolbooks loader 200, /g/collect hits flowing.
- LIVE since 2026-12-05: 3 production Paddle discounts created in the dashboard (API key lacks discount/transaction permission → script got 403; key permissions deliberately NOT changed). IDs set as PADDLE_FOUNDING_DISCOUNT_* in VPS .env (backup /root/.env.before-founding-*). Paddle.js PricePreview confirmed $3.00 first charge for Starter/Pro/Enterprise with the 3-day trial. No real end-to-end purchase done yet.
- Also deployed: homepage + /pricing cards match /founding (Free card hidden, 3-column grid, landing-pages.css?v=2) → VPS 77c58c3; Paddle inbox slow retry (fe9b94e: after 48 failures retry every 6h, never discard) → VPS 5455321. Inbox holds 3 old permanently-failing events (1 unknown price, 2 "Subscription is not linked yet").
- Free wording dropped on homepage + /pricing (3412338 → VPS 5851064, guides hunk skipped): nav "Get started" + final CTA → /founding, hero email form → /signup?plan=Starter, $3 stat, Free FAQ/table column/JSON-LD offer removed. Backend Free plan untouched (Shopify stores + plain /signup still land on Free).
- Founding banner on every marketing page (f48c1eb + fix 2bfd483 → VPS e209004 + fdcced4): `founding-bar.js` injects the /founding bar after `<body>` in `loadMarketingPage`, links to /founding, shares the 72h countdown key. Not on signup/login/panel. Turn off with `TAGIOO_FOUNDING_BAR=off` + pm2 restart (do it when the 25 spots fill). Lesson: f48c1eb was staged with `git apply --cached --unidiff-zero` from a worktree diff → line landed in processPaddleWebhook; on VPS for ~2 min, no webhooks hit it. Never stage -U0 hunks against a different base.
- 2026-12-05 owner decision: founding offer has NO trial — $3 charged at checkout, normal price from month two. 63c6552 → VPS b53c152. Paddle trials live on the *price*, so founding checkout uses new no-trial monthly prices (Starter pri_01m91er9wh4gjf9czvn43rsgwg, Pro pri_01m91esbfpcge90wckhhxe0pzn, Enterprise pri_01m91et7e6g6cr8jez81e58f1n) via PADDLE_FOUNDING_PRICE_ID_* (VPS .env, backup /root/.env.before-founding-prices-*). Discounts are product-wide so they cover these prices. Paddle.js PricePreview: $3.00 + tax, trial null, monthly. Regular (non-founding) checkouts keep the 3-day trial prices. Copy updated on homepage, /pricing, /founding, /woocommerce, /compare, signup + checkout notes. Shopify page untouched (Shopify billing).
- Shopify page (owner chose: hide Free, show $3): LIVE public/shopify.html exists only on the VPS (Shopify-app version: "Install the Shopify app", billed through Shopify). Edited on VPS directly → 94a7934 (backup /root/shopify.html.before-founding): Free card + Free-limit FAQ removed, founding FAQ added, $3 hero checks, 3-col grid (lp.css). SYNCED back into the repo (branch commit after 4d92874) with motion.css/motion.js — repo now matches live. /woocommerce synced from the VPS too (motion hooks + WordPress.org plugin wording). Sync method (no SSH): on VPS tar+base64 into public/assets/sync-<random>.txt, curl it from tagioo.com, check sha256, delete it right away.
- Shopify stores: the page now says the $3 "is applied to your first Shopify charge". That is MANUAL — the owner must set it per store in the Shopify Partner dashboard (managed pricing) before the store approves its plan. The app still starts every store on Free behind the scenes.
- Other pages' own nav still say "Get started free" (blog, Shopify, WooCommerce, legal) and Shopify hero "Start free — no card required" — not changed.

- Flow: 3-day free trial → $3 first month → normal price. Any plan. First 25 stores (`FOUNDING_OFFER_LIMIT`, default 25).
- One Paddle discount per plan: flat USD (price minus $3), `recur:false` (Paddle carries a one-time discount past the trial onto the first charge), `restrict_to` that plan's price, `usage_limit` 25 as a backstop.
  Create with `node --env-file=.env scripts/paddle-setup.mjs` (dry run) then `--apply`; it prints `PADDLE_FOUNDING_DISCOUNT_STARTER/PRO/ENTERPRISE` lines for .env. Idempotent (reuses discounts tagged `custom_data.tagioo=founding`).
- Server: `paddleCheckoutConfigFor(tenant, data)` adds `foundingDiscountId` when the env id is set, spots remain, and the tenant has no `foundingOffer`/`paddleSubscriptionId`/`lastPaddleSubscriptionId`. Checkout passes `discountId` + `settings.allowDiscountRemoval:false` to Paddle.js and shows "$3 first month, then $X/month".
  Webhook (`subscription.trialing` `data.discount.id`, `transaction.completed` `data.discount_id`) sets `tenant.foundingOffer {discountId, plan, claimedAt}`; that count closes the offer. A trial that cancels still counts.
- No env ids → checkout runs at full price exactly as before (safe to deploy before creating discounts).
- Copy aligned: pricing + homepage cards "3 days free · $3 first month · then $X/month" + footer note; /founding FAQ (+JSON-LD), plan note, final step; signup plan note.
- NOT covered automatically: Shopify (managed pricing; apply $3 manually / Partner dashboard) and BDT bKash/Nagad (owner confirms manually).
- MUST test in Paddle sandbox before live: discount shows in checkout overlay, first post-trial charge is $3, webhook stores `foundingOffer`.
- Tests: helper + checkout UI tests added. Pre-existing failures not from this work: paddle-billing.test.js #6 (expects server GA4 `start_trial`), woocommerce-plugin-events.test.js #2/#7 (expect plugin 2.6.0 strings). Fixed stale founding FAQ count (4 → 9).

## 2026-12-05 — Founding offer v2: $3 first month + free setup, new /founding design — LOCAL, NOT DEPLOYED

- Offer changed by owner: first month $3 on any paid plan (was free), setup free for first 25 Shopify/WooCommerce
  stores; self-install via app/plugin, or done-for-you on a call. $3 is applied manually (Paddle discount /
  Shopify billing), no checkout code.
- public/founding.html rebuilt (hero + offer ticket, destination marquee, interactive before/after flow with
  auto-toggle, Shopify/Woo install cards, offer + plan cards, 9 features, steps, FAQ). New
  public/assets/founding.css + founding.js (both inlined/loaded only on /founding; reduced-motion safe).
- content/marketing.json founding.BOOKING_URL = https://calendly.com/hello-tagioo/30min.
- Wording updated: pricing.html band, landing.html band, scripts/build-blog.mjs CTA + all public/blog/*.html.
- Deploy: VPS files may differ → copy founding.html/css/js, sed the three sentences, set BOOKING_URL in VPS
  content/marketing.json. No restart needed (HTML/CSS/JSON).

- 2026-12-05 later: /founding CTAs now = signup with plan (account → plan + payment → Calendly setup call);
  Pro marked Recommended; ad-platform section (Meta/Google Ads/TikTok). $3 still manual (Paddle 3-day trial
  then full price) — automatic Paddle discount NOT built.
- 2026-12-05 trust pass: /founding got a trust bar (Shopify App Store, WordPress.org, Paddle checkout, cancel
  anytime, own domain) + "See inside Tagioo" tabbed panel screenshots in a browser frame + 3 promise cards.
  Screenshots = public/assets/founding/panel-*.webp, captured from a local panel with FAKE demo store
  "Northwind Goods" (USD, generated log; caption says demo data). Deploy must also copy public/assets/founding/.
  founding.css/js now ?v=5.
- 2026-12-05 polish: Apple system font on /founding (body.lp override; Inter preload removed there only),
  plan cards list features (from pricing.html), refined Meta/Google/TikTok cards with "Sends" event chips,
  homepage footer (styles copied into founding.css), pro final CTA card + steps. Evergreen countdown =
  72h per visitor in localStorage (tg_fo_deadline), restarts when it ends, display-only (not enforced).
  founding.css ?v=7, founding.js ?v=6.
- 2026-12-05 later: offer banner above header (fixed, body.has-fo-bar), "Sound familiar?" pain cards
  (forum research, docs/marketing/founding-conversion-review.md), phone carousels via .swipe class
  (pains, ad cards, features). Minimal pass: removed blobs/sparks/sticker/marquee/chips/hero steps,
  ticket + offer countdowns, How-it-works and What-we-ask sections (folded into FAQ + JSON-LD);
  mono palette overrides at end of founding.css. Pre-minimal HTML backup in session scratchpad only.
  founding.css ?v=14, founding.js ?v=8.
- Signup simplified (server.js signupPage + validateSignupInput + addCustomerSignupLocked + POST /signup):
  fields = First name (still stored as fullName), email, password, confirm. Removed country, phone, store
  platform, referral. Country now = tg_currency cookie / CF-IPCountry (unknown → OTHER, never default BD).
  Tested locally: signup → /verify → /checkout. server.js also carries other sessions' uncommitted Shopify
  free-grace changes — deploy only the signup hunks.

## 2026-12-04 — Automated store-review emails — DEPLOYED in DRY-RUN (VPS a1dcf0e, branch commit f1bcfcf)

- LIVE 2026-12-04: VPS server.js was ahead of base c9af927, so deploy = `git apply` of the c9af927..f1bcfcf diff
  (server.js/app.js/index.html/styles.css) + checkout of new files, committed on VPS feat/saas-phase1-payments as
  a1dcf0e. TAGIOO_REVIEW_EMAILS unset → dry-run (logs only, sends nothing). APP_URL=https://tagioo.com.
  Verified: pm2 online, /login 200, /api/owner/review-asks 401 unauthenticated, bad unsubscribe link 400.
  NEXT: check Owner → Customers → Review emails card after 1–2 days, set TAGIOO_REVIEW_EMAIL_EXCLUDE
  (Shopify reviewer + test workspaces), then TAGIOO_REVIEW_EMAILS=on + `pm2 restart sgtm-control-panel --update-env`.

- Same branch `feat/review-prompt` (worktree app-links). New `review-ask.js` (pure rules + email builder +
  HMAC link tokens) + `test/review-ask.test.js` (8 pass: `node --test test/review-ask.test.js`).
- Rules: Shopify (shopifyShopForTenant / paymentProvider / signupPlatform) or WooCommerce (tracking.platform,
  containerConfigs, signupPlatform); >=3 purchases in 30d AND >=1 in 7d (max per day of tenantEventHistory +
  cached SQLite snapshots, incl. `:dedicated-v2`); account >=7 days; skip open support ticket, optOut,
  clicked, owner tenant, lifetimeAccess, @shopify.com, TAGIOO_REVIEW_EMAIL_EXCLUDE (ids/emails, comma list).
  One email + one reminder after 6 days, ever. State in tenant.reviewAsk {sentAt, reminderAt, clickedAt, optOut}.
- server.js: config.reviewEmailMode from TAGIOO_REVIEW_EMAILS = off | dry-run (DEFAULT, sends nothing) | on;
  reviewAskTick every 6h (first run 10 min, TAGIOO_REVIEW_FIRST_RUN_MS); public GET /r/review (signed, records
  click, 302 to store review page) and GET/POST /email/review-unsubscribe (signed; one-click List-Unsubscribe
  header); owner GET /api/owner/review-asks (decisions only, never sends). sendEmail gained optional `headers`
  (Resend only). Links use APP_URL — confirm it is the public https host on the VPS before turning on.
- Panel: owner Customers view → "Review emails" card (mode badge, per-workspace status + reason). app.js v=131,
  styles.css v=72. Checked in preview 3121 with seeded data; "on" path run with no email key (builds + tries
  send, records nothing). Real Resend send NOT tested. Sign-off = TAGIOO_REVIEW_EMAIL_SENDER (default "The Tagioo team").
- Email preview: .claude/worktrees/app-links/artifacts/review-email-preview.html (not committed).
- To go live: deploy, leave dry-run 1-2 days, check the owner card, then set TAGIOO_REVIEW_EMAILS=on
  (+ exclude list for test/reviewer workspaces) and pm2 restart.

## 2026-12-04 — Store review prompt + review outreach playbook — DEPLOYED (same deploy as review emails)

- Branch `feat/review-prompt` (worktree .claude/worktrees/app-links, from c9af927). app.js
  `renderReviewPrompt(data)` called from renderCustomerSetup: card `#customerReviewPrompt` on customer home
  when platform = Shopify (paymentProvider shopify) or tracking.platform woocommerce AND 30d tracked
  purchases >= 1. Links: Shopify review modal / WP.org new review. localStorage
  `tagioo_review_prompt_<tenant>` = done | later:<ms> (7-day snooze). PostHog `review_prompt` {action,
  platform}. No incentive wording (store rules).
- styles.css `.review-prompt` (v=71), app.js v=129. server.js untouched. Logic checked with a node harness
  (7 cases pass); look checked in preview 3114 with injected markup (owner session), not a real customer.
- docs/marketing/review-outreach.md (in that worktree): who to ask, rules, review links, email templates.
- Deploy: check VPS app.js/index.html/styles.css hashes vs c9af927 first, then checkout the 3 files.

## 2026-12-04 — Blog: Shopify app + WordPress.org plugin in 8 posts — DEPLOYED

- feat/app-store-links c9af927: shopify-server-side-tracking (setup section rewritten for the app; H2 now
  "...with an app?"; Shopify plans = billed through Shopify, no 3-day trial), meta-purchases-not-matching-shopify
  (no more "app coming soon"; app pixel + orders/paid webhook; Optimized row), tagioo-server-side-tracking-setup
  (Step 7 Woo/Shopify, prereqs, FAQ), woocommerce-server-side-tracking + meta-capi-woocommerce (WordPress.org
  install), stape-alternative (table + Shopify bullet), ga4 + server-side-gtm-setup (one-line wording).
  All `updated: 2026-12-04`. Checker 0 errors (warnings pre-existing). Brief product facts updated on the branch.
- VPS: 8 post md hashes matched baseline; the VPS blog-writing-brief.md DIFFERS from origin (other edits there),
  so the brief was NOT deployed. Checked out docs/marketing/blog, `node scripts/build-blog.mjs`, committed VPS
  3c91a20. Live: all 8 posts show new links, no "coming soon"/"Upload Plugin"/"Copy custom pixel", dateModified
  2026-12-04. Untracked `.env.before-password-reset` on VPS is not ours; left alone.

## 2026-12-04 — Official app links (panel, homepage, docs) — DEPLOYED

- Pushed feat/app-store-links (c80d468). VPS: all 7 live hashes matched baseline, home-apps.css absent, public
  clean → checked out the 8 files, committed VPS 25f32d4 on feat/saas-phase1-payments. No restart. Verified live:
  /, /docs, /shopify, /woocommerce, /how-it-works show the new links; home-apps.css 200; section renders.
  Rollback: `git revert 25f32d4` on VPS. Panel (app.js v=128) not checked with a real customer login.

- Worktree `.claude/worktrees/app-links`, branch `feat/app-store-links` (base origin/feature/founding-offer).
  8727f70 = exact copies of the live VPS public files (blob hashes checked on VPS): app.js/index.html/docs.html
  from fix/shopify-codeless-connect, woocommerce.html from motion-tiles, landing = motion-tiles + founding band
  + built guides line, shopify = codeless + motion tweaks. c80d468 = the change.
- Change: Setup Assistant Woo card → WordPress.org link + steps (no zip download); Shopify → only the app card
  (App Store link + connect steps), manual Custom Pixel card/Web GTM field removed, web.json button + import
  guide hidden for Shopify, Custom Pixel server warnings filtered client-side. Instructions Shopify tab = app
  guide; Woo step 2 → WordPress.org. app.js v=128. Homepage "Official apps" section (/assets/home-apps.css v=1),
  Shopify FAQ, Woo FAQ. /shopify + /docs direct listing URL apps.shopify.com/tagioo-tracking; /docs#woocommerce,
  /woocommerce, /how-it-works → WordPress.org install. server.js untouched (download route kept, unused).
- Preview verified (port 3114). Codeless page tests pass. Deploy = checkout those 8 files on VPS after checking
  how-it-works.html hash there; motion assets in the worktree are untracked preview copies only.
- Not updated: blog posts in docs/marketing/blog mentioning the plugin download / Custom Pixel.

## 2026-12-04 — Shopify IP allowlist enforced + WP plugin 2.7.1 released on WP.org + panel — DEPLOYED

- Shopify app: Dev Dashboard → Settings → IP allowlist ENFORCED, only `147.79.67.213/32` (VPS).
  Pre-save test: 0 of 30 days' Admin API calls blocked. "Delisting scheduled" banner still showed
  same day (Shopify re-check lag). Listing still live with Install button. Any new egress IP
  (VPS move, IPv6, scripts with prod tokens) must be added there first.
- WP plugin 2.7.1: `WC tested up to` 11.2 → 11.3 (Woo is 11.3.1; WP 7.1.5 already covered),
  Version + TAGIOO_VERSION → 2.7.1, readme Stable tag + changelog + upgrade notice. Zip rebuilt.
  RELEASED to WP.org 2026-12-04 (svn r3843636, owner ran commit; creds cached); API shows 2.7.1. PHP not linted (no php locally; only header/constant
  strings changed). Git 4e5bea8 pushed on feature/founding-offer (plugin php + wporg readme only).
  DEPLOYED to panel download: VPS checked out tagioo-woocommerce.php from origin, Docker
  php:8.2-cli `php -l` clean (image removed after), committed VPS a68eebd, no restart (file read
  per request). Backup: /root/tagioo-woocommerce.php.bak-2.7.0.

## 2026-11-27 — Founding-customer offer — DEPLOYED

- VPS (feat/saas-phase1-payments): cherry-pick -x a74a390 → 09ee36c (clean 3-way merge on top of
  motion tiles 3a77e79; landing.html has both band + tiles), then plain build:blog → 2f0eb41
  (20 posts: only the CTA line added; sitemap: /founding + lastmods). `pm2 restart sgtm-control-panel`
  (new route in server.js); paddle receiver + sGTM containers untouched. 25 targeted tests pass on VPS.
- Live checks: /founding 200 (USD + BDT renders, 3 Book buttons → WhatsApp, 0 markers left),
  /founding/ 301, homepage band + motion tiles, pricing banner both regions, blog CTA, sitemap entry;
  cf-cache-status DYNAMIC → no purge. Rollback: `git revert 2f0eb41 09ee36c` on VPS + pm2 restart.
- GitHub main = a74a390; feature/motion-tiles (d8ebe86) is live on VPS but NOT in main yet.

- Commit a74a390 (branch `feature/founding-offer`), main + origin/main fast-forwarded 512a919 → a74a390.
- New page /founding (`public/founding.html`, lp.css components, FAQPage schema, route + trailing-slash
  redirect in server.js, sitemap entry via STATIC_PAGES in build-blog.mjs). Homepage `.offer-band` under hero,
  pricing `.offer-band-inline` above plan cards (both regions), blog end-of-post CTA line (generator).
- Config: `content/marketing.json` → `founding.BOOKING_URL` (empty → "Book your free setup" opens
  WHATSAPP_URL) and `founding.WHATSAPP_URL`. Rendered by `<!-- tagioo:founding-ctas -->` markers
  (marketing-content.js); edit on the server, no restart. Verified locally.
- Owner choice: WhatsApp buttons show to ALL visitors on /founding (exception to the BD-only WhatsApp rule).
  Free first month applied manually via Paddle discount; no checkout/pricing logic changed; no spots counter.
- Tests: test/founding-offer.test.js; seo.test.mjs sitemap count 13 → 14. Generated files (sitemap.xml,
  public/blog/*.html, llms.txt) not committed, as before: the VPS build regenerates them.
- To deploy: VPS also has feature/motion-tiles (d8ebe86, applied as VPS 3a77e79) touching landing.html;
  apply founding files on top, run build:blog, check /founding, homepage band, pricing, a blog post.

## 2026-11-26 — SEO titles/descriptions/links for top 5 posts + 3 held drip posts published — DEPLOYED

- Commit 512a919 (branch `seo/top-5-page-fixes`, cut from `blog/facebook-shopify-merge`). origin/main
  fast-forwarded 67de3ac → 512a919, so the 226 earlier branch commits are now in main too.
  Still NOT in main: origin/fix/shopify-codeless-connect (18 commits) and origin/fix/watchdog-liveness-probe (1);
  both are live on the VPS already.
- Posts: meta-purchases-not-matching-shopify, meta-capi-deduplication-checklist, stape-alternative,
  ga4-server-side-tracking, shopify-server-side-tracking. New `seoTitle` (→ <title> + og:title, all ≤60) and
  `description` (→ meta + og:description + visible dek + schema, all ≤160); `updated: 2026-11-26`. H1s, FAQs,
  URLs unchanged. 8 one-sentence internal links added; /compare Stape section-sub links "Stape alternatives".
  No twitter:title/description tags exist (X falls back to og). Checker: posts 1-2 descriptions lack the exact
  keyword (owner wording kept).
- VPS: confirmed server copies of the 6 files == 4a16b0c, `git checkout origin/main -- <6 files>`,
  `BUILD_DATE=2026-10-29 node scripts/build-blog.mjs`, committed efea5be on feat/saas-phase1-payments on top of
  dd279a0. Nothing outside blog/compare/sitemap/llms changed. No pm2 restart (marketing pages cached by mtime);
  Cloudflare returns DYNAMIC for these pages, no purge. Rollback: `git revert efea5be` on the VPS.
- Verified live 2026-11-26: titles, descriptions, og tags, dateModified, all 9 links.
- Same day, owner approved publishing the 3 held drip posts: first-party-tracking (10-30), tiktok-events-api (10-31),
  safari-itp-ios-tracking (11-01). VPS md + all blog assets matched origin/main; plain `node scripts/build-blog.mjs`
  (20 posts), committed 012bcce on feat/saas-phase1-payments on top of efea5be. Only public/blog, landing.html
  (homepage slider), sitemap.xml (33 URLs), llms.txt changed; previously hidden links to the 3 posts now render in
  14 existing posts. Verified live: 3 posts 200, FAQ schema, all images + covers 200, in sitemap/index/llms.
  Front matter dates unchanged (published shows Oct 30-Nov 1). Search Console indexing not requested yet.
  No more drip posts queued: plain builds on the VPS are safe again.
- Local CURRENT_WORK.md has older uncommitted edits, so this entry is not committed.

## 2026-11-21 — Shopify review draft refreshed; awaiting owner review

- Owner requested all submission preparation, then one more personal review BEFORE
  submission. Partner Dashboard still shows Draft / Ready to submit; NOT submitted.
- Saved https://youtu.be/i9tUEC1NUtQ as both reviewer screencast and listing feature
  video. Verified unlisted video plays without YouTube sign-in (2:35).
- Saved reviewer instructions (shortened from 2,635 to 961 characters at the owner's
  request) and clearer account description:
  use supplied account, Shopify Review Workspace, Connect shopify-app-reviewer;
  prepared GTM/GA4 configuration needs no manual import. Explicit new-order ID/value
  checks, Browser + Server deduplication, consent and disconnect steps. Latest version
  is five simple steps plus wrong-workspace guidance and the demo link; detailed
  billing/fresh-workspace explanations removed. Evidence: reviewer-instructions-short.jpg.
- Replaced all three old listing screenshots with current 1600x900 dashboard,
  containers and event-summary captures; retired connection-code screenshot removed.
  Changed “Consent Mode v2 (GDPR)” to “Consent Mode v2 support”. Credentials unchanged.
- Owner requested the current logo: updated the Shopify Dev Dashboard app icon to
  the existing orange Tagioo mark, exported from public/assets/tagioo-icon.svg at
  1200x1200 PNG (374K). Listing icon syncs from this setting. Verified updated icon;
  evidence/export in artifacts/shopify-review-20261121/logo/. No review submission.
- Disconnected app-test-joygfim7 via the app after the owner's latest test. UI confirms
  disconnection and offers Connect to the existing live review container. Container
  stays running; Free plan usage 47/15,000. No production code or infrastructure edits.
- Evidence: artifacts/shopify-review-20261121/. Prior downstream, backend-consent and
  complete billing-lifecycle verification limits in docs/shopify-review-2026-11-17.md
  still apply. Next: owner reviews saved listing, instructions and video; do not submit
  without a new explicit instruction.

## 2026-11-17 — Shopify review fixes deployed and verified; NOT resubmitted

- Owner explicitly asked to check first: leave Partner submission in Draft / Ready
  to submit. Do not submit without a new instruction.
- Newer review worktree confirms Nov 4 fixes were already deployed (the Nov 3 entry
  below is stale). Reviewer used veil-vow with no container and the prepared account's
  tracking settings; their purchases went to the prepared container, not their workspace.
- Closed the remaining legacy-code validation bypass, made Shopify sGTM forwarding
  retryable via the existing app outbox, normalized pixel GIDs for deduplication, and
  corrected premature setup-success copy. Also shipped Nov 13 consent/template copy.
- Source: panel 7173d49 / app 5c151a8 on their fix/shopify-codeless-connect branches.
  Production: panel dd279a0, app source a664c36/image release-5c151a8. Shopify pixel
  version review-sync-20261117 released. Old-main uncommitted edits preserved.
- Actual Bogus-gateway dev order 19206751453488: browser 10:18:32 and backend 10:18:37
  Asia/Dhaka, both HTTP200/$1 USD; one Browser + Server row / one unique order.
  Disconnected dev store afterwards, prepared container live/free; all running sGTM
  container IDs unchanged. Draft instructions now describe one-click connect.
- Full evidence, tests, rollback locations, remaining consent/listing/billing checks:
  docs/shopify-review-2026-11-17.md. Review worktree:
  .claude/worktrees/shopify-codeless; app: .claude/worktrees/shopify-app-codeless.

## 2026-11-15 — Container health audit (amolbooks low-traffic concern) — READ-ONLY, no changes

- amolbooks tracking healthy end-to-end: first-party gtm.js/gtag via server.amolbooks.com/tagioo-loader,
  GA4 /g/collect 200 + FPID set, Meta Pixel / Google Ads / Clarity fire. sgtm-amolbooks up since
  2026-10-17, RestartCount 0. Daily sGTM log proxy (GA4 "Consider marking X" lines, UTC days):
  view_item flat ~1,200–1,500/day Oct 19 → Nov 15; begin_checkout ~210–300/day until Nov 10, then
  ~150–205/day Nov 11–15 (≈25–35% dip). Product views NOT down; checkout starts dipped.
- ALL 15 running sgtm-* containers report Docker `(unhealthy)`: sGTM `/healthz` returns 503 locally
  (health_checker_bin.js "Failed /healthz. Status code: 503", amolbooks FailingStreak 44011) while
  still serving collect normally. Cause unknown; Docker does not auto-restart on unhealthy.
- Watchdog cron `*/5 * * * * /var/www/tagioo/tagioo-watchdog.sh` IS installed but the script is
  mode 644 (git index 100644) → cron gets Permission denied every run; /var/log/tagioo-watchdog.log
  never created. Watchdog has NOT been running. External 11-min poll (281 checks, 17:20–17:31 UTC)
  confirmed zero restart gaps on amolbooks/shobaz.
- DO NOT `chmod +x` the OLD watchdog: its section 3 restarts any container whose /healthz is 5xx, so
  it would restart every customer container every 5 minutes.
- DEPLOYED 2026-11-15 17:41 UTC: branch `fix/watchdog-liveness-probe` (b5035e7, pushed; not merged
  to main) → VPS `git checkout origin/fix/watchdog-liveness-probe -- tagioo-watchdog.sh`, committed
  b3d6ca0 on VPS feat/saas-phase1-payments. Old script backed up at
  /root/tagioo-watchdog.sh.bak-20261115. Now -rwxr-xr-x; Resend key present in
  /etc/default/tagioo-watchdog. Manual run 0.9s exit 0: only "sgtm-zenovacarebd is intentionally
  stopped — skipping" (policy `no`, panel-stopped 2026-11-09); all 16 running containers still Up 4 weeks.
- Fix details: section 3 now probes `/` (live sGTM = 400, creates no event),
  restarts only after two refused/timed-out probes, at most once per RESTART_COOLDOWN_SECONDS (1800)
  per container; other 5xx = alert only. Portable port parse (no grep -P). ALERT_STATE_DIR /
  RESTART_STATE_DIR overridable. File mode now 100755 so VPS checkout keeps it executable.
  Stub harness (fake docker/curl): 18/18 scenarios pass.
- Rollback: `cp -p /root/tagioo-watchdog.sh.bak-20261115 /var/www/tagioo/tagioo-watchdog.sh` (that
  copy is mode 644, so cron stops running it again).
- Checkout-dip follow-up (read-only): NOT tracking (Meta pixel/CAPI and sGTM agree; begin→payment-info
  ratio steady ~32%) and NOT a broken site (live phone test home→add to cart→cart→checkout fires all
  events, no JS errors; Nov 11 amolbooks deploy was backend/admin only: WhatsApp order msgs + inbox).
  Meta (act 1025891126119809): spend ৳7,939/day (Nov 1–10) → ৳6,892 (Nov 11–15); checkouts 297 → 221;
  purchases 98 → 79. Nov 11–12 dip hit every campaign at unchanged spend (cause unconfirmed); Nov 13
  recovered (264/100); Nov 14–15 fall tracks owner's restructuring (two small campaigns paused Nov 10
  2:01 PM, Islamic Economics + Entrepreneur Bundle paused Nov 15, new CPR-goal campaigns capped ৳65 and
  ৳30 vs actual ~৳125 / ~৳76 per purchase, spent ৳176 / ৳6 on Nov 15).
  Amolbooks server logs NOT checked (owner skipped; srv1307384 web console needs root login). That VPS
  plan expires 2026-11-29 per hPanel.
- sgtm-zenovacarebd Exited (0) ~6 days ago (server.zenovacarebd.xyz 502). tagioo.alurkohv.com and
  server.happinessbd.com no longer resolve in DNS. No action taken on any of them.

## 2026-10-29 — Facebook wording merged into meta-purchases-not-matching-shopify — DEPLOYED

- Owner brief asked for a new post "Why Shopify and Facebook Show Different Purchase Numbers".
  Owner chose to MERGE into the live Meta post instead (same intent → would cannibalize) and to
  leave WhatsApp out (site shows WhatsApp to BD visitors only).
- Branch `blog/facebook-shopify-merge`: title/H1 "Meta (Facebook) Purchases Not Matching Shopify
  Orders? How to Fix It (2026)", seoTitle "Facebook (Meta) Purchases Not Matching Shopify? Fix
  It" (54), Facebook description; names note; 10-minute test steps 5-6 (Pixel Helper / Website
  Tracking Checker, Event Match Quality); Safari/iPhone row in the can't-fix table (WebKit 7-day
  cap + Apple Link Tracking Protection); closing checker + Free plan CTA; FAQs now 8 (+ match
  exactly, iPhones, developer; − normal-gap, Maximum data sharing). Cover re-rendered. Slug/URL
  unchanged. Checker 0/0, links verified.
- `npm run test:paddle` has 1 failure ("activation, replay, renewal...") that also fails on a
  clean HEAD worktree — pre-existing, unrelated.
- Deployed 2026-10-29: branch pushed; VPS checked out the post .md + its cover/manifest from the branch,
  ran `node scripts/build-blog.mjs`, committed `f446cf9` on feat/saas-phase1-payments. Verified live:
  new title/description, 8 FAQ entries, new cover (105131 B), new title on blog index + homepage
  slider. Sitemap lastmod already 2026-10-29 (post published today), so no sitemap change.

## 2026-10-29 — Blog share buttons — DEPLOYED

- `scripts/build-blog.mjs`: `shareBar(post, compact)` renders plain share links, no third-party
  scripts. Hero row under the post meta (icon-only: Facebook, LinkedIn, X, WhatsApp, copy link)
  and an end-of-article box before the CTA (all of those + Reddit, Email, and a native "More"
  share-sheet button that blog.js unhides only when `navigator.share` exists).
- Network links carry `utm_source=<net>&utm_medium=social&utm_campaign=blog_share` (email:
  `utm_source=share&utm_medium=email`); copy link + native share use the clean canonical URL.
- `public/assets/blog.js`: copy-to-clipboard (execCommand fallback), "Copied!" state, aria-live
  status, and `dataLayer.push({event:"share", method, content_type:"article", item_id})` for
  GA4's recommended share event (needs a GTM trigger on the marketing container to report).
- `public/assets/blog.css`: share styles; mobile shows icon-only in the box. CSS_VERSION 5 → 6
  (blog.css/blog.js `?v=`). Checked in preview at 1280px (one row) and phone width; no console
  errors.
- Commit bf73343, pushed as `blog/share-buttons-2026-10-29`. VPS: 3 files unchanged vs base
  0946e3b, checked out + `node scripts/build-blog.mjs` → VPS commit 662c170, tree clean. Live:
  both share rows on posts, blog.css rules inlined into the page, blog.js?v=6 served.

## 2026-10-29 — Search Console review + WooCommerce SEO fixes — DEPLOYED

- GSC export 10-19..10-27 (owner's zip): 163 impressions, 2 clicks, avg position 58 → 35. Best
  blog pages: woocommerce-purchase-tracking-checklist (pos 33), conversion-tracking-discrepancies
  (pos 39, 1 click). Tools pages already top 10 (checker 6.5, /compare 2.7, /docs 10.5).
- Finding: "woocommerce server side tracking" ranks the /woocommerce LANDING at pos 77; the guide
  /blog/woocommerce-server-side-tracking got no impressions. Landing linked to no blog posts.
- Fix 1 `public/woocommerce.html`: title + og:title → "WooCommerce Server-Side Tracking Plugin |
  Tagioo" (plugin intent; guide keeps the "setup guide" intent). New `#guides` section (3 cards:
  setup guide, checklist, meta-capi-woocommerce) before the final CTA. No CSS change.
- Fix 2 checklist post: new H2 "Is WooCommerce Analytics not working, or is it GA4?" (built-in
  report fix table: Features toggle, Scheduled 12h updates / Update Now in 10.5+, Clear Analytics
  Cache, Import Historical Data, Scheduled Actions `wc-admin_import_orders`, excluded statuses,
  date type) + takeaway + FAQ + source; PixelYourSite video dated 2023-10-10. updated 10-29.
  Checker 0/0, links verified.
- Local public/blog rebuilt for today (no longer a preview build).
- Commit 0946e3b, pushed as `blog/woo-seo-2026-10-29`. VPS: checked its woocommerce.html +
  checklist md were unchanged vs base 90da605, then `git checkout FETCH_HEAD -- <2 files> &&
  node scripts/build-blog.mjs` → VPS commit be77c86, tree clean. No restart needed
  (marketing page cache keys on file mtime). Live check: new title + #guides on /woocommerce
  (BD + USD renders), checklist section + FAQ live, sitemap lastmod 10-29.
- Note: /woocommerce is also a Meta ad landing page; guides section sits below pricing/FAQ so it
  shouldn't pull ad traffic away from signup. Watch its signup rate.
- Owner TODO in GSC: URL Inspection → Request indexing for /woocommerce,
  /blog/woocommerce-server-side-tracking and /blog/woocommerce-purchase-tracking-checklist.
- Next SEO candidate: conversion-tracking-discrepancies (GA4 vs CRM/HubSpot, GA4 vs Google Ads,
  GA4 double counting queries). Re-check GSC ~11-20.

## 2026-10-29 — Blog DEPLOYED: 8 overdue posts + meta-purchases-not-matching-shopify LIVE

- Owner: publish now, cron later. Meta post re-dated 11-02 → 10-29 (local commit 90da605).
  Pushed `blog/publish-2026-10-29` (= origin/feat/us-launch + 1839ba4 + 90da605) to GitHub.
- VPS (Hostinger web console, owner's "Browser 2" Chrome): `git fetch origin
  blog/publish-2026-10-29 && git checkout origin/blog/publish-2026-10-29 -- docs/marketing/blog
  public/assets/blog scripts/build-blog.mjs && node scripts/build-blog.mjs` → "Built 17 posts
  (as of 2026-10-29)". VPS commit 3db2549 on feat/saas-phase1-payments; tree clean except the
  pre-existing untracked `.env.before-password-reset`. VPS had uncommitted generated
  public/blog + sitemap from an earlier build; regenerated, now committed.
- Live check: all 9 new posts 200, first-party-tracking 404 (queued 10-30), sitemap 17 blog
  URLs, /blog index + homepage slider + llms.txt include the new post, SVG + cover 200.
  Cloudflare shows DYNAMIC (no cache purge needed). `/blog/index.html` redirects to /login
  (server routing, pre-existing); canonical `/blog` is correct.
- STILL QUEUED, need a rebuild on/after their day (cron not set up yet): first-party-tracking
  10-30, tiktok-events-api 10-31, safari-itp-ios-tracking 11-01.
- Local: seo-keyword-research rows 10-22..10-29 marked LIVE (uncommitted).
- Local `public/blog` is now a PREVIEW build (BUILD_DATE=2026-11-01) so the owner can review
  the 3 queued posts. Run `npm run build:blog` before committing anything generated.

## 2026-10-29 — meta-purchases-not-matching-shopify: server-side + Tagioo woven in

- Owner asked for more Tagioo/server-side presence. Added: intro line + takeaway on
  server-side as the long-term fix; "With server-side tracking / With Tagioo" notes on
  fewer-Fix 1/2/3/6/7 and more-Fix 1; new H2 "Why is server-side tracking the long-term fix
  for lost purchases?" (new SVG `meta-purchases-not-matching-shopify-server-path.svg`,
  problem table, "what it doesn't change", F&I app vs Tagioo table); Tagioo setup H2 moved up
  with 6 steps + Tagioo video LX7BDDENcII ("How to Set Up Tagioo with Shopify in 10 Minutes",
  2026-09-15, channel @tagiootracking); new FAQ on server-side.
- Kept honest: owner wanted "server-side solves all tracking issues"; post says it fixes
  collection (blockers, match quality, dupes, silent breaks, off-checkout orders) but not
  attribution, consent or Meta settings mistakes. Tagioo claims match public/shopify.html.
- ~5,700 words, 3 videos, 5 diagrams, checker 0/0, links verified. Preview build; nothing
  committed.
- Follow-up (owner: "not much about server-side"): server-side H2 moved up to right after
  the "fewer purchases" fixes and renamed "How does server-side tracking fix Meta purchases
  not matching Shopify?". New H3s: what it is, purchase flow (5 steps), why it recovers
  purchases (+ Optimized row: Shopify describes it for app pixels, not Custom Pixels), why it
  matters for ad delivery (Meta CAPI best practices: only matched events feed attribution +
  optimization), how to check it works, what breaks it, what it doesn't change (incl. the
  Shopify pixel still starts in the browser; gtm.js loads from google). Added Tagioo video
  OGtzig1opkI (57s, 2026-09-15). Now ~6,300 words, 4 videos, checker 0/0.

## 2026-10-29 — Rewrite: meta-purchases-not-matching-shopify is now fix-first

- Owner feedback on the first draft: it explained causes but gave no solutions, and the
  research felt thin. Rewrote the post as "How to Fix It": 10-minute test (Events Manager
  per connection method vs Online Store orders) → symptom table with anchor links → fixes,
  each as Sign / Why / Fix (exact Shopify + Meta click paths) / How to check.
- Fewer in Meta: Maximum data sharing, reconnect F&I app (silent token break), move code off
  old Thank you page (Additional scripts view-only 2025-08-28; non-Plus deadline 2026-08-26),
  app pixel Always on (Optimized default 2026-01-13), ads vs store dataset mismatch, consent
  banner not on Customer Privacy API, COD/draft/renewal/POS orders.
- More in Meta: second Purchase sender (where to look), Event Setup Tool rules creating fake
  purchases, Traffic permissions allow list, test + draft orders (draft-order CAPI is merchant
  reports only, labeled so). Plus UTM string for Meta ads, Shopify attribution models, and
  "don't cut budgets on Meta ROAS while tracking is broken".
- New research sources: Shopify Community threads (Aug 2026 checkout upgrade gap, fake
  purchases from an Event Setup Tool rule), Shopify checkout-upgrade page, pixel data-sharing
  changelog, conversion summary help, Jon Loomer traffic permissions. Reddit is blocked to
  our fetcher; Shopify Community rate-limits after a few requests.
- ~4,900 words, checker 0/0, all 26 outbound links load, cover re-rendered with new title.
  Link text in conversion-tracking-discrepancies + shopify-server-side-tracking updated.
  Still a PREVIEW build locally; nothing committed.

## 2026-10-27 — New post: meta-purchases-not-matching-shopify (QUEUED 2026-11-02)

- First post from the owner's Shorts + blog keyword plan: ideas #1 (Meta fewer than Shopify),
  #6 (Facebook more than Shopify) and #7 (normal gap) merged into one post so they don't
  compete in Google; the Shorts can still be 3 separate videos linking here.
- `docs/marketing/blog/meta-purchases-not-matching-shopify.md`, ~3,400 words, 6 FAQ, 4 new
  SVGs (`meta-purchases-not-matching-shopify-*.svg`), 2 Jon Loomer videos, cover rendered.
  Checker: 0 errors, 0 warnings, all links verified.
- Key facts used (all sourced in the post): Events Manager Overview counts events BEFORE
  dedup (Pixel + CAPI ≈ 2× orders is fine); Shopify marketing reports = Online Store orders
  only, test orders excluded, last non-direct click default; Meta 2026 default = 7-day click,
  1-day engage-through, 1-day view; Meta reports on impression date.
- Linked from conversion-tracking-discrepancies, shopify-server-side-tracking (Recommended
  boxes) and meta-capi-deduplication-checklist (table cell); hidden until 11-02. Brief slug
  list + keyword research table updated.
- Local `public/blog` is a PREVIEW build (BUILD_DATE=2026-11-02). Run `npm run build:blog`
  before committing. Nothing committed.
- Screenshots requested from owner (Events Manager Purchase overview with connection
  methods, Event Deduplication tab, Ads Manager compare-attribution columns, Shopify
  Online Store orders report) — post works without them; add when supplied.

## 2026-10-27 — Blog post skill (`.claude/skills/tagioo-blog-post/`)

- New project skill for writing Tagioo blog posts: workflow (topic → SERP/PAA research →
  outline → house-style writing → SVG diagrams → verified videos → schedule → link-in →
  check → covers/build/preview → publish). Points to blog-writing-brief.md and
  seo-keyword-research.md as the sources of truth instead of copying them.
- `scripts/check_post.mjs <slug> [--verify-links] | --all | --schedule`: front matter,
  keyword placement, long paragraphs, FAQ last + sources before it, link counts, missing
  images, risky claims, competitor prices without "as of", publish-day clashes, next free
  drip day; `--verify-links` fetches outbound URLs + YouTube oEmbed. All 19 posts: 0 errors,
  all outbound links load.
- Checker findings not fixed yet: competitor videos in shopify-server-side-tracking (Stape,
  line 206, already live by date), ad-blocker-tracking-loss (Analyzify, line 100) and
  stape-alternative (Stape, line 78, maybe intentional there).
- `.claude/` is untracked; commit `.claude/skills/` if the skill should travel with the repo.
- Blog drip cron on the VPS is still not set up (owner hasn't picked catch-up vs re-space).

## 2026-11-03 — Shopify review 135263 PAUSED until 2026-11-17 on 2.1.4 "Synchronize data accurately" — FIXES LOCAL (not deployed)

- 2.2.1 was accepted, but the app was paused for a cooldown on 2.1.4: "After placing the order the data fails to sync."
  Screencast: https://shopify.click/02-02-lddrt-zdy4i.webm (19 s). Reviewer store "Veil & Vow"
  (6ybwxh-vs.myshopify.com), Nov 2.
- What it shows: a test order is paid (Bogus gateway). The app says "Tracking is connected", workspace "Veil & Vow",
  tracking domain review-track.tagioo.com, G-4NHBWV9DKR, last backend order 1:15:45 PM, plan Pro, Finish setup
  "Unknown". The Tagioo dashboard for that workspace shows "No container", plan Starter, and Event Logs with 0 events
  and 0 purchases.
- Root cause: the reviewer's new workspace had no container; only tracking settings (another workspace's domain,
  probably copied from the testing notes) saved in Setup Assistant. The app connected the store to them, so all events
  went to review-track's log, which this workspace never reads (Event Logs read only the workspace's own container
  logs).
- Also: Event Logs lag. The stale-while-revalidate dashboard cache serves an old snapshot first, the customer summary
  cache was 120 s, and there was no auto-refresh. The owner saw it as "takes about a minute".
- Fixes, committed LOCAL on fix/shopify-codeless-connect: panel 788080a, app ee51af7.
  - Only real containers whose saved domain is their own are listed or connectable (404 no_container, 409
    domain_mismatch). The app warns "This store has no Tagioo container" for old bad connections.
  - Fresh-on-load dashboard: waits up to 5 s for the rebuild. Summary TTL is 10 s, a Shopify order clears the cache,
    and Home / Event Logs refresh every 10 s while visible. app.js v=125.
  - Tests: panel 221/224 (same 3 old failures), app 30/30. The auto-refresh was checked in a browser (calls at 1 s,
    11 s, 21 s; stops on other views).
- Still open: the plan mismatch (app Pro vs panel Starter) is not explained yet; check the server logs once hPanel is
  signed in again (the session expired). Testing instructions must not list review-track's domain or GA4 as values to
  type. Resubmit only after 2026-11-17.

## 2026-10-26 — Shopify review 135263: 2.2.1 "Use Shopify APIs" — DEPLOYED 2026-10-27 (x2), READY FOR OWNER RESUBMISSION STEPS

- DEPLOYED 2026-10-27 (owner asked), through the Hostinger web terminal:
  - Branch `fix/shopify-codeless-connect` pushed to GitHub (both repos) so the VPS could fetch it. The local
    deploy-record commit 5aa894d is not pushed.
  - Backups are in `/var/backups/tagioo-review-135263-codeless-202610261855` (panel files + app sqlite).
  - Panel: VPS commit 21b9c55 on feat/saas-phase1-payments; pm2 restarted. Smoke checks: /login 200, bad
    start token 400, /shopify and /docs new copy, unsigned API 401, app.js v=124.
  - App: VPS main 056a2ce + f31a2ef, image `release-47c5f02`, env `/etc/tagioo-shopify-app/runtime-d9fa904.env`.
    Old container kept stopped as `tagioo-shopify-app-before-47c5f02`.
  - Shopify app version `tagioo-server-side-tracking-3` released (name only).
  - Rollback, app: `docker stop tagioo-shopify-app && docker rename tagioo-shopify-app tagioo-shopify-app-failed-47c5f02
    && docker rename tagioo-shopify-app-before-47c5f02 tagioo-shopify-app && docker start tagioo-shopify-app`.
  - Rollback, panel: `git revert 21b9c55` + pm2 restart.
  - Live in Chrome: /shopify, /docs and the new admin name. On tagioo-test-store, the in-app form submitted
    with GA4 UA-1, got the validation error and wrote nothing. app-test-joygfim7 shows the fresh state.
- FOUND IN PROD, NOT CHANGED (owner decision):
  - Tenant `rahim-hossain-khan` (container tagioo.alurkohv.com, G-8SZC4NM8FW) still has a stale Shopify
    link `tagioo-test-store` status connected (2026-09-12), so the app on tagioo-test-store offers that
    customer's container. DON'T click Connect there. Fix: remove that tenant's `tracking.shopify`.
    2026-10-27: the owner is checking with that customer first. Left unchanged.
  - 2026-10-27, later: the owner clicked Connect on tagioo-test-store (rahim's container), then Disconnect. The first
    Disconnect timed out and the second worked. The stale link is gone, but the workspace kept new flags:
    `shopifyBillingRequired=true`, `platform="shopify"` (its container is woocommerce), `shopifyShop`/`shopifyShops` =
    tagioo-test-store, a `suspensionEnforcedAt` marker, and a reset Free cycle. Plan is back to Free with no provider.
    Its Billing page is now Shopify-only. tagioo.alurkohv.com has no nginx vhost here and doesn't answer, so no
    container restarted and no events reached that GA4. Revert of those flags NOT done (needs owner OK).
  - tagioo-test-store is now linked (signed) to shopify-review-workspace (`shopifyAppShops`), which is Free with 1
    container (review-track), so its container limit is reached.
- DEPLOYED 2026-10-27 (second deploy, owner asked "carefully"): backups are in
  `/var/backups/tagioo-review-135263-followup-202610261939` (data/history.json, server.js, app sqlite).
  - Panel: VPS 68490b0 (644e4a4 + 4b960e2). The panel was stopped for about 1 s while the customer fix was
    applied. Smoke checks OK.
  - Customer fix applied with owner OK: rahim-hossain-khan has no shopifyBillingRequired, platform woocommerce,
    empty Shopify fields and no marker; plan stays Free. Pre-fix copy: `data/history.json.before-rahim-fix-*`.
    Script `/root/fix-rahim.mjs` (dry run by default). Verified again after the restart.
  - App: VPS main 9dc2147 + 4de36e6 + 47dadca + 1313352, live image `release-4cd9dfb`. Rollback containers, all
    stopped: `-before-4cd9dfb` (98c9641), `-before-98c9641` (3fbd915), `-before-3fbd915` (47c5f02),
    `-before-47c5f02` (956abaa). 16 healthy tracking containers before and after; nginx and sGTM untouched.
  - Also fixed: the stray "$" under the app. React Router's stream boundary was sent after </html> and React's
    $RC wrote "$" into the node before it; every page is now rendered complete (onAllReady).
  - Also fixed: the status call now waits 9 s instead of 4 s. The panel rebuilds its owner dashboard every few
    seconds (~4 s, ~2 s of it blocking: db parse of the 19 MB file), which sometimes showed "Tagioo could not be
    reached". The panel rebuild loop itself is NOT fixed (perf follow-up).
  - Live in Shopify admin: tagioo-test-store (linked to the review workspace) shows the review-track container with
    Connect, the "Container limit reached" note (Free 1/1) and "Use a different Tagioo account"; no "$".
    app-test-joygfim7 shows Create / Sign in, 3 of 3 loads OK.
- Follow-up fixes (now deployed above): panel 644e4a4 + 4b960e2, app b6d442d + 3fbd915 + 98c9641 + 4cd9dfb.
- DEPLOYED 2026-10-27, third deploy (owner asked): the app hides "Finish setup" once done, and plan changes get 30 s.
  - Cause 1: after the owner moved tagioo-test-store to Shopify Starter at 19:59 UTC, the panel took ~12.6 s to
    answer the billing sync (it resizes the workspace's container first). The app gave up at 10 s and showed
    "Billing status could not be refreshed", although the review workspace was correctly Starter/active through
    2026-11-25.
  - Cause 2: "Finish setup" ignored `setupAssistantCompletedAt`. Status now carries `setupDone` (Setup Assistant
    done or app template downloaded; `serverTemplateDownloadedAt` is recorded on download).
  - Panel 942ab86 → VPS 824ba7c (42/42 focused tests); app 36c1969 → VPS 1f0a8f7, image `release-36c1969`
    (29/29 in image, canary OK). Rollback container `tagioo-shopify-app-before-36c1969`. Backups in
    `/var/backups/tagioo-review-135263-setupdone-202610262007`. 16 healthy tracking containers throughout.
  - The app hides "add a container" at the plan's container limit (Free and Starter: 1) and links to Shopify plans.
  - "Use a different Tagioo account" (signed `unlink` intent; refused while the store is connected; the workspace
    stays Shopify-billed).
  - Disconnect gives Tagioo 30 s with one retry, and the error names the right service (it blamed Shopify when the
    Tagioo call timed out, likely because the panel resizes the container and rebuilds the owner cache first).
  - Tests: panel 214/217 (same 3 old failures); app 26/26; lint, typecheck and build pass.
  - `shopify-review-workspace` is Free and no store is connected to its containers. Its store links
    (app-test-joygfim7, tagioo-test-store, reviewer `app-review-d37e3417-…`) are all unproven, so each store
    must use the signed "Sign in to link that account" once.
- Not exercised live: Connect, Check DNS, template download, workspace creation. Cosmetic: a stray serif "$"
  under the app card in the embedded view (not in app source or build).
- Shopify flagged 2.2.1 on 2026-10-26 (reply due within 14 days). The reviewer created a workspace in the app,
  then hit "Enter the connection code from Tagioo" ("Could not connect"). The store never connected.
- Fix: no connection code. The signed app endpoint gains intents `connect`, `create-container`, `check-dns`
  and `server-template`, and `status` now lists containers. The app has a Connect button for each container
  and an in-app container form (subdomain, GTM Container Config, GA4, optional Meta). After connecting it shows
  the CNAME record with a Check DNS button and offers a server-template download. Setup Assistant's
  code card now points to the app (app.js v=124; v=123 is taken by the grace work).
- Security, same change: the app's account links were unsigned `/shopify/start?shop=`, so anyone could
  attach any store to their own workspace. Without the code, that store could have been connected into a
  stranger's container. Now the links are signed (`purpose: "start"`, 50 min). Only signed handoffs, app-made
  workspaces and code-connected stores count (`shopifyAppShops`, `verifiedShopifyShops`). A bare `?shop=` link
  only sets billing. Old unsigned links must be re-linked once with "Sign in" in the new app.
- Committed 2026-10-27 on branch `fix/shopify-codeless-connect` (not pushed): panel c6a160c (connect + verified
  links) + 8e88551 (/shopify, /docs, write-up); app 87e936c (connect + container form) + 47c5f02 (rename,
  template page removed). It lives in worktrees, kept apart from the uncommitted grace work:
  panel `.claude/worktrees/shopify-codeless` (base 49698ef); app `.claude/worktrees/shopify-app-codeless`
  (base 956abaa).
- Same branch, other review risks:
  - The app is now named "Tagioo Server-Side Tracking" everywhere (toml `name`, heading, app landing, login
    notice, README, submission doc). It goes live with `shopify app deploy`.
  - The app landing page no longer mentions a connection code, and `app.additional.jsx` is deleted.
  - `public/shopify.html` is rewritten: install-the-app CTAs, in-app setup steps and plans billed through
    Shopify. No Paddle trial, no "coming soon", no Custom Pixel, no BDT link. A test guards this. Prices
    are kept at $30/$50/$100; check them against Managed Pricing.
  - `/docs#shopify` rewritten 2026-10-27 for the app flow and Shopify billing (no Custom Pixel steps, no
    "coming soon", no video), with a test. Still old: the Shopify video, the Shopify blog post, and Setup
    Assistant's manual Custom Pixel card.
- Verified: panel suite 212/215 (same 3 old failures); app 22/22, lint, typecheck and build pass. A local
  end-to-end run (app client code against the worktree panel) passed all 16 checks, including the hijack
  attempt. NOT checked: the UI inside a real Shopify admin, the template download in the admin iframe, and a
  real Docker/DNS launch.
- Full write-up, deploy order, owner steps (a spare ready container in the review workspace, finish the
  10-23 production repair), testing instructions and screencast plan:
  `docs/shopify-review-2.2.1-fix-2026-10-26.md` in the panel worktree.

## 2026-10-23 — Shopify review 135263: 1.2.1 off-platform billing fix — DEPLOYED, NOT RESUBMITTED

- Shopify paused the app for 1.2.1. In the screencast the reviewer signs up a new tagioo.com
  workspace (tenant `test`, not the reviewer account), opens Billing, clicks Enterprise Upgrade
  and reaches `/checkout`, which shows Paddle and "Or pay with bKash / Nagad". Cause: the
  workspace only became Shopify-billed at Setup Assistant platform choice or connect-code time.
- Fix: `/shopify/start?shop=` handoff (signed `tg_shopify` cookie, 24 h). Signup through it, or
  signup choosing the new required **Store platform = Shopify**, sets `shopifyBillingRequired`
  and `shopifyShop` and ignores `?plan=`. Login through it calls `adoptShopifyBilling` (drops an
  unpaid staged invoice; refuses externally paid workspaces or pending claims). A signed-in user
  gets a confirm page and the change is made on POST. Billing buttons open Shopify Managed
  Pricing before the store is connected. Free-tier nudge and cap emails link to Shopify plan
  selection. Embedded app (../tagioo-shopify-app) shows Create account / Sign in buttons through
  the handoff and the plan link before connect. app.js v=120 (Shopify card copy).
- Plans and prices unchanged; Managed Pricing kept (recommended). Tests: new
  test/shopify-signup-billing.test.js (9). Full suite 195/198; the 3 failures were already
  failing before this change (paddle activation, 2 WP plugin). App: 11/11, lint, build, tsc.
- Part 2, same day, owner decision: a workspace that includes any Shopify store is billed by
  Shopify for all its sites; prices unchanged. The embedded app creates the workspace
  (POST /api/integrations/shopify/workspace, intent status|create, signed with the new shared
  TAGIOO_SHOPIFY_APP_SECRET, 32+ chars, set on panel and app). "Open Tagioo dashboard" signs
  in with one click (GET /shopify/login, app-signed token, 9-10 min, single-use nonce).
  If the store email is already a Tagioo account, the app asks the merchant to sign in and
  link it (409 account_exists, no takeover). Workspaces record shopifyShops for multi-store;
  findShopifyWorkspace prefers a connected store. New module shopify-workspace.js. Tests:
  test/shopify-app-workspace.test.js (6); app/tagioo-workspace.test.js (4). Panel suite
  201/204 (same 3 old failures); app 15/15, lint, build and tsc pass. A local panel driven by
  the app's real client code passed create, sign-in, reuse, tamper and multi-store checks. The
  embedded UI was not checked inside a real Shopify admin.
- DEPLOYED 2026-10-23 with owner OK.
  - Panel: 78c7b03 + 0b97f7f, committed on the VPS as bb6b3da + one follow-up deploy commit.
  - App: d9fa904, cherry-picked on the VPS as a507de0, image tagioo-shopify-app:release-d9fa904.
    The old container is kept stopped as tagioo-shopify-app-before-d9fa904.
  - TAGIOO_SHOPIFY_APP_SECRET is in the panel .env and in
    /etc/tagioo-shopify-app/panel-link.env + runtime-d9fa904.env.
  - Live on tagioo-test-store: Open Tagioo dashboard signs in to the Pro reviewer workspace;
    Billing shows only Shopify, and Upgrade opens Shopify's own Select a plan page.
  - Prod link check: single use works (302, then 400 on reuse); tampered link 400.
  - Fixed live: an old rejected bKash invoice was showing on Shopify workspaces; those
    workspaces now get no manual invoices (0b97f7f, app.js v=121).
  - Create-workspace not tried live: the review store is connected.
- Part 3 (LOCAL, NOT DEPLOYED): Shopify-billed Free workspaces get a 48 h grace after the 15K cap
  (it ends early at 30K, one grace per cycle, plus a grace email with a Shopify plan link).
  The dashboard banner shows a "Choose a plan in Shopify" button that goes straight to Shopify
  (app.js v=122). The embedded app shows a usage banner with a Choose a plan button; usage
  arrives after the page loads. Tests: test/shopify-free-grace.test.js (6). This changes
  when Free containers are stopped, so deploy needs owner OK.
- Live bug fixed 2026-10-23: "Create my free Tagioo workspace" failed with "GraphQL Client:
  fetch failed" right after install on app-test-joygfim7. The same query worked when replayed in
  the container, so the connection had dropped while the access token was being issued.
  App 01efa13 (VPS 2ee04f3, image release-01efa13; rollback tagioo-shopify-app-before-01efa13):
  - the shop lookup retries once and logs the cause; network errors show "try again";
  - the connection-code field is hidden until a workspace exists;
  - the page refreshes when the merchant returns from the Tagioo tab.
  The undeployed grace changes in the app repo were kept separate (still uncommitted).
- App 956abaa (VPS 2c73841, image release-956abaa; rollback tagioo-shopify-app-before-956abaa):
  after a sign-in or create-account link the app checks every 4 s for up to 15 min, and on focus,
  so a newly linked workspace appears without reloading Shopify admin. Before this, the owner had
  to reload after linking app-test-joygfim7 to Shopify Review Workspace.
- One store per container, DEPLOYED 2026-10-23 as 9d5fdcd (VPS 8883bf5, app.js v=122).
  - Problem: the owner connected a second dev store (app-test-joygfim7) with a code for the review
    workspace's only container. It silently took the container over: tagioo-test-store's webhooks
    and plan sync were rejected and the workspace dropped from Pro to Free.
  - Now: redeeming a code for a container connected to another store returns 409
    container_in_use with an "add a container for this store" message; the same store can still
    reconnect.
  - Setup Assistant shows which store uses the container and an "add a container" button.
  - The container-limit dialog on Shopify workspaces goes straight to Shopify plan selection.
  - Redeem records the store in shopifyShops.
  - Tests: test/shopify-container-per-store.test.js (5).
  - Grace work stays uncommitted on top, now at app.js v=123 (v=122 is taken).
  - Production repair is NOT done yet (owner steps): disconnect app-test-joygfim7; disconnect
    tagioo-test-store; sign in to link it again; generate a code for review-track and connect it
    (Pro syncs back).
- Reviewer's own `test` workspace (made with an @shopify.com login, staged Enterprise
  checkout) was left unchanged by owner decision: reviewers use fresh accounts.
  scripts/mark-shopify-billed.mjs (dry run by default, --apply with the panel stopped) is in the
  repo but not on the VPS.
- Full write-up, other at-risk requirements (2.2.2, credentials, plan copy, `test` tenant,
  /shopify ad page), deploy order and resubmission text:
  docs/shopify-review-1.2.1-fix-2026-10-23.md. Deploy panel first, then the app image. Do not
  resubmit before deploy.

## 2026-10-26 — WordPress.org review: ownership + rename (LOCAL, not committed)

- WP.org pre-review (name/ownership only, no code issues raised). The owner added the TXT
  record wordpressorg-sifatul92-verification at the tagioo.com root (Cloudflare, DNS only);
  it is visible on 1.1.1.1 and 8.8.8.8. Keep the record.
- Display name changed to "Tagioo Server-Side Tracking for WooCommerce" (plugin header in
  tagioo-woocommerce.php plus readme title and 2 mentions). Slug and text domain stay
  tagioo-for-woocommerce; version stays 2.7.0. Zip rebuilt with build.sh. PHP lint was not run
  (@php-wasm download blocked; only a comment line changed). The panel download will show
  the new name once deployed.
- Plugin Check (owner ran it in Playground, Plugin Repo category only) gave one warning at line
  659: InputNotSanitized on $_COOKIE[$name]. Now wp_strip_all_tags() wraps wp_unslash() before
  rawurldecode() + sanitize_text_field(). The order is deliberate: sanitize_text_field strips
  %xx octets, and the OneTrust/Cookiebot consent cookies are URL-encoded. Zip rebuilt. Not
  PHP-linted here (php-wasm download blocked); brackets checked. 2026-10-26: the owner re-ran
  Plugin Check on the new zip with all categories, and it is clean. The owner uploaded it and
  replied in the WP.org thread on 2026-10-26; now waiting for the volunteer review.
- Committed as 49698ef on feat/us-launch and DEPLOYED to the panel download (VPS 3c9ddc3: checked
  out tagioo-woocommerce.php + readme, Docker php -l clean, no restart; the download reads the file
  per request). Backup of the previous plugin file is in the 135263 backup dir.
  Note: another session had switched this shared checkout to feat/deepscan-integration, so
  49698ef was first committed there. feat/us-launch was fast-forwarded to it without switching
  branches, and that branch still contains the same commit.

## 2026-10-22 — WP plugin 2.7.0 for WordPress.org submission — DEPLOYED

- Committed 1840175 + 45ca427 (Plugin URI → tagioo.com/woocommerce, WP.org rejects equal
  Plugin/Author URI), pushed. 2026-10-23 deployed plugin file only: on VPS
  `git checkout origin/feat/us-launch -- tagioo-woocommerce.php`, docker php -l clean,
  VPS commit 7005035 on feat/saas-phase1-payments. No pm2 restart (download reads the file
  per request). Rest of feat/us-launch NOT deployed by this.

- tagioo-woocommerce.php → 2.7.0, hardened for the WP.org review: all inline JS via
  wp_print_inline_script_tag (JSON via tagioo_json = JSON_HEX_TAG, fixes `</script>` breakout
  from product/billing names), banner CSS via wp_add_inline_style, settings page fully escaped
  (no `<?=`), $_SERVER/$_COOKIE sanitized, phpcs:ignore on read-only $_GET (fbclid, order key),
  error_log → wc_get_logger (source "tagioo"), NO uninstall cleanup (panel customers update by
  delete + re-upload; wiping tagioo_settings would lose GTM/sGTM/API secret), headers
  (Requires Plugins, Text Domain tagioo-for-woocommerce, License URI, WC tested 11.2), marketing
  claims ("10/10 EMQ", "replaces GTM4WP") removed. dataLayer payloads unchanged.
- Behaviour change: BD dial code was '88' + number minus trunk 0 → +881712… (wrong, Meta phone
  match broken for BD). Now 880 (+8801712…); empty country → store base country; unknown →
  digits only; currency fallback BDT → USD. Tested with php-wasm.
  Then: countries outside the 35-entry map use WC()->countries->get_country_calling_code()
  (trimmed to the bare country code: +1 for NANP/Caribbean, +44 Jersey/Guernsey/IoM, +358
  Åland, VA → 39); IT/SM/VA keep the leading 0; +1/+7 treat only 11-digit numbers as already
  international; RU/KZ trunk 8 → +7. Compared old vs new over 35 mapped countries × 9 numbers
  against WooCommerce's real i18n/phone.php: identical except BD (+880 fix) and IT landlines.
- WP.org package: packages/tagioo-woocommerce-wporg/{readme.txt,build.sh} → build.sh makes
  tagioo-for-woocommerce.zip (folder/slug tagioo-for-woocommerce, gitignored). Panel download
  (server.js) still ships folder tagioo-woocommerce — WP.org installs live in a different folder,
  so a store must not activate both (function redeclare fatal).
- Lint: `npx @php-wasm/cli -l` clean. Plugin Check NOT run: WP Playground CLI crashes in
  plugin-check even on Hello Dolly. Run Plugin Check on a real WP site before submitting.

## 2026-10-21 — Tracking checker rebuilt (deep inspection) — DEPLOYED

- Deployed 9cc17bc as VPS merge cd7ac52 (Hostinger web terminal): 16 checker/SEO tests pass
  on VPS, blog rebuilt, pm2 restarted. Live: allbirds scan 84/B saved as share id, shared page
  200 + noindex, stored report served; report email to hello@tagioo.com accepted by Resend.
  Deploy gotcha: `git status | grep -v` exits 1 on a clean tree and breaks an && chain.

- tracking-checker.js: keeps SSRF/redirect/size guards; now reads code only (codeOnly — visible
  text ignored), fetches the published GTM container (gtm.js `var data` JSON → tags, resolved
  constants, server_container_url, custom events, template vendors via permissions), Shopify
  webPixelsConfigList, one product page, and pings server container /healthy (first-party vs
  third-party). Report: score/grade (100 − critical 25/high 14/medium 7/low 3; null +
  "inconclusive" for JS apps / consent-gated pages), destinations matrix (browser via
  page/site-script/GTM/Shopify app; server confirmed/configured/possible/not-detected), issues
  with fix steps + Tagioo tip, passed checks, technical evidence.
- Fixed isPublicAddress over-blocking 192.0.0.0/16 (only 192.0.0.0/24 + 192.0.2.0/24 reserved).
- Page rewritten for "server side tracking checker" (WebApplication + FAQ schema), new
  tracking-checker.css/js v3, ?url= deep link. Tests: test/tracking-checker.test.js (11).
- Share/email/calibration: every scan saved to SQLite tracking_reports (12-char id, 90-day
  prune) → share link /website-tracking-checker/r/<id> (X-Robots-Tag noindex; page loads
  GET /api/public/tracking-checker/r/<id>; address bar switches to the share URL). Optional
  "Email me this report" → POST .../r/<id>/email (3 per 10 min per IP), sends via sendEmail,
  stores checker_leads (marketing_opt_in unchecked by default) and emails CUSTOMER_SUPPORT_EMAIL
  a lead note; signup links then prefill ?email=. Score calibration: "possible" server-side =
  issue (Meta medium, TikTok/Ads low), GA4 "configured" not live = medium (Allbirds 97 → 84).
  Tests: test/tracking-checker-share.test.js + calibration test. Full suite 159 pass.
- EMQ + ad impact (2026-10-21): fetches Meta pixel config (connect.facebook.net/signals/config/<id>)
  → Automatic Advanced Matching keys + Conversions API Gateway ("openbridge" endpoint = Meta CAPI
  confirmed). Estimated EMQ 0-10 weighted per Meta priority (email + click ID high; phone,
  external ID, fbp medium; name/address low; + server events), floor-only note when server path
  unconfirmed. Google match signals checklist. "What fixing this could be worth": ONLY Meta's
  verified 17.8% lower cost per result (facebook.com/business/news/pixel-conversionsapi-updates,
  Apr 2026) → +21.7% results, applied when Meta is browser-only; Google tag gateway 11% shown as
  signals only (not purchases). Unverified figures (EC 5%, EMQ % uplift) deliberately not used.
  DEPLOYED 3e9ec32 as VPS merge 91c1cb2; live: woocommerce.com 38/F EMQ 3.5 Meta +21.7%;
  shobaz 97/A Meta CAPI confirmed via Gateway, EMQ 10.
- Impact block v2 (2026-10-21, NOT deployed): adImpact now always present when Meta found; meta factor
  mode gap|unconfirmed|covered (covered = uplift 0, no calculator). Calculator shows per $100, per day
  (month/30), per month. EMQ card has "How we estimate this" (heuristic, not Meta's formula, ~purchase
  event ceiling). Checker assets v=7. Local public/blog was built with BUILD_DATE=2026-11-01 for preview:
  run `npm run build:blog` before committing anything under public/blog.
- Checker dashboard UI (2026-10-21): Stape-style card layout. Report adds issue.area/points (severity
  weights), areas[] (Analytics/Advertising/Server-side/Consent, score = 100 - 2x area penalty), technologies[]
  (favicons via google.com/s2/favicons), site{title,image,icon} from og tags (https only), no-analytics low
  issue. Impact calc has sliders + "same results, less spend" (spend x 17.8%). Assets v=8.
- Checker v3 (2026-10-21): tracking architecture block (trackers by server status -> server-side tiles ->
  business impact), visitors input with "visits Google tags may be missing" = visitors x (1-1/1.11) from
  Google's 11% tag gateway figure. New destinations AdRoll/Criteo/Taboola/Outbrain; Shopify app pixels now
  detect TikTok ("pixelCode") and Pinterest ("tagID"); low browser-only issue for Pinterest/Snap/Microsoft/
  LinkedIn/Reddit/X (they have CAPIs). vanillabeankings 55 -> 45 (Stape 26: it runs JS and counts AdRoll's
  partner syncs + page speed/SEO). Assets v=9.
- PageSpeed fixes (2026-10-21, local Lighthouse mobile: perf 70->96, a11y 96->100, agentic 3/4->4/4):
  boot snippet now appends gtm.js after the first frame (rAF+setTimeout, 1.5s fallback for hidden tabs;
  same text in server.js TAGIOO_BOOT_SCRIPT and every public/*.html, test/us-launch keeps them in sync).
  GTM executing before first paint was the whole LCP problem (blocked GTM = 100). /.well-known/ai-catalog.json
  (+ ard.json alias) lists public/skills/tagioo-tracking-check/SKILL.md (Lighthouse ARD validator: 0 errors).
  Contrast: --muted #6B7280, --green #047857, footer alphas, plan CTA sr-only plan names. Blog HTML picks up
  the new snippet from features.html on the next build-blog (run it on the VPS after deploy).
- No headless browser on purpose: 1-core prod VPS; OOM would kill customer sGTM containers.
  Runtime checks (consent diff, network hits) would need a separate worker box.

## 2026-10-21 — SEO/blog, lead-gen, plugin 2.6.0 pushed for deploy

- Commits 4a881b5 (SEO/blog/homepage), b4cda81 (lead-gen + consent-aware server tags +
  SEO routes), 661ec76 (WooCommerce plugin 2.6.0) on feat/us-launch, pushed to origin.
  DEPLOYED 2026-10-21 via Hostinger web terminal (Chrome): VPS merge c7e0deb on
  feat/saas-phase1-payments; npm run check + 18 targeted tests pass on VPS; plugin linted
  with `docker run --rm -v ...:ro php:8.3-cli php -l` (no syntax errors); build-blog ran
  (8 posts as of 10-21); pm2 restart sgtm-control-panel; local route checks 200/301/404 as
  expected; Cloudflare Purge Everything; live tagioo.com verified (homepage videos/guides,
  blog, 2 new posts, sitemap 21 URLs, llms.txt, www 301). VPS sitemap.xml differs from git
  only in lastmod dates (harmless). NO daily blog cron yet (needs owner OK).
- Blog drip publishing: posts go live when `node scripts/build-blog.mjs` runs on/after
  their `published` date (America/New_York). Needs a daily VPS cron. Generated files
  (public/blog, public/sitemap.xml, public/llms.txt, public/landing.html) are tracked, so
  before each future merge on the VPS: `git checkout -- public/blog public/sitemap.xml
  public/llms.txt public/landing.html`, merge, then rebuild.
- Plugin 2.6.0 not PHP-linted locally: lint on VPS with docker php image before reload.
- After deploy: purge Cloudflare (/, /blog, /blog/*, /sitemap.xml, /llms.txt, marketing
  pages), submit sitemap in Search Console, URL-inspect / and /blog.

## 2026-10-20 (later) — Blog redesign, covers, all 19 posts upgraded

- Blog pages now reuse the site header, mobile menu, footer, CSS and scripts (extracted from
  public/features.html at build). New blog.css (scoped .blog-page) + blog.js (search/topic
  filter with ?topic=, reading progress, active TOC, click-to-load YouTube). Index fully
  generated (hero + search, featured card, cover-image card grid, CTA band).
- Homepage: new "Watch Tagioo" section (#videos) above the Journal: one row of 4 owner-picked
  videos (esBxgf3UFG8, OGtzig1opkI, LX7BDDENcII, 5Qh_lzlK6Qw), click-to-load
  youtube-nocookie, VideoObject JSON-LD. Static markup in landing.html (edit there to change
  videos). Journal slider (#guides) is now generated by build-blog.mjs with cover images and
  current titles (8 max). home-homepage-guides.css v3 / .js v2.
- Covers: `npm run build:covers` (headless Chrome → public/assets/blog/covers/<slug>.jpg,
  cached by title hash; also og:image). Then `npm run build:blog`.
- All 19 posts rewritten in owner's house style (brief "Voice and structure"): ~57K words,
  3-6 SVG diagrams, 1-4 verified videos, 3-6 tables each. Stape-made videos removed (competitor).
- Mobile menu: Blog moved above CTA on all marketing pages.
- 2026-10-20 product fixes (from writer findings):
  - Setup Assistant "Lead generation" now generates lead containers (server.js lead branch:
    generate_lead/contact/schedule; Google Ads conversion on generate_lead; no dynamic
    remarketing/cart micro-conversions; leadSetupGuide with CF7 example). UI relabels the Ads
    label + guide title (app.js v119). Tests: test/lead-templates.test.js.
  - Plugin 2.6.0 (tagioo-woocommerce.php), Stape-style consent: optional "GTM loading: wait
    for consent" (Consent Mode ad/analytics granted); consent captured at checkout into order
    meta (_tagioo_consent/_src) and sent as ep.consent_marketing; Meta/TikTok server templates
    skip "denied"; filter tagioo_server_purchase_params (return false = skip). _fbp/_fbc server
    cookies stay unconditional (Stape's _sbp does the same). No gcs on backend hits.
    REVISED 2026-10-21: consent is OFF by default (consent_mode=off, like 2.5.x). Options:
    "banner" = built-in Tagioo Accept/Reject banner (wp_footer) + Consent Mode v2 defaults denied
    (wp_head priority 0, before GTM), tagioo_consent cookie 180d, [tagioo_cookie_settings]
    shortcode / #tagioo-cookie-settings reopen; _fbp/_fbc only after Accept. "external" = read
    existing CMP (old detection; skips cookies only on explicit deny). ignore_consent removed.
  - Plugin event_time: tagioo_purchase_event_time() keeps order time if <7d (minus 1h margin),
    else paid date, else now. (Server Meta template already clamped stale times to now.)
  - PHP NOT linted locally (no php on Mac) → run `php -l tagioo-woocommerce.php` before release.
- Original writer findings: (1) Setup Assistant "Lead generation" (value="lead") has no
  lead mapping in server.js → falls back to ecommerce containers (only "saas" maps
  generate_lead). (2) WP plugin backend purchase hit + server-set _fbp/_fbc don't check
  consent. (3) Plugin sends Meta event_time = order creation; payments confirmed >7 days
  later get rejected by Meta. (4) Posts state Safari may cap server-set cookies to 7 days
  for CNAME-to-Tagioo subdomains.
- public/blog currently built with BUILD_DATE=2026-11-01 for review → run
  `npm run build:blog` (real date) before deploy.

## 2026-10-20 — Full SEO pass: 12 new long-form posts, blog generator, crawl fixes

- Blog is now generated: edit `docs/marketing/blog/<slug>.md` (front matter spec + honesty
  rules + product facts in `docs/marketing/blog-writing-brief.md`), then `npm run build:blog`.
  Script rewrites `public/blog/<slug>.html`, the post grid/tabs/featured/schema in
  `public/blog/index.html`, `public/sitemap.xml` (lastmod from git/front matter) and
  `public/llms.txt`. Fails on broken `/blog/` links. Don't hand-edit generated post HTML.
- 18 posts (~31K words). New: stape-alternative, woocommerce-server-side-tracking,
  meta-capi-woocommerce, meta-conversions-api, server-side-gtm-setup, server-side-tagging-cost,
  ad-blocker-tracking-loss, first-party-tracking, safari-itp-ios-tracking,
  ga4-server-side-tracking, tiktok-events-api, shopify-server-side-tracking; pillar
  server-side-tracking-explained rewritten (3.1K words). Competitor prices dated Oct 2026 —
  recheck quarterly. Posts have FAQPage + BlogPosting + Breadcrumb schema, site GTM snippet
  (copied from features.html at build), og:image `/assets/og-tagioo.png` (1200x630).
- server.js: www.tagioo.com → 301 apex; trailing-slash marketing/blog URLs → 301; HEAD allowed
  on /blog routes (was 302 → /login); /llms.txt served. Fixed seo.test.mjs harness signature
  (pre-existing 500). Full suite 145/145.
- Homepage title/description retargeted to "server-side tracking"; SoftwareApplication
  schema with USD offers; og:image + summary_large_image on all marketing pages.
- Drip publishing: generator holds posts with future `published:` (America/New_York date;
  BUILD_DATE override). 12 new posts queued 1/day 2026-10-21 → 11-01; live today = pillar + 5
  old. Each publish day needs `npm run build:blog` + deploy (no auto-cron yet).
- Keyword research: docs/marketing/seo-keyword-research.md (45 candidate articles, covered map)
  + google-autocomplete-2026-10-20.csv (771 queries). Owner picks next articles from it.
- NOT deployed. After deploy: purge Cloudflare cache, submit sitemap in Search Console,
  URL-inspect pillar + stape-alternative. Hero H1 still has no keyword (owner copy) — consider.

## 2026-10-20 — Region-specific marketing HTML rendered server-side

- Raw /docs HTML (curl, no JS) already had the Shopify section server-side; the
  +880 WhatsApp links were in every visitor's HTML, only hidden by CSS. Live cache
  was fresh (cf-cache-status HIT/REVALIDATED, age 0), not stale.
- New marketing-region.js: servePublicPage renders per region. International HTML
  drops data-bd-only elements (WhatsApp, bKash/Nagad); Bangladesh HTML drops
  data-intl-only. Markers are removed, so geo.js/CSS no longer hide anything.
  Region = tg_currency cookie, else CF-IPCountry. Pricing/home bKash footer moved
  from inline JS to data-bd-only markup.
- Bangladesh renders are "private, no-cache" so Cloudflare only caches the
  international copy. REQUIRED Cloudflare cache rule (else a BD visitor on a cache
  HIT gets the international page): bypass cache when ip.src.country eq "BD" or
  the cookie contains tg_currency. DONE 2026-10-20 via Chrome (rule "Cache
  marketing pages (skip logged-in)" amended; BD /docs now cf-cache-status DYNAMIC).
  Deployed as VPS merge ed5a7e6 (includes 40cadad + bc64eed); purged 14
  marketing URLs. Live curl: BD → private render with WhatsApp; tg_currency=USD
  → public render, 0 +880/bKash, /docs Shopify section present.
- Tests: test/marketing-region.test.js (4 pass). seo.test.mjs /blog 500 fails on
  HEAD too (pre-existing, unrelated).

## 2026-10-19 — US-visitor audit (no code change)

- Live /docs, /pricing, /shopify bodies match HEAD 90531d7 (only serve-time
  video/case-study substitutions differ). /docs has #shopify section live.
- WhatsApp/+880 and bKash/Nagad are all data-bd-only (or inside data-bd-only
  FAQ); live site-base.css hides them by default; browser render as intl shows
  none. The number is still in raw HTML (text-only fetchers see it).
- BUG: /api/geo returns country "" even from a BD IP (cdn-cgi/trace loc=BD):
  Nginx isn't passing X-Tagioo-Country, so BD visitors get USD + no WhatsApp.
  Fixed b7d20b6: detectCountryCode falls back to cf-ipcountry. Live 2026-10-20
  as VPS merge da08148; /api/geo from BD returns BD/BDT, from VPS IN/USD.
- Meta pixel 1039411801891124, last 48h: Lead 11 server / 0 browser,
  CompleteRegistration 9 server / 1 browser. Lead = valid POST /signup (before
  email verify); 2 never verified. Browser Lead copies not arriving.
- No VPS access from this machine (SSH no route); live server SHA unconfirmed.

## 2026-10-19 — Own Meta GTM routing enabled on VPS

- After owner imported/published the regenerated files and reported another
  missing registration, verified own server container workspace 11 has no pending
  changes, GA4 Meta-only exception and compatible tagioo_meta_* mapping with
  dotted user_data fallback. No GTM edits made in this follow-up.
- VPS still had routing false, explaining why the import alone did not route
  registration through the server tag. Enabled TAGIOO_META_VIA_GTM=true in .env
  atomically after private mode-600 backup under
  /var/backups/tagioo-meta-routing-1792427083224/panel.env.
- Reloaded sgtm-control-panel and tagioo-paddle-receiver with the flag and
  --update-env. Config verifies true; public login and tracking health return 200.
  Backend test code remains unset. Keep routing enabled; clear only GTM's test
  code after testing. No Nginx/Docker/customer-container changes.
- Next: fresh user registration and destination receipt verification. Prior
  registration ran before this flag was enabled; it was not replayed.

## 2026-10-19 — SaaS generator guide; manual GTM import requested

- Owner clarified scope: update Setup Assistant/generate web and server JSON for
  SaaS; owner imports them. Reverted all three own unpublished GTM draft edits
  through Chrome; GTM-K89C9H47 workspace 9 now shows Workspace Changes: 0.
  No GTM version was published and no VPS routing/test-code settings changed.
- Expanded generated SaaS guide with exact download filenames, GTM delivery path,
  Lead/registration mappings, server-only test-code setup/removal, payment-info
  push, and the ordered migration for Tagioo's existing direct backend sender.
  Existing generated server JSON already includes the Meta prefix mapping and
  GA4 exception from 4272a13; added assertions for those exported artifacts and
  ensuring the test code stays out of web JSON. Importing alone does not change
  existing backend delivery; the guide explicitly explains the later routing flag.
- Previous Chrome draft/testing notes below are historical; their pending request
  for a test tenant is superseded. No live GTM work is pending from this session.

## 2026-10-19 — GTM migration draft prepared through Chrome

- User merged 4272a13 on VPS; Chrome Hostinger terminal verified production merge
  c79590a and all 27 focused tests pass. TAGIOO_META_VIA_GTM is false and the
  backend test-code variable is unset; production routing remains unchanged.
- Own GTM-K89C9H47 workspace 9 has three saved, UNPUBLISHED changes: Meta template
  prefix mapping plus dotted hashed identity fallback, Meta-only Event Name
  starts-with tagioo_meta_ trigger, and that trigger as a GA4 forwarding exception.
  Existing Meta tag credentials and test code were not edited.
- Added isolated GTM template test mocking HTTP/cookies/headers; all seven
  conversion names, shared ID, hashed email and TEST89864 payload asserted;
  GTM reports SUCCESS. No real conversion was sent by that test.
- Asked owner which throwaway tenant/container to use for the AGENTS.md live
  tracking test requirement. Pending: isolated tenant preview, GTM publish,
  enable routing flag/reload and fresh Meta receipt verification. Do not enable
  the VPS flag before publishing the compatible container changes.

## 2026-10-19 — Route Tagioo Meta conversions through sGTM (local, not activated)

- Owner requested all events through GTM. Added TAGIOO_META_VIA_GTM=true mode:
  backend Lead/registration/checkout/payment-info/trial/subscription/purchase send
  Meta-only /g/collect hits to the existing own sGTM domain instead of Graph API.
  Preserves event ID/time, hashed identity, buyer IP/UA/fbp/fbc and value/currency.
- Existing ordinary GA4 hits remain single-sender; their Meta copies stay skipped.
  Meta-only hits override the skip flag. Updated generated Meta template maps
  tagioo_meta_* names and generated GA4 tag blocks these hits (trigger 15), so
  hashes and duplicate conversion events are not forwarded to GA4. Meta credentials
  and test code are managed in GTM in this mode. Legacy direct mode remains rollback.
- Syntax and 27 focused self-tracking/template checks pass. No production changes.
- Rollout: update only Tagioo's own server Meta template with the prefix mapping;
  add an Event Name starts-with tagioo_meta_ exception to its GA4 forwarding tag.
  Preview on a throwaway tenant before publishing (live tracking rule). Preserve
  existing pixel/token/test code and other container configuration. Only then deploy
  server code and enable TAGIOO_META_VIA_GTM=true; reload panel. No VPS test code
  required. Verify fresh signup plus billing conversions and unchanged GA4 counts.
  Existing deployed template otherwise ignores prefixed events: do not enable early.
- Production SSH authentication still rejected; GTM publish/rollout/Meta destination
  receipt remain pending. Roll back by removing TAGIOO_META_VIA_GTM and reloading;
  existing direct credentials must remain available until rollout is verified.

## 2026-10-19 — Enable Meta registration Test Events (deployment blocked)

- Existing optional TAGIOO_META_TEST_EVENT_CODE patch retained; expanded regression
  coverage to both Lead and CompleteRegistration with the code set and unset.
- Syntax and all 12 us-launch checks pass. Production SSH to the documented VPS
  rejected authentication (publickey,password); no production changes made.
- Next: deploy the focused server patch, set TAGIOO_META_TEST_EVENT_CODE=TEST89864
  in production .env (confirm the currently displayed Meta code), reload the panel,
  and verify a fresh registration in Meta Test Events. Remove the code after testing.

## 2026-10-19 — Tagioo own registration not visible (partly fixed, uncommitted)

- Test signup: web GTM fired GA4 generate_lead + sign_up and Meta Lead +
  CompleteRegistration pixel tags. Event log showed no registration because it
  reads only Nginx request URLs; events pushed before GTM loads (verify page Lead,
  signup-complete sign_up) go out in GA4's batched POST body, so the URL names no
  event ("Tracking Request"). Fix needs body-aware logging (Nginx/worker = live
  tracking layer) - not done.
- Meta: Test Events can't show Tagioo's direct CAPI copies (no test code). Meta
  stats API for pixel 1039411801891124: no CompleteRegistration in the last 12h.
  Suspect TAGIOO_META_CAPI_TOKEN missing on VPS (baseline CR had no email). Risk
  from today's skip flag: with no token the direct copy drops AND the container
  skipped its copy. Fixed: tagiooCapiDirect() - flag only set when pixel + token
  are configured. Owner to check the token on the VPS.

## 2026-10-19 — Homepage served from browser cache after login (fix uncommitted)

- Symptom: after signup the browser showed the marketing homepage at /, and /login
  bounced back to it; hard refresh showed the dashboard. Cause: Cloudflare Browser
  Cache TTL (4h) appended max-age=14400 to the marketing headers, so browsers cached
  the logged-out / and reused it once logged in (/ = dashboard when authenticated).
- Fix: / sends browsers Cache-Control: no-cache; Cloudflare edge caching moves to
  Cloudflare-CDN-Cache-Control: max-age=3600, stale-while-revalidate=86400. Other
  marketing pages unchanged. Cloudflare: set Browser Cache TTL = Respect Existing
  Headers; purge /. Browsers that already cached / keep it up to 4h (hard refresh).
- Done 2026-10-19 18:45 Dhaka: Cloudflare Browser Cache TTL = Respect Existing
  Headers (it overrode no-cache on edge HITs with max-age=14400), / purged; live
  edge now returns cache-control: no-cache. Tagioo server container
  GTM-K89C9H47 still had test code TEST89864: its server PageViews went to Test
  Events only. Tagioo's direct Lead/CompleteRegistration carry no test code, so
  they never show in Test Events; verify them in Overview.
- Confirmed via Meta stats API (Tagioo pixel, 18:00 Dhaka hour): 2 Lead + 2
  CompleteRegistration received SERVER-side in production, so the direct CAPI path
  works. Added optional TAGIOO_META_TEST_EVENT_CODE (uncommitted) so those direct
  copies can be watched in Test Events; startup warns while it is set.

## 2026-10-19 — TikTok template parity (uncommitted)

- Woo: TikTok server tag now blocks the browser-origin purchase (trigger 7), like
  Meta, so the plugin's backend hit is the only server CompletePayment.
- TikTok server template: shared tagioo_ud identity cookie (read + write the same
  fields/hashes as Meta), external_id fallback to FPID then hashed phone/email,
  dotted user_data.* param fallback, consent-aware. Meta template also reads dotted
  user_data.* params now. Browser TikTok events call ttq.identify from the push's
  user_data. test/tiktok-capi-template.test.js (6) runs the sandbox code.
- Google Ads enhanced conversions: NOT changed. The Ads server tag reads a
  structured user_data object; ours arrives as dotted params, so EC is likely not
  receiving data. Check Google Ads → conversion → Diagnostics before changing the
  web template (proper fix = Google tag user-provided data, also fixes PII in GA4).

## 2026-10-19 — WooCommerce plugin 2.5.0 (not yet committed)

- AlurKohv test purchase (live on feat/us-launch deploy): browser/server dedup OK for
  PageView, ViewContent, AddToCart, InitiateCheckout, Purchase (event_id = order id).
- GTM tags view_cart, remove_from_cart, view_item_list, search, add_shipping_info,
  add_payment_info never fired: plugin 2.4.4 only pushed view_item, add_to_cart,
  begin_checkout, purchase. 2.5.0 adds all six (toggles default on), begin_checkout
  footer fallback for Checkout Block/page builders, remove_from_cart via the AJAX
  bridge (mini cart, cart page, Cart Block). Place order click → add_shipping_info +
  add_payment_info. test/woocommerce-plugin-events.test.js guards web.json ↔ plugin.
  PHP linted with php-parser (no local php). Needs a real WordPress smoke test.
- 2.5.0 verified live on AlurKohv: all new tags fire except remove_from_cart.
  2.5.1 (uncommitted): quantity −/+ changes queue remove_from_cart/add_to_cart
  (woocommerce_after_cart_item_quantity_update); bridge also drains on
  wc_fragments_refreshed/updated_checkout, gated by a tagioo_q cookie flag.
- Open: Meta Test Events shows AddPaymentInfo and most PageViews (after 15:20) as
  separate browser+server events (not deduplicated); earlier 14:57 pairs were.
  Need both Event IDs from one pair to diagnose. SubscribedButtonClick = Meta
  pixel automatic events (not Tagioo); off in Events Manager → Settings.

## 2026-10-19 — US launch readiness (branch feat/us-launch, not committed/deployed)

- Geo: marketing HTML stays one cached copy; `assets/geo.js` adds html.geo-bd from
  /api/geo. BDT, bKash/Nagad, WhatsApp/+880 are `data-bd-only`; others see email
  support (hello@tagioo.com). Privacy Policy keeps its WhatsApp disclosure. No chat widget.
- New pages /shopify, /woocommerce (ad landing), /case-studies; Shopify section in /docs;
  "Works with Shopify and WooCommerce" on home + pricing; Stape on /compare (pricing
  from stape.io/price, 2026-10-19). Case studies + videos from content/marketing.json
  (all PLACEHOLDER; Shopify video ID empty). Set showPlaceholders:false or add real
  data before deploy.
- Speed: Inter self-hosted (31 KB woff2), WebP sources added, GTM via shared boot snippet.
- Meta: Lead moved from GET /signup to valid POST /signup (hashed em/ph/name, once per
  email/day; browser copy pushed once on /verify with same event_id). external_id =
  hashed tenant id + tg_vid. Boot snippet writes _fbc from fbclid, first-party _fbp,
  tg_vid; ?internal=1 / TAGIOO_INTERNAL_IPS exclude internal traffic (GTM skipped,
  backend sends skipped). Server forwards + browser pushes carry tagioo_capi_direct=1;
  the Meta CAPI template skips those (needs template re-import + GA4 param mapping in
  tagioo's own GTM containers to take effect).
- Meta baseline before deploy (pixel 1039411801891124, web EMQ, 2026-10-19):
  CompleteRegistration 6.1 (ip/ua/fbp 100%, NO email key listed); Lead 3.5 (fbp 33%,
  external_id 33%); PageView 6.1 (fbc 36%). Missing email on CompleteRegistration
  suggests the direct CAPI send may not be landing: confirm TAGIOO_META_CAPI_TOKEN on VPS.
- Done 2026-10-19: Cloudflare cache rule now includes /shopify /woocommerce
  /case-studies; Shopify video = LX7BDDENcII.
- GTM (second Google login, authuser=1), saved in workspaces, NOT published:
  server GTM-K89C9H47 template "Tagioo Meta CAPI" now has the tagioo_capi_direct skip
  (live code was identical to repo HEAD before the edit); web GTM-MCR3FD4W has
  variable "dlv - tagioo_capi_direct" and that param in "Tagioo - ga4 event settings"
  (used by all 7 GA4 event tags). Web container has NO Meta Lead pixel tag: Lead
  was server-only. Adding one (copy of CompleteRegistration tag, event 'Lead',
  trigger custom event tagioo_lead) is still to do. Publish both at deploy time.
- 2026-10-19 later: GTM changes moved into the Setup Assistant SaaS export instead:
  web.json adds trigger/GA4 tag/Meta "Lead"/TikTok "SubmitForm" on generate_lead,
  variable "dlv - tagioo_capi_direct", and that param on every non-page_view GA4 tag;
  guide text documents both. Tagioo's /verify now pushes generate_lead (browser owns
  GA4; server GA4 forward for Lead removed; direct CAPI keeps the same event_id).
  Owner regenerates SaaS templates and re-imports (Merge → Overwrite) both files.
- /shopify, /woocommerce, /case-studies redesigned with self-contained assets/lp.css
  (no landing.css inline); generator kept outside repo, pages are plain static HTML.
- Case studies hidden (showPlaceholders:false), /case-studies page + route removed;
  template code kept for later.
- Ecommerce template review (Woo/Shopify/custom), NOT changed, owner to decide:
  raw email/phone in user_data sent as GA4 event params + server GA4 forwards all
  params; Meta template country fallback 'bd'; default currency BDT; custom platform
  ONCE_PER_LOAD; Shopify pixel forces consent granted; TikTok template lacks the
  tagioo_capi_direct skip.
- Meta CAPI server template v1.1 (from AlurKohv EMQ review: PageView/ViewContent had
  no external_id/country, AddToCart/InitiateCheckout email ~10%, Purchase external_id
  67%): hashed identity remembered in first-party HttpOnly cookie tagioo_ud (90d,
  skipped when x-ga-gcs says ad_storage denied) and reused on later events;
  external_id falls back to hashed phone/email for cookie-less backend hits; country =
  pushed → remembered → x-tagioo-country/cf-ipcountry header → defaultCountry field
  (BD only for BDT stores; no more hard-coded 'bd'). New set_cookies permission.
  test/meta-capi-template.test.js runs the sandbox code with mocked APIs. AlurKohv's
  live containers are Stape-named, so their PV/VC gaps also mean they're not on the
  current Tagioo template. Customers must regenerate + re-import server.json.
- /shopify + /woocommerce now use the homepage header/mobile menu (assets/lp.js) and
  entrance/scroll animations (reduced-motion safe; headline never starts transparent).
- Tests: test/us-launch.test.js (9) pass; seo sitemap count updated. Pre-existing
  failures unchanged: seo route test (500 in harness), paddle-billing activation test.

## 2026-10-18 — Marketing site speed (branch perf/marketing-speed, not deployed)

- Local landing.html matched live tagioo.com byte-for-byte; pages were already static
  HTML (no CSR for hero). Biggest weight: logo/icon/favicon SVGs wrapping a full
  1922x818 PNG (~2MB of 2MB page). Replaced on marketing pages with AVIF+PNG 2x crops.
- servePublicPage now inlines local CSS, serves Brotli/gzip + ETag, and sends
  public s-maxage=3600 / swr=86400. Helpers/app shell send private, no-store.
- Google Fonts non-blocking; dead CF email-decode script removed (footer email
  decoded to plain mailto); hero-motion/blog.js deferred; screenshots AVIF.
- Cloudflare Cache Rule needed for edge HTML caching; MUST bypass on sgtm_session
  cookie (see docs/marketing-performance.md). Next: self-host Inter, deploy, re-run WPT.

## 2026-10-11 — Production-style homepage copy review

- Reviewed live tagioo.com (different from the local redesign) and the owner's
  8.2-second animation reference. Added complete section audit/copy in
  `docs/marketing/tagioo-homepage-copy-review.md` and an isolated preview in
  `artifacts/homepage-copy-review/`. No public homepage files or deployment changed.
- Retains production typography/colors/components; reduces 14 section elements
  (including two strips) to eight. Leads with missing purchase signals, explains
  browser/backend paths, and consolidates core benefits, proof, setup and FAQs.
- Added original Tagioo event-flow animation with pause/play, reduced-motion,
  offscreen/tab visibility handling and a readable static phone layout. No copied
  reference artwork, accuracy guarantees or fabricated performance counters.
- 320/375/414/768px browser checks show no horizontal overflow or broken image;
  menu/Escape, FAQ and pause/resume checked. Script smoke checks and npm run check
  pass. Screenshots and README included. Next: owner reviews copy/preview; apply
  selected changes against the production baseline with geo/billing behavior intact.

## 2026-10-11 — International brand and launch plan

- Added `docs/marketing/tagioo-brand-and-launch-plan.md`: international-first
  positioning, WooCommerce/agency customer profiles, messaging, launch offer,
  outreach scripts, 90-day funnel, $1,000–$3,000 budgets and retention scorecard.
- Models 110 gross acquisitions for 100 active paying accounts; rates, revenue
  mix and costs are explicit assumptions. Current code pricing supersedes older
  conflicting USD-tier/container notes. Paddle production verification and Shopify
  approval remain launch dependencies; no live approval assumed.
- Next: verify international checkout and a supported test-store implementation,
  prepare demo/checklist, and validate demand with the first five paid customers.
  Planning only: no product changes, deployment, spending or outreach performed.

## 2026-10-11 — Compact, complete Purchase Inspector

- Replaced tall purchase cards with compact rows: date, value, transaction ID,
  client, domain, HTTP status, send count and expandable full request metadata.
  Removed the frontend's 12-purchase cap; every matching loaded purchase renders.
- Removed amount/minute-based grouping and metadata-based suppression, which could
  hide separate same-value orders or purchases without IDs. Identified duplicate
  transactions still collapse with re-send counts; search and Dhaka ranges remain.
- App v107 / styles v67. Eleven focused tests and both syntax checks pass, including
  100 identified purchases, 100 same-value unidentified purchases, a metadata-less
  purchase, duplicate sends, date ranges and search. No tracking/backend changes.
- Feed retains its existing 2,000 purchase-request ceiling; 100 tracked purchases
  render in full when present in that feed. Larger feeds need backend pagination.
  Local only; not pushed/deployed. Live visual verification remains.

## 2026-10-11 — Full-width customer graphs

- Removed the customer SVG height cap that letterboxed Event activity and Events
  per Day inside wide panels. Both now scale proportionally to available panel
  width; min-height no longer forces centered whitespace on phones. Styles v66.
- CSS-only change preserves graph data, labels, ranges, hover targets and aspect
  ratio. Backend syntax and diff checks pass. Synthetic browser measurements at
  320/375/414/768/1600px confirm full chart width and preserved proportions without
  page overflow. Not pushed or deployed. Preview: artifacts/chart-width/.

## 2026-10-10 — Shopify-style incoming requests

- Restyled Incoming Requests using the supplied Shopify Orders reference: compact
  rows, single-line Dhaka dates including seconds, fixed column widths, truncated
  URLs, gray success/unknown pills, yellow redirects and restrained red errors.
- Details retains metadata and now explicitly shows the full escaped request URL.
  Customer background/surface/line/text tokens match the reference's neutral grays.
  Existing filtering, row limits, data feeds and tracking backend preserved.
- App v106 / styles v65. Backend/frontend syntax and diff checks pass; 11 focused
  tests pass (date/status/escaping/details plus support/customer regressions).
  Synthetic browser preview verified at 320/375/414/768px with no page overflow;
  table scroll stays local, Details expands correctly. Screenshot and standalone
  preview: artifacts/request-table/. Changes local, not pushed or deployed.
- Remote fetched before editing; VPS merge 31df344 is not yet on the shared branch.
  Synchronize production history before pushing this follow-up.

## Deployment workflow — VPS has separate commits

- /var/www/tagioo has production commits that diverge from the local branch.
  Plain git pull fails; a blanket merge can conflict and can silently duplicate
  declarations in app.js. Inspect both histories and staged/working diffs first.
- Resolve individual conflict hunks, preserving production fixes. Run backend AND
  frontend syntax checks plus focused tests before restart. Chain rollout gates
  with &&. Never stage .env files or .env backups (including .env.before-password-reset).
- After reviewing a completed VPS merge, synchronize its merge commit to the shared
  branch and fetch locally before the next delivery; otherwise divergence recurs.

## 2026-10-10 — Neutral customer dashboard

- Removed the colorful emphasis layer at the owner's request: tinted metric cards,
  category colors, decorative borders, purple account header and bright billing hero.
  Customer actions, selection accents and informational surfaces now use gray;
  status/error feedback keeps its semantic colors. Support features preserved.
- Styles v64. Syntax and diff checks passed; refreshed the local customer preview.

## 2026-10-10 — Support tickets and customer notifications

- Added Support tickets to both dashboards: customers create tickets and continue
  conversations; owners see every ticket, reply, and close/reopen tickets. Tenant
  filtering and owner-only actions are enforced by the API, not just the UI.
- Added Notifications: owners publish announcements to all customers; customer
  feeds include announcements and owner replies with persistent account read state.
  Navigation badges poll every 30 seconds independently of tracking dashboard loads.
  Reply drafts survive refreshes; all submitted content is rendered as escaped text.
- Reuses history.json with locked, atomic writes and cached reads. No tracking,
  billing, infrastructure or dependency changes. Assets: app v105 / styles v63.
- npm run check, frontend syntax, diff check and 12 focused native tests passed,
  including real-route authentication/isolation/locked-write checks and notification
  concurrency/read-state cases. Not deployed; live browser verification remains.

## 2026-10-10 — Stronger customer dashboard color

- Owner requested more visual emphasis. Added distinct tinted metric cards,
  accent borders, category-colored tool icons/headings, event-colored distribution
  bars and totals, stronger navigation selection and indigo primary actions.
- Containers/DNS, setup, billing and account cards now use the same purposeful
  indigo/blue/green/amber/violet palette. Status labels remain explicit, and
  unavailable tools retain muted styling. Customer-only CSS preserves owner UI.
- Styles v62 / app v104. No backend changes. Eighteen focused tests and syntax
  checks pass; mocked all-tab browser checks pass at 320/375/414/768 and desktop,
  including reduced motion, save errors, search and owner isolation.
- Synthetic previews: artifacts/customer-emphasis/. Live appearance awaits rollout.

## 2026-10-10 — Customer tab content refinement

- Refined Home, event logs, containers, tracking tools, setup, settings and billing
  inside the existing customer workspace. Shared compact cards, centered content,
  readable typography, concise introductions and purposeful semantic colors.
- Containers use paired configuration/DNS cards, a smaller setup prompt and a
  separate destructive action. Removed repeated name/type rows, inert Settings
  shortcut and misleading pagination/Last Sync copy. Usage now consistently shows
  account-wide billing totals, covered by a native regression test.
- Home/log metrics use distinct cards; filters, tool categories, setup step numbers,
  current-plan comparisons and account overview are easier to scan. Profile/password
  feedback exposes success/error states with semantic color. Assets: styles v61,
  app v103. Backend and loading recovery preserved.
- Syntax checks, 18 focused native tests and mocked browser checks passed. All seven
  customer tabs checked for overflow at 320/375/414/768px plus desktop, with navigation,
  search, profile-save recovery, reduced motion and owner isolation verified.
- Synthetic screenshots: artifacts/customer-content/. Production visual verification
  remains after applying this UI-only commit; no PM2 reload needed.

## 2026-10-10 — Customer dashboard loading recovery

- Customer reports 10–30 seconds on Home. Avoid duplicate tenant/container builds
  on concurrent cold requests; customer read-only builds share the existing DB
  read cache instead of reparsing history.json for each request.
- Extend customer stale-while-revalidate window from two minutes to one hour.
  Returning customers see timestamped cached data while rebuilding; app v102
  checks again after ten seconds (up to three times) to paint fresh results.
- Bound requests to 45 seconds; timeout/error restores Refresh and shows a retry
  message. Mutation invalidation prevents obsolete builds repopulating the cache.
- Focused cache/isolation/invalidation/retry tests, owner usage cache test and
  syntax checks pass. Production cold-load timing still requires verification
  after deployment; a first uncached build can still take longer than cache hits.

## 2026-10-10 — Customer dashboard Shopify-style experience

- Owner requested full customer experience: navigation, overview, tables and
  settings. Added customer-only dark sidebar, persistent container picker,
  Home/Tracking tools/Setup guide/Settings/Billing labels and Cmd/Ctrl+K page
  search. Search uses visible permitted navigation, with arrow/Enter/Escape
  handling, empty results and native dialog focus management.
- Added compact neutral cards, metric strip, calmer table selection, mobile
  navigation and two-column phone metrics. Owner frame and backend stay intact.
- Profile/password submissions disable while saving and recover on failure;
  live status messages and active-page aria-current improve accessible feedback.
- Follow-up polish: Inter UI typography with tabular metrics, consistent SVG line
  icons, short page/search/mobile-menu transitions, hover/press feedback and
  in-flight refresh motion. Reduced-motion browser assertions pass.
- Assets bumped to styles v60 and app v101. Existing marketing work preserved.
- npm run check, app syntax, diff check and 11 focused native tests passed.
  Mocked customer browser checks passed across Home, logs, containers, tools,
  setup, settings and billing; no overflow at tested phone/tablet/desktop widths.
  Search keyboard/empty results, mobile menu, container picker, profile save/error
  recovery and owner-session isolation passed without browser exceptions.
- Customer UI prepared for Git push on feat/saas-phase1-payments. Browser checks
  use synthetic accounts/API responses; live customer verification and deployment
  remain next. Previews: artifacts/customer-workspace/.

## 2026-10-10 — Homepage redesign canceled

- Owner chose the existing homepage. Restored the exact pre-redesign homepage
  snapshot and removed only the homepage CSS/JS added in this chat. Earlier
  marketing edits and other in-progress work are preserved. No deployment made.

## 2026-10-10 — Remaining Shopify tasks

- Owner authorized free Pro after reinstall; approved and verified Shopify pricing
  now marks Pro Current, with no subscription-expiry warning. Embedded app connected
  correctly in Incognito with blocked third-party cookies.
- Backup privacy fix local baa8fb6/896c4d6/d9ec2e7 deployed as
  75cb34c/c29aa42/d3310eb. Matching Shopify orders are scrubbed from encrypted
  panel snapshots before redaction is acknowledged; failures cause webhook retry.
  New/imported backups omit raw Shopify event history. Backup creation is serialized
  with redaction to prevent a concurrent snapshot resurrecting deleted orders.
- Confirmed Shopify connections/archive routes/redaction records get 29-day date
  cutoff in the raw event store (Dhaka offset), preserving unrelated tenants and
  exact shared host matches. Existing Nginx logrotate is daily, 14 archives.
  Production focused tests and PM2 reload passed. Local actual two-service HTTP
  privacy verifier passed again. Existing snapshot scrub completed.
- Pricing wording edits still locked while Submitted. Asked owner whether to
  withdraw, replace Brave bypass/SLA promises, and resubmit, or preserve queue.
  Existing four snapshot scrub applied (zero erased-shop orders found). Daily
  rollout copy expiry older than 14 days installed and run-parts discovery checked.
  Local 76b7c43 deployed as 69c2ff9 erases deleted-shop backup connection/routing
  secrets. Three production backup tests passed; PM2 reload and final four-snapshot
  scrub succeeded. Both public endpoints returned HTTP 200. Owner chose Keep
  current review queue: pricing wording changes explicitly deferred.

## 2026-10-10 — Shopify review follow-up verification

- Deployed dedicated Event Logs isolation/filter fix and selected-container Account
  summary (local 38bcec5, production e35ed7a, asset v98). Live reviewer UI now
  shows previously hidden Shopify PageView/ViewItem/AddToCart/Purchase requests;
  Account correctly shows review-track.tagioo.com instead of global config domain.
  Four focused production tests and syntax checks pass; owner cache path preserved.
- Removed unsupported panel “300+ CDN Locations” claim; renamed Delay Purchase
  System to implemented server-side purchase recovery. Managed Pricing support/SLA
  and Brave claims still need review/edit; user marketing edits were preserved.
- Live cancel kept Pro; authorized Starter downgrade synced to embedded app and
  Shopify pricing. Authorized free Pro restoration confirmed in Incognito.
- Found real Shopify automated-review victim-shop cleanup deliveries HTTP 500.
  Victim sessions have expired access tokens and refresh tokens; Shopify library
  tries to refresh these before cleanup and throws 500 after revocation. Cleanup
  routes now verify raw-body HMAC without loading/refreshing sessions. Invalid HMAC
  401 and malformed topic/domain 400; normal admin authentication remains unchanged.
- App local 8523b43/a8ba517, production 0e4725a/b485735, image
  tagioo-shopify-app:cleanup-a8ba517 started with unchanged env/mounts/port.
  Previous stopped container and SQLite backup retained. Local 10 tests, lint,
  typecheck and build pass. Production checks passed.
- Approval return initially rendered the previous plan until reload. Local
  39314c0 / production 2bd935e awaits billing synchronization only on plan_handle
  returns. Image tagioo-shopify-app:review-39314c0 deployed; 11 production tests
  passed and public app HTTP 200. Previous stopped image retained for rollback.
- Panel feature wording/access local 9d815f0 / production 5a202c4, asset v99:
  Custom Loader available on Free; removed browser-bypass/cookie guarantees.
- New disposable two-service signed HTTP verifier covers expired/revoked session,
  uninstall, encrypted retained route, post-uninstall customer/shop deletion,
  tenant isolation and repeated delivery. Passed against actual compiled routes
  and panel HTTP. Script: scripts/verify-shopify-privacy-e2e.mjs. This is a signed
  replay, not proof of Shopify’s actual delayed 48-hour delivery.
- Incognito with blocked third-party cookies passed initial app loading and fresh
  install/reconnection. Owner-authorized test-store uninstall returned HTTP 200
  in 28 ms; fresh app asks for a new connection code and successfully installs
  pixel/order webhook. Pro reapproval after reinstall is awaiting owner Terms
  confirmation. Shopify pricing confirms expiry November 8, 2026.
- Real Shopify shop/redact retry now passed: webhook
  36c5c39c-a801-5b52-912a-0bfc24119f67, delivery attempt 9,
  2026-10-09T19:14:58Z (Oct 10 01:14 Dhaka), HTTP 200 confirmed in
  Shopify Dev Dashboard and production logs. Read-only Prisma counts: victim
  connections/sessions/order deliveries all zero; reviewer connections one.
  Broader log/event-store/backup PII erasure is still unverified.
  Submitted listing editor is locked; Brave bypass/SLA pricing claims remain.
  Existing submission
  and real customer subscriptions are preserved; do not claim approval guaranteed.

## 2026-10-09 — Amolbooks traffic concern

- Owner reported no amolbooks.com traffic after privacy deployment. Read-only
  checks: public website and first-party GTM loader HTTP 200. Refreshed GA4
  Amolbooks V2 Realtime increased from 34 to 38 active users / 30 minutes,
  1 to 4 users / 5 minutes and 47 to 49 page_view events. Tracking is receiving
  fresh traffic; no complete outage established. No tracking changes made.
- Server log/status command attempted in Chrome, but user switched windows;
  execution/output not verified. Do not claim a full server or Meta audit.

## 2026-10-09 — Shopify review billing and privacy remediation

- App submitted at owner's request; receipt success and Submitted / assigning
  reviewer verified. Reviewer login and private Partner credentials/instructions
  verified. Custom pixel disconnected; fresh app product/cart requests HTTP 200.
- Owner clarifies there are no Shopify clients currently. Earlier workspace flags
  were insufficient evidence that two real customers use Shopify. Leave all their
  billing records/subscriptions unchanged; migration is not an established blocker.
- External billing prevention remains deployed (local 351ea08 / production 37520e6).
- Fixed delayed privacy routing after uninstall/disconnect/reconnect: encrypted
  minimal routes in Shopify app, privacy-only archived panel authentication,
  store-scoped order deletion and safe repeated shop/redact handling. Active
  tracking/billing cannot authenticate using an archived route. Other shops intact.
- Panel fix afbfeda deployed as ce8f8c1; five focused production tests passed and
  PM2 reload succeeded. Shopify fix ec7787f deployed as 36b1bc9, image
  tagioo-shopify-app:privacy-ec7787f running; eight production app tests passed; panel public login HTTP 200. Private runtime/SQLite
  backups and previous stopped container retained for rollback.
- Local checks: 42 panel tests, six Shopify app test files, syntax, lint, typecheck
  and build pass. Existing marketing changes and local pixel edit preserved.
- Still unverified: real delayed Shopify uninstall webhook end-to-end, broader
  event/log/backups privacy retention, downstream conversion deduplication,
  stale Event Logs, inconsistent Account Settings summary, decline/downgrade/
  reinstall, blocked-cookie behavior and full feature claims. Submission is not
  approval; do not withdraw or resubmit automatically.

## 2026-10-09 — Screenshot-guided marketing revision

- Owner rejected the first warm-white/purple editorial direction. Reworked from
  the supplied full-page TrackingConsulting screenshot: centered bold/italic
  hero, compact split copy/technical diagram, green/lime actions, narrower
  1000px content, pale blue-gray sections and navy panels.
- Added original Tagioo architecture illustration, tracking review checklist,
  compact setup cards, hosting/configuration/inspection cards and factual Free
  capacity. Kept existing plan IDs, geo/cycle pricing behavior and corrected
  product claims. No reference photos, testimonials or guarantees copied.
- Shared font changed to Plus Jakarta Sans + Instrument Serif; marketing CSS
  references bumped to v3 across eight public pages. design.md updated.
- Local revision only; not deployed. Current screenshots supersede the first
  marketing proposal.
- Validation: server/shared script syntax, four public pricing regression tests
  and diff checks pass. All eight pages checked at five widths (320–1440px)
  without horizontal overflow; mobile menu/Escape verified. Product image loads
  at its native 1600px width. Revision screenshots saved in
  `artifacts/marketing-redesign/revision-*.jpg`.

## 2026-10-09 — Public marketing redesign

- Reworked the homepage around an original split hero, first-party event-flow
  diagram, actual Event Logs capture (request URLs already concealed), setup
  journey, audience fit, plans and FAQs. No third-party assets, testimonials or
  outcome guarantees copied from the TrackingConsulting reference.
- Added a scoped warm-white/ink/purple system with DM Sans and Instrument Serif
  in `public/assets/marketing.css`; `design.md` records the system. Features,
  pricing, comparison and setup pages share it; docs/legal inherit the typography
  and navigation treatment. Public assets stay under the existing unauthenticated
  `/assets/` route. Shared landing CSS references bumped to v4.
- Unified homepage/pricing plan cards and capacities (1/1/3/5 containers), made
  pricing default to monthly USD with BDT cycles enabled by geo response, and
  removed misleading multi-domain/SLA availability and competitor claims.
  Comparison now explains managed versus self-managed responsibilities.
- Added skip links, closed-menu inert handling and Escape support. Updated the
  setup guide to use the supplied DNS target, supported platform instructions
  and end-to-end verification instead of timing guarantees.
- Validation: all 50 native tests pass, including four new public pricing tests
  for USD/geo-failure fallback and BDT discounts/plan links. Server and public
  script syntax and diff checks pass. Eight pages checked at 320/375/414/768/
  1440px without page overflow; menus, FAQ and currency switches exercised.
  Isolated real Node staging returned HTTP 200 for all public routes/assets
  without login. Preview screenshots: `artifacts/marketing-redesign/`.
- Local only, not deployed. Next: owner reviews preview, then deploy only these
  marketing files on the preserved production branch. Paddle live activation,
  event-history investigation and Shopify approval remain separate launch work.

## 2026-10-07 — Honest Power-Up availability labels

- Marked Multi-Domains, IP blocking, Dedicated IP, BigQuery Export and Tagioo
  Care as Coming soon; their cards have no implemented configuration workflow.
  File Proxy retains Coming soon regardless of plan.
- Implemented feature labels now read ✓ Enabled. Custom Loader reads
  ✓ Enabled · Setup and retains its snippet dialog; missing infrastructure
  initialization still shows Pending/Setup Required and plan gates remain.
- Bumped app asset to v92. Local syntax and focused state assertions pass.
  No deployment or live tracking/configuration changes performed. Per-container
  runtime verification remains a separate follow-up.

## 2026-10-07 — Checkout and container creation journey

- Removed the Free-plan skip button and its allowance text from checkout;
  Paddle activation waiting no longer references the removed element.
- Container submission displays Creating Container with a spinner, live status
  and busy semantics; repeat submits are blocked and failures restore the button.
- Successful creation displays the selected container and its actual status,
  with a Finish setup in Setup Assistant action and prefilled tracking domain.
  A failed dashboard refresh still shows the returned container.
- App/styles assets bumped to v93/v57. Syntax gates and six focused checkout,
  activation, creation and assistant tests pass. No live provisioning changes
  or deployment performed.

## 2026-10-07 — Setup Assistant progressive instructions and resume

- Steps 1–3 retain the header, introductory guide, video and wizard; the
  additional platform installation instructions are revealed only at step 4.
- Persist the current step in browser localStorage per tenant/container; restore
  it across reload/login and container switching, with existing completion-based
  defaults when no valid preference exists. Removed forced step-4 navigation
  so returning to a completed setup preserves the customer's editing step.
- Step persistence stores no credentials or form values and applies in the same
  browser. App asset bumped to v94. Two assistant regressions and syntax gates
  pass; not deployed.

## 2026-10-07 — Destination-specific Setup Assistant details

- Step 3 now shows GA4, Meta, Google Ads and TikTok fields only when their
  destination is checked in step 2. Web GTM Container ID stays visible.
- Recompute on checkbox changes and step rendering; hidden inputs are disabled
  so they are excluded from generated requests, preserving entered values if
  the customer selects the destination again. Existing optional fields and
  placeholder generation remain supported.
- App asset bumped to v95. All 16 destination combinations verified along with
  the existing assistant, checkout and creation regressions; syntax gates pass.
  Not deployed.

## 2026-10-08 — Customer journey changes pushed; deployment blocked

- Pushed the requested Power-Up, checkout, container-creation and assistant UI
  changes as 19f2f02 on feat/saas-phase1-payments. All 33 native tests,
  server/frontend syntax checks and diff whitespace checks passed.
- Deployment not performed: SSH to the documented VPS as root was rejected
  (publickey/password authentication); no attached app terminal is available.
  Resume with the working VPS SSH connection, preserve its hotfix branch and
  cherry-pick 19f2f02, then run gates and reload only the panel service.
- Event-history contamination remains an investigation, with no fix included.

## 2026-10-08 — Container setup banner design

- Replaced the cramped unstyled setup notice with a dedicated callout using
  existing Tagioo tokens, clear next-step hierarchy, shorter copy and a compact
  Continue setup action. Desktop copy/action align horizontally; mobile stacks.
- App/styles assets bumped to v96/v58. Isolated Chrome preview inspected at
  1280/390px and overflow checked at 1280/390/320px. Syntax gates, both container
  creation regressions and whitespace checks pass. Local only; not deployed.

## 2026-10-08 — International homepage positioning

- Reviewed Stape and TAGGRS primary home/pricing pages for positioning. Rewrote
  homepage copy originally around managed sGTM hosting, first-party data, guided
  setup and monitoring for ecommerce teams/agencies; international SEO/social
  metadata replaces Bangladesh-specific messaging.
- Removed unsupported BDIX/latency/uptime promises, guaranteed blocker bypass,
  speculative ROI percentages and misleading competitor matrix. Product previews
  are labeled example data, use USD, and no longer imply actual customer ROAS.
  Pricing feature lists avoid unimplemented multi-domain/SLA/migration promises.
- USD Free/$30/$50/$100 monthly prices render by default, including geo failure.
  BDT geo still restores local prices and multi-cycle choices; Paddle CTAs stay
  monthly. Copy describes automatic USD subscription renewal and optional local
  manual payments without changing billing state/configuration.
- Existing homepage structure/routes retained, with a small scoped CSS contrast
  correction for the workflow card and landing CSS version v1. Chrome preview
  verified USD/BDT/geo-failure, quarterly BDT prices, signup links, script errors
  and 1440/390/320px overflow; desktop/mobile inspected. Syntax/diff gates pass.
  Local only; not deployed. Other marketing pages and event-history fix remain
  separate work; Paddle production activation still requires operator setup.

## Current branch
`feat/saas-phase1-payments` (main branch is `main`).

## 2026-10-07 — Paid signup email correction

- Verified paid signups no longer receive the Free-plan welcome email while
  waiting for checkout. Free signups retain it; verification codes remain
  unchanged. Existing successful manual/Paddle activation sends the selected
  plan confirmation, with transaction replay deduplication unchanged.
- Signup regression assertions cover zero welcome emails for Starter, Pro and
  Enterprise and exactly one for Free. All five signup tests, seven Paddle
  tests and `npm run check` passed locally and on the VPS. Deployed as
  `28e2e32` (source `e5a9c7e`), main service reloaded; both PM2 services online
  and origin login returned HTTP 200. No credentials or tracking changes.

## 2026-10-07 — Country-independent USD checkout

- Removed the Bangladesh-only Paddle exclusion. Every configured pending paid
  plan offers its existing USD monthly Paddle price; Bangladesh accounts also
  retain a separate BDT bKash/Nagad disclosure with their staged local amount
  and billing cycle. No country, price IDs, credentials or entitlements changed.
- Signup wording now describes the payment choice after verification. Completed
  card payment hides the local form as well as repeat-card/Free actions while
  server activation is pending, including after refresh.
- All 29 native tests and seven Paddle tests pass. Pushed `b42b59b` and deployed
  its focused cherry-pick as `7904fd8`; production syntax and ten focused billing
  tests pass, both PM2 services online, origin login HTTP 200. Refreshed the
  customer's existing Pro checkout and verified the $50 Paddle button plus
  optional ৳2,900 BDT local payment. Sandbox remains enabled; no payment submitted.

## 2026-10-07 — Customer mobile workspace

- Replaced the crowded phone/tablet icon rail with a labeled, expandable Menu
  below 860px; section selection, Escape and breakpoint changes close it, with
  focus restored when a navigation item would become hidden. Desktop sidebar
  remains unchanged.
- Container creation stacks into one column, with 44px controls, 16px input
  text, URL keyboards and no auto-capitalization of domains/config. Backend
  provisioning and live tracking are unchanged.
- Constrained tables and setup code to their own horizontal scroll areas,
  wrapped instruction/billing tabs, long domains and small-screen notices, and
  bounded payment/Power-Up dialogs by the dynamic viewport. Asset versions
  bumped to styles 56 / app 91.
- Isolated customer preview checked Dashboard, Event Logs, Containers, Power-Ups,
  Setup Assistant, Account and Billing at 320/390/768px; desktop 1280px retains
  two-column creation and hides Menu. Native required-field validation, all
  creation inputs, location selection and submission/error recovery exercised
  through a read-only proxy (no real container provisioned). Four navigation
  regression tests and syntax gates pass. Deployed to VPS as `06b869f`
  (focused cherry-pick of `2798c8f`, preserving production hotfixes). VPS syntax
  gates and all four mobile navigation tests pass; panel reloaded, both PM2
  services online, origin login HTTP 200. Live 390px customer navigation and
  Containers view verified without page overflow; assets styles v56/app v91.

## 2026-10-07 — Durable Paddle delivery and core database reads

- VPS rollout completed on the preserved `fix/signup-memory-20261006` branch:
  durable billing cherry-pick `60edae4`, test harness correction, and PM2
  receiver-entry fix `f0f774b`. Both PM2 services are online; process list saved.
  Only the exact Paddle webhook Nginx location changed to loopback 3101; config
  passed `nginx -t` before reload. Tracking/container locations unchanged.
- Protected rollback backup: `/var/backups/tagioo-paddle-durable-ClGo0e`.
  Migration verified full record equality: 256,938,662 → 18,532,807 bytes.
  Measured core read + parse: 145 ms, previously 3,566 ms. Event history was
  compressed, not deleted; unpack is required before reverting to old code.
- Real Paddle sandbox transaction replay delivered HTTP 200 on its first
  attempt, finished in the durable inbox, and preserved the 17-payment count.
  Latest subscription replay also applied, retaining active Starter. Public
  signed receipt measured 43 ms; duplicate receipt 20 ms; unsigned request 401.
  VPS syntax, seven billing tests and 22 native tests pass. Customer billing
  page shows active Starter / USD 30 / 500K events after replay.
- Checkout waiting/refresh, restart recovery, stale-event ordering, renewal and
  cancellation are covered by native regression fixtures; no new live charge
  or real month-end renewal was performed. Paddle remains sandbox. Production
  approval and environment-specific live credentials still require the owner.

- Read-only diagnosis correlated provider empty HTTP 503 attempts with origin
  HTTP 499 disconnects. Core DB was 245 MB, with 244 MB of tenantEventHistory;
  a duplicate webhook took 3.95s before even doing a write.
- Added a separate loopback Paddle receiver with encrypted SQLite durable inbox,
  HMAC verification before persistence/HTTP 200, deduplication, crash leases and
  indefinite processing retries. Main panel remains sole billing state writer.
- Provider occurred_at watermarks prevent older events reverting paid state;
  stale payment receipts remain recorded without resurrecting canceled access.
- Checkout now waits for authenticated server activation, disables another
  payment and Free skip, and retains waiting state across refresh.
- Lossless lazy gzip event-history archive preserves all history inside the
  existing protected atomic JSON file while keeping auth/billing reads small.
  Legacy snapshots remain readable; rollback requires stopped-panel unpack tool.
- Local syntax, seven Paddle tests and 23 native tests pass, including ingress
  under a 5.5s panel stall, restart recovery, failed storage/retry, event ordering,
  UI waiting, archive preservation and legacy unpacking. VPS rollout pending.
- Live credentials/switch remain operator-controlled and excluded from this
  sandbox fix. No new dependencies or customer tracking changes.

## 2026-10-07 — Paddle sandbox deployment and real checkout

- Deployed only Paddle billing onto production's existing
  `fix/signup-memory-20261006` branch (release `f7668c7`), preserving signup
  fixes, manual payments and tracking. Protected env/database backup saved at
  `/var/backups/tagioo-paddle-sandbox-20261007-79XOMA`; rollback ref
  `codex/paddle-before-20261007` points to `6462511`. Do not blindly pull the
  feature branch into production or restore the whole database over new payments.
- Kept `PADDLE_ENV=sandbox`; all three active monthly USD prices verified as
  30/50/100. Confirmed webhook secret matches its destination and subscribed
  all seven billing events. Bangladesh accounts intentionally retain manual
  bKash/Nagad; card checkout appears for non-Bangladesh accounts.
- Added a visible sandbox warning (`c1ea804`). Real Paddle test-card purchase
  on isolated tenant `paddle-sandbox-test-20261007` completed: USD 32.66
  including test tax, exactly one confirmed Starter payment, active 500K limit.
  Paddle replay delivered HTTP 202 with `duplicate: true`, no extra payment.
- Actual browser Pro upgrade accepted, charged USD 21.77 prorated including
  tax, and webhook applied active Pro/2M events/3 containers. Hosted sandbox
  customer portal opened and displayed the original paid transaction.
- Fixed USD invoice labels (legacy BDT defaults preserved), asset version 90,
  native currency regression test (`1d78c29`, production cherry-pick `a713bb7`).
- Origin webhook rejects invalid, modified and stale HMAC requests with HTTP
  401. Seven Paddle tests, sixteen native smoke tests and syntax gates pass.
- Real sandbox downgrade returned to Starter; Paddle portal showed the next
  bill with prorated credit. Past-due simulation completed and retained paid
  access. Card replacement completed in Paddle Test Mode but exposed a bug:
  its zero-value transaction was recorded as a purchase. Fix `b47d861` is
  committed and pushed; deployed after unlock as production `bb9de41`.
  Signed replay using the real sandbox transaction returned HTTP 200 ignored;
  no additional invoice was created. The pre-fix zero invoice remains on the
  isolated test tenant only, preserved as test evidence.
- Initial provider deliveries showed empty HTTP 503 responses despite eventual
  activation; replay succeeded. Production still has slow JSON-store reads and
  this is not yet a clean live-payment launch sign-off. Remaining sandbox
  launch prerequisite: resolve initial webhook delivery latency/retries before
  live sign-off. Hosted sandbox portal successfully scheduled cancellation
  for Nov 7, 2026; local protected DB confirms the same scheduled change while
  keeping Starter active. Generated paid USD 32.66 PDF invoice opened correctly.
  Sandbox notification destination restored to `traffic_source=platform`
  (HTTP 200), excluding future simulation traffic. Production syntax and all
  seven Paddle tests passed; PM2 online after reload, origin login HTTP 200.
  No live payments or existing customer subscriptions changed.

## 2026-10-06 — Verification timeout and paid signup

- Verification now creates the account, saves visitor attribution and stages the
  selected paid plan under one database lock, with one read and one atomic write.
  Failed plan staging cannot leave a partially-created Free account on disk.
- Login preserves pending checkout; only the explicit checkout Skip action drops
  the unpaid selection. Paid limits still require confirmed payment.
- Added signup, storage-compatibility and owner-cache regression coverage;
  all 15 native tests, syntax and whitespace checks pass.
- Deployed isolated code commits through 49f9cb7 (VPS HEAD 6462511), keeping
  production on fix/signup-memory-20261006 rather than the feature branch.
- First full live HTTPS-origin test reached Pro checkout (HTTP 200), but verify
  still took 42.6 seconds and the subsequent login timed out. Follow-up releases
  old read-cache snapshots before fresh reads/serialization. Compact JSON keeps
  the same fields, encryption and atomic writes; old readers remain compatible.
  Pre-change backup: /var/backups/tagioo-history-before-compact-20261006.json.
- Owner usage reads now reuse stored summaries instead of synchronously scanning
  every tenant's raw events. Customer/background calculations are unchanged.
  Latest direct-origin Pro test: signup 1.54s, verify 10.39s, checkout 6.41s,
  login 3.07s. Checkout returns 200 and login preserves the pending paid plan.
  Valid-TLS HTTPS test through Nginx also reaches Pro checkout: signup 2.82s,
  verify 10.36s, checkout 5.83s (200), login 20.67s with checkout preserved;
  no proxy timeout. PM2 stayed online at PID 3926365 / restart count 38, but RSS
  reached 2420 MB. Residual load-dependent latency/memory needs further work;
  these smoke tests do not establish sustained capacity or eliminate all timeouts.
  Test accounts use reserved example.invalid addresses and real stored codes;
  real inbox delivery and public Cloudflare browser flow remain unverified.
  Paddle feature release remains excluded; this is not a card-payment test.

## 2026-10-06 — Signup 502 memory incident

- VPS console confirms POST /signup upstream reset at 13:12:25 UTC and
  repeated Node heap exhaustion at 2 GB during JSON parsing. history.json is
  272 MB, with four 253–266 MB backups; production remains at 07930fb.
- Removed full snapshot decryption/parsing from backup listing and scheduled
  backup-age checks. Listing now uses file metadata; source is shown as snapshot.
  Restore validation/encryption and backup contents are unchanged.
- Signup validation shares the existing read-only database cache/in-flight read.
- Syntax, encryption round-trip, and backup no-payload-read regression tests pass.
  Deployed code/test only via cherry-pick a414c15 on VPS branch
  fix/signup-memory-20261006 (Paddle release excluded). Direct-origin signup
  smoke test returns 302 /verify in 4.4s and verification page returns 200.
  Reserved example.invalid test emails create pending records only, no customer
  accounts or tracking containers. Follow-up 958dae7 releases expired cache
  snapshots before parsing replacements; deployed as 23ceeda. Automated public
  requests receive Cloudflare 403, so browser/email completion remains unverified.
  Final HTTPS-origin test through Nginx (valid TLS, local DNS override) returns
  302 /verify in 0.17s after the final cache fix. No verification-code submission
  was performed; real email delivery/account completion still needs browser retry.
  Production is on the isolated hotfix branch; do not blindly pull the feature
  branch there (it also includes the untested Paddle release).

## 2026-10-03 — Global Paddle billing preparation

- Completed the existing Paddle integration and corrected subscription item
  updates to use documented proration fields. Paid downgrades apply immediately
  with credit on the next bill; Free cancellation remains at period end.
- Checkout stays disabled until API key, client token, webhook secret, and all
  price mappings are present. Added API timeout and preserved zero-value payments.
- Local tests cover signed payloads, invoice binding, purchase activation,
  duplicate delivery, subscription renewal, cancellation replay, and plan updates.
- Owner confirmed Paddle sandbox is not configured. Real checkout, webhook
  delivery, portal, and subscription tests remain pending account setup. SSH to
  the production VPS remains unavailable; production billing was not enabled.

## 2026-10-02 — Shopify-only release

- Setup Assistant now remembers completion per container and reopens at Step 4.
  Existing configurations with platform, domain, and GA4 ID resume at Step 4;
  Back remains available and dashboard refreshes preserve in-progress editing.
  Template generation saves completion and the Web GTM ID; asset version bumped.

- Shopify disconnect follow-up: the sibling app now permits local cleanup when
  the panel rejects a revoked/stale integration token with HTTP 401. Other
  billing/network failures still abort for retry; remote signature checks remain
  enforced. Live credential diagnosis is pending VPS access (SSH denied).
- Follow-up loader fix: Shopify billing refresh now runs in the background,
  coalesces concurrent refreshes, and backs off failed attempts. Pixel deletion
  retries within an eight-second deadline and requires confirmed removal.
  Persistent Shopify fetch failures still need VPS connectivity diagnostics.

- Published the manual Shopify Custom Pixel generator, customer installation
  instructions, and Shopify-compatible Web GTM exports as a separate release.
- Paddle changes remain local and are excluded from this release. No production
  billing configuration, Nginx, or container lifecycle changes are included.
- Next: pull the release on the VPS, reload the panel, and test a Shopify order
  through Customer Events, Tagioo, GA4, and Meta before advertising.

## 2026-09-29 — Manual Shopify pixel and Paddle launch completion

- Added an app-free Shopify setup path while preserving the submitted Tagioo
  Shopify app. Setup Assistant now accepts a Web GTM container ID and generates
  supported Shopify Customer Events Custom Pixel code. The pixel loads GTM in
  Shopify's sandbox and maps storefront, cart, checkout, search, and Purchase
  events into Tagioo's existing GA4-style dataLayer contract. Shopify-specific
  Web GTM exports now use the custom `page_view` event, preserve Shopify's real
  page URL/title, and allow multiple ecommerce events per sandbox lifetime.
- Added a copy/install guide beside the existing app connection flow and removed
  the obsolete Checkout Additional Scripts Purchase instructions. The UI warns
  merchants to run either the manual pixel or app pixel, never both. `app.js`
  and `styles.css` asset versions were bumped.
- Normalized the submitted Shopify app pixel's GraphQL Order GID to the same
  numeric order ID used by the `orders/paid` backend recovery path, preserving
  browser/server Purchase deduplication.
- Completed Paddle lifecycle hardening: webhook signatures now reject stale
  deliveries and support rotated signatures; signed Paddle item price IDs are
  the plan authority; new purchases must match the tenant's pending invoice and
  plan; renewals can resolve by Paddle subscription/customer ID; duplicate
  cancellations cannot reset a Free cycle; provider status, scheduled changes,
  and next billing dates sync from subscription webhooks; USD subscriptions now
  store their USD monthly amount.
- Added authenticated Paddle customer-portal sessions so card customers can
  update payment methods and access Paddle invoices. Global customers who begin
  on Free now see USD pricing and enter Paddle when upgrading instead of falling
  into the Bangladesh manual-payment modal. Added focused native tests
  for signatures, price mapping, renewal dates, and checkout binding, plus
  `docs/paddle-launch.md` with dashboard configuration, sandbox acceptance, and
  production rollback steps.
- Verification passed: control-panel syntax, browser JS syntax, Paddle tests
  (4), existing data-protection/security tests (6), generated Custom Pixel parse
  smoke, and `git diff --check`. In the sibling Shopify app, Node 22 tests (5),
  lint, typecheck, production client/SSR build, and diff check passed.
- Production Paddle remains intentionally disabled: this checkout has no local
  `.env`, and production activation requires owner-confirmed Paddle products,
  price IDs, client token, scoped API key, webhook secret, and a full sandbox
  purchase/upgrade/downgrade/portal/cancel run before setting
  `PADDLE_ENV=production`.

## 2026-09-26 — Transactional email deliverability hardening

- Created and verified the dedicated Resend sending subdomain
  `mail.tagioo.com`. Cloudflare now serves its Resend DKIM record and both
  DNS-only return-path CNAMEs; public DNS resolution and Resend verification
  passed.
- Production now sends from `accounts@mail.tagioo.com` while replies continue
  to `support@tagioo.com`. PM2 was reloaded from the ecosystem file and saved;
  the app stayed online and both local and public HTTP checks returned 200.
  Rollback is limited to restoring `EMAIL_FROM=support@tagioo.com` (or removing
  the override to use the existing support fallback) and reloading PM2. The
  subdomain DNS records can remain without affecting the root-domain sender.
- Added a visible verification-page notice directing customers to check Spam
  or Junk and mark legitimate Tagioo messages as not spam/not junk, accurately
  describing this as improving future delivery rather than guaranteeing inbox
  placement.
- Decoupled the verified Resend sender (`notifications@tagioo.com`) from the
  customer support inbox and added an explicit Reply-To address for both Resend
  and the dormant Brevo fallback. Plain-text email alternatives now retain CTA
  destinations instead of dropping every link.
- Removed promotional and emoji-heavy wording from customer-facing subjects and
  softened the welcome message while keeping billing and account meaning intact.
- Rechecked public mail DNS: Resend DKIM and the aligned `send.tagioo.com`
  SPF/MX records exist. DMARC remains `p=none` with reports going to Brevo; do
  not tighten it until reports and all legitimate senders are audited.
- Made the PM2 ecosystem load `.env` on every process start, and documented the
  production verification checklist.
  Final inbox-placement diagnosis still requires a spammed Gmail **Show
  original** sample plus Resend bounce/complaint/suppression metrics; the young
  domain's reputation cannot be repaired solely in application code.

## 2026-09-26 — Clear owner container status

- Replaced the two unlabeled Docker state/health pills on owner container cards
  with one operational status: Healthy, Needs attention, Starting, Running, or
  Stopped. Stopped containers no longer display a stale pre-stop health result.
- Docker and per-customer unhealthy totals now count only running containers
  whose active health check is failing, so exited containers cannot create a
  false infrastructure alert.

## 2026-09-26 — Consistent owner plan grants

- Owner dashboard plan changes now update the complete billing lifecycle
  atomically. A paid plan becomes active/paid immediately with a 30-day renewal,
  clears stale Free/pending markers, resumes and resizes the container, and does
  not fabricate a customer payment record. Free starts a fresh 15K/30-day cycle.
- Paddle/Shopify subscriptions reject manual owner plan changes, lifetime access
  retains its no-renewal semantics, and pending plan claims are cancelled when an
  owner grant supersedes them.
- Existing rows created by the old partial update (`paid plan + Free status + no
  renewal`) self-repair on the next enforcement cycle, including container resume.

## 2026-09-26 — Unpaid renewal fallback and durable suspension

- Manual paid subscriptions now move directly to a fresh Free 15K/30-day cycle
  when their paid-through date passes without a confirmed renewal. Existing
  `overdue` and `expired` tenants self-heal to Free on the next enforcement tick.
- Free-cycle baselines prevent paid traffic from earlier on the transition day
  consuming the new Free allowance. Owner and customer usage totals subtract the
  same baseline.
- Intentional container stops set Docker restart policy to `no`; starts and
  payment reactivations restore `unless-stopped`. The host watchdog now skips
  intentionally stopped containers, so it cannot resurrect Free-capped tenants.
- Docker failures leave a durable retry marker: failed stops are not recorded as
  capped, and failed payment/free-cycle resumes are retried by later sweeps.

## 2026-09-26 — Owner-managed lifetime access

- Added an owner-only lifetime auto-renew control for internal and partner
  accounts. It grants ongoing paid-plan access without creating a payment,
  renewal reminders, overdue transitions, or expiry; disabling it restores the
  account's prior billing state. Pending plan claims are cancelled when lifetime
  access is granted, and lifetime accounts are excluded from subscription/MRR
  totals. Externally billed Paddle/Shopify and Free accounts stay under their
  existing billing rules. Extra-container payments remain available; cancelled
  plan claims cannot later be confirmed. Restoring an expired account also
  restores its stopped-container state. A later Paddle or Shopify activation
  becomes authoritative and clears the owner-granted lifetime override.
- Fixed the owner customer payload so an overdue subscription no longer rewrites
  a stored `paid` payment status to the misleading label `expired`. Subscription
  health and payment state are now shown as separate facts.
- Customer details now show the account creation date, time using Tagioo, and
  last login when available. Customer billing also recognizes lifetime access.

## 2026-09-25 — Clearer owner customer workspace

- Reworked the owner Customers view into a clearer directory-and-detail
  workspace with labeled search and status filters, an automatic first
  selection, result counts, grouped account/billing/usage information, and a
  compact request-usage meter.
- Customer summary cards now reuse the owner dashboard's canonical subscription
  and MRR metrics, avoiding conflicting totals. Plan saving stays disabled until
  the selection changes, reports loading/error state, and the irreversible
  customer deletion action is isolated behind a danger-zone disclosure with
  tenant-ID confirmation.
- Removed an unrelated Shopify audit fragment from the owner plan-change helper;
  it referenced an undefined order after persisting the new plan, causing the UI
  to report a false failure and skip its resize/notification follow-through.
- Fixed the ineffective responsive rule that applied grid columns to a flex
  container. The directory and detail now stack cleanly with no horizontal
  overflow at 320, 375, 414, and 768 px. Local owner-session UI checks covered
  automatic selection, filtering, empty/reset state, plan dirty state, and
  browser console errors.

## 2026-09-25 — Faster owner dashboard payload and cold start

- Removed the all-tenant retained-event maps and duplicate raw daily event rows
  from the owner dashboard response. They were used only for server-side usage
  calculations but could add thousands of purchase/event records per tenant/day
  to every owner request, delaying stringify, compression, transfer, and browser
  parsing before any dashboard card could render.
- Owner cold builds are now in-flight deduplicated, the startup cache warm runs
  before the slower per-tenant persistence sweep, and the boot-time payments
  badge reuses the shared read cache instead of decrypting the database again.

## 2026-09-25 — Faster login-to-dashboard transition

- Removed the customer-login lock waterfall that made the redirect wait for a
  full `history.json` telemetry rewrite and then another full read. The normal
  customer path now decides whether the rare unpaid-signup release is needed
  from the authentication snapshot, skips the no-op release read, sends the
  redirect immediately, and no longer rewrites the full database just to stamp
  nonessential `lastLoginAt` telemetry.
- The panel shell now becomes usable immediately after the cheap session probe;
  dashboard data continues loading in place instead of keeping the whole UI
  behind the splash until a cold dashboard build finishes.
- Bumped the immutable `app.js` asset version. Syntax checks and a local owner
  login/session/dashboard smoke test passed (302/200/200; warm dashboard 11 ms).

## 2026-09-25 — Protected-data controls prepared

- Fixed the production customer-list outage after the encryption rollout. The
  encrypted JSON was correct, but three reads decoded binary AES-GCM ciphertext
  as UTF-8 before authentication. Those reads now pass `Buffer` values directly
  to `parseProtectedJson`. The authenticated production dashboard reports 37
  tenants, 36 customer accounts, and 38 owner customer rows; all 14 containers
  remained running and the public endpoint returned HTTP 200. A verified
  pre-fix recovery set is stored locally under
  `~/Documents/tagioo-vps-recovery-20260925/`.
- Production rollout completed. The first in-memory migration exhausted Node's
  heap before replacing any file; the panel was restored immediately and the
  converter was replaced with a bounded-memory streaming AES-GCM migration that
  verifies the decrypted SHA-256 checksum before each atomic rename.
- Production now runs panel commit `6f3343e`. The active `history.json`, four
  panel snapshots, the rollback copy, and two historical JSON backups all use
  `TAGIOO-PROTECTED-V2`; current and historical files are mode 0600. The panel
  stayed online after its scheduled persistence cycle and returned HTTP 200.
- The production audit log is mode 0600 and contains a pseudonymous control
  verification record. The staff-password startup gate is active.
- The Shopify app now runs image `tagioo-shopify-app:release-bee157b` with a
  server-generated encryption key. Its isolated canary and production endpoint
  returned HTTP 200. The prior image remains stopped as
  `tagioo-shopify-app-before-bee157b`; its online SQLite backup is under
  `/var/backups/tagioo-shopify-20260925-bee157b/` and contains no queued orders.
- The adopted operating policy and incident-response exercise record are in
  the sibling app's `docs/SECURITY_OPERATIONS.md` on `main`.

- Added versioned AES-256-GCM protection for `history.json` and panel-created
  backups. Reads remain compatible with legacy plaintext during the controlled
  migration; writes become encrypted once `TAGIOO_DATA_ENCRYPTION_KEY` is set.
- Added an idempotent migration command that authenticates every encrypted
  replacement before atomically renaming it, plus tests for round trips,
  tampering, incorrect keys, and legacy reads.
- Added a root-only JSONL audit trail for Shopify order storage, privacy
  disclosure/redaction, and owner backup actions. Tenant and record identifiers
  are pseudonymized so the audit file does not become another customer-data
  store.
- Added an optional production staff-password gate requiring a 12-character
  owner password and blocking common or username-derived values.
- The local staging launcher now generates a separate encryption key, enables
  the staff-password gate, keeps its own encrypted data directory, and continues
  to exclude production credentials and integrations. HTTP and encryption smoke
  checks passed.
- The sibling Shopify app commit `bee157b` encrypts queued order and uninstall
  payloads with AES-256-GCM while retaining read compatibility for legacy queue
  rows. Unit tests, lint, typecheck, and production build pass.
- These controls are deployed. Production keys were created privately on the
  VPS, protected files were migrated atomically, and the panel and Shopify app
  passed authenticated data, endpoint, and container health checks.

## 2026-09-25 — Shopify launch release prepared

- Follow-up verification completed on the connected reviewer workspace. Shopify
  order `#1007` (`19060219740464`) was paid for USD 27.99; Tagioo Event Logs
  showed one unique Purchase and Purchase Inspector showed `1 TRACKED`, `1 ORDER`,
  and `RE-SENT ×2`. Browser and backend copies shared the same order/event ID,
  proving live deduplication.
- Exercised Shopify Managed Pricing on the development store: Free → Starter →
  Free. Shopify explicitly marked the development-store approval as non-billed,
  and the embedded app now reports the Free plan without a refresh warning.
- Partner API responses sometimes exceeded the app's former 10-second timeout.
  Shopify app commit `eebc072` raises only that request timeout to 30 seconds;
  tests, lint, typecheck, build, CLI validation, isolated canary, and production
  HTTP checks passed. Production runs `tagioo-shopify-app:release-eebc072`; the
  stopped rollback container is `tagioo-shopify-app-before-eebc072`, the stopped
  canary is `tagioo-shopify-app-canary-eebc072`, and the SQLite backup is under
  `/var/backups/tagioo-shopify-20260925-eebc072/`.
- The current Partner Dashboard has every preliminary step complete. A fresh
  fetch of Shopify's canonical review requirements found
  no clear local-code violation; configuration, unit tests, lint, typecheck, and
  production build pass. Live decline/reinstall behavior remains a reviewer-time
  check rather than local proof.
- Follow-up: the AI self-review is now marked complete and Shopify shows **Ready
  to submit**. The temporary public diagnostic file was deleted from the active
  Shopify container and `https://connect.tagioo.com/diag-925b7.json` returns 404.
  Final submission was not sent because the review page still says the app does
  not need protected customer data while the protected-data request remains an
  unapproved draft and the production integration processes customer fields.
- Protected-customer-data access remains a **New Draft** and is the launch
  blocker. Name, email, phone, address, and general protected data are selected
  for app functionality, analytics, and advertising, but the saved questionnaire
  truthfully answers No for encryption at rest, encrypted backups, test/production
  separation, DLP, strong staff password requirements, personal-data access
  logging, and an adopted incident-response policy. The App Store review page
  therefore still says the app does not need protected data until that draft can
  be submitted and approved.

- Re-ran the current Shopify App Store AI self-review requirements against the
  sibling app. No clear local-code violation was found; managed-billing decline
  and reinstall behavior still require live development-store verification.
- Committed and pushed Shopify app commit `346ac0c` to `main`. It preserves the
  deployed Shopify-owned login flow and limits queued paid-order payloads to the
  fields used by purchase delivery and customer redaction.
- Shopify unit tests, lint, typecheck, production build, and CLI configuration
  validation pass under Node 22.
- Deployed the Shopify app release `346ac0c` as image
  `tagioo-shopify-app:release-346ac0c` after an isolated canary against an
  online SQLite backup. The previous app container is retained, stopped, as
  `tagioo-shopify-app-before-346ac0c`; the backup is under
  `/var/backups/tagioo-shopify-20260925-042930` and passed `PRAGMA quick_check`.
- Enabled Shopify managed-billing reconciliation in the app container with a
  root-owned runtime environment. The public app, login route, Tagioo site, and
  Partner API query all returned successfully after rollout. No Nginx, sGTM,
  event-ingest worker, or live tracking container was changed.
- The development store is currently disconnected from Tagioo, so Free → paid
  → cancellation and reinstall still need a fresh reviewer-workspace connection
  before those live test flows can be completed.
- Protected-customer-data access is still the main submission blocker. Level 2
  access remains necessary for name/email/phone/address ad matching, and the
  unverified security controls in `docs/SECURITY_OPERATIONS_DRAFT.md` must not be
  represented to Shopify as implemented.

## 2026-09-17 — Shopify launch security and billing audit

- Rechecked the live Partner Dashboard. The listing, emergency contact,
  automated checks, and embedded-app checks are complete. The submission is
  still Draft, with AI self-review open. Its green “doesn't need access to
  protected customer data” row conflicts with the paid-order/customer fields
  processed by the app. Protected-data access remains a draft and not approved;
  the saved questionnaire answers No for encryption at rest/backups, separate
  test data, DLP, staff password rules, access logs, and incident response.
- Verified that the existing Partner API client has Manage apps permission and
  an access token. With the owner's explicit approval, copied that token to a
  root-owned 0600 file at `/etc/tagioo-shopify-app/partner-api.env` on the
  production VPS. A read-only Partner API query from that VPS returned HTTP
  200 with no GraphQL errors. The running Shopify container still has no
  Partner API environment variables and billing remains disabled. A later
  read-only SQLite check found no current store connections; the development
  store's embedded app also displays its disconnected state.
- The VPS guest root filesystem is ext4 without guest-side disk encryption;
  the Shopify SQLite file and local backup have root-only 0600 permissions.
  Hostinger VPS backup encryption has not been established. `auditd` is
  inactive. These observations do not justify changing questionnaire answers.
- Locally narrowed the Shopify app's queued paid-order payload to fields used
  by its existing delivery and redaction flows, and added a focused test.
  Lint, typecheck, two unit tests, and production build pass. This code has not
  been deployed; live tracking remains unchanged.
- Added `docs/SECURITY_OPERATIONS_DRAFT.md` in the Shopify app as a proposed
  control inventory and incident procedure. It is not an adopted policy or
  proof that the controls run.
- Added an on-demand, localhost-only panel staging launcher with separate
  SQLite data and credentials. Verified HTTP 200 on its home route and 401 for
  an unauthenticated session, then stopped it. This does not establish a
  separate production-like Shopify staging environment or justify a Yes answer
  to the questionnaire's test/production separation item.

## 2026-09-17 — Shopify login route production rollout

- Removed the standalone shop-domain login form from the sibling Shopify app.
  Merchants are directed to install or open the app from Shopify Admin. Local
  lint, typecheck, tests, build, and Shopify CLI config validation passed with
  Node 22.
- Built and deployed only the Shopify app image
  `tagioo-shopify-app:login-fix-20260917`. The original `ddec00b` container is
  retained, stopped, as `tagioo-shopify-app-before-loginfix-20260917`; the
  previous route and a SQLite online backup are under `/var/backups/`.
- The first replacement was bound to the wrong host port, temporarily returning
  502 from `connect.tagioo.com`. Recreated it on the original localhost port
  3200; the app and `tagioo.com` both returned HTTP 200 afterward. The live
  `/auth/login` page no longer contains the manual shop-domain field. No
  sGTM container, tracking route, or Nginx configuration was changed.
- The running Shopify container still lacks production managed-billing Partner
  API variables. Billing was not enabled. Protected-customer-data approval and
  production billing flows remain launch blockers.

## 2026-09-14 — Preserve customer login during container launch

- Fixed a lost-update race between verified customer signup/account creation and
  automatic container provisioning. Both operations read and rewrite the JSON
  database; a slow Docker/Nginx/SSL launch could finish with an older snapshot
  and remove the newly created `customerAccounts` row while leaving its signed
  customer session and tenant/container active.
- Customer-account creation and customer container creation now share the
  existing database mutation lock. A concurrent signup waits for provisioning
  (or vice versa), then reads the latest state before writing.
- The affected `shopify-app-reviewer` tenant/container remains live, but its
  missing login row must be restored once through the owner dashboard using the
  same tenant ID and reviewer email.
- Removed a broken startup migration call that materialized the entire 1.8 GB
  event store before failing on an initialization-order error. This caused the
  panel process to approach or exceed Node's heap limit after every restart.
  The migration had never completed, so removing the automatic call preserves
  existing analytics behavior while keeping login and dashboard service stable.

## 2026-09-13 — Shopify public-review verification

- The running Shopify Docker image is `ddec00b`. The embedded development-store
  app is connected, and Shopify's emergency contact and automated App Store
  checks are complete.
- Placed a simulated Test Payment Gateway order `#1003` in `tagioo-test-store`.
  Shopify marked it paid. The app recorded the backend order, and Tagioo's event
  store received the browser and backend Purchase requests for order
  `19038871355696`; both use the same transaction ID. After reloading Event
  Logs, the unique Purchase count increased from 3 to 4. Earlier Shopify
  `orders/paid` retries on September 12 timed out; the later deliveries worked.
- Production Shopify billing is still disabled in the running container. Its
  `SHOPIFY_PARTNER_ORG_ID`, `SHOPIFY_PARTNER_APP_ID`, and
  `SHOPIFY_PARTNER_API_ACCESS_TOKEN` are absent there (values were not read).
  Creating a Partner API client in Shopify does not configure the VPS.
- The live App Store review page is Draft: English listing shows Create,
  protected-customer-data details show 0/16 questions completed, and capability
  selection/self-review remain open. The app settings page still offers Upload
  icon. The Partner payout settings have no payout method. Do not infer these
  states from the prepared listing copy or icon files in the sibling repo.
- The sibling app stores queued order payloads and tokens in SQLite; panel
  backups include plain JSON. Encryption at rest/backups, access auditing,
  production/test separation, DLP, and incident response need operational
  evidence or implementation before answering Shopify's questionnaire Yes.

## 2026-09-13 — Shopify App Pricing integration

- Prepared the public legal pages for a global Shopify launch: billing language now distinguishes Shopify App Pricing, Paddle, and local payments; the privacy policy now describes Shopify order/customer fields, compliance webhooks, selected analytics destinations, subprocessors, retention, and international processing. These are operational drafts and still require legal review before public submission.
- Deployed isolated Tagioo commit `35846f2` and Shopify app image `b4b31cf`
  on the VPS. Before rollout, saved `history.json` and online SQLite backups
  of Tagioo events and Shopify app data in
  `/var/backups/tagioo-release-a7AbCD`; both copied databases passed
  `PRAGMA quick_check`. The two additive Shopify Prisma migrations applied
  successfully. The previous Shopify container/image is retained, stopped,
  as `tagioo-shopify-app-prev` for rollback. After startup, both public HTTPS
  sites returned 200; the unauthenticated privacy endpoint returned 401.
  Shopify billing remains disabled or unset in the production env.
- Published the four Shopify App Pricing plans with the handles expected by
  the integration: Free (`free`), Starter (`starter`, $30/month), Pro (`pro`,
  $50/month), and Enterprise (`enterprise`, $100/month). Development stores
  can test the paid plans without being charged.
- Added the signed Shopify subscription entitlement endpoint. Shopify-managed
  plans now map to Tagioo's public Free/Starter/Pro/Enterprise limits,
  preserve the 15,000-event rolling Free allowance, resume/resize a capped
  container only after a paid plan is confirmed, and return to Free after the
  last Shopify subscription is removed.
- Shopify-managed customers now change plans in Shopify Admin instead of the
  manual bKash/Nagad flow. Shopify remains the authority for renewals and
  cancellation, so those tenants are excluded from Tagioo's manual renewal
  sweep. Multiple connected Shopify stores retain the highest active plan.
- The sibling `tagioo-shopify-app` now queries Shopify's Partner API with a
  five-minute cache, stores subscription state in SQLite, periodically
  reconciles cancellation, and sends HMAC-signed entitlement updates to Tagioo.
  Disconnect/uninstall/shop-redaction revoke the linked entitlement.
- Billing is deliberately off by default (`SHOPIFY_BILLING_ENABLED=false`).
  Before enabling it, configure matching managed-pricing handles in Shopify,
  create a Partner API client with Manage apps permission, add its credentials
  only to the VPS environment, deploy both services, and test Free → paid →
  cancellation on the development store.
- Local checks passed: Tagioo syntax/browser checks plus 12 focused tests;
  Shopify Prisma migrations, lint, typecheck, production build, and CLI config
  validation.

## 2026-09-11 — Shopify app launch preparation

- Verified the embedded Shopify app in `tagioo-test-store`, including install,
  requested scopes, merchant connection UI, lint, typecheck, production build,
  and Shopify CLI configuration validation.
- Added a signed Shopify privacy endpoint. Customer data requests email the
  matching Tagioo merchant, customer redaction removes only matching Shopify
  orders, and shop redaction removes only that store/container's Shopify data
  and connection metadata. Focused isolation tests cover the deletion rules.
- Selected `connect.tagioo.com` as the production app host so the submitted app
  URL does not use Shopify's trademark. The live `shopify.tagioo.com` tracking
  hostname remains unchanged.
- Next: deploy the control-panel endpoint and Shopify Docker app, provision the
  production Shopify secret and persistent SQLite volume, add Nginx/TLS, deploy
  the Shopify app configuration, and run install/order/privacy smoke tests.

## 2026-09-09 — One-import TikTok setup

- Generated `server.json` now includes a Tagioo TikTok Events API custom
  template and a preconfigured all-events server tag. Customers no longer need
  to install or configure a Server GTM Community Gallery template manually.
- The included tag maps GA4 event names to TikTok standard events, sends shared
  browser/server event IDs for deduplication, and carries ecommerce, matching,
  click-ID, browser, and IP data already available to Server GTM.
- TikTok remains opt-in. Existing generated containers and customers who do not
  select TikTok are unchanged; customers selecting it only import `web.json`
  and `server.json` with Merge, preview, then publish.

## 2026-09-08 — Template generation preserves container IDs

- Fixed customer template generation rejecting every generated container ID as
  missing. Container request IDs contain underscores, but route parsing treated
  them as slugs and rewrote those underscores before the ownership lookup.
- Container IDs are now validated as opaque keys without mutation across the
  template, dashboard, webhook, Laravel, verification, and customer settings
  boundaries. Added a focused regression test for generated IDs.
- This changes control-panel identifier parsing only; GTM template contents and
  live tracking paths are unchanged.

## 2026-08-27 — Immediate visibility for newly created containers

- Structural container creation now clears the affected customer's dashboard
  cache and forces the owner container catalog to rebuild once. A successful
  second-container request therefore appears immediately instead of serving the
  previous one-container snapshot during stale-while-revalidate.
- Creating an additional container no longer overwrites the tenant row's legacy
  primary-container fields. Existing production container metadata and tracking
  credentials remain the primary account defaults; secondary container state
  stays in its own setup request and scoped tracking configuration.
- This change affects control-panel catalog/cache behavior only. It does not
  change live event ingest, Nginx, sGTM forwarding, or GTM template behavior.

## 2026-08-25 — Isolated containers inside one customer account

- Added an active-container selector for accounts with multiple containers.
  Dashboard events, purchase inspection, retained analytics, Setup Assistant,
  Power-Ups, offline conversions, and tracking verification now follow the
  selected container instead of mixing every store in the account.
- Preserved the original production container's existing account-level tracking
  configuration and webhook behavior. Additional containers now receive their
  own GA4 measurement ID, tracking domain, Meta credentials, Shopify connection
  code/integration token, Laravel Bridge state, and independent order IDs.
- WooCommerce webhook URLs now include their container. Newly downloaded cPanel
  Bridge packages include a container identifier when needed; already-installed
  production bridges and webhook URLs continue using their original paths.
- SQLite event history can now be read by a specific container access-log source
  while retaining shared-log compatibility. The container list also shows each
  store's own daily and billing-period request counts; subscription request
  totals remain account-wide across all owned containers.
- Added focused regression coverage for existing-production preservation,
  separate Shopify credentials, cross-account container rejection, retained
  secondary configuration, and isolated per-container event history.

## 2026-08-25 — Reliable WooCommerce browser Purchase + Meta initialization

- Fixed generated Meta browser ecommerce tags silently dropping early checkout
  or Purchase events when GTM processed them before its Pixel Base tag. Every
  generated Meta tag now safely bootstraps/initializes the shared pixel and
  marks its event as sent only after `fbq('track', ...)` accepts it.
- Bumped the WooCommerce plugin to 2.4.4. Browser Purchase no longer writes a
  permanent order-meta sent flag before the shopper's JavaScript executes;
  same-tab reloads are deduplicated with session storage after the dataLayer
  push, while Browser and Server keep the same raw WooCommerce order event ID.
- Added an order-received footer fallback for custom/block confirmation pages
  that omit the classic `woocommerce_thankyou` hook. The fallback requires the
  order's matching secret order key, and a per-request guard prevents the
  classic hook and fallback from emitting the event twice.
- Customers must update plugin 2.4.4 and regenerate/reimport/publish Web GTM.
  Existing Server GTM templates do not need replacement for this change. To
  see Browser and Server copies together in Meta Test Events, open the site
  through the Test Events URL flow and configure its test code in Server GTM.

## 2026-08-25 — Immediate WooCommerce AJAX AddToCart

- Fixed Tagioo WooCommerce `add_to_cart` waiting until the next page load when
  the cart action used WooCommerce AJAX. The PHP hook ran in the AJAX request,
  but the queued dataLayer push previously depended on a later `wp_footer`.
- Plugin 2.4.3 now listens for both classic WooCommerce `added_to_cart` and Woo
  Blocks `wc-blocks_added_to_cart`, then uses a nonce-protected same-origin
  callback to retrieve and clear the current shopper's server-built event.
- Normal redirect/form carts retain the existing next-page footer delivery as a
  fallback. Immediate and fallback delivery use the original event ID, with a
  browser-side guard against duplicate pushes.
- Newly generated WooCommerce Web GTM tags now use once-per-event firing rather
  than once-per-page-load, so multiple legitimate AJAX cart actions on the same
  product/listing page are not suppressed. Customers must update plugin 2.4.3
  and regenerate/reimport Web GTM for the complete fix.

## 2026-08-25 — Setup Assistant download step cleanup

- Removed the large Meta CAPI and TikTok field-mapping reference cards from the
  final Setup Assistant step. They were documentation-only and did not control
  template generation.
- Moved the Generate Templates action into the Download Templates card. The
  wizard footer now keeps only Back on the final step, and the card exposes a
  clear generating, ready-to-download, and regenerate flow.
- The Web and Server GTM generator payloads were not changed by this UI cleanup.

## 2026-08-24 — WooCommerce Meta event correctness

- Fixed generated Web GTM PageView IDs inheriting the latest ecommerce
  `event_id`. GTM lifecycle events now receive one stable per-URL PageView ID;
  ViewContent, AddToCart, InitiateCheckout, and Purchase retain their own IDs.
- WooCommerce templates now mark browser GA4 events and block only the
  browser-origin server CAPI Purchase. GA4 still receives the browser Purchase,
  the browser Meta Pixel still fires, and the plugin's authoritative scheduled
  recovery supplies the single matching CAPI Purchase.
- Bumped the WooCommerce plugin to 2.4.2. Its scheduled Purchase worker now uses
  an atomic, stale-safe lock so overlapping payment/status hooks cannot run two
  backend sends, and order events use the order's currency rather than the
  store's current display currency.
- Product pages intentionally emit both PageView and ViewContent; those describe
  different facts and should not be collapsed. Customers must update the plugin
  and reimport/publish both newly generated GTM JSON files for the fixes to take
  effect.

## 2026-08-24 — Shopify app integration foundation

- Created the standalone `tagioo-shopify-app` React Router project in a sibling
  Git repository. It is linked to the Shopify Partner app **Tagioo Tracking**;
  it does not add Shopify framework dependencies to this control panel.
- Added a Shopify Web Pixel extension for page, product, cart, checkout, and
  browser Purchase events. It sends GA4-compatible requests directly to the
  customer's existing first-party Tagioo sGTM domain.
- Added Shopify `orders/paid` backend recovery. Shopify authenticates the first
  webhook hop; the app then HMAC-signs the exact payload and timestamp with a
  unique tenant integration token before `/api/orders/shopify` accepts it.
- Added a 30-minute, one-time connection-code flow. Codes are stored hashed,
  consumed on redemption, and exchanged for a per-store 256-bit integration
  token. No global customer secret is exposed or reused across stores.
- Setup Assistant now shows the Shopify connection-code card after templates
  are generated. Shopify app-pixel users import `server.json` only and must not
  simultaneously publish the generated Web GTM browser tags, which would create
  duplicate browser events.
- Existing WooCommerce, Laravel, generic webhooks, GTM template generation,
  sGTM forwarding, and production tenant tracking behavior were not changed.
- Local checks passed: control-panel Node syntax, browser JS syntax, Shopify
  ESLint, React Router type generation, TypeScript, production build, and
  Shopify app configuration validation. A development-store install and paid
  order through a throwaway Tagioo tenant are still required before release.

## 2026-08-23 — Self-service cPanel Laravel Bridge

- Added `packages/tagioo-cpanel-bridge`, a self-contained PHP 8.1+ relay for
  shared cPanel hosting. It needs no Terminal, Composer, migration, Laravel code
  edit, or checkout hook: File Manager installs the ZIP and cPanel Cron runs it.
- The bridge boots the store's existing Laravel app and performs SELECT-only
  reads. It reports schema metadata (not order rows) to a new signed heartbeat
  endpoint, automatically detects common order/item layouts, and returns safe
  table/column dropdowns when the customer must map a custom layout.
- First run checkpoints and skips historical orders. `updated_at` is preferred
  so pending/COD orders can be seen after becoming paid. A non-overlap lock,
  atomic local outbox/checkpoint, exponential retry, HMAC request signing, and
  tenant+order idempotency cover Cron overlap, outages, and retry duplicates.
- Laravel now has its own tenant signing secret, separate from WooCommerce.
  Installing or rotating Laravel cannot invalidate a live Woo webhook. The
  Laravel secret was explicitly stripped from normal customer dashboard JSON
  after an isolated regression check caught the raw tenant field.
- Added a complete customer wizard: enter the store URL, download a private ZIP,
  install it with cPanel File Manager + Cron Jobs, check detection, optionally
  map detected fields, activate, run one test order, verify, or pause. No
  Tagioo-team installation step, hosting password, Terminal, VPS, Composer, or
  Laravel code edit is required.
- Activation is fail-closed until the signed bridge reports a ready schema.
  Pausing in Tagioo rejects bridge purchases immediately, unchanged heartbeats
  are write-throttled, mapping is locked while live, and the first active run
  skips historical orders.
- The whole download/UI remains gated by `CPANEL_BRIDGE_ENABLED=false` plus the
  explicit `CPANEL_BRIDGE_TENANTS` allowlist; existing production tracking,
  other platforms, GTM templates, Nginx, and container lifecycle are untouched
  until an operator enables one pilot tenant.
- Added `docs/cpanel-bridge-rollout.md` with the required throwaway-tenant,
  first-run, paid-order, dedup, retry, and COD-transition test sequence plus
  emergency-stop paths. Do not enable this in production until that sequence is
  completed against PHP/Laravel on a staging cPanel account.
- Local isolated checks passed against a throwaway data directory: Node syntax,
  ZIP integrity/config generation, signed incomplete → mapped → ready heartbeat,
  heartbeat write throttling, activation, valid/invalid HMAC, duplicate-order
  idempotency, test-order state, verification diagnostics, pause, paused-order
  rejection, and dashboard secret redaction. PHP is not installed on this Mac,
  so `php -l`, real Laravel boot/schema detection, cPanel Cron, and one staging
  order through GTM destinations remain mandatory pilot gates.
- Customer deployment order: import the generated `web.json` into Web GTM and
  `server.json` into Server GTM with Merge, keep both in Preview, install and
  activate the cPanel Bridge, complete one paid test order, verify all selected
  destinations, and only then publish both containers.
- Pilot fix: customer-safe Laravel state now includes the sanitized saved
  table/status mapping, and Advanced mapping restores those values after save,
  polling, or page reload. This lets COD stores persist custom Purchase statuses
  such as `pending` instead of the form reverting to its default list.
- Pilot acceptance-state fix: Laravel purchases and bridge heartbeats now share
  the database write lock. The live pilot proved orders reached
  `/api/orders/laravel` (`Purchase accepted`) while a concurrent heartbeat could
  overwrite the tenant's `lastOrder` verification marker. Verification also
  repairs earlier pilot state from the newest tenant-scoped accepted cPanel
  order, so customers are no longer asked to repeat a successfully received
  test solely because the marker was lost.
- Laravel coexistence/dedup hardening: the generated browser fallback now waits
  for and respects ecommerce events already emitted by a custom storefront,
  rather than adding a second `view_item`, `add_to_cart`, `begin_checkout`, or
  `purchase`. Generated Meta tags also suppress a repeated send for the same
  pixel/event/event-ID, and custom ecommerce pushes without their own ID use
  GTM's Unique Event ID so each real action remains distinct while its browser
  and server copies share one key. PageView retains one per-URL key because its
  Pixel Base and GA4 tags run during different GTM lifecycle events.
- The cPanel Bridge now prefers public invoice/order-number columns including
  `invoice_number`, `invoice_id`, and `order_code` before an internal database
  `id`. Existing installed bridges must either map the public invoice field in
  Advanced mapping or be replaced with a newly downloaded bridge for that
  detection improvement. This is required for browser/backend Purchase
  deduplication when a store exposes a customer invoice such as `69188` but its
  database row key is a different value such as `1282`.
- Setup Assistant destination selection now behaves as explicit opt-in. GA4 and
  Meta remain the visible initial defaults; Google Ads and TikTok are unchecked
  until the customer selects them. The backend no longer interprets a missing or
  empty destination array as all four platforms, and rejects generation when no
  destination is selected. Consequently, newly generated web/server JSON files
  contain destination tags only for the checked platforms.
- Laravel mapping is now reviewable whenever the bridge is connected but
  paused, including after a store previously reached Live. The Order ID dropdown
  preselects a recognized public order/invoice column ahead of an internal `id`,
  while still requiring the customer to save and reactivate before the bridge
  changes behavior. This makes the dedup correction discoverable without
  silently changing a live store or resending orders under a new identifier.
- Expanded the public `/docs` Laravel section and
  `docs/laravel-customer-setup.md` into a complete **Laravel Setup** guide. It
  now covers destination-aware GTM imports, cPanel ZIP/Cron installation,
  automatic detection, public invoice-ID mapping, COD statuses, activation,
  Tagioo/Meta test-order verification, browser/server deduplication, conflicting
  `fbq()`/`ttq()` senders, safe removal, security, and observed bridge errors.
- Reordered that guide to match the completed cPanel pilot: create the Bridge,
  upload/extract outside `public_html`, run a diagnostic Cron, check connection,
  complete Advanced mapping, activate, and only then generate/import the GTM
  files and test. Added eight lazy-loaded pilot screenshots with explanatory
  captions; excluded the exposed-secret config screenshot, customer order/phone
  data, and screenshots that showed the obsolete internal Order ID mapping.

## 2026-08-22 — Laravel Bridge foundation

- Added an in-repo `tagioo/laravel` Composer package foundation for Laravel
  10–12. `Tagioo::purchase($order)` writes to an isolated `tagioo_events`
  outbox, deduplicates by order ID, dispatches only after the HTTP response, and
  catches tracking failures so checkout cannot fail because of Tagioo.
- Pending events use Laravel queue retries with backoff and a scheduled
  `tagioo:flush` recovery command. `tagioo:doctor` checks configuration and the
  migration. The package is source-ready but must still be published to a
  dedicated Git repository/Packagist before customers can run the public
  `composer require tagioo/laravel` command.
- Added `POST /api/orders/laravel`, authenticated with a five-minute per-tenant
  HMAC timestamp/signature. Accepted purchases reuse the existing order
  deduplication and sGTM/Meta recovery path rather than adding another live
  tracking pipeline. Backend recovery now carries Laravel item rows plus the
  buyer's IP, user agent, `_fbp`, and `_fbc` when available; GA4 receives item
  parameters and Meta receives contents/content IDs for catalog matching.
- The customer Setup Assistant can prepare Bridge endpoint/tenant/secret values
  and download the package source. Laravel selector fields are now under an
  Advanced browser-fallback disclosure; Web GTM remains responsible for browser
  funnel activity while the Bridge is the authoritative Purchase source.
- Normalized leading `#` from browser-detected order IDs so `#OP-000023` and
  backend `OP-000023` deduplicate as the same purchase.
- Remaining before public release: publish the Composer package, pilot it on a
  staging copy of Masterpiece Gallery, map that store's order-completed hook,
  and verify outage/retry plus browser/server deduplication with a test order.
- Customer UX was simplified after review: ordinary Laravel customers now see
  only **Quick browser setup** and **Complete managed setup**. Composer commands,
  secrets, migrations, queues and CSS selectors are no longer exposed in the
  Setup Assistant. A managed request stores a tenant-scoped status and emails
  support; credentials are explicitly not collected in the form.
- Quick setup now detects common custom-Laravel product forms/cards contextually
  (product ID inputs, common price/name/quantity classes and Bengali cart or
  checkout labels), including Masterpiece Gallery's observed markup. It remains
  a browser funnel fallback; managed Bridge installation is required for the
  authoritative backend Purchase.
- Added a customer-facing Laravel guide at
  `docs/laravel-customer-setup.md` and a public **Laravel Stores** section on
  `/docs`. Both match the simplified managed flow and explicitly exclude code,
  Composer, selectors, secrets and credential submission from customer steps.

## 2026-08-21 — Laravel / custom ecommerce no-code GTM beta

- Setup Assistant now offers **Laravel / Custom Ecommerce** and collects optional
  product, checkout, success-page, add-to-cart, order-ID, and order-total rules.
- Laravel `web.json` exports include a conservative `Tagioo - Laravel Auto Tracker`
  Custom HTML tag. It reads Product/Order JSON-LD, uses optional URL/selector
  overrides, watches cart/checkout clicks, retains cart context in session storage,
  and pushes standard `view_item`, `add_to_cart`, `begin_checkout`, and `purchase`
  events into the existing GA4/Meta/TikTok pipeline.
- Purchase requires a real order ID and positive total, uses the order ID for both
  `event_id` and `transaction_id`, and is suppressed on confirmation-page reloads.
  This is browser detection, **not backend purchase recovery**; customers must run a
  test order before publishing. COD/payment-redirect recovery still needs a future
  per-tenant generic webhook or payment connector.
- Laravel web tags use GTM's once-per-event firing behavior so Livewire/Inertia and
  repeated cart actions are not collapsed into one hit per page. Other platforms
  retain their existing once-per-load behavior.
- Verification: `npm run check`, `node --check public/app.js`, generated tracker
  parse test, funnel smoke (`view_item → add_to_cart → begin_checkout`), and purchase
  smoke (selector extraction + reload dedup) all pass.

## 2026-08-12 — Meta ads underdelivery: funnel signal + signup survival
Ads weren't spending. Events Manager showed the cause: the ad set optimized
**CompleteRegistration, which had 2 lifetime events** — below the threshold where Meta can
build an estimated action rate at all, so it never bid. `Lead` had 430 events but was
**greyed out and unselectable** in the ad-set picker, badged "Conversions API", because it
was sent server-side only with no browser counterpart. Two more numbers from the same
screen: `PageView` 275 < `Lead` 430 (inverted — Lead fires on any `GET /signup`, so bots
and crawlers inflate it), and Lead 430 → CompleteRegistration 2 = a **0.47% signup
completion rate**. Landed:

- **Browser Lead counterpart.** `signupPage()` takes a third `{ leadEventId }` arg and
  seeds `dataLayer` with `{event:'tagioo_lead', tagioo_event_id}` *before* the GTM snippet.
  The id is the one the server already sends to CAPI, so a GTM Meta Pixel tag firing on
  `tagioo_lead` with that `eventID` dedupes to one Lead and flips the event's integration
  from "Conversions API" to "Multiple" — making it selectable as a conversion event.
  `leadEventId` is declared outside the `tg_lead_sent` guard and stays `""` on reloads, so
  the browser copy fires on exactly the requests the server copy does. **Still needs the
  GTM-side tag + `tagioo_event_id` dataLayer variable created in `GTM-MCR3FD4W`** — the
  server half alone does nothing.
- **GTM on `verifyPage` + `checkoutPage`.** Both rendered without the container, so the two
  highest-intent pages were invisible and their visitors unretargetable. Extracted
  `gtmHead(seed)` / `gtmNoscript()` helpers; `loginPage`/`signupPage` now use them too, so
  exactly one copy of the snippet remains in `server.js`.
- **`tg_vid` validated as 32-hex.** It's client-supplied and now reaches an inline
  `<script>` as well as Meta's hashed `external_id` and the GA4 client seed. Anything not
  matching the shape this server issues is discarded and a fresh id minted. `gtmHead` also
  escapes `<` in its seed as a second layer.
- **`pendingSignups` persisted to SQLite** (`pending_signups` table in `db.js`, accessed via
  a `pendingSignupStore` facade that falls back to the old in-memory Map if the native
  module didn't load). It was a process Map with a 15-minute TTL, so every deploy, `pm2
  restart` or watchdog bounce stranded in-flight signups on "Your verification session
  expired" — the prime suspect for the 430 → 2 collapse. TTL raised to 60 minutes
  (`SIGNUP_VERIFY_TTL_MS`), cookie `Max-Age` and the verification email copy both derive
  from it. Attempt counts are written back, so the 6-try brute-force ceiling survives a
  restart instead of resetting.
- **Password no longer held in plaintext while a code is pending.** The pending record is
  now on disk (and swept into `data/backups`), so `POST /signup` strips
  `password`/`confirmPassword` and stores `hashPassword(password)` instead.
  `validateCustomerAccountInput` accepts a `passwordHash` that matches the scrypt format
  and skips the length/match rules when one is supplied; `addCustomerAccount` prefers it
  over re-hashing. Owner-created accounts still take a plaintext password unchanged.

Verified end to end against a scratch copy of `data/`: signup → **server killed and
restarted** → the pre-restart code still verified → account created with a scrypt hash →
login with the original password succeeded. Also confirmed no duplicate browser Lead on
reload, no plaintext password anywhere in `events.db`, and expired/unknown tokens still
rejected with 400. Full plan and the Ads Manager playbook:
`~/.claude/plans/i-m-currently-running-ads-concurrent-chipmunk.md`.

- **Mid-funnel events added.** The funnel was `CompleteRegistration → …hours/days… → Purchase`,
  with Purchase only firing on manual owner confirmation — too sparse and too delayed for
  Meta to optimize on. `trackTagiooCheckoutStep()` now fires **InitiateCheckout** when a paid
  plan is staged (both the paid-signup path and a billing-UI upgrade; skipped for scheduled
  downgrades, which carry no invoice) and **AddPaymentInfo** when the buyer submits a
  bKash/Nagad transaction ID. Each sends a gtag forward plus a CAPI event sharing one
  `event_id` (`<step>_<invoiceNo>`, stable per invoice so repeats dedupe).
- **Purchase `event_time` backdated** to `payment.claimedAt` via `capiEventTime()`, which
  clamps to Meta's 7-day window and falls back to now for a missing/stale/future date. A
  slow confirm was stamping "now" and could push the conversion outside the click window,
  costing the ad its credit.
- **Missing-token warning.** `sendTagiooOwnMetaEvent` warned nothing when
  `TAGIOO_META_CAPI_TOKEN` was unset — it just dropped every event while GA4 kept looking
  healthy. Now warns once per process, naming the missing var and the `pm2 restart
  --update-env` fix. (`TAGIOO_META_PIXEL_ID` needs no env entry — it falls back to the
  hardcoded `1039411801891124`.)

Verified live end to end with a dummy CAPI token: one paid signup dispatched
`generate_lead → sign_up → InitiateCheckout → AddPaymentInfo`, each exactly once; the
missing-token warning fired exactly once when the token was absent; `/verify` and
`/checkout` both render the container (2 refs each).

Still open from that plan: the landing-page fabricated testimonial ("Rafiqul Islam", A/B/C/D
avatars, unverified +31%/+58%) and the WhatsApp CTA — both need owner-supplied real content.
**Also still required and not doable from this repo:** the GTM-side Meta Pixel `Lead` tag on
a `tagioo_lead` trigger reading a `tagioo_event_id` dataLayer variable. Until that exists in
`GTM-MCR3FD4W`, Lead stays CAPI-only and unselectable as an ad set conversion event.

## Recently completed
Recent commits (newest first, Jul 4–7):
- **Checkout wall is one-time, not a lockout** (working tree, Aug 9): someone who signed up on a paid plan and never paid was bounced to `/checkout` on *every* login, with no way into the product. `releaseUnpaidSignupToFree()` now drops the staged invoice and puts the tenant on Free (15k requests / 30-day cycle, `subscriptionStatus: "free"`) on the next login, and from a new "Not now — continue on the Free plan" button on the checkout page. The pay-first prompt still fires for the signup session itself. Untouched: a tenant with a submitted claim awaiting owner confirmation, and any live paid plan. Existing free cycle window is preserved so releasing can't mint a fresh allowance. Upgrading is a normal plan pick in Account & Billing. Also fixed a write race this exposed: `markCustomerAccountLogin()` (fire-and-forget during login) did an unlocked read-modify-write and could collide with the release write — same-millisecond `writeDatabase()` calls shared one temp path and renamed a **corrupted history.json** into place. Login telemetry now runs under `withDbLock`, and the temp filename carries a random suffix.
- **Meta event match quality — Tagioo's own funnel** (working tree, Aug 4): tagioo.com's own Lead/CompleteRegistration/Purchase were sent server-to-server with no visitor context, so Meta saw the VPS's own IP/UA on every event (Lead sat at 3.0/10, CompleteRegistration 4.2/10). Added `tagiooVisitorContext(req)` to snapshot the real visitor's IP / user-agent / `_fbp` / `_fbc` / `tg_vid`, `applyTagiooVisitorContext()` to merge it into each CAPI event (incl. `external_id` = sha256(`tg_vid`) and `event_source_url`), and header passthrough on `forwardTagiooOwnEvent` so GA4 stops geolocating every signup to the datacentre. New `sendTagiooLeadToMetaCapi` — Lead was gtag-only before. Purchase is confirmed in an owner session, so the buyer's snapshot is persisted at signup + payment-claim under `tenant.tracking.tagiooVisitor` and replayed (IP/UA dropped after 7d as stale). **Customer tenant tracking untouched** — no edits to the shared Meta template builder, `sendMetaOfflineConversions`, `sendOrderToMetaCapi`, nginx, or container lifecycle.
- **Facebook link-preview title** (working tree, Aug 2): updated the landing page Open Graph title to `ফেসবুকে সেল বাড়ান Tagioo দিয়ে`.
- **Purchase Inspector completeness** (working tree, Jul 28): retained a dedicated purchase-only event feed outside the general 500-event cap, so busy days show every tracked order represented by the aggregate purchase count; exact overlap between live and retained feeds is deduplicated.
- **Container creation video guide** (working tree, Jul 14): reused the lazy privacy-enhanced setup video inside the Create New Container walkthrough so customers can follow along while completing the form.
- **Customer setup video** (working tree, Jul 13): added a lazy-loaded privacy-enhanced YouTube walkthrough to the customer-only Setup Assistant and linked it from public documentation.
- **Paid-signup checkout guard** (working tree, Jul 11): app shell checkout gate now covers `/index.html` as well as `/`, so pending paid-plan signups cannot bypass the standalone payment step with a direct/static dashboard URL.
- **Billing/plan polish** (`f513de9`, `203a99e`): only upsell paid extra container after plan's included slots used; no empty payment-modal flash; downgrades scheduled at cycle end.
- **Customer billing views** (`4157e0f`, `eed282a`, `f4b241c`, `2f6c74a`): invoices section + premium polish; design tokens retuned to homepage; plan-limit alignment + extra-container add-on + homepage billing cycles; landing plan CTAs carry plan param to signup.
- **Dashboard KPI correctness** (`135ceda`, `13ce655`, `a4899ad`): today KPIs read SQLite event store (not lossy nginx tail); no stale/global events for containerless accounts; paid-customer summary + sort on owner Customers view.
- **Signup/checkout UI** (`41105c4`, `ec177f5`, `d124b52`, `bd6e787`, `3c3630e`): mandatory payment step after email verify for paid plans; responsive + centered forms; styled tel/number inputs + standalone buttons; email customer on admin plan change.
- **Owner dashboard perf** (`536aade`→`d9fa707`, 6 commits): cache payload stale-while-revalidate; drop per-tenant Nginx log scan; dedupe DB reads (db stage 3.5s → ~1 parse); move history persistence off read path; warm-on-start + serve-stale + non-blocking invalidate; widen DB read-cache TTL to 5s.
- **SaaS Phase 1 payments** (`0c97c3c`): payment paywall, one-click owner confirm, auto-refresh, upgrade nudge, customer admin.

## In progress
- SaaS payments phase 1 on this branch. Manual bKash/Nagad claim → owner-confirm lifecycle wired (emails + routes exist). Billing UI, invoices, plan limits, extra-container add-on, downgrade-at-cycle-end, and free-tier §3 enforcement alignment now landed. Still review paid renewal grace/expired suspension when touching billing next.

## 2026-08-05 — Transactional email: Brevo tried, reverted to Resend
`sendEmail()` is now provider-agnostic — all 14 `emailX()` wrappers funnel through it, so switching providers touches one function. **Resend is the sender.** Brevo (`POST https://api.brevo.com/v3/smtp/email`, `api-key` header, 201 on success) stays wired but is reached only when `RESEND_API_KEY` is empty, so setting `BREVO_API_KEY` alone cannot divert live mail. Kept from the Brevo work regardless of provider: a `textContent`/`text` plain-text part derived from the HTML (`htmlToPlainText`, Gmail/Yahoo bulk rules favour multipart), and failure logging that includes the response body — the provider's message distinguishes a bad key from an unverified sender domain, which a bare status code cannot.

**Root cause, confirmed:** tagioo.com is domain-authenticated with **Resend only**, and never was with Brevo. Verified at the authoritative Cloudflare nameservers:
- Resend: `resend._domainkey.tagioo.com` TXT carries a real DKIM public key; `send.tagioo.com` has SPF (`v=spf1 include:amazonses.com ~all`) and an MX to `feedback-smtp.ap-northeast-1.amazonses.com`.
- Brevo: only `brevo-code:…` at root plus the shared `_dmarc`. **No DKIM under any selector** (`mail`/`brevo`/`sib`/`s1`/`k1`/`default`._domainkey, TXT and CNAME).

`brevo-code` proves *ownership*, not sending authorisation. With no DKIM, Brevo never marked the domain authenticated and refused to send — so pointing `sendEmail` at Brevo killed all transactional mail, and reverting to Resend restored it. An earlier theory that `.env` was never loaded is **disproven**: Resend works, so env vars do reach the process. (Still true that nothing in-repo parses `.env` and the documented `pm2 start server.js` doesn't either — whatever loads it on the VPS is undocumented, and `pm2 restart --update-env` is still required for env changes to take.)

**Lesson for any future provider swap:** the sender is not the hard part; per-provider DKIM/SPF/MAIL FROM records are. Publish and verify DNS for the new provider *before* flipping `sendEmail`, and keep the old provider primary until the new domain shows authenticated in its dashboard.

**Side finding:** `feedback-smtp.ap-northeast-1.amazonses.com` shows Resend runs on Amazon SES, so Tagioo already sends via SES infrastructure. The SES production-access support case was pursuing capability we effectively had.

Alternatives also rejected: **Amazon SES** — sandbox only delivers to verified recipients, so signup codes never reach real customers; production access sat behind a support case AWS bounced back; needs hand-rolled SigV4. **Cloudflare Email Sending** — auto-creates DNS records (tagioo.com is on Cloudflare) but costs $5/mo Workers Paid for the same 3,000/mo Resend gives free, and is beta.

**Next debugging step:** confirm which of the two candidates it is *before* touching provider code again. `pm2 env tagioo | grep RESEND` answers #2 in one command.

## 2026-08-05 — Meta event deduplication fix (alurkohv / WooCommerce plugin)
Symptom: alurkohv (WordPress + Tagioo plugin) showed Purchase "deduplication has not been set up" and InitiateCheckout Event ID coverage 65.69%. amolbooks/shobaz unaffected because they run no plugin and push one event per page load.
Two independent root causes, both fixed:
1. **Purchase** — plugin used `event_id = 'tagioo-purchase-' . order_number`, while the panel's order-webhook recovery (`forwardOrderToSgtm` + `sendOrderToMetaCapi`) uses the raw Woo order id. Different keys → Meta counted each order twice. Plugin now sends `event_id = $order->get_id()` (`tagioo_purchase_event_id()`), matching the webhook's `id` field. Plugin bumped 2.4.0 → 2.4.1; **alurkohv must reinstall the plugin zip from the panel**.
2. **Upper funnel** — browser Meta/TikTok custom HTML tags scanned `window.dataLayer` backwards for *any* `event_id` at runtime, so on WooCommerce (queued `add_to_cart` flushes in `wp_footer` after `begin_checkout` renders in the body) the pixel attached the wrong event's id *and* the wrong `ecommerce` object, while the server GA4 tag sent the right one. Tags now read the new `{{Tagioo - event_id}}` variable (GTM snapshots it at the triggering message) and pick the `ecommerce` object of the push carrying that id. Same variable also gives plain PageViews a per-page-load id so browser PageView dedupes against the CAPI PageView.
Requires each affected tenant to re-import `web.json` and republish the **web** container. Server container untouched.

## Files recently changed / why
- `server.js` — payments, self-tracking, dashboard perf caching, provisioning, and Free-tier rolling-cycle enforcement. Main monolith; most churn here.
- `db.js` — SQLite event store schema/queries.
- `public/*` — landing/marketing redesign, Setup Assistant, billing UI.
- `docs/saas-plan.md` — monetization spec (DRAFT, 2026-06-27).
- Untracked at doc-writing time: `.claude/`, `PROJECT_CONTEXT.md`, `CURRENT_WORK.md`, `AGENTS.md`, `CLAUDE.md` (these onboarding docs).

## Known gaps / TODO (from docs/saas-plan.md)
- Rolling 30-day usage cycle (`cycleStart`/`cycleEnd`) — implemented for Free enforcement and Free billing-period display; new Free tenants and Free reselects initialize the cycle window.
- 12K nudge (once/cycle via `nudgedAt`) + 15K hard stop (`free_capped` → stop container) — aligned in `enforceFreeTierUsage(data)`, which runs from the persistence timer.
- Overdue → grace → expired suspension transitions.
- No automated tests anywhere.

## Commands run + results
- `node --check server.js` (`npm run check`) — syntax gate. Run this after every `server.js` edit.
- 2026-08-05: `npm run check` after the dedup fix — passed. Also ran a throwaway harness that extracted `PIXEL_CONTEXT_SCRIPT` + `metaPixelEventScript` + `tiktokPixelEventScript` from `server.js`, substituted the GTM variable, asserted the generated pixel JS parses for id/undefined values, and replayed the WooCommerce `begin_checkout`-then-`add_to_cart` dataLayer race: `eventID` and `value` now come from the triggering push (500, `tagioo-bc-x`) instead of the later one (99, `tagioo-atc-y`). No PHP binary on this Mac, so `tagioo-woocommerce.php` was not lint-checked.
- 2026-08-04: `npm run check` after the Meta match-quality work — passed. Also ran a throwaway harness that extracted the new pure helpers (`tagiooVisitorContext`, `applyTagiooVisitorContext`, `storedTagiooVisitor`, `tagiooNameParts`) straight out of `server.js` and asserted 22 cases — XFF first-hop parsing, `?fbclid=` → `_fbc` rebuild, query-string stripped from `event_source_url` (so `?email=` prefill never leaks), null-visitor no-op, and stale-snapshot IP/UA dropping. Worth turning into the `node:test` smoke suite mentioned below.
- 2026-07-28: `node --check public/app.js` and `npm run check` after fixing the Purchase Inspector feed — passed.
- 2026-07-14: `node --check public/app.js` and `npm run check` after adding the video to container creation — passed.
- 2026-07-13: `npm run check` after customer setup video UI — passed.
- 2026-07-11: `npm run check` after paid-signup checkout guard fix — passed.
- 2026-07-07: `npm run check` after each `server.js` edit for Free-tier enforcement alignment — passed.
- No test/lint/build commands exist to run.

## Next recommended tasks for Codex (safest first)
1. **Docs/onboarding only** (this task) — no code risk.
2. Verify saas-plan §3 enforcement in `server.js` (usage cap, nudge, cycle window) — read-first, small edits, run `npm run check`.
3. Add a minimal `node:test` smoke test for pure helpers (e.g. line aggregation, `crc32`/zip builder, plan resolution) — no framework, `node --test`.
Do NOT start with tracking/Nginx/container-lifecycle changes.

## Avoid / be careful
- **`server.js` is ~9.9k lines, no tests.** Keep edits surgical; run `npm run check`.
- **Do not touch live-tracking layers blind:** Nginx config, sGTM container lifecycle, `/g/collect` recovery — these move real customer conversions. Test off a throwaway tenant.
- **Don't regress dashboard perf:** no per-tenant log scans or extra `history.json` parses on the owner read path.
- **Bump `?v=` in `public/index.html`** when editing `app.js`/`styles.css`/`tokens.css` (immutable caching).
- Keep `history.json` writes atomic (temp + `rename`). Don't hand-edit `data/*.db` or `data/history.json` while server runs.
- Keep Asia/Dhaka offset-based date math.
- `.env` / secrets never committed.

## 2026-10-11 — Screenshot-inspired homepage illustration preview

- Updated only `artifacts/homepage-copy-review/`: original light dotted canvas, lime banner, dark Tagioo server card, animated connections and alternating store/order states, based on the supplied screenshots. Retained the surrounding production-style homepage and professional copy.
- Kept destination labels to Meta, Google Ads, TikTok and GA4; omitted unverified accuracy guarantees, recovery counters and integrations.
- Responsive vertical flow on phones with two-column destinations; pause/play, reduced-motion and offscreen/hidden-tab handling retained. Browser checks at 320/375/414/520/540/768/1024/1280px found no horizontal overflow, clipped labels or cards outside the illustration.
- Validation: preview interaction smoke harness, JavaScript syntax and `npm run check` passed. Production files and deployment remain unchanged. Next: review the preview before applying approved copy/illustration to the production landing page.

## 2026-10-11 — Destination brand logos

- Replaced Meta, Google Ads and TikTok placeholder icons in the isolated homepage preview with locally stored SVG brand marks sourced from their official sites. Preserved proportions and responsive sizing. No production changes.
- Validation: browser rendering on desktop/mobile, preview smoke checks and npm syntax gate.

## 2026-10-11 — Restore original homepage below updated hero

- Restored every original production homepage section, order, copy, pricing and footer in the isolated preview, retaining only the revised hero and its branded event-flow animation. Hero styles scoped to avoid altering restored sections.
- Kept original disclosure/reveal/menu behavior. Preview excludes live GTM and geo requests, with signup/assets pointing to the live site. Production unchanged.
- Checked 320/375/768/1280px: no page overflow and all three brand assets load. Syntax and diff checks pass.

## 2026-10-11 — Preview mobile navigation fix

- Fixed the restored stylesheet’s mobile navigation: the menu panel opened but a shared mobile `nav` rule hid its inner links. Explicitly display the mobile nav as flex.
- Added controls association, open/close labels, inert closed navigation, Escape closing with focus return, and closing on all links. Preview only; production unchanged.

## 2026-10-11 — Simplify hero signup area

- Removed the hero’s extra pitch, secondary link, allowance note and benefit list as requested. Restored the original email signup form and Start for free button, submitting to the existing live signup page. No other homepage sections or production files changed.

## 2026-10-11 — Hero signup placement and page trimming

- Moved signup immediately below the hero description on every screen, with the illustration centered underneath. Removed the requested outcome/workflow section, tracking-operations section and floating WhatsApp shortcut.
- Added animated SVG connectors to the mobile stacked flow alongside the alternating event cards; existing pause, offscreen and reduced-motion handling applies. Production unchanged.

## 2026-10-11 — Plain-language positioning and setup copy

- Broadened the hero badge to stores, lead generation and agencies. Added the connection between better conversion signals, ROAS, sales and profit without promising an outcome.
- Shortened all nine platform feature descriptions and headings. Setup now emphasizes no coding for supported integrations, familiar account creation and a 10-minute target with DNS/verification timing noted. Preview only.

## 2026-10-11 — Requested setup copy and platform badges

- Replaced setup introduction with the owner’s exact sentence. Added LinkedIn, Snapchat, Pinterest, Klaviyo, Bing Ads and ActiveCampaign badges to the preview integrations strip.
- Copy-only preview change; does not add or verify integrations. Production unchanged.

## 2026-10-12 — Dashboard headline and centered integrations

- Used the requested dashboard headline. Centered the integrations label and badges; added subtle staggered badge movement with reduced-motion support. Preview only; production unchanged.

## 2026-10-12 — SEO foundation and six original launch articles

- Added canonical URLs to eight marketing/legal pages; search titles/descriptions to six, aligned social metadata and homepage Organization/WebSite schema. Preserved existing local design changes and the separate approved homepage preview.
- Added pre-auth public robots/sitemap/blog handling, app-host/app-shell noindex headers, a 15-URL sitemap, crawlable blog index, six original articles (3,376 words), BlogPosting/breadcrumb schema and related/signup links. No Stape article bodies scraped or rewritten; its public listing used only for topic coverage research.
- Added `docs/marketing/tagioo-seo-plan.md`: audit evidence, keyword map, publishing/review gates, 90-day editorial plan, indexing/performance checks and measurement. Editable article sources: `docs/marketing/blog/`.
- Direct live fetches returned 403; live crawler/indexing and sitemap availability remain unverified. Search Console access, actual tenant implementation screenshots and Meta primary dedup documentation review remain launch checks. No deployment, outreach or spending performed.
- Preview: http://127.0.0.1:8769/blog (separate loopback server, noindex). Route/metadata/security smoke tests and backend syntax pass; mobile index/article show no overflow. No backend tracking layers changed.

## 2026-10-12 — Connect homepage review to blog preview

- Added Blog links to the isolated homepage preview’s desktop/mobile navigation and footer, pointing to the local SEO blog at port 8769. The production marketing files already use `/blog`; no deployment changed.

## 2026-10-12 — Unify homepage/blog preview navigation

- Blog preview root now redirects to the approved homepage on port 8768 instead of showing the unrelated local marketing redesign. Local preview wiring only; canonical production links unchanged.

## 2026-10-12 — Editorial blog polish

- Reworked blog index as Tagioo Journal: asymmetric title, illustrated lead guide, topic filters, search with result count/empty state, and quieter editorial article rows. Original vector/event artwork and brand logos; no borrowed competitor graphics.
- Rewrote all six titles and opening paragraphs around concrete reader problems; preserved existing article URLs, canonical tags and schema. Added sticky article contents on desktop and collapsible contents after the title on phones.
- Examined Stape’s search-visible listing and WooCommerce guide for specificity and structure; no ranking position claimed and no competitor article rewritten. Search/filter behavior, route/schema checks and backend syntax validated. Production unchanged.

## 2026-10-12 — Shared mobile menu visibility fix

- Reproduced on live tagioo.com: menu toggles open, but the generic mobile `nav { display: none }` hides its links. Added explicit flex display to `.mobile-nav nav` in shared landing CSS; bumped stylesheet version across eight marketing/legal pages.
- Local fix only; live deployment remains pending. Backend syntax and diff checks pass.

## 2026-10-12 — Homepage journal section

- Added six article previews between pricing and FAQs in the approved isolated homepage, with topic labels, practical summaries and a View all guides link. Responsive three/two/one-column layout; links use the existing blog preview. Production unchanged.

## 2026-10-12 — Homepage blog slider

- Replaced the six-row journal grid with an illustrated horizontal card rail. Swipe/scroll snapping, next/previous buttons with boundary states and keyboard arrows; three cards desktop, two tablet and one with next-card preview on mobile. No autoplay, reduced-motion respected, article links remain crawlable. Preview only.

## 2026-10-12 — Prepare approved site for GitHub/deployment

- Promoted approved homepage preview into public/landing.html, including hero animation, restored sections, requested copy, journal slider and responsive menu. Copied isolated assets into public/assets/home-*. Production routes replace loopback links; removed preview noindex and preserved production SEO metadata/schema and GTM.
- GitHub push requested by owner; deployment command provided separately. Private local screenshots and video experiments excluded from source upload.

## 2026-10-12 — Refund policy route

- Added public /refunds with matching legal-page layout, support instructions, Paddle policy references, cancellation distinction, Shopify/local payment handling and statutory-rights preservation. No new money-back guarantee or refund automation. Added footer/pricing links and sitemap entry.

## 2026-10-12 — Restore original inner-page design

- Removed the green/Jakarta marketing theme from eight inner marketing/legal pages. Restored original Inter typography, visible hexagon logo, base homepage colors/buttons/layouts while preserving current content, pricing behavior, SEO, legal policy and blog links. Added minimal screenshot/focus/header compatibility styles.

## 2026-10-12 — Inner-page hero, blog access and footer

- Fixed dark inner hero contrast and centered heading/description with deliberate spacing and responsive CTAs. Homepage hero unchanged. Added missing Blog links to mobile menus and installed the homepage footer across all eight inner marketing/legal pages with readable footer text.

## 2026-10-12 — Paddle production configuration

- Owner approved creation of scoped live API key, client token and seven-event billing notification destination. Created live monthly USD Starter $30, Pro $50 and Enterprise $100 prices and verified their active amounts/cycles via Paddle API. Checkout domain tagioo.com approved.
- Installed credentials only in VPS .env, protected rollback backup under /var/backups/tagioo-pre-live-1791779523/, switched PADDLE_ENV to production and reloaded/saved both PM2 services. API key expires January 10, 2027; rotate before expiry.
- Public webhook synthetic harmless signed event returned 200, replay returned 200/duplicate, unsigned request returned 401. Durable inbox worker completed it once and cleared payload. This proves signature/inbox handling, not delivery from Paddle or real paid activation.
- Syntax gate and all 11 billing/inbox tests passed. Real checkout, paid activation and actual signup/reset email delivery remain pending user-assisted end-to-end test. No live purchase or customer tracking changes performed.
- User created a test account. Opened Starter upgrade through customer Billing; live checkout initially failed with transaction_default_checkout_url_not_set. Saved approved https://tagioo.com/checkout as Paddle default payment link and retested successfully: live buy.paddle.com payment form offers card/PayPal, $30 total today including displayed Bangladesh VAT. Payment left to owner; actual webhook activation still pending.
- Owner requested no-charge testing. Paddle simulator uses ntfsimevt_ identities; receiver now acknowledges signed simulations explicitly without queueing them or changing billing. Real evt_ validation/persistence unchanged. Added regression assertions for simulation signature and inbox isolation; all 17 billing/inbox/activation/signup checks and syntax gate pass. Live destination accepts platform and simulation events; signed simulations cannot change billing.
- Deployed 997dbd5 to VPS and reloaded receiver. Replayed Paddle's subscription.activated sample: provider received HTTP 200 with received:true, simulation:true, billingChanged:false. Actual Paddle-to-production delivery proven without charge. Sandbox-card checkout and a real paid activation were not performed; live payment form rendering verified previously. No money spent.
- Subsequent owner-authorized live test: created one-use $29 USD discount restricted to Starter, first payment only. Owner completed $1 checkout. Paddle Transactions shows Complete $1.00; Tagioo Billing shows Starter Active and invoice tagioo-launch-test-INV001 PAID $1. Real live charge and automatic webhook activation now verified. Subscription renews at $30 on November 12, 2026 unless canceled; cancellation and actual reset email delivery remain unverified.

## 2026-10-12 — Customer subscription wording and navigation icons

- Renamed Paddle portal button to Manage subscription so cancellation is discoverable. Replaced customer Settings icon with sliders and supplied matching SVG chat/bell icons for Support tickets and Notifications, which previously fell back to font glyphs. Existing SVG size/color rules reused; bumped app.js cache version to 108.
- Syntax and diff checks passed. No billing behavior changed. Test subscription renewal was canceled in Paddle at owner's request, effective November 12, 2026; paid month remains active.

## 2026-10-12 — Tax-exclusive Paddle pricing

- Owner requested applicable tax on top of subscription prices. Changed live Paddle account Sales tax preference from automatic location-based pricing to Price excludes tax; save confirmed. All three live prices use account_setting. Added tax-exclusive disclosure to homepage/pricing notes and card checkout. Existing test subscription remains scheduled for cancellation.
- Syntax/diff checks passed. Deployed dfd618e to VPS, syntax gate passed and main PM2 service reloaded. This also publishes Manage subscription and customer SVG icon updates.


## 2026-10-12 — Compact mobile purchase animation

- Shortened the homepage phone illustration: compact event row, server/domain/pipeline card and two-column destinations instead of tall artwork and workspace feature list. Purchase and destination labels explicitly describe customer checkout and data transfer.
- Event cycle reduced from eight to four seconds; packets from 3.8 to 1.6 seconds. Destination borders pulse after the purchase appears. Pause/offscreen handling and reduced-motion remain supported; bumped homepage flow CSS cache version.
- Removed default figure margins and reduced phone hero side padding. Browser checks at 320/375/414/520/768/1280px found no page overflow or escaped cards; pause and reduced-motion checks pass. Screenshot: artifacts/mobile-purchase/mobile.png. Backend/frontend syntax and diff checks pass. Local only; deployment and physical-device verification pending.

## 2026-10-12 — Distinct purchase transfer color

- Both mobile transfer connectors and desktop packets now use vivid purple, matching the purchase badge and destination pulse. Longer packet trails move every 0.75 seconds for clearer, faster transmission. Cache version bumped; pause/reduced-motion preserved.

## 2026-10-12 — Orange and charcoal brand logo

- Adopted owner-supplied Downloads/Tagioo/Tagioo logo in orange and charcoal.png. Self-contained SVG viewports preserve supplied pixels, framing full wordmark and orange icon without redrawing. Light backing preserves charcoal contrast on dark surfaces.
- Replaced homepage/inner-page/blog headers and footers, dashboard branding/loading mark, authentication/checkout page logos, invoice icon, hero server icon and favicon. Compact dashboard sidebar uses icon at tablet widths. App/styles cache versions 109/68 and favicon version bumped. New shared assets: public/assets/tagioo-logo.svg and tagioo-icon.svg.
- Backend/frontend syntax, diff and responsive animation checks pass. Logo loading/sizing checked on homepage, features, pricing, blog and dashboard at 320/768/1280px; preview screenshot artifacts/mobile-purchase/new-brand.png. Local preview updated. Not deployed.

## 2026-10-12 — Transparent website logo variants

- Removed header/footer logo backing and padding across marketing/legal pages. Added transparent orange/white wordmark for dark footers, preserving original orange icon. Browser verified transparent backgrounds and rendered both variants at 485px; syntax and diff checks pass. Local only.

## 2026-10-13 — Free/Starter container upgrade prompt

- New Container opens an upgrade dialog for customer Free/Starter plans with an existing non-deleted container. Upgrade plan opens Billing; Not now/Escape dismiss. Other plans and owner behavior preserved. Existing backend container-limit enforcement unchanged. App v110.
- Focused regression tests cover plans, first container, deleted/deleting/pending containers and owner scope; browser popup/Billing/Escape checks at 375px plus syntax/diff gates pass. Local only; not pushed/deployed.

## 2026-10-13 — Illustrated container and platform onboarding

- Removed both setup video cards and their YouTube playback handler. Added linked illustrated customer guide with four original SVG diagrams: first-party DNS, Server GTM config, GA4 Measurement ID and post-creation sequence. Editable documentation: docs/customer-container-setup.md; browser guide: /assets/setup-guide/index.html. Google navigation checked against primary documentation.
- Setup Assistant defaults currency to USD and explains actual store currency. Web GTM ID shown/enabled only for Shopify; WooCommerce plugin download directly underneath template actions. Plugin’s Web GTM ID still belongs in WooCommerce → Tagioo settings, documented with sGTM URL, GA4 ID/secret and injection behavior. Fixed misleading no-configuration plugin instructions.
- Guide covers WooCommerce, Shopify manual/app paths, Laravel/custom/Wix/BigCommerce and purchase verification, without changing ingestion/provisioning behavior. App v111. Platform/default/video regression tests, earlier upgrade tests and backend/frontend syntax/diff gates pass; browser checks at 320/375/768/1280px verify guide images/no overflow and platform controls. Local only; not pushed or deployed.

## 2026-10-13 — Screenshot-based setup walkthrough

- Added all seven owner-supplied screenshots to the customer guide in task order, with container config values removed from the two published copies. DNS explicitly specifies CNAME track → bd.tagioo.com, DNS only, TTL Auto and Save.
- Says Go to Setup Guide Menu, then walks through Choose type, Select destinations, Add details and Download templates one by one. Notes old screenshot Web GTM field and deletion message so customers follow current behavior. Markdown synchronized; container sidebar uses actual DNS/config screenshots.
- Browser image-loading/overflow checks at 320/375/768/1280px, focused regression tests, syntax and diff gates pass. Local only.

## 2026-10-13 — Account prerequisites and Meta IDs

- Guide includes Google sign-in/account, GTM account plus Server/Web container creation and Analytics account/property/Web stream creation. Added Meta Events Manager data source Settings path to Pixel/Dataset ID, CAPI token, Test Events code and missing-data-source creation flow; labels/permissions caveats included.
- Highlighted DNS-only/save, matching IDs/currency/domain, separate Web/Server imports, private secrets and destination verification. Markdown synchronized. Responsive guide image/overflow checks, syntax and diff gates pass. Local only.

## 2026-10-13 — Meta credential emphasis

- Highlighted Dataset/Pixel ID and CAPI token navigation together in the guide; added exact-location help beside both assistant fields. Meta Test Event Code labeled optional in the form and guide. Documentation synchronized; syntax/diff checks pass. Local only.

## 2026-10-13 — GTM import instructions

- Expanded guide Step 4 with separate Web/Server import steps, workspace selection, Merge/conflict review, detailed-change confirmation, placeholder checks, Preview and Submit/Publish. Explained import versus publish and preserved Shopify app server-only path. Linked official Google import/publishing documentation; Markdown synchronized. Local only.

## 2026-10-13 — Balanced desktop homepage hero

- Replaced desktop hero stacking with a two-column layout from 1100px: left-aligned headline/copy/signup beside a bounded purchase animation. Tablet illustration capped at 640px; phone layout preserved.
- Tightened desktop banner/workspace spacing and preserved the scene proportions so animated connectors continue to meet the cards. Bumped both homepage CSS cache versions.
- Browser checked 320/375/414/768/1100/1280/1440/1782px: no horizontal overflow; desktop cards contained, pause and reduced-motion pass. Screenshot: artifacts/desktop-hero.png. Backend syntax and diff checks pass. Local only; not deployed.

## 2026-10-13 — Center hero copy and trim animation whitespace

- Grouped headline/copy/signup into one desktop grid item so its combined height centers exactly against the illustration. Mobile wrapper uses display:contents to preserve the stacked layout.
- Reduced desktop illustration cap to 600px and control-row padding; restored the compact scene ratio at narrow desktop sizes and trimmed unused canvas margins while keeping card/connector coordinates together. CSS versions desktop-6/desktop-7.
- Checked 320/375/414/768/1100/1250/1440/1782px for overflow, desktop centering and card clearance. At 1250px the illustration is now 632px tall; pause/reduced-motion checks and backend syntax/diff gates pass. Local preview remains on port 8779; not deployed.

- Homepage-only commit prepared for GitHub on feat/saas-phase1-payments; dashboard/setup-guide work and local preview artifacts remain uncommitted.

## 2026-10-13 — Step 4 plugin card and transparent dashboard logo

- Moved WooCommerce plugin download into its own card directly underneath Download Templates in Step 4, before import instructions. Existing platform visibility and download handler reused.
- Dashboard sidebar now uses existing transparent orange/white wordmark; removed white backing, padding and rounded rectangle. Tablet icon behavior preserved.
- Existing platform/setup regression tests, backend/frontend syntax and diff gates pass. Browser DOM confirms Step 4 card ordering and loaded transparent logo; visually checked white text/orange icon. Local only; no authenticated plugin ZIP download exercised.

## 2026-10-13 — Subscription management in Change Plan

- Moved Manage subscription from Monthly Usage to the Change Plan header; visible for non-Free plans. Paddle retains authenticated customer portal; Shopify uses its existing plan-management link.
- Manual customers receive an explicit management dialog explaining no automatic charges. Stop renewal submits Free through the existing plan-change route, scheduling at paid-cycle end when eligible; otherwise Free applies immediately. Escape/Keep current plan dismiss; no backend billing changes. App cache v112.
- Assert-based smoke checks cover manual dialog/Free selection, Paddle portal routing, Shopify routing and unique Change Plan button placement. Existing setup tests, backend/frontend syntax and diff checks pass. Local only; no live cancellation performed.

## 2026-10-13 — Publish dashboard and onboarding changes

- Prepared dashboard logo, Step 4 WooCommerce plugin card, Change Plan subscription management and pending illustrated onboarding/container-upgrade work for GitHub. Included required guide assets/docs and focused regression tests; excluded local artifacts and assistant settings. Backend/frontend syntax, focused tests and staged diff checks pass. Server deployment remains owner-run.

## 2026-10-13 — Public website tracking checker

- User requested a Stape-style checker, public only. Reviewed Stape's public tool, scan start and email gate; no competitor implementation/artwork copied. Added original /website-tracking-checker page and public POST API with no email/account requirement. Linked from homepage mobile navigation/footer and sitemap.
- Reads HTML plus up to three same-origin scripts: tracker references/IDs, platform clues, consent/data layer, first-party routing hints, response-cookie attributes, next-step recommendations, JSON export and print styling. Evidence coverage explicitly differs from tracking quality; not-observed clues do not assert missing/broken tracking. Cookie values/raw source never returned. No runtime event, page-speed, conversion/ad-spend or server-delivery claims.
- Standard-library scan module isolates network work from server route chain; validates every DNS answer, pins selected IP, revalidates redirects, blocks private/reserved networks, credentials/custom ports and HTTPS downgrades. Script redirects stay same-origin. 15-second deadline, 2MB decoded response cap, three concurrent scans, eight requests/IP/ten minutes, bounded five-minute memory cache. No new deps or live-tracking changes.
- Eight focused tests pass for address variants/DNS/redirect boundaries, scope limits, tracker evidence, cookie-value redaction and Ads-only versus GA4 detection. Backend/frontend syntax and diff gates pass. Real example.com and stape.io scans, JSON download, private-URL errors, API rate limit, mobile menu and 320/375/414/768/1024/1100/1280px overflow checks verified. tagioo.com timed out from this machine in both scanner and curl.
- Separate empty-data Node 20 preview runs at http://127.0.0.1:8780/website-tracking-checker. Screenshot: artifacts/tracking-checker-preview.jpg. Documentation: docs/marketing/tracking-checker.md. Local only; not pushed/deployed. Browser runtime crawling would need a separate isolated worker with outbound enforcement, not execution inside the panel monolith.

## 2026-10-13 — Shorten setup assistant instructions

- Reduced Step 1 description/currency/tracking-domain hints to short phrases. Removed Step 3 explanatory paragraph and inline GA4/Meta instructions; field labels, optional markers, placeholders and illustrated guide remain. No form behavior changed. Backend syntax, existing setup tests and diff checks pass. Local only.

## 2026-10-13 — Tracking checker in website menus

- Added Tracking checker to desktop/mobile navigation across homepage and eight marketing/legal pages; checker page already includes its own active link. No dashboard link, per public-only scope. Homepage header switches to mobile menu through 1100px to fit the additional link; shared homepage stylesheet cache bumped. Syntax and diff checks pass. Local only.

## 2026-10-13 — Publish tracking checker and menu updates

- Prepared public checker/routes/assets/docs/tests, marketing/legal menu links and shorter assistant instructions for GitHub on feat/saas-phase1-payments. Ten focused tests, syntax checks and diff gate pass. Local artifacts and assistant settings excluded. Deployment requires pulling then reloading sgtm-control-panel to register the new public routes; no package installation or environment changes needed.

## 2026-10-13 — Alurkohv live GTM loader/domain repair

- Reproduced store's GTM-not-found symptom: plugin injected GTM-P9DMZG7T correctly through tagioo.alurkohv.com, but TLS served connect.tagioo.com's certificate. DNS correctly pointed to worker 147.79.67.213; sgtm-alurkohv was running on 127.0.0.1:8203, with no matching Nginx vhost or certificate.
- Temporarily disabled WordPress Custom Loader to restore direct Google loading; verified public source changed. User reconnected Hostinger worker terminal. Backed up Nginx under /var/backups/tagioo-alurkohv-20261013/nginx-before.tar.gz. Tested isolated loopback routing against throwaway review container on 8225 (health 200), then removed test listener.
- Restored only /etc/nginx/sites-available/tagioo.alurkohv.com + enabled symlink, port 8203 proxy, dedicated alurkohv logs, working existing first-party loader stanza and ACME webroot. Issued valid Let's Encrypt certificate expiring January 11, 2027; installed domain-specific certificate renewal deploy hook to syntax-check/reload Nginx. Nginx checks passed before reloads. No container restarts, GTM publishing or customer purchase events.
- Restored original WordPress Custom Loader checkbox. Public source again points to first-party loader. HTTPS health, gtm.js and gtag/js return 200 with normal TLS validation; fresh browser inserted first-party GA4 library without console errors. Fresh Tag Assistant found GTM-P9DMZG7T and G-85ZC4NM8FW; GA4 Config, page_view and Meta Pixel Base fired. Existing Amolbooks health also 200. Screenshot artifacts/alurkohv-tagassistant-fixed.png captured after closing temporary debug popup, hence its Not Connected notice; successful detected tags/event history remain visible.
- Live incident fixed operationally; no plugin/backend source code change needed. Local status note not committed. Real purchase/destination acceptance still requires end-to-end verification; missing vhost's historical cause not determined.

## 2026-10-13 — Follow-up domain audit and incident explanation

- Read-only HTTPS /healthz audit of 13 known tracking domains: 11 return 200 (including repaired Alurkohv and Amolbooks); server.zenovacarebd.xyz returns 502; server.happinessbd.com fails DNS lookup. These results are reachability checks, not destination-delivery proof or a complete active-account inventory. Inactive/stopped accounts may explain the two exceptions; no changes made to them.
- Identified candidate lifecycle risk in deleteProvisionedContainer: domain Nginx cleanup/certificate deletion run even if Docker shutdown/removal failed. Fits live Docker plus missing vhost/cert, but incident's actual removal event remains unproven without production deletion/provisioning audit history. Local history has no Alurkohv record.
- Existing customer Run tracking test performs HTTPS collection and reports DNS/SSL connection failures; past saved green checks are historical, not ongoing domain health. Customer recovery should escalate worker-side route/TLS failures to support; source-only public checker cannot repair host infrastructure. No code/config changes in follow-up.

## 2026-10-13 — Failed tracking check support draft

- Customer tracking test failures now offer Create support ticket with reported failed checks, selected container, tracking domain and test timestamp prefilled in the existing support form. Saved failures and incomplete API/network tests also offer escalation; passing checks do not. Customer reviews and submits manually.
- Preserve existing subject/message drafts, avoid duplicate diagnostic blocks, and leave oversized drafts intact with guidance. Ignore test responses after switching containers. Copy distinguishes reported errors from a confirmed root cause. No infrastructure changes or live conversion tests performed.
- App asset version bumped to 113. Three focused support-draft tests, frontend syntax, npm run check and diff checks pass. Local changes only; not pushed/deployed.

## 2026-10-13 — Deploy tracking failure support action

- Pushed a00dc82 to feat/saas-phase1-payments and fast-forwarded /var/www/tagioo on srv1736566 using the existing Hostinger web console. Server syntax and all three support-draft tests passed before reloading only sgtm-control-panel.
- Verified deployed app.js SHA-256 matches local source, index references v113, PM2 panel is online and public homepage returns HTTP 200. Existing untracked environment backup preserved. No customer tracking tests or tickets submitted. Deployment proof: artifacts/tracking-support-deployed.png.

## 2026-10-15 — Container and platform video guides

- Embedded the supplied container setup video in the Container guide and WooCommerce/Shopify video in Setup Guide, with YouTube fallback links and responsive existing video styles.
- Moved DNS screenshot below step 1 and Container Config screenshot below step 2. Added Copy beside the displayed DNS target with accessible success/blocked feedback. App asset bumped to v114.
- npm run check, frontend syntax, diff checks and guide ordering/image asset assertions pass. Browser playback and clipboard interaction not verified. Prepared for GitHub push; production deployment pending.

## 2026-10-15 — Compact Setup Guide video card

- Combined the platform video and introduction into one compact card titled “Check our setup guide”. Short copy and existing button styles sit beside a 280px-wide video; narrow screens stack the content while keeping the video capped.
- Removed the separate oversized video panel. Illustrated instructions and YouTube fallback remain available; Container tab unchanged. Styles cache bumped to v69.
- Backend/frontend syntax and diff checks pass. Browser layout/playback not verified. Prepared for GitHub push; production deployment pending.

## 2026-10-16 — Prepare one-tenant server GTM Preview pilot

- Added preparation-only scripts/prepare-preview-pilot.mjs: reads exactly one running Compose container, generates a separate resource-limited/loopback preview service, same-domain reserved-path Nginx snippet and single-service connection/rollback overrides. Pins the running image; no pulls, tracking restarts, Nginx writes or history mutations during preparation. Private output files; refuses reused directories, existing preview configuration and ambiguous Compose layouts.
- Runbook docs/sgtm-preview-pilot.md covers tenant mapping, private backups, Compose/runtime drift checks, staging, collection/preview/outage/rollback verification and neighboring tenant checks. Pilot is operator-managed; automatic provisioning, billing/capacity/lifecycle integration remains deferred. Panel regeneration/redeploy must be frozen for the pilot tenant.
- Read-only Hostinger worker inspection on srv1736566 confirms screenshot tenant sgtm-ovoniia121 is healthy on loopback 8230, RUN_AS_PREVIEW_SERVER=false and PREVIEW_SERVER_URL unconfigured. No production files/settings changed. Worker console connected; requested owner selection of a disposable pilot tenant and domain is pending.
- Six focused tests pass, including CLI Docker-inspect-only behavior, secret output suppression, 0700/0600 permissions, overwrite refusal, isolation and rollback generation; npm run check, script syntax and diff checks pass. Actual Docker/Compose/Nginx/Preview browser tests have NOT run. No local Docker runtime. Next: select pilot tenant, review worker-specific files/backups, validate generated Compose, exercise throwaway deployment before any live customer migration.


## 2026-10-16 — Alukohv Happy server GTM Preview pilot enabled

- Owner selected `alukohv-happy`; verified `sgtm-alukohv-happy`, `happy.alurkohv.com`, GTM-MP3KJB4L and original loopback 8203 mapping. Private backups, Docker baseline and resolved Compose captured under `/var/backups/tagioo-preview-alukohv-happy-20261016` on worker srv1736566. Original Compose/env files preserved.
- Exercised separate disposable tagging clone and loopback Nginx first. Google rejected HTTP PREVIEW_SERVER_URL; HTTPS reserved-path route passed. Real GTM debug URL returned 200. Stopping only preview left disposable normal health/request handling working; restart recovered preview. No fake purchases sent.
- Added only selected HTTPS vhost's `/__tagioo_preview/` proxy to loopback 18200, syntax checked and gracefully reloaded. Started separate pinned-image preview service with 256MB / 0.5 CPU limits. Recreated only selected tagging service using scoped Compose override, preserving its 320MB / 0.25 CPU limits, image, ports and environment except added PREVIEW_SERVER_URL. Local/HTTPS health passed; rollback override retained.
- Saved selected domain as GTM Server container URL (previously absent). Actual Chrome Preview now loads debugger; harmless unclaimed probe appears with HTTP400, no client and no outgoing requests. No GTM tag changes or publication. Selected/preview and two neighboring HTTPS health checks pass; no OOM/restart loops observed. Destination delivery not independently proven by this test.
- Pilot remains operator-managed and limited to this tenant. Freeze panel reprovision/configuration/power-up regeneration/deletion for it; these can discard manual overrides. See docs/sgtm-preview-pilot.md and private worker pilot/OPERATIONS.md for scoped rollback. Lifecycle/capacity/billing integration and broader rollout deferred. Local tooling/docs not committed or pushed.
- Final isolation check: all 15 other pre-existing container IDs/start times unchanged and running. One real /g/collect returned 200 since connection; destination acceptance remains unverified. Sample memory main ~37MiB, preview ~15MiB; no load-capacity claim. Disposable tagging clone and isolated test Nginx stopped; production preview retained. Private verification.json saved.

## 2026-10-17 — Prepare three-day card subscription promotion

- Owner selected new card subscriptions only. Added Paddle trial access/status,
  authoritative trial end lookup, checkout polling support and verified catalog
  trial disclosures. Trial signup creates a trial receipt without paid purchase
  events or paid activation email; successful renewal clears trial status.
- Trial plan changes use do_not_bill; existing provider-managed cancellation and
  renewal paths retained. Manual/Shopify billing excluded. Existing price IDs,
  amounts, secrets and production configuration untouched.
- Added trial/replay/conversion/invalid-payload/no-charge plan change and checkout
  disclosure assertions; syntax and focused Paddle checks pass. Deployment,
  provider sandbox checkout/charge/cancel verification and three production
  price trial settings remain outstanding. Offer is NOT live. See
  docs/paddle-launch.md for activation and rollback. Existing user work preserved.

- Owner authorized live rollout on October 17. Preparing focused code deployment
  before provider price updates; keeping the operator-managed Preview pilot intact.

- Live key has price-read but no subscription-read permission. Replaced the
  subscription lookup with authoritative signed subscription.trialing activation;
  zero-value trial checkout waits for that event. Eight-event production webhook
  subscription saved; all three sandbox previews show zero today and regular
  monthly totals after trial. Fourteen focused checks pass.

## 2026-10-17 — Three-day card trial live

- Deployed 40756ba then b881522 to /var/www/tagioo via fast-forward with syntax
  and fourteen focused billing/inbox/checkout checks before panel reload. PM2
  panel and receiver online; origin/public login and happy.alurkohv.com/healthz
  return 200. No Nginx, Docker, tracking configuration or Preview override edits.
- Updated the existing live Starter $30, Pro $50 and Enterprise $100 monthly
  prices in Paddle: three-day free trial, payment method required. Existing price
  IDs, amounts, currency, billing cycle, tax mode and quantity bounds verified
  unchanged against the private pre-change snapshot. Existing notification
  destination now subscribes to subscription.trialing (eight events total).
- All three sandbox price previews show zero due initially and ordinary monthly
  totals after trial. Production catalog plus deployed checkout functions verified
  for all three plans: trial CTA, nothing charged today, automatic monthly charge
  and cancellation disclosure. Production key cannot preview transactions or read
  subscriptions; no permissions/credentials changed. Signed trial webhook grants
  access, so subscription-read permission is unnecessary.
- Rollback/code backup, price snapshot, server test log and verified live catalog
  report retained privately under /var/backups/tagioo-trial-20261017. Disable future
  trials by switching off Trials on the same three Paddle prices; retain trial-aware
  code and event handling for existing trials. Manual/Shopify billing excluded.
- Offer is LIVE for newly created card subscriptions, including returning customers
  creating a new subscription. No completed trial checkout, actual post-trial
  charge or live cancellation was performed during this rollout; verification is
  provider sandbox previews, live catalog/render assertions and automated checks.

## 2026-10-17 — Show the live trial on public plan cards

- Homepage and Pricing paid cards now show “3 days free” with the subsequent
  monthly price and “Start 3-day free trial” buttons. Shared pricing disclosure
  explains payment details, automatic charging, tax and cancellation before expiry.
- Local BDT mode restores the original plan buttons and removes card-trial notes;
  manual-payment prices and multi-cycle behavior retained. Free plan unchanged.
- Published 02264bb via production fast-forward. Syntax/inline-script and copy
  assertions pass; refreshed live /pricing shows all three trial notes/buttons
  with correct signup plan URLs and intact desktop card layout. No billing or
  tracking backend changes in this follow-up. Mobile layout not rechecked.

## 2026-10-17 — Make trial price the primary price

- Paid USD cards on homepage and Pricing show crossed-out regular prices beside
  $0 for 3 days. Monthly prices after trial and auto-charge disclosure retained.
- BDT mode hides crossed-out USD prices and restores /month and manual amounts.
- Published 9ff4956; syntax/inline scripts and markup assertions pass. Live
  pricing browser confirms $0 for 3 days across Starter/Pro/Enterprise and
  retained monthly renewal notes. No payment settings changed in this follow-up.

## 2026-10-17 — Read-only Tagioo self-tracking audit

- Live GTM-MCR3FD4W published version 3 includes GA4 G-BS35TPGHR8 routed to
  server.tagioo.com and Meta pixel 1039411801891124. Tracking GET /healthz returns
  200. Production self-tracking Meta token is present; no self-track warnings in
  the last 2,000 lines of the configured panel error log (not delivery proof).
- Found missing trial-start conversion in trial activation; direct Meta purchase
  and checkout helpers hardcode BDT despite USD Paddle amounts. Backend GA4 own
  events derive cid from seeds instead of preserving browser GA client/session;
  attribution continuity needs verification/fix. Published browser GTM has ecommerce
  triggers but no Lead/sign_up/CompleteRegistration/StartTrial conversion tags.
- Code/production configuration audit only; no signup/trial/purchase events created,
  GTM publishing or tracking changes. Meta Events Manager/GA4 destination receipt,
  deduplication and ad-click-to-conversion attribution remain unverified.

## 2026-10-17 — Fix Tagioo own conversion events

- Located server.tagioo.com in production: tenant tagioo-sgtm, account
  sifatuls096@gmail.com, container sgtm-tagioo-tracker (live).
- Signed Paddle trial activation sends start_trial / Meta StartTrial with shared
  subscription event ID and zero USD value, after existing replay/stale guards.
  Trial remains separate from paid Purchase; renewal behavior unchanged.
- Own Meta Purchase uses payment currency (manual fallback BDT). Own GA forwarding
  preserves browser GA client/session IDs, falls back to stable visitor identity,
  and drops stored sessions after 30 minutes. Checkout refreshes visitor snapshot.
- Syntax, 14 Paddle checks and two self-tracking regression checks pass locally.
  Backend changes only; published GTM browser conversion tags and destination
  receipt remain unverified. BDT staged invoice checkout events retain BDT amounts.

- Deployed 8275329 via fast-forward after backup; all 16 focused checks passed on
  production and PM2 panel reload succeeded. Public login, server.tagioo.com/healthz
  and the separate operator Preview pilot health each return HTTP 200.
  No production test conversions, customer container or Nginx changes made.

## 2026-10-17 — Registration visibility in event logs

- Corrected sign_up / CompleteRegistration and start_trial event classification
  separately from Lead and Purchase; generate_lead now has an explicit Lead map.
- Conversion Inspector includes retained/live registration and trial requests,
  labelled separately from purchases, and a completed-registration summary count
  explicitly scoped to loaded requests. Existing purchase/revenue math preserved.
- Explicit request event names correct old saved Lead labels in the UI without
  rewriting customer history. Inspector conversion rows use the retained recent
  request window; dedicated multi-day purchase retention is unchanged.
- Syntax and four focused inspector tests pass, including old signup labels,
  trial visibility, snapshot overlap and unchanged purchase-only totals.

## 2026-10-17 — SaaS setup assistant option

- Added SaaS / Subscription business type with custom application platform,
  preserved per container. Web exports include signup, trial, subscription,
  checkout, payment info and purchase, without cart/shipping/product tags.
- Server Meta mapping supports StartTrial and Subscribe. Meta-only SaaS exports
  include the GA4 transport client without GA4 destination forwarding.
- Included a SaaS implementation guide with confirmed-action dataLayer examples,
  billing webhook authority, shared IDs, GA4 single-sender guidance, consent and
  no-PII instructions. Existing Tagioo backend remains authoritative; GTM import
  and app instrumentation are separate deployment steps.
- SaaS GA4 events exclude personal user_data parameters. Ecommerce generation
  remains unchanged. TikTok includes signup/subscription/payment, not trial mapping;
  Google Ads signup/trial labels require separate configuration.
- Syntax and eleven focused generator/assistant/inspector checks passed locally.
  Live deployment and actual GTM import/publish verification outstanding.

- Deployed 3f0d2e0 to /var/www/tagioo via fast-forward from 8275329 after
  backup to /var/backups/tagioo-saas-20261017. All eleven focused checks passed
  on production; PM2 panel reload succeeded. Public login, self-tracking health
  and separate Preview pilot health return HTTP 200. Includes prior a99f2a8
  conversion inspector fix. No GTM container publishing or customer lifecycle edits.
- Live authenticated wizard visual verification and actual GTM import remain
  outstanding; public app.js probe redirects without a customer session.

## 2026-10-17 — Fix SaaS guide layout and stale downloads

- Replaced download-card grid styling on the guide with a dedicated disclosure,
  readable prose and code blocks with wrapping bounded to the wizard.
- Input changes invalidate old templates, disable downloads and hide the old
  guide. Regeneration rejects stale results after settings/container changes.
  Guide closes/reset on regeneration and container change.
- Bumped app/styles immutable asset versions to 117/70. Syntax and nine focused
  guide, generator and assistant checks pass. Deployment/visual check pending.

- Deployed 55e4e83 via production fast-forward after static-file backup under
  /var/backups/tagioo-saas-guide-20261017. All nine focused checks pass on VPS.
  Static-only change, no process reload or tracking/container mutations.
- Chrome fixture using actual CSS, renderer and generated guide confirms expanded
  content wraps within the panel and disclosure collapses cleanly. Full live
  authenticated wizard and mobile viewport not visually rechecked.

## 2026-10-17 — Fire browser GTM signup on verification success

- Preview reproduced missing sign_up: only config/pageview/pixel base fired;
  verification sent conversions server-side then redirected without a dataLayer event.
- Verified signup now returns a short completion page that queues sign_up with
  signup_ACCOUNT_ID before GTM loads, waits for tag callback (bounded timeout),
  then continues to the existing dashboard/checkout destination. Invalid codes
  and failed account creation never render it; consumed signup cannot replay.
- Removed duplicate backend GA signup forwarding. Direct Meta CAPI retains the
  shared ID for browser/server deduplication. Trial/purchase handling unchanged.
- Syntax and eight focused signup/self-tracking tests pass. Browser GA signup
  now depends on GTM loading; Meta retains backend delivery. Deployment and fresh
  real-registration Preview verification pending.

- Deployed e963101 via production fast-forward after server.js backup under
  /var/backups/tagioo-signup-20261017. All eight focused checks passed on VPS,
  followed by successful panel PM2 reload. Real registration Preview pending.

## 2026-10-17 — Fix Free upgrade pricing, navigation and checkout exit

- Free accounts default to USD card plan prices when Paddle is configured,
  including Bangladesh; existing manual paid accounts retain BDT billing.
- Upgrade shows Opening checkout immediately and navigates before billing reload,
  avoiding a slow refresh behind the newly staged checkout gate. App v118.
- Restored Continue on Free checkout action using existing release route; hides
  after Paddle checkout.completed and on receipt-state refresh while activation
  polls. Trial checkout header now says Start your free trial.
- Syntax and eleven focused checkout/activation/signup tests pass. Deployment and
  live checkout exit/Billing UI verification pending; no card submission performed.

- Deployed dd8f064 by fast-forward after backup under
  /var/backups/tagioo-upgrade-20261017; eleven focused checks passed on VPS,
  panel reload succeeded and login/tracking/Preview pilot health return 200.
- Live Chrome checkout shows Start your free trial and Continue on Free.
  Exercised exit on the user's blocked rahim test signup: dashboard restored on
  Free, Billing displays Starter $30 / Pro $50 / Enterprise $100 monthly.
  No card submission or trial activation performed; upgrade navigation tested
  with a focused mocked response, not another live checkout conversion.

## 2026-10-17 — Actual Paddle sandbox funnel verification

- Owner authorized sandbox checkout and restoring live afterward. Saved exact
  live .env privately at /var/backups/tagioo-event-test-20261017/live.env;
  armed a 15-minute restore failsafe before switching six Paddle settings and
  restarting panel/receiver. Added missing subscription.trialing to sandbox
  notification ntfset_01m00p2atskxsxh07djhb96vt0; live notification unchanged.
- Completed real Paddle sandbox checkout with published 4242 test card, tenant
  rahim, subscription sub_01m554rk8ahyv6qzdvkrvchscb. Signed webhook granted
  Starter trial with one zero-USD trial receipt, no paid receipt at trial start.
- GTM Preview remained connected: prior signup tags succeeded once each; after
  sandbox checkout, begin_checkout/add_payment_info/start_trial and corresponding
  Meta browser tags remained Not Fired. Current checkoutPage has no dataLayer
  pushes for these actions. This test FAILS the full browser funnel requirement.
- Used sandbox-only activate endpoint to simulate post-trial payment; provider
  returned active and panel recorded confirmed USD30 (pay_mvci736f_f3176c),
  following zero trial receipt pay_mvci420o_69e3c8. Canceled sandbox subscription
  immediately; cancellation webhook restored tenant to Free. No real charge.
- Restored exact live .env and restarted both processes successfully, stopped
  failsafe timer. PADDLE_ENV=production confirmed; both PM2 processes online.
  One pending inbox event is pre-existing tagioo-test transaction
  evt_01m4aqq53868yc80at19ewa046 (pending invoice mismatch); preserved untouched.
- Refreshed Meta Overview shows older CompleteRegistration/InitiateCheckout/
  StartTrial events; current test receipt not yet confirmed. Own CAPI sender
  hardcodes useTestCode:false, so sandbox billing alone does not route Meta
  events to Test Events. No delivery-error warnings observed (not receipt proof).
- Next: wire Paddle browser checkout/payment/trial events with explicit GA4
  single-sender ownership, confirm trial only after signed webhook activation,
  and use a scoped Meta test-event path for end-to-end receipt verification.
  No source code changes made for this test; full funnel is NOT verified working.

## 2026-10-17 — Wire Paddle browser checkout/trial events

- checkoutPage Paddle.js callbacks now push browser dataLayer events: checkout.loaded →
  begin_checkout (event_id initiate_checkout_<invoice>), checkout.payment.initiated →
  add_payment_info (add_payment_info_<invoice>), USD plan value, once per event ID
  via sessionStorage. checkout.completed pushes nothing by itself.
- start_trial pushes only after /api/customer/payment-status reports trial, which is
  set solely by signed subscription.trialing activation; endpoint returns
  trialEventId trial_<subscription> matching backend StartTrial CAPI. Redirect waits
  for GTM eventCallback (2s timeout, single navigation). Paid activation pushes no
  browser trial/purchase.
- GA4 single sender: backend no longer forwards GA4 start_trial; for Paddle-enabled
  tenants backend initiate_checkout sends only Meta InitiateCheckout (USD amount,
  shared ID), no GA4. Manual/bKash checkout and add_payment_info claims unchanged.
  Purchase remains backend-only on confirmed paid charge (never trial).
- Known gaps: GA4 start_trial lost if the tab closes before webhook activation; BD
  dual-rail tenants who pay bKash without opening Paddle get no GA4 begin_checkout.
- Four new focused tests; 29 focused checks and npm run check pass. NOT deployed.
  GTM Preview firing and Meta Events Manager receipt NOT verified (needs deploy +
  owner-authorized sandbox switch with backup/restore). GTM tag variable mapping for
  event_id/ecommerce on begin_checkout/add_payment_info/start_trial unconfirmed.

## 2026-10-17 — Deploy + sandbox verify Paddle browser funnel

- Deployed cf776ea then 4d2ff46 by fast-forward after backup under
  /var/backups/tagioo-paddle-events-20261017 (server.js copies, HEAD, live.env,
  restore-live.sh, test logs). 34 focused checks pass on VPS; panel reload OK.
- 4d2ff46: checkoutRequired counted ANY past pending/confirmed payment, so a
  returning Free customer (rahim, old USD30 sandbox receipt) bounced from /checkout
  to dashboard and could not start a new card trial. Now only a claim for the current
  pendingInvoiceNo lifts the gate. Added focused test.
- Owner-authorized sandbox window ~14:59–15:09 UTC with 25-min systemd restore
  failsafe. Real sandbox checkout (owner entered Paddle test card) for rahim,
  Starter, invoice rahim-INV003, sub_01m556c3f9b4q1283hhp66bdq0.
- GTM Preview (GTM-MCR3FD4W): Tagioo GA4 begin_checkout / add_payment_info /
  start_trial and Tagioo Meta InitiateCheckout / AddPaymentInfo / StartTrial each
  fired exactly once; no Purchase tag. start_trial dataLayer event_id
  trial_sub_01m556c3f9b4q1283hhp66bdq0, value 0 USD; begin_checkout
  initiate_checkout_rahim-INV003 USD30. start_trial fired only after webhook trial
  activation (page then continued to dashboard).
- Server: one $0 USD trial receipt (INV003), no paid receipt. Sandbox subscription
  canceled immediately via sandbox API (200); cancel webhook returned rahim to Free.
  Restored exact live.env (cmp identical), PADDLE_ENV=production, both PM2 processes
  online, failsafe timer stopped; login/server.tagioo.com/pilot health 200.
  Pre-existing pending inbox event evt_01m4aqq53868yc80at19ewa046 untouched.

- 2026-12-10: Shopify app setup checks DEPLOYED (panel VPS 23de181, app container release-32c8943, verified on test store): panel deploy/shopify-purchase-dedup@3efb1ea (web-template + verify-tracking intents), app deploy/app-container-guide@9b57551 (checklist card, template download, GTM/embed check, tracking test). Deploy panel before app container.
