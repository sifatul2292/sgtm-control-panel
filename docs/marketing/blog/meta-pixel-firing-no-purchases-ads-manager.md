---
title: "Meta Pixel Fires, but No Purchases in Ads Manager? 8 Reasons"
seoTitle: "Meta Pixel Firing but No Purchases in Ads Manager"
description: "Meta Pixel firing but no purchases in Ads Manager? The event arrives, but no ad gets the credit. Check these 8 reasons in order, from date range to dataset."
category: Meta
art: bars | Shop orders = 100 | Events Manager = 90 | Ads Manager = 35 | ~ Example numbers
keyword: meta pixel firing but no purchases
published: 2027-01-12
updated: 2027-01-12
summary: "The Pixel says yes. Ads Manager says no. Both can be right at the same time."
related: meta-purchases-not-matching-shopify, attribution-windows-meta-google-tiktok-ga4, event-match-quality
featured: false
---
# Meta Pixel Fires, but No Purchases in Ads Manager? 8 Reasons

You placed a test order. The Pixel fired. Events Manager shows the purchase, green and happy.

Then you open Ads Manager, and the purchase column is empty.

Is Meta broken? Usually not. You're looking at two different questions. *"Did a purchase arrive?"* and *"Did an ad cause it?"*

**Why is the Meta Pixel firing but no purchases show in Ads Manager?** If the Meta Pixel is firing but no purchases show in Ads Manager, Meta received the sale but didn't connect it with one of your ads. Typical reasons are a purchase without an ad click, a different dataset in the ad set, a missing column, a short attribution window, or too few customer details for a match. Check the dataset first, then the time range and the attribution setting.

> **Key takeaways**
> - **Events Manager** counts what arrives. **Ads Manager** counts what belongs to an ad.
> - Your **own test order** normally doesn't show up. You didn't click your ad.
> - Look at the **dataset in the ad set** before anything else.
> - Meta needs **customer details** to find the person who saw the ad.
> - A gap is normal. **Zero** over several days with many orders is not.

In this guide, you'll check eight reasons in the right order. We'll also answer *"How long does it take until a purchase shows up?"*

So, why the wait? Let's begin.

## Events Manager or Ads Manager: what's the difference?

![What has to happen before Ads Manager counts a sale The first two steps are tracking. The last two are attribution. Purchase happens (in your shop), then Event arrives (Events Manager counts it), then Meta finds the person (with email, click ID, cookies), then An ad gets the credit (Ads Manager counts it).](/assets/blog/meta-pixel-firing-no-purchases-ads-manager-path.svg "Your Pixel is only responsible for step two.")

If 100 people buy and 35 of them came from your ads, Ads Manager should show about 35, not 100. The other 65 came from Google, from your newsletter or from their own memory.

So first ask yourself: did anybody buy after clicking an ad? If your campaign had 20 clicks and no sale, an empty column is the truth.

## Meta Pixel firing but no purchases: which of the 8 reasons is yours?

| # | Reason | How fast to check |
|---|---|---|
| 1 | It was your own test order | 10 seconds |
| 2 | The column or the date is wrong | 1 minute |
| 3 | The ad set uses another dataset | 2 minutes |
| 4 | The purchase came too late | 2 minutes |
| 5 | Meta can't match the person | 5 minutes |
| 6 | The click ID is lost on the way | 5 minutes |
| 7 | The event isn't a real "Purchase" | 3 minutes |
| 8 | Only the browser sends data | 5 minutes |

### 1. It was your own test order

You typed your shop's address and bought something. There was no ad, so there's no ad to credit. Everything is fine.

You can only test this part with a real ad and a real click. For checking the event itself, Events Manager is the right place.

### 2. The column or the date is wrong

- Add the column **Purchases** under **Columns → Customize**. The standard view may show "Results", and that can be link clicks.
- Set the date to the last seven days, not today.
- Remove filters. Look at all campaigns, also the paused ones.

Also remember that Meta normally shows a sale on the day of the **click or view**, not on the day of the order. A sale from today can appear on last Thursday.

### 3. The ad set uses another dataset

This is the classic. Your shop sends to dataset A, but the ad set is waiting for dataset B, maybe from an old agency.

1. In Ads Manager, open the ad set and look at the **conversion** section. Which dataset is there, and which event?
2. In the ad, scroll to **Tracking**. Is **website events** turned on, with the same dataset?
3. Compare the ID with the one in your shop.

Different numbers? You've found it.

### 4. The purchase came too late

Meta only gives credit inside a time window. The usual setting is seven days after a click and one day after a view.

Do you sell sofas? People think about them for three weeks. Then many purchases fall outside of the window, although the ad started everything.

