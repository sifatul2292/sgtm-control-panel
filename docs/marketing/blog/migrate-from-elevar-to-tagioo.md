---
title: "How to Migrate From Elevar to Tagioo Without Losing Purchases"
seoTitle: "Migrate From Elevar to Tagioo: Step by Step"
description: "Want to migrate from Elevar to Tagioo? Check first if you should, then move in seven steps without double purchases, gaps or a surprise in Meta."
category: Comparisons
art: flow | Elevar = Purchases on | Switch = One quiet hour | Tagioo = Purchases on
keyword: migrate from elevar
published: 2027-01-06
updated: 2027-01-06
summary: "Moving tools is easy. Moving without counting a sale twice takes a plan. Here it is."
related: elevar-alternatives, elevar-pricing-breakdown, meta-capi-deduplication-checklist
featured: false
---
# How to Migrate From Elevar to Tagioo Without Losing Purchases

You've decided to leave Elevar. Or you're close.

The scary part isn't the new tool. It's the hour in between: two systems running, and every sale counted twice. Or none running, and Meta thinks nobody buys.

Both can be avoided. You need a list, a quiet hour and one test order.

**How do you migrate from Elevar to Tagioo?** To migrate from Elevar to Tagioo, first list every destination that Elevar feeds. Set up Tagioo next to it with purchases turned off, and test the smaller events. Then switch purchases off in Elevar and on in Tagioo in the same quiet hour, place a test order, and compare with Shopify for a week. Cancel Elevar only after that.

*Disclosure: Tagioo publishes this guide. Elevar is a trademark of its owner, and we're not affiliated.*

> **Key takeaways**
> - Not everyone should move. Tagioo has **no Klaviyo or affiliate destinations**.
> - Never let both tools send **purchases** to the same platform.
> - Keep the **same dataset, tags and GA4 property**. Only the sender changes.
> - Uninstalling Elevar isn't the first step. It's the **last** one.
> - Deleting your data in Elevar **can't be undone**. Export what you need first.

In this guide, you'll get the full plan with a checklist. We'll also answer *"Will Meta start learning from zero?"*

So, why the wait? Let's begin.

## Should you leave Elevar at all?

We'd rather lose you now than in three weeks. So check this first:

| What you use in Elevar | In Tagioo |
|---|---|
| Meta, Google Ads, GA4, TikTok | Yes, ready-made |
| Klaviyo or other email tools | No |
| Affiliate networks | No |
| Recognizing returning visitors for email flows | No |
| Accuracy reports by email | No, there's a purchase warning in the dashboard |
| WooCommerce shop | Yes, with a plugin |

**You need one of the "No" lines?** Then stay, or look at the other [Elevar alternatives](/blog/elevar-alternatives). Littledata, for example, includes Klaviyo.

**You only use the first line?** Then you can probably pay less. As of December 2026, Elevar Core costs $225 a month, and Tagioo starts at $30. The units differ, orders on one side and events on the other, so check your own number.

## What do you need before you migrate from Elevar?

- Admin access to Shopify, Meta, Google Ads and GA4
- Access to your domain's DNS settings
- A Google Tag Manager account
- About an hour, and later one quiet hour for the switch
- **Not** a sales week

![The move in three phases Purchases are always sent by exactly one tool. Days 1 to 2: prepare: Elevar sends everything (nothing changes yet), then Set up Tagioo (purchases stay off), then Test the small events (page view, add to cart). Day 3: switch: Elevar purchases off (each destination), then Tagioo purchases on (right after), then Test order (one purchase, right value). Days 4 to 10: check, then clean up: Compare every day (Shopify against Meta and GA4), then All good for a week (keep going), then Remove Elevar (then cancel).](/assets/blog/migrate-from-elevar-to-tagioo-plan.svg "There's no day without a sender, and no day with two.")

## Step 1: Write down what Elevar does today

Open Elevar and go to **My Tracking**. For each destination, note three things:

1. The platform, for example Meta
2. The ID it sends to, for example your dataset ID
3. The events that are turned on

Also save your numbers: purchases and revenue in Meta, Google Ads and GA4 for the last 14 days. You'll need them to compare.

## Step 2: Set up Tagioo next to it

