# Shopify Billing API + founding offer + tagioo.com handover

Status 2026-12-06: LIVE. Panel deployed (VPS 3b46917, GitHub cacf5d7); owner switched the live app to manual pricing; app deployed (image release-5b3e4c7, Shopify version tagioo-server-side-tracking-5).

## App deploy (2026-12-06)

- VPS app repo tracks `fix/shopify-codeless-connect` (not GitHub main). Billing commits rebased onto it as branch `feat/billing-api-live` (2e31480, 9146502, 5b3e4c7); cherry-picked on VPS main (a292ad6). 40/40 app tests in the image.
- Canary on 3201 with a DB copy, then swap: live container `tagioo-shopify-app` = `release-667d62e` (app commit 4f6487c: paused banner in connection section, pause reason cancelled/limit; cancel modal from 5c59b90); rollback containers `-before-667d62e` (release-240709b), `-before-240709b` (release-0afda5d), `-before-0afda5d` (release-a04d77a), `-before-a04d77a` (release-170932e), `-before-170932e` (release-5e36228), `-before-5e36228` (release-5b3e4c7) and `-before-5b3e4c7` (release-5c151a8, pre-Billing-API). DB + env backup dir in `/root/.tagioo-billing-backup-dir`.
- Rollback to pre-Billing-API: `docker stop tagioo-shopify-app && docker rename tagioo-shopify-app tagioo-shopify-app-bad && docker rename tagioo-shopify-app-before-5b3e4c7 tagioo-shopify-app && docker start tagioo-shopify-app`. Billing would then need Managed Pricing back on.
- `shopify app deploy --config shopify.app.toml --allow-updates` from the `feat/billing-api-live` worktree → version tagioo-server-side-tracking-5 (adds app_subscriptions/update webhook).
- Not exercised in production yet: a real connect → choose plan → approval round-trip. First run = the owner's video recording on a development store (test charge).

## Panel deploy (2026-12-06)

