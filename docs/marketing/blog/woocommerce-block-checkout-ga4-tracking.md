---
title: "WooCommerce Block Checkout Tracking in GA4: Why Events Disappear"
seoTitle: "WooCommerce Block Checkout GA4 Tracking: Fix It"
description: "WooCommerce block checkout tracking broken in GA4? Old plugins listen to hooks that the new checkout doesn't use. Find the missing events and fix them today."
category: Troubleshooting
art: flow | Old hook = Silent | Block event = Works | GA4 = Sees it again
keyword: woocommerce block checkout tracking
published: 2027-01-08
updated: 2027-01-08
summary: "Your new checkout looks great. Your old tracking plugin is waiting for a page that's gone."
related: woocommerce-ga4-setup, woocommerce-purchase-tracking-checklist, missing-purchases-thank-you-page
featured: false
---
# WooCommerce Block Checkout Tracking in GA4: Why Events Disappear

You switched to the new WooCommerce checkout. It's faster and looks better on phones.

Then you open GA4. `begin_checkout`: zero. `add_payment_info`: zero. Purchases: some.

Did people stop buying? No. Your tracking plugin is waiting for a page that no longer exists.

**Why does WooCommerce block checkout tracking break?** WooCommerce block checkout tracking breaks because the new Cart and Checkout blocks don't use many of the old PHP hooks. A plugin that waits for `woocommerce_before_checkout_form`, for example, never hears anything. To fix it, update your tracking plugin to a version that supports blocks, or use one that listens to the block events and saves the order through the Store API.

> **Key takeaways**
> - The block checkout is the **default for new shops** since WooCommerce 8.3 (November 2023).
> - **Checkout steps** break first. Purchases often keep working, which hides the problem.
> - A custom thank-you page can **remove the hook** that your purchase event needs.
> - You can go back to the **classic checkout** with one click while you fix it.
> - A purchase sent from the **backend** doesn't care about the checkout's design.

In this guide, you'll find out what's missing and why. We'll also answer *"Should I go back to the old checkout?"*

So, why the wait? Let's begin.

## Do you have the block checkout or the classic one?

Open **Pages → Checkout** in WordPress and look at the content:

- You see `[woocommerce_checkout]`: that's the **classic** checkout.
- You see a form made of blocks, with fields and a payment section: that's the **block** checkout.

