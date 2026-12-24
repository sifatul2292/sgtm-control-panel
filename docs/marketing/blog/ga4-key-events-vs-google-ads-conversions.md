---
title: "GA4 Key Events vs Conversions: The Difference"
description: "GA4 key events and Google Ads conversions sound alike but do different jobs. See which one to use for bidding, how to import a key event, and why counts differ."
category: Google
art: flow | Event = add to cart | Key event = purchase in GA4 | Conversion = used in Google Ads
keyword: ga4 key events vs conversions
published: 2027-01-24
updated: 2027-01-24
summary: "GA4 used to have conversions. Then it had key events. Google Ads still has conversions. Let's sort this out in five minutes."
related: google-ads-primary-vs-secondary-conversions, google-ads-duplicate-conversions, conversion-tracking-discrepancies
featured: false
---
# GA4 Key Events vs Conversions: The Difference

You followed an old tutorial. "Open GA4 and click Conversions."

There's no such button. There's something called **key events**. And in Google Ads, there's still something called conversions.

Are they the same thing with two names? Almost. The "almost" costs people money.

**What's the difference between GA4 key events and conversions?** For GA4 key events vs conversions, think of who uses them. A key event is an important action in GA4, such as a purchase, from any traffic source. A conversion is an action in Google Ads that you use for ad reports and bidding. You can create a Google Ads conversion from a GA4 key event, but it doesn't happen by itself.

> **Key takeaways**
> - **Event:** anything a visitor does. **Key event:** an important one. **Conversion:** an important one that Google Ads uses.
> - A key event **doesn't reach Google Ads** until you create a conversion from it.
> - Use **one source** for purchases in Google Ads: the Ads tag or the GA4 import.
> - An imported conversion starts as **secondary**, so it doesn't steer your bids yet.
> - The two counts rarely match, even when all is well.

In this guide, you'll learn which one to use and how to connect them. We'll also answer *"Should I import GA4 purchases or use the Google Ads tag?"*

So, why the wait? Let's begin.

## GA4 key events vs conversions: what does each word mean?

![Three steps. Event: every action GA4 collects, such as page_view or add_to_cart. Key event: an event you marked as important, such as purchase. Google Ads conversion: created from a key event or from a Google Ads tag, used for ad reports and bidding.](/assets/blog/ga4-key-events-vs-google-ads-conversions-steps.svg "Each step is a choice you make. Nothing moves to the right by itself.")

| | GA4 event | GA4 key event | Google Ads conversion |
|---|---|---|---|
| **Where** | GA4 | GA4 | Google Ads |
| **Example** | `add_to_cart` | `purchase` | "Purchase" |
| **Counts traffic from** | Everywhere | Everywhere | Google Ads |
| **Used for bidding** | No | No | Yes, if it's primary |
| **You create it by** | Sending it | Marking it with a star or switch | Adding an Ads tag or using a key event |

Google changed the name in 2024 so that "conversion" means the same thing in both products.

## How do you mark a key event?

1. In GA4, open **Admin**, then **Events** under Data display.
2. Find your event in the list.
3. Click the switch or star to **mark it as a key event**.

`purchase` is already a key event. A new event has to happen once before it appears in the list.

Don't mark everything. If page views, scrolls and purchases are all "key", none of them is.

## How do you use a key event in Google Ads?

You need three things first: linked accounts, auto-tagging switched on in Google Ads, and enough rights in both. Google asks for at least the Marketer role in GA4.

1. In Google Ads, open **Goals**, then **Conversions**, then **Summary**.
2. Click **New conversion action** and choose to import from Google Analytics.
3. Select your **web** property and the `purchase` event.
4. Save, and open the new conversion action.
5. Decide: **primary** or **secondary**.

You can also start in GA4, under **Advertising**, then **Conversion management**.

Loves Data shows the import step by step:

@[youtube](RKgJLjSzdYE "Google Ads: Import Key Events From Google Analytics (Loves Data)" 2024-07-02)

## Should you import GA4 purchases or use the Google Ads tag?

| | GA4 import | Google Ads tag |
|---|---|---|
| **Setup** | Quick, if GA4 already works | One more tag |
| **Speed in Google Ads** | Slower | Faster |
| **Enhanced conversions** | Depends on your GA4 user-data setup | Built for it |
| **Cart data** | Supported | Supported |
| **If GA4 breaks** | Google Ads breaks too | Keeps working |

**My advice for a store that spends money on ads:** use the Google Ads tag as primary. Import the GA4 purchase as secondary, so you can compare.

Just starting out with a small budget? The GA4 import is fine. Make it primary, and don't add a second purchase action.

> **Recommended article:** [Primary vs secondary conversions](/blog/google-ads-primary-vs-secondary-conversions)

## Why don't the numbers match?

Say GA4 shows 50 purchases from Google Ads and Google Ads shows 58 conversions. These are normal reasons:

- **Different dates.** Google Ads puts the sale on the day of the **click**. GA4 puts it on the day of the **purchase**.
- **Different credit.** Google Ads only knows Google's ads. GA4 also sees email, search and social.
- **Different counting.** Google Ads can count one or every conversion after a click.
- **Modeling.** Google Ads can estimate conversions it couldn't observe.
- **Views.** Some video campaigns count people who watched without clicking.

If one is **double** the other, that isn't a normal gap. Look for two primary purchase actions.

> **Recommended article:** [Duplicate conversions in Google Ads](/blog/google-ads-duplicate-conversions)

## Three mistakes to avoid

1. **Two purchase actions set to primary.** Every order counts twice, and bidding thinks your ads are twice as good.
2. **Importing add_to_cart as primary.** Google finds people who fill carts.
3. **Renaming the event.** If your purchase event is called `order_done`, you lose GA4's ecommerce reports. Keep `purchase`.

## How do you set this up with Tagioo?

Tagioo's template covers both sides:

- GA4 gets the `purchase` event with order ID, value, currency and items. It's a key event from the start.
- Google Ads gets its own purchase conversion from your server container, with the same order ID.

In Google Ads, set the Tagioo purchase action to primary, and any GA4 import to secondary. Then place one test order on the [Free plan](/pricing) and check both. The [docs](/docs) list the fields.

## Sources and further reading

- [Google Analytics Help: About key events](https://support.google.com/analytics/answer/9267568): what they are and how to mark them
- [Google Ads Help: Create conversions from Google Analytics events](https://support.google.com/google-ads/answer/2375435): requirements and a comparison
- [Google Analytics Help: Create Google Ads conversions based on key events](https://support.google.com/analytics/answer/10632359): the GA4 side

## Related questions

### Are GA4 key events the same as the old conversions?

Yes. Google renamed GA4's conversions to key events in 2024. Your existing ones were kept.

### Do key events automatically go to Google Ads?

No. You create a conversion from them. Linking the accounts alone isn't enough.

### How many key events should a store have?

One to three. Purchase first. Add a lead form or a phone click if those bring you customers.

### Can I use key events for audiences?

Yes. You can build audiences from any GA4 event, whether it's a key event or not.

### Why is my new event missing from the key events list?

GA4 must receive it first. Trigger it once, wait a day, and look again.