In Ads Manager, you can compare attribution settings and see how the numbers change. We explain the windows of all platforms [here](/blog/attribution-windows-meta-google-tiktok-ga4).

### 5. Meta can't match the person

The purchase arrives, but anonymously. Meta doesn't know who it was, so it can't find the ad.

Open the purchase event in Events Manager and look at **Event Match Quality**. If it's low, send more details with consent: email, phone, name, city, country and an external ID.

> **Recommended article:** [Event Match Quality: what's a good score?](/blog/event-match-quality)

### 6. The click ID is lost on the way

When somebody clicks your ad, Meta adds `fbclid` to the address. Your website should save it. If a redirect removes it, the best clue is gone.

**Quick test:** open your shop with `?fbclid=test123` at the end of the address. Is it still there after the page has loaded? If your shop jumps to another address without it, repair the redirect.

### 7. The event isn't a real "Purchase"

Meta knows the event `Purchase`, written exactly like this. If your tag sends `purchase_complete` or `Order`, it's a custom event. It arrives, but the purchase column stays empty.

Also check the **value** and the **currency**. Without them, you may see a purchase, but no revenue and no ROAS.

### 8. Only the browser sends data

A pixel in the browser loses purchases to blockers, privacy settings and closed tabs. Then even Events Manager has fewer sales than your shop.

Compare them for 14 days. If a large part is missing, add the Conversions API. It sends the purchase from a server, and it often has better customer details as well.

## How do you check it in the right order?

![From an empty column to the reason Four questions, top to bottom. 1. Are purchases missing in Events Manager, too? If yes: Tracking problem, Go to reasons 7 and 8. 2. Does the ad set use another dataset? If yes: Change it, Then wait for new sales. 3. Is your match quality low, or is fbclid lost? If yes: Send better details, Reasons 5 and 6. 4. Did nobody buy within seven days after a click? If yes: Meta is right, Look at the ad, the price and the page.](/assets/blog/meta-pixel-firing-no-purchases-ads-manager-order.svg "Only the first three are technical problems.")

The last answer isn't fun, but it's important. Sometimes the tracking is fine, and the ad doesn't sell.

## How long does it take until a purchase shows up?

Events Manager is fast, often within minutes. Ads Manager can take longer, and numbers of the last days still change.

So judge a campaign with days that are at least **seven days old**. For yesterday, use your shop's orders.

## What shouldn't you do?

- **Don't create a new dataset.** You'd lose the history, and the problem would move with you.
- **Don't install a second pixel** to be safe. Then you count sales twice.
- **Don't change the attribution setting** only to get nicer numbers. The sales stay the same.
- **Don't stop the campaign after one day.** Wait for the window.

> **Recommended article:** [Why Meta purchases don't match your Shopify orders](/blog/meta-purchases-not-matching-shopify)

## How do you set this up with Tagioo?

Tagioo can help with reasons 5 to 8. The first four are in your ad account.

- The purchase goes to Meta from the browser **and** from your tracking server, with one shared order ID.
- Customer details from the order are added and hashed before they're sent, when consent allows it.
- Meta's click ID and cookies are saved, so a later purchase can still carry them.
- In **Event Logs**, you can open an order and see what was sent.

Start with the [Shopify app](https://apps.shopify.com/tagioo-tracking) or the [WooCommerce plugin](https://wordpress.org/plugins/tagioo-for-woocommerce/) on the [Free plan](/pricing). What no tool can do: give an ad the credit for a sale it didn't bring. If you compare tools, begin with [Tagioo vs Stape vs Elevar](/blog/tagioo-vs-stape-vs-elevar).

## Sources and further reading

- [Meta: Conversions API best practices](https://developers.facebook.com/docs/marketing-api/conversions-api/best-practices/): which details help with matching
- [Meta: Pixel reference](https://developers.facebook.com/docs/meta-pixel/reference): the exact event names
- [Meta: fbp and fbc](https://developers.facebook.com/docs/marketing-api/conversions-api/parameters/fbp-and-fbc): how the click ID is stored

## Related questions

### Why does Events Manager show purchases but Ads Manager doesn't?

Events Manager counts all purchases that arrive. Ads Manager only counts those that Meta connects with an ad.

### Why doesn't my test purchase show in Ads Manager?

Because you didn't come from an ad. Use Test events in Events Manager to check it.

### Do I need the Conversions API to see purchases?

No, but it helps. It brings purchases that the browser loses, often with better customer details.

### Why do I see purchases but no ROAS?

The value or the currency is probably missing in the event. Check the event details in Events Manager.

### Can the wrong ad account be the reason?

Yes. The dataset must be connected to the ad account that runs your ads. Check this in the business settings.

### How big may the gap be?

There's no fixed number. If half of your buyers come from other channels, Ads Manager can show half of your orders, and everything is right.
