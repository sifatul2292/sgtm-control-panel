---
title: "Server-Side GTM Transformations: 5 Useful Rules"
description: "Server-side GTM transformations change, add or remove event data before your tags see it. See the three types and five rules worth having in a store."
category: Google
art: marks | + Augment = fix a value | + Exclude = remove an email | - Allow = blocks all the rest
keyword: server-side gtm transformations
published: 2027-02-09
updated: 2027-02-09
summary: "Fix a value once, and every tag gets the right one. Remove an email once, and no tag can leak it."
related: server-side-gtm-clients, gtm-server-side-preview, server-side-tracking-consent-mode
featured: false
---
# Server-Side GTM Transformations: 5 Useful Rules

You have six tags in your server container. All six send the page address.

One day you notice that the address contains a customer's email: `?email=anna@example.com`. A newsletter tool put it there.

Do you change six tags? And what about the seventh, next month?

There's a better place to fix it: before any tag sees it.

**What are server-side GTM transformations?** Server-side GTM transformations are rules that change event data before your tags can read it. There are three types: **Allow parameters** keeps only what you list, **Augment event** adds or changes values, and **Exclude parameters** removes values. A rule can apply to all tags or only some of them, and only under conditions that you choose.

> **Key takeaways**
> - One rule can serve **all your tags**.
> - **Exclude** is good for privacy. **Augment** is good for repairs.
> - **Allow** is strict. Everything you don't list is gone, even what Google's tags need.
> - They run in this order: **Allow, Augment, Exclude**.
> - Always check the result in **preview** before you publish.

In this guide, you'll get five rules that make sense for a store. We'll also answer *"Can a transformation remove personal data?"*

So, why the wait? Let's begin.

## Where do transformations fit in?

![Flow diagram. The client creates the event with a page address that contains an email. A transformation cleans the address. The GA4, Meta and Google Ads tags all receive the clean version.](/assets/blog/server-side-gtm-transformations-flow.svg "Tags only see what comes out of the transformation.")

The client receives the event. The transformation changes it. Then the tags get their turn. The original request doesn't change, only what the tags see.

## What are the three types of server-side GTM transformations?

| Type | What it does | Good for | Risk |
|---|---|---|---|
| **Augment event** | Adds or changes a value | Repairing values, adding a customer type | A wrong value reaches all tags |
| **Exclude parameters** | Removes what you list | Personal or internal details | A tag may need that value |
| **Allow parameters** | Removes all that you **don't** list | One tag that should see very little | Easy to break measurement |

[Google warns](https://developers.google.com/tag-platform/tag-manager/server-side/transformations) that Allow also removes values which its own tags need. Use it for a single tag, not for all of them.

## Which rules are useful for a store?

### 1. Remove personal details from GA4

GA4 must not receive readable emails or phone numbers. Your Meta tag needs them, though.

- **Type:** Exclude parameters
- **Parameters:** `user_data`, `email`, `phone`, or whatever yours are called
- **Affected tags:** only the GA4 tag

Check that your GA4 setup doesn't use its own user-provided data feature before you do this.

### 2. Clean the page address

- **Type:** Augment event
- **Parameter:** `page_location`
- **Value:** a variable that returns the address without `email`, `token` or similar codes
- **Affected tags:** all

Keep `gclid`, `fbclid` and your UTM tags. If you cut those, you lose your campaigns.

### 3. Shorten the IP address

If your privacy adviser asks for it, you can send a shortened IP address. Google describes this in [its help page on IP redaction](https://support.google.com/tagmanager/answer/18646937): create a small variable and put it in the `ip_override` field with an Augment rule.

Google's server tag for GA4 already shortens the IP by default. Meta uses the IP address for matching, so your match quality may fall. That's a choice, not a mistake.

### 4. Repair a value

One payment plugin sends the value as text or without decimals. Fix the plugin if you can. If you can't, let an Augment rule create the right number for `value`, with the condition *Event Name equals purchase*.

### 5. Mark new customers

Your store knows if this is a first order. If it sends that detail, you can rename it to what a platform expects, for that platform's tag only.

## How do you create one?

1. Open your **server** container.
2. Click **Transformations**, then **New**.
3. Click **Transformation Configuration** and choose the type.
4. Add the parameters.
5. Under **Matching Conditions**, limit it if you can, for example to `purchase`.
6. Under **Affected Tags**, choose the tags.
7. Save, and open **Preview**.

## How do you check that it works?

1. In the server preview, click the event.
2. Look at **Event Data**. That's what came **in**.
3. Click a tag and look at what it **received**.
4. Open the outgoing request and check the real value.

Test one event with the condition and one without. A rule for purchases shouldn't touch page views.

> **Recommended article:** [GTM server-side preview: how to debug it](/blog/gtm-server-side-preview)

## In which order do they run?

By default: **Allow, then Augment, then Exclude**. So a value that you add can still be removed by an Exclude rule.

If two rules touch the same value, set a **priority**. The higher number runs first. Better still, don't have two rules for the same value.

## When should you not use a transformation?

- **To hide a problem in your store.** Fix the source. Next year, nobody will remember why this rule exists.
- **To invent consent.** Don't change a "denied" into a "granted". That's not a repair.
- **To add data you can't explain.** If you can't say where a value comes from, don't send it.

Give each rule a clear name, such as `Exclude - email from GA4`, and write the reason in the notes.

> **Recommended article:** [Server-side tracking and Consent Mode](/blog/server-side-tracking-consent-mode)

## How do you set this up with Tagioo?

Tagioo's server template already includes one transformation. It gives Google Ads the customer's phone number as a hash in the format that Google needs, with the plus sign, while Meta gets its own version.

> **Recommended article:** [Phone number format for Google, Meta and TikTok](/blog/phone-number-format-enhanced-conversions)

It's your container, so you can add your own rules. Don't rename or delete the included one if you use Google Ads. Test changes in preview, on any plan, including [Free](/pricing). The [docs](/docs) explain how to open it.

## Sources and further reading

- [Google: Control event parameters with transformations](https://developers.google.com/tag-platform/tag-manager/server-side/transformations): all three types with examples
- [Google Tag Manager Help: IP address redaction](https://support.google.com/tagmanager/answer/18646937): shortening IP addresses

## Related questions

### Can transformations remove personal data?

Yes, from what your tags see. The request still reached your server, so your server handles that data. Mention it in your privacy policy.

### Do transformations work in web containers?

No. They're a feature of server containers.

### Can I apply a transformation to only one tag?

Yes. Choose the tag under Affected Tags. It's the safest way to start.

### Do they slow down my tracking?

Simple rules take almost no time. Rules that look something up in a database take longer.

### Why does my tag still show the old value?

The rule may not match the event, the tag isn't in Affected Tags, or the tag reads the value from another field.