- VPS server.js was ahead of GitHub (refactored `connectShopifyContainerLocked`, `shopifyAppWorkspaceFor`, verified handoff). Applied with `git apply --3way` in a temp worktree; 3 conflicts resolved by keeping the VPS code and inserting only the handover/billing-offer lines. VPS-only `test/shopify-app-connect.test.js` got the new vm stubs.
- Shopify/Paddle vm tests: same 2 failures as before the deploy (paddle #6, container-per-store "dashboard sends Shopify merchants" #48), nothing new.
- `.env`: `FOUNDING_OFFER_LIMIT=100000` (owner: "25" is marketing only; no real cap). Backups: /root/server.js.before-cacf5d7, /root/shopify-billing.js.before-cacf5d7, /root/.env.before-founding-limit.
- Rollback: `git reset --hard 94a7934` on the VPS + restore .env backup + `pm2 restart sgtm-control-panel --update-env`.
- Owner to check: the 3 Paddle founding discounts have no 25-use limit in the Paddle dashboard.

## Dev-store test (2026-12-05) — PASSED

Separate Dev Dashboard app "Tagioo Billing Test" (client id 8261a9fc…91f3, public distribution, never submitted), config `shopify.app.billing-test.toml` (untracked, in the app worktree), installed on tagioo-test-store, talking to a local stand-in panel. Live app "Tagioo Server-Side Tracking" untouched (still updated Nov 17).
- Founding: approval page showed $30.00 → $3.00, "$27.00 off 1 charge"; Tagioo got plan Starter, founding true (return page + app_subscriptions/update webhook).
- Handover: approval page showed "20-day free trial ending Dec 25", $30, no discount; Tagioo got Starter, founding false, cycleEnd = trial end.
- Free: in-app cancel cancels the Shopify charge and reports Free at once.
- Fixed from the test (app commit dbb96a9): trial cycle end, cancel skipping grace, handover banner.
- Note: orders/paid needs protected-customer-data approval, so the test config omits it. Delete the test app when done.

## What it does

| Merchant path | Result |
|---|---|
| Finds Tagioo in the Shopify app, picks a plan there | Shopify charge created by the app. Founding stores: first 30 days $3, then the regular price (one-interval discount). Workspace + one-click dashboard login already existed. |
| Paid on tagioo.com (Paddle card or bKash/Nagad), then installs the app | Plan stays active. Picking a plan in the app creates the Shopify charge with trial days up to the paid date: no second payment. On approval the panel cancels the Paddle renewal (`effective_from: next_billing_period`). Shopify bills the regular price when the paid period ends. |
| Founding limit | One shared count of 25 across Paddle and Shopify (`tenant.foundingOffer`; Shopify claims use `discountId: "shopify:<shop>"`). Once per store. |

## Code

- Panel (uncommitted in this checkout; `server.js` also holds unrelated Free-grace work):
  - `shopify-billing.js`: `shopifyHandoverFor`, `shopifyFoundingEligible`, adoption no longer blocks a paid tagioo.com plan, plan link → app page in Shopify admin, `founding` in billing state.
  - `server.js`: `adoptShopifyBilling` / `redeemShopifyConnectionCode` record `tenant.shopifyHandover`; `shopifyBillingOffer` + intent `billing-offer` on `/api/integrations/shopify/workspace`; `syncShopifySubscription` accepts the Shopify plan during a handover, claims founding, then `finishPaddleHandover` cancels Paddle (failure kept in `shopifyHandover.paddleCancelError`); Paddle webhooks ignore a workspace now billed by Shopify (a late Paddle charge is flagged as `paddleChargedAfterHandover` for a refund).
- Shopify app: branch `feat/billing-api` (worktree `../tagioo-shopify-app-billing`, commits 27e5734 + dbb96a9). In-app plan picker, `appSubscriptionCreate` / `appSubscriptionCancel`, Admin API `currentAppInstallation` sync, `app_subscriptions/update` webhook, automatic test charges on development/review stores.

## Rollout order

1. (Optional) Ask Shopify Partner Support whether switching to manual pricing needs a review. A staff answer on the forum said no, but it predates the rename to Shopify App Pricing.
2. ~~Deploy the panel changes.~~ Done 2026-12-06.
3. Test on a development store with a separate dev app set to manual pricing (`shopify app config link`): founding $3 charge, Paddle-paid handover (trial days, Paddle cancel), Free downgrade, webhook sync.
4. Partner Dashboard → Tagioo Tracking → Pricing: switch to manual pricing. Update the listing pricing text (founding $3 first month).
5. Deploy the app image (canary on 3201, keep `-before-<sha>`), then `shopify app deploy --allow-updates` for the new webhook.
6. App env: `SHOPIFY_BILLING_ENABLED=true`. `SHOPIFY_PARTNER_*` vars are no longer used. Do not set `SHOPIFY_BILLING_TEST` in production.

## Check before going live

- Paddle API key can cancel subscriptions (`POST /subscriptions/{id}/cancel`). If it gets 403, cancel by hand in Paddle when `shopifyHandover.paddleCancelError` is set.
- Shopify trial days are capped at 31 in the app.
- First live attempt failed: "Cannot use the Billing API (to create charges) when on Shopify App Pricing" — the pricing switch had not saved. Fixed 2026-12-06 in Partners → app → Pricing → Settings → Manual pricing (legacy). Manual pricing listing shows 0/4 public plans: listing display plans need re-adding.

## Cancel = pause (2026-12-06)

- Panel commit 42ad339 (branch `feature/shopify-cancel-pause`; VPS deploy commit 8709707, backup `/root/server.js.before-42ad339`): a paid Shopify plan that drops to Free while the store is still connected sets `tenant.shopifyPausedAt`, `free_capped`, and stops the sGTM container. No new 15K Free cycle; the Free-tier sweep keeps it paused past rollover and retries a failed stop. Approving a plan again clears it and starts the container. Uninstall (status `disconnected`) keeps the old Free behaviour.
- The billing offer returns `paused`; the app shows "Tracking paused" and "Resume with <plan>". Cancel needs a confirm in an s-modal.
- Also applies when a charge lapses (subscription missing after the 24h grace), not only an explicit cancel.
- 2026-12-07 polish: panel 1bedf29 (VPS 4516749, app.js?v=132; backups `/root/*.before-1bedf29`): offer `paused` is now "cancelled" | "limit" | ""; tagioo.com dashboard shows a paused banner when `shopifyPaused`. Tested on test-app-dec-6: confirm, cancel -> container stopped, resume $50 (no second $3) -> container healthy.
- Open: Shopify admin showed "$50/month starting Feb 4" on a founding sub created Dec 6 (next charge Jan 5). May mean the $27 discount covers 2 charges; check `discount.remainingDurationInIntervals` on the next real founding sub.
