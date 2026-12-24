---
title: "Server-Side Tracking for Agencies: How to Offer It Well"
seoTitle: "Server-Side Tracking for Agencies: A Guide"
description: "How to run server-side tracking as an agency: package the service, set a fair price, split the accounts, hand over cleanly and avoid endless support work."
category: Getting started
art: flow | Audit = Find the gap | *Setup = One fixed package | Monthly check = Calm clients
keyword: server-side tracking agency
published: 2027-03-21
updated: 2027-03-21
summary: "Selling the setup is easy. Not getting called on Sunday for two years is the real skill."
related: gtm-container-audit, server-side-tracking-checklist, server-side-tracking-roi
featured: false
---
# Server-Side Tracking for Agencies: How to Offer It Well

Your client asks: "Why does Meta show 60 sales, when we had 90?"

You fix the tracking. You don't charge for it, because it was "just a small thing". Next month, another client asks. Then the first one calls again, because somebody installed a new checkout app.

Congratulations. You now run a tracking department. It just doesn't earn any money.

**How can an agency offer server-side tracking?** A server-side tracking agency service works best as a fixed package: an audit, a setup for named platforms, a test with real orders, a handover, and a monthly check. The client owns the accounts and containers. The agency gets access. Agree in writing what's included, because each change in the shop can break the tracking again.

> **Key takeaways**
> - Sell a **package with an end**, not "we'll take care of tracking".
> - The **client owns** the containers, accounts and tokens.
> - Prove the result with **test orders**, not with promises.
> - The monthly check is the part that **saves you** the weekends.
> - Never promise a certain number of extra sales.

In this guide, you'll build the offer and the process. We'll also answer *"What can I charge?"*

So, why the wait? Let's begin.

## Which clients need it?

Not all of them. Say so, and they'll trust you more.

| Client | Your advice |
|---|---|
| New shop, few orders | The free apps of the shop system |
| Regular ads on one platform | The platform's own server connection |
| Ads on two or more platforms | Server-side setup |
| Orders by phone or cash on delivery | Server-side setup with backend orders |
| Lead generation with a CRM | Setup, plus sending back good leads |

> **Recommended article:** [Is server-side tracking worth it?](/blog/server-side-tracking-roi)

## What belongs into a server-side tracking agency package?

![Five phases of an agency project: audit, plan, setup, test with real orders, handover. After that, a monthly check.](/assets/blog/server-side-tracking-agency-phases.svg "Five phases with an end, and one small routine that stays.")

### 1. Audit (2 to 4 hours)

- Which tags, apps and pixels are active? Who installed them?
- Compare **one week** of orders in the shop with GA4, Meta and Google Ads.
- Place a test order, and take screenshots.
- Test "Reject" in the cookie banner.

The result is one page: what's right, what's wrong, what it costs. **Charge for it**, or subtract the price if the client orders the setup.

> **Recommended article:** [Clean up a messy GTM container](/blog/gtm-container-audit)

### 2. Plan (1 hour)

- Which platforms? Which events?
- Is tax included in the value? Is shipping?
- When does a cash on delivery order count?
- Who hosts the server?

Let the client **confirm it in writing**. Half of all later discussions are about the value of an order.

### 3. Setup (4 to 12 hours)

Use the same container template for every client, and go through the same [checklist](/blog/server-side-tracking-checklist). If each project starts from zero, you also have to repair each one differently.

### 4. Test (2 to 3 hours)

Three real orders: normal, with a discount, with another payment method. Check each one in every platform: once, correct value, correct currency.

### 5. Handover (1 hour)

- A list of all accounts and who owns them
- A diagram: shop, server, platforms
- The screenshots of the test orders
- The rule: **"Tell us before you change the checkout, theme or banner."**

## What can an agency charge?

There's no official price list. Calculate from your hours, not from what you see on LinkedIn.

An example with a rate of $90:

| Part | Hours | Price |
|---|---|---|
| Audit | 3 | $270 |
| Plan and setup | 9 | $810 |
| Test and handover | 3 | $270 |
| **Project** | **15** | **$1,350** |
| Monthly check | 1 | $90 a month |

Three rules that protect you:

1. **Name the number** of platforms and shops in your offer.
2. **Changes in the shop** after the handover cost extra.
3. **Hosting** is a separate line, paid by the client. Then you don't pay the server of someone who left two years ago.

## Who should own what?

| Item | Owner | You get |
|---|---|---|
| GTM containers | Client | Publish access |
| GA4, Google Ads, Meta | Client | Partner access |
| Pixel and access tokens | Client | Entered by the client, or in a password manager |
| DNS | Client | One record that they add |
| Server hosting | Client, or you with a contract | Admin access |
| Your template | You | The client may use it |

Create new things **in the client's account**, never in yours. If you part ways, a clean separation takes an hour. Without it, it takes a lawyer.

Never ask for tokens by email or chat. And don't send them that way either.

## What happens in the monthly check?

About an hour for each client:

1. Orders in the shop compared with GA4, Meta and Google Ads
2. One test order, or a look at one real one
3. Warnings in Events Manager and Google Ads
4. Is the server reachable? How long is the certificate valid?
5. What has the client changed? New apps? A new banner?
6. A short message: "All good. 412 orders, 389 in GA4, 377 in Meta. Normal."

That last message is worth money. The client sees that you're awake.

## What should you never promise?

- **"100% of your sales."** Somebody will always refuse the cookies.
- **"30% more conversions."** You don't know that before the audit. And more *measured* sales aren't more sales.
- **"Works without consent."** That can become a problem for your client, and then for you.
- **"Never needs attention."** Platforms and shops change all the time.

Say this instead: *"We'll find out how big the gap is, close what can be closed, and show you with test orders that it works."*

## How do you work with ten clients at once?

- **One template**, with a version number and a list of changes
- **The same names** for tags and variables everywhere
- **One table** with all clients: shop system, containers, host, last check
- **One calendar entry** for each check
- **A list of errors** with their solutions. The third client has the same problem as the first

## How do you set this up with Tagioo?

- Each store gets **its own tracking server** and container files, so clients don't get mixed up.
- Ready-made templates for GA4, Meta, TikTok and Google Ads save you the start from zero.
- **Event Logs** and **Conversion Inspector** show single orders. That's good material for your handover.
- The Enterprise plan includes 5 stores and 5 million events a month. For more, write to hello@tagioo.com.

What we don't have: a white-label dashboard with your logo. If you need that, look at other providers.

Test it with your own store or a small client first. The [Free plan](/pricing) is enough for that.

## Sources and further reading

- [Google: Server-side tagging](https://developers.google.com/tag-platform/tag-manager/server-side/intro): the basics for your team
- [Tag Manager Help: Users and permissions](https://support.google.com/tagmanager/answer/6107011): access without giving away ownership
- [Google Ads Help: Manager accounts](https://support.google.com/google-ads/answer/6139186): working in client accounts

## Related questions

### How long does a setup take?

With a template and quick answers from the client, 10 to 20 hours of work. On the calendar, it's usually two weeks.

### Should the agency host the server?

It's easier if the client pays the host directly. If you do it, put price, access and the end of the contract in writing.

### Do I need a developer in my team?

For shops with a finished app, no. For custom shops and CRM connections, yes, at least for some hours.

### How do I explain it to a client?

"At the moment, the customer's browser reports the sale, and it's sometimes blocked. In future, your own server reports it too."

### What if the client changes something and it breaks?

That's why the rule belongs in the handover, and the monthly check in the contract.

### Can I earn money with referrals?

Some providers have partner programs. Tell your client if you get something for a recommendation.