According to [WooCommerce](https://woocommerce.com/document/woocommerce-store-editing/customizing-cart-and-checkout/), shops that started after version 8.3, in November 2023, get the blocks by default. Older shops keep the classic version until someone changes it. That someone may have been a theme, an agency, or you on a Sunday evening.

## What does the new checkout change for tracking?

The old checkout was a PHP page. On the way, it called out to every plugin: *"The form starts now! The customer reached the payment!"* These calls are named hooks.

The new checkout is an app in the browser. It talks to WooCommerce through an interface called the Store API. Many of the old calls no longer happen.

WooCommerce keeps a [public list of hooks](https://developer.woocommerce.com/docs/block-development/reference/hooks/hook-alternatives/) and their status. Some examples:

![Which old hooks still work in the block checkout? Tracking plugins often use the ones that don't. woocommerce_before_cart: Used for view_cart, In the block checkout Not supported. woocommerce_before_checkout_form: Used for begin_checkout, In the block checkout Not supported. woocommerce_review_order_before_payment: Used for add_payment_info, In the block checkout Not supported. woocommerce_payment_complete: Used for Backend purchase, In the block checkout Works, it belongs to the order.](/assets/blog/woocommerce-block-checkout-ga4-tracking-hooks.svg "The page hooks are gone. The order hooks stay.")

This is why the damage looks so strange. The first steps disappear, and the purchase may still be there.

## Which events are missing in your shop?

Test it once, in this order:

1. Open your shop in a private window with your ad blocker off.
2. Open GA4 **DebugView** in another tab. You need debug mode, for example with Google's Tag Assistant.
3. Add a product to the cart. Do you see `add_to_cart`?
4. Open the cart. Do you see `view_cart`?
5. Open the checkout. Do you see `begin_checkout`?
6. Choose shipping and payment and place the order. Do you see `add_shipping_info`, `add_payment_info` and `purchase`?

Write down each step:

| Event | Seen? | If not |
|---|---|---|
| `add_to_cart` | | The mini cart or product block isn't supported |
| `view_cart` | | The Cart block isn't supported |
| `begin_checkout` | | The Checkout block isn't supported |
| `add_payment_info` | | The plugin waits for the old form |
| `purchase` | | Look at your thank-you page, see below |

> **Recommended article:** [GA4 DebugView not working? Try this](/blog/ga4-debugview-not-working)

## Why is the purchase missing, too?

Usually because of the **thank-you page**.

With a block theme, you can edit the order confirmation page. Many plugins need a hook called `woocommerce_thankyou` there. In the new page, this hook is called by one single block, named **Additional Information**. It looks empty and useless in the editor.

So people delete it. And with it, they delete their purchase tracking.

**How to check:** go to **Appearance → Editor → Templates → Order Confirmation**. Is the Additional Information block still there? If not, add it again and place a test order.

Other reasons are the same as before: a payment page that doesn't return, an ad blocker, or a redirect to your own thank-you page. We cover them in [missing purchases on the thank-you page](/blog/missing-purchases-thank-you-page).

## How do you fix WooCommerce block checkout tracking?

### Fix 1: Update your tracking plugin

Read its changelog and search for "block checkout" or "Checkout block". Many plugins added support long ago, and yours may just be old.

WooCommerce also helps. In the editor, select the Checkout block. If an active plugin has declared itself incompatible, you can see a warning there. No warning doesn't mean that it works, though. Only a test order does.

### Fix 2: Switch back to the classic checkout for now

This is the fast way if you're losing data today. Select the Checkout block, click the transform button in its toolbar and choose **Classic Shortcode**. Do the same for the cart, because the two belong together.

It's a bandage, not a cure. But it gives you time to look for a better plugin.

### Fix 3: Use a plugin that knows both checkouts

A good plugin listens to the browser events of the blocks and saves the visitor's details when the order is created through the Store API. Ask the maker these two questions:

- *"Do you send `begin_checkout` and `add_payment_info` in the block checkout?"*
- *"Do you save the click ID with the order in the block checkout?"*

The second one matters for your ads. Without the click ID, a purchase from the backend can't be connected with an ad so easily.

### Fix 4: Send the purchase from the backend

The backend sees the order itself. It doesn't matter if the checkout is classic, made of blocks, or made by a page builder.

![Why the backend doesn't care about your checkout Both checkouts end in the same place: a WooCommerce order. Classic checkout: Old form (PHP hooks), then WooCommerce order (paid or Processing), then Purchase (sent from the backend). Block checkout: New form (Store API), then WooCommerce order (paid or Processing), then Purchase (sent from the backend).](/assets/blog/woocommerce-block-checkout-ga4-tracking-back.svg "Two roads, one order.")

## Should you go back to the old checkout for good?

We wouldn't. The blocks are where WooCommerce puts its work, and new shops get them by default. Sooner or later, you'd have to do this again.

Go back only while you fix your tracking, or if an important payment method doesn't support the blocks yet.

## How do you set this up with Tagioo?

The [Tagioo plugin](https://wordpress.org/plugins/tagioo-for-woocommerce/) supports both checkouts:

- **Cart block:** products added and removed are tracked.
- **Checkout block:** checkout start, shipping and payment steps are tracked.
- **Thank-you page:** if the usual hook is missing, the plugin looks for the order in the page address and still sends the purchase.
- **Click details** are saved with the order in both checkouts.
- **Backend purchase:** on paid plans, when the order is paid or set to Processing.

Install it, turn off GA4 in your old plugin so nothing is counted twice, and place one test order. You'll see each step in **Event Logs**. The [Free plan](/pricing) is enough for this test.

Still choosing a tool? Here are the [best WooCommerce tracking tools](/blog/best-woocommerce-server-side-tracking-tools), and for hosts, [Tagioo vs Stape vs Elevar](/blog/tagioo-vs-stape-vs-elevar).

## Sources and further reading

- [WooCommerce: Cart and Checkout blocks](https://woocommerce.com/document/woocommerce-store-editing/customizing-cart-and-checkout/): defaults, classic version and warnings
- [WooCommerce developer docs: Hook alternatives](https://developer.woocommerce.com/docs/block-development/reference/hooks/hook-alternatives/): which hooks are supported
- [WooCommerce source code: Additional Information block](https://github.com/woocommerce/woocommerce/blob/trunk/plugins/woocommerce/src/Blocks/BlockTypes/OrderConfirmation/AdditionalInformation.php): where the thank-you hook is called

## Related questions

### Does GA4 work with the WooCommerce block checkout?

Yes. GA4 doesn't care about your checkout. Your plugin has to support it.

### Why do I see purchases but no begin_checkout?

The purchase comes from the thank-you page or the backend. The checkout step needs a hook that the block checkout doesn't call.

### How do I know if my plugin supports the blocks?

Read the changelog, ask the maker, and place a test order. The test order is the only real proof.

### Will I lose data if I switch back to classic?

You keep your orders and settings. Events that were missed in GA4 stay missing.

### Does this affect the Meta Pixel, too?

Yes. `InitiateCheckout` and `AddPaymentInfo` disappear for the same reason. See [Meta Pixel not working on WooCommerce](/blog/meta-pixel-not-working-woocommerce).

### Can I use Google Tag Manager instead of a plugin?

You still need something that puts the checkout data into the data layer. Tag Manager can't guess the order total.
