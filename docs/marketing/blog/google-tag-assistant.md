---
title: "Google Tag Assistant: How to Test Your Tracking"
description: "Google Tag Assistant shows which Google tags fire on your store and what they send. Learn to run a full test order, read the results and spot five problems."
category: Google
art: steps | 1 = Connect your store | 2 = Place a test order | 3 = Read each event
keyword: google tag assistant
published: 2099-01-01
updated: 2099-01-01
summary: "A free tool that lets you watch your tracking work, one click at a time. Here's how to test a full order with it."
related: gtm-tag-not-firing, ga4-debugview-not-working, gtm-server-side-preview
featured: false
---
# Google Tag Assistant: How to Test Your Tracking

Your developer says: "Tracking is done."

Is it? How would you know? You can't see tags. They don't make a sound when they fail.

There's a free window into all of this, made by Google. You don't need to be technical. You only need ten minutes and a test order.

**What is Google Tag Assistant?** Google Tag Assistant is a free tool that shows which Google tags run on your website and what they send. You enter your store's address at tagassistant.google.com, click through your store, and see each event as it happens. It covers the Google tag, Tag Manager, GA4 and Google Ads. It doesn't check Meta or TikTok Pixels.

> **Key takeaways**
> - It's **free**, and you don't need the extension for a basic test.
> - It also switches on **debug mode**, so your events show in GA4's DebugView.
> - Test the **whole path**, from product page to thank-you page.
> - Check the **data**, not only that a tag fired.
> - For Meta and TikTok, use **their own** test tools.

In this guide, you'll test one complete order. We'll also answer *"Do I still need the Chrome extension?"*

So, why the wait? Let's begin.

## When do you need Google Tag Assistant?

| You want to check | Use |
|---|---|
| Google tag, GA4 or Google Ads on your site | **Tag Assistant** |
| An unpublished change in Tag Manager | **Preview** in Tag Manager. It opens Tag Assistant for you |
| What GA4 received | **DebugView** in GA4 |
| A server container | **Preview** in the server container |
| Meta Pixel | [Meta Ads Data Advisor](/blog/meta-pixel-helper-errors) (the former Pixel Helper) and Test Events |
| TikTok Pixel | TikTok Pixel Helper and Test Events |

## How do you connect your store?

1. Use Chrome without an ad blocker.
2. Go to **tagassistant.google.com**.
3. Click **Add domain** and enter your full address, with `https://`.
4. Click **Connect**. Your store opens in a new window or tab.
5. Look for the small **Connected** box in the corner of your store.
6. Go back to the Tag Assistant tab and click **Continue**.

Tag Assistant adds `_dbg` or `gtm_debug` to your address. That's normal, and shoppers don't see it.

If the page breaks because of the extra code, uncheck the option to **include the debug signal in the URL**, and try again.

Google's own video shows it:

@[youtube](cBDVoANoQfg "How to use Tag Assistant to verify your Google Tag implementation (Google Analytics)" 2024-09-06)

## How do you test a full order?

Go through your store like a customer. After each step, look at the event list on the left.

![Five steps of a test order and the event you should see at each one: product page view_item, cart add_to_cart, checkout begin_checkout, thank-you page purchase, reload no new purchase with a different ID.](/assets/blog/google-tag-assistant-test-order.svg "If a step is missing, you've found where your tracking breaks.")

| Step | Event you should see | What to check |
|---|---|---|
| Open a product | `view_item` | Right product ID and price |
| Add it to the cart | `add_to_cart` | It appears **once** |
| Start the checkout | `begin_checkout` | All products are in it |
| Finish the order | `purchase` | Order ID, value, currency, items |
| Reload the page | Nothing new, or the **same** order ID | No second ID |

Click an event, open the tag, and look at the values. A purchase that fires with a value of 0 is still a broken purchase.

## What do the results mean?

### No tags found

Your page doesn't have a Google tag, or it's blocked. Turn off extensions, accept cookies, and try again. If it's still empty, the tag isn't on that page.

### Two Google tags with the same ID

You'll probably count everything twice. Look in your theme, your plugins and Tag Manager. Keep one.

### Tags fire, but consent says "denied"

Open the **Consent** tab for an event. If you accepted and it still says denied, your banner isn't passing the choice on.

### "Tag didn't fire" for Google Ads

Compare the conversion ID and label with the ones in Google Ads. Then check the trigger.

> **Recommended article:** [GTM tag not firing: 9 causes](/blog/gtm-tag-not-firing)

### A warning about a missing Google tag or destination tag

An event was sent before the main tag loaded. In Tag Manager, let the main tag fire on **Initialization - All Pages**.

## Do you still need the Chrome extension?

Not for a normal test. [Google recommends it](https://support.google.com/tagassistant/answer/10039345) for special cases:

- Your checkout opens in a **pop-up** or a new tab.
- Your tag sits inside an **iframe**.
- You want to test **several windows** in one session.

The old "Legacy" and "Companion" extensions are now one extension.

## How do you share a problem with your developer?

Don't send a photo of your screen. Tag Assistant can **export** the session as a file. Your developer opens it and sees every event and value.

Look through it first. A test order can contain your name, email and address. Use test details, not a real customer's order.

## What can't Tag Assistant tell you?

- **What happens on your server.** If your server sends a purchase, the browser doesn't see it.
- **Why real visitors are missing.** Your test browser has no ad blocker and says yes to cookies. Theirs may not.
- **Whether Google counted the sale.** It shows what was sent. The reports follow later.

> **Recommended article:** [GA4 not tracking purchases](/blog/ga4-not-tracking-purchases)

## How do you set this up with Tagioo?

Use Tag Assistant for the browser half and Tagioo for the server half:

1. Connect your store with Tag Assistant and place a test order.
2. Check that the GA4 request goes to **your tracking domain**, such as `track.yourstore.com`.
3. Open **Event Logs** in Tagioo and look for the same events.
4. Open the order in **Purchase Inspector**.

If the browser part is fine and the server part is empty, you know where to look. Start on the [Free plan](/pricing), or run your site through the free [tracking checker](/website-tracking-checker) first.

## Sources and further reading

- [Google: About Tag Assistant](https://support.google.com/tagassistant/answer/10039345): features and the extension
- [Google Tag Manager Help: Preview and debug containers](https://support.google.com/tagmanager/answer/6107056): testing unpublished changes

## Related questions

### Is Google Tag Assistant free?

Yes. You need a Google Account for some features, but not a paid plan.

### Does Tag Assistant work with Shopify checkout?

It can show tags on pages where they load. Shopify runs many tracking codes in a protected area at checkout, so some events may not appear. Check them in GA4's DebugView too.

### Can I use Tag Assistant on my phone?

The website is made for a computer. For phone tests, use GA4's DebugView or your server's event log.

### Will my test order count in my reports?

Yes. It's a real event. Note the order ID so you can explain it later.

### Can other people see my debug session?

No. It only runs in your browser, unless you share a link or an export.
