---
title: "Duplicate Conversions in Google Ads: Find and Fix"
description: "Duplicate conversions in Google Ads make your ads look twice as good. Find out which of four causes you have, add a transaction ID, and clean up safely."
category: Troubleshooting
art: marks | - Two purchase tags = counted twice | - Reloaded page = counted twice | + Same order ID = counted once
keyword: duplicate conversions in google ads
published: 2027-01-28
updated: 2027-01-28
summary: "A ROAS of 8 feels great. A ROAS of 4 is what you really have. Here's how to spot double counting and fix it without hurting your bids."
related: google-ads-primary-vs-secondary-conversions, ga4-duplicate-purchases, enhanced-conversions-not-working
featured: false
---
# Duplicate Conversions in Google Ads: Find and Fix

Your ROAS jumped from 4 to 8 overnight. You raised the budget. You told your partner. You may have opened a bottle of something.

Then you looked at the bank account.

If Google Ads shows twice the sales you made, it isn't a miracle. Something counts them twice.

**What causes duplicate conversions in Google Ads?** Duplicate conversions in Google Ads usually have one of two causes: two conversion actions both count the same purchase, or one tag fires twice for the same order. Set only one purchase action to primary, and send a unique transaction ID with every purchase. Google then ignores a second conversion with the same ID in the same conversion action.

> **Key takeaways**
> - The transaction ID only protects you **inside one conversion action**.
> - Two different purchase actions both count, **even with the same order ID**.
> - A **reloaded thank-you page** can count again if there's no ID.
> - The setting "One" isn't a fix for stores. It **hides real repeat orders**.
> - After the fix, lower your **ROAS target**, or your ads may stop spending.

In this guide, you'll find your cause and fix it in the right order. We'll also answer *"Should I count one or every conversion?"*

So, why the wait? Let's begin.

## How do you spot duplicate conversions in Google Ads?

Take one closed week, such as last Monday to Sunday.

1. Count the orders in your store that came from Google Ads. If you can't, use all orders.
2. In Google Ads, look at **Conversions** for the same week.
3. Segment by **Conversion action**.

| What you see | Meaning |
|---|---|
| Google Ads has **more conversions than all your orders** | Duplicates, almost certainly |
| Two purchase rows with **nearly equal numbers** | Two actions count the same sale |
| One purchase row, about **double** what you expect | The tag fires twice, or there's no transaction ID |
| A bit higher or lower | Normal. Dates and modeling differ |

> **Recommended article:** [Why your conversion numbers don't match](/blog/conversion-tracking-discrepancies)

## Which of the four causes do you have?

![Four causes. Two conversion actions both set to primary: keep one primary. Tag in the theme and in Tag Manager: remove one. Thank-you page reloaded: send a transaction ID. Browser and server send different IDs: use the same order ID.](/assets/blog/google-ads-duplicate-conversions-causes.svg "Fix the first cause before you look at the others. It's the most common one.")

### Cause 1: Two purchase actions are primary

This happens a lot. You have the Google Ads tag. You also imported `purchase` from GA4. Or an old app created its own action.

The transaction ID **doesn't help** here. Google compares IDs within the same conversion action, not between two.

**Fix:** open **Goals**, then **Conversions**, then **Summary**. Keep the best purchase action as primary. Set the others to secondary.

> **Recommended article:** [Primary vs secondary conversions](/blog/google-ads-primary-vs-secondary-conversions)

### Cause 2: The same tag is installed twice

Once by an app, once in Tag Manager, once in the theme by a freelancer in 2022.

**Fix:** open Tag Assistant, place a test order, and count the conversion hits on the thank-you page. More than one with the same label? Remove the extra source.

### Cause 3: The thank-you page is opened again

Shoppers reload the page. They click the link in the order email. Phones reopen old tabs.

**Fix:** send a transaction ID. [Google explains](https://support.google.com/google-ads/answer/6386790) that a second conversion with the same ID in the same action isn't counted.

### Cause 4: Browser and server send different IDs

Your browser tag sends `1042`. Your server sends `#1042`. To Google, those are two orders.

**Fix:** use exactly the same text in both places.

## How do you add a transaction ID?

In **Google Tag Manager**, open your Google Ads conversion tag and fill in **Transaction ID** with a variable that reads the order number. Never type a fixed value. If every order has the ID `12345`, Google counts one sale and throws away the rest.

In code, it looks like this:

```
gtag('event', 'conversion', {
  send_to: 'AW-XXXXXXXXX/label',
  value: 49.00,
  currency: 'USD',
  transaction_id: '1042'
});
```

Google's rules for the ID:

- **Unique** for every order.
- **64 characters** at most.
- **No personal data**, such as an email address.

You won't see the ID in Google Ads reports. Check it with Tag Assistant instead.

## Should you count "One" or "Every"?

| Setting | What it does | Use it for |
|---|---|---|
| **Every** | Counts each purchase after a click | Stores |
| **One** | Counts only the first after a click | Leads and signups |

Some people choose "One" to get rid of duplicates. Don't do that in a store. If a happy customer orders three times, you'd see one sale.

Google recommends a transaction ID for purchases.

## What should you do after the fix?

This is the part most guides skip. Your bidding has learned from wrong numbers.

1. **Write down the date.**
2. **Lower your target.** If sales were counted twice and your target ROAS was 800%, the honest one is closer to 400%. If you leave it, Google may slow down your ads, because it can't reach the target anymore.
3. **Change it in steps** if your budget is big.
4. **Wait for one or two conversion cycles** before you judge.
5. **Tell your boss or client first.** The report will look worse. The business won't be.

## How do you check that it works?

1. Place one test order through an ad preview link or a test address with a `gclid`.
2. **Reload** the thank-you page twice.
3. In Tag Assistant, confirm that every hit has the same transaction ID.
4. After a day or two, check that your conversion action counted it once.

## How do you set this up with Tagioo?

Tagioo sends the Google Ads purchase from your server container with the **order ID as the transaction ID**. The browser event and the backend copy use the same one.

Two things remain your job:

- Set the Tagioo purchase action to **primary**, and other purchase actions to **secondary**.
- Remove old Google Ads tags from your theme, plugins and apps.

Then look at your test order in **Purchase Inspector**. You can do this on the [Free plan](/pricing), with [WooCommerce](/woocommerce) or [Shopify](/shopify).

## Sources and further reading

- [Google Ads Help: Use a transaction ID to minimize duplicates](https://support.google.com/google-ads/answer/6386790): rules, setup and common errors
- [Google Ads Help: About conversion counting options](https://support.google.com/google-ads/answer/3438531): One or Every
- [Google Ads Help: Primary and secondary conversions](https://support.google.com/google-ads/answer/11461796): which action counts

## Related questions

### Does a transaction ID stop duplicates between GA4 and Google Ads?

No. They're separate conversion actions. Make one of them secondary.

### Can I delete duplicate conversions from the past?

You can't simply delete them from your reports. Fix the setup, note the date, and compare new weeks with new weeks.

### What is a transaction ID that starts with GG_?

It's an ID that Google created because your tag didn't send one. Send your real order number instead.

### Do duplicate conversions cost me money?

Not directly. But they make Smart Bidding pay more for each click than your sales can support.

### Why did my conversions drop after I added a transaction ID?

Either the duplicates are gone, or every order has the same ID. Check that the value changes with each order.