1. Install the [Tagioo app](https://apps.shopify.com/tagioo-tracking) and create an account.
2. Add the DNS record for your tracking subdomain.
3. Import the container files into Google Tag Manager.
4. Enter the **same IDs** that you wrote down.
5. Pause the purchase tags before you publish the containers.

**Why the same IDs?** Your dataset, your Google Ads conversion and your GA4 property hold all your history. If you create new ones, your campaigns really do start from zero.

**A word about Google Ads:** keep your existing conversion action if you can. If you need a new one, don't make both of them primary, or each sale counts twice in your bidding.

## Step 3: Test the small events

Open your shop, look at a product and add it to the cart. Then search for these events in Tagioo's **Event Logs**.

During this time, some small events may arrive twice, once from each tool. For two days, that's not a disaster. For purchases, it would be.

## Step 4: Choose a quiet hour and switch

Look at your Shopify orders. When do you sell the least? For many shops, that's early in the morning.

1. In Elevar, take the first destination **offline**. Its docs call the button "Go Offline".
2. Turn on the purchase tag for the same platform in your container and publish.
3. Go to the next platform.

Work through your list. If you stop in the middle, write down which platforms are done.

## Step 5: Place a test order

Order something cheap and pay for real. Then check:

- **Event Logs:** one purchase, with the right order number
- **Meta Events Manager:** one purchase, or two copies marked as deduplicated
- **GA4 DebugView or Realtime:** one purchase, with the right value
- **Google Ads:** look again tomorrow, it's slower

You see two purchases with different event IDs? Then something from Elevar is still active. The next step shows where.

> **Recommended article:** [Meta CAPI deduplication checklist](/blog/meta-capi-deduplication-checklist)

## Step 6: Compare for a week

Every morning, compare yesterday's numbers.

| Day | Shopify orders | Meta | GA4 | Comment |
|---|---|---|---|---|
| Mon | | | | |
| Tue | | | | |
| Wed | | | | |

Don't expect the numbers to be equal. Meta only counts sales that it connects with an ad. Look for a **change** against your old 14 days. If the gap is about the same or smaller, you're fine.

## Step 7: Remove Elevar cleanly

Now it's safe. [Elevar's guide](https://docs.getelevar.com/docs/how-to-remove-elevar-from-website-cancel-my-account) describes these parts:

1. **The app embed:** in the Shopify theme editor under **App embeds**, turn Elevar off. Do this for every theme you use.
2. **The destinations:** remove each one after taking it offline.
3. **The pixel:** under **Settings → Customer events**, disconnect Elevar's checkout tracking pixel.
4. **Old GTM tags:** delete the tags, triggers and variables that Elevar created, if you had any.
5. **The account:** uninstall the app and cancel.

Two warnings. Elevar says that deleting your company or website record can't be undone. And very old setups may still have Elevar code in the theme files. Search your theme for the word `elevar` before you call it finished.

## What can go wrong?

![Three problems after the switch What you see, and where to look. Twice as many purchases: Likely reason Elevar's pixel is still connected, Fix Settings, Customer events, disconnect. No purchases in one platform: Likely reason The purchase tag is still paused, Fix Publish the container again. Email flows send less: Likely reason They used Elevar's visitor recognition, Fix Check your email tool before you cancel.](/assets/blog/migrate-from-elevar-to-tagioo-trouble.svg "All three show up in the first week. That's why you wait.")

**You want to go back?** Until you've cancelled, you can. Pause Tagioo's purchase tags and take Elevar's destinations online again. That's the reason why you clean up last.

## Will Meta start learning from zero?

No, if you keep the same dataset and there's no gap. For Meta, purchases simply keep arriving.

The numbers may still move a little, because each tool sends slightly different customer details. Don't change your budgets in that week. Otherwise you won't know what caused what.

## How do you set this up with Tagioo?

Most of this guide *is* the setup. Here's what's different on our side:

- On paid plans, a paid online order is also sent from Shopify's data, so a closed tab doesn't lose the sale.
- You can search for any order in **Event Logs**.
- The browser copy and the server copy share the order ID.

Every paid plan includes a free 30-minute call. Tell us that you're coming from Elevar, and we'll go through the list with you. Start on the [Free plan](/pricing) to look around first, or read [Tagioo vs Stape vs Elevar](/blog/tagioo-vs-stape-vs-elevar).

## Sources and further reading

- [Elevar: How to remove Elevar and cancel](https://docs.getelevar.com/docs/how-to-remove-elevar-from-website-cancel-my-account)
- [Elevar pricing](https://www.audiense.com/products/audiense-online/pricing/)
- [Meta: Deduplicate events](https://developers.facebook.com/docs/marketing-api/conversions-api/deduplicate-pixel-and-server-events/)

## Related questions

### How long does the migration take?

The setup takes about an hour if you have all your logins. The whole move, with testing and comparing, takes seven to ten days.

### Can I run Elevar and Tagioo at the same time?

Yes, for the small events. Purchases should come from only one of them.

### Do I lose my old data?

Meta, Google Ads and GA4 keep their history. What's stored inside Elevar stays there, so export what you need before you cancel.

### Do I need a developer?

Usually not. You need someone who can add a DNS record and import a file into Google Tag Manager.

### Should I move before Black Friday?

No. Move at least four weeks before a big sale, or after it.

### Does this guide work for other tools?

Yes. The order is always the same: list, set up, test, switch purchases, compare, remove.
