---
title: "Conversions API for CRM: Send Good Leads Back to Meta"
description: "Conversions API for CRM explained: send lead stages from your CRM to Meta, store the lead ID, choose the right stage and avoid mistakes in the first month."
category: Lead generation
art: flow | Lead form = 100 leads | *Your CRM = 12 good ones | Meta = Learns the difference
keyword: conversions api for crm
published: 2027-03-18
updated: 2027-03-18
summary: "Meta sends you 100 leads and thinks all are wonderful. Your sales team would like a word."
related: server-side-tracking-lead-generation, meta-capi-parameters, google-ads-offline-conversion-import
featured: false
---
# Conversions API for CRM: Send Good Leads Back to Meta

Your campaign is a success. 100 leads at $6 each!

Then you talk to your sales team. Thirty didn't answer. Twenty thought they were ordering a free sample. One was looking for his cat.

Meta doesn't know any of this. It saw 100 happy forms, and it's already searching for 100 more people just like them.

**What is the Conversions API for CRM?** The Conversions API for CRM is Meta's way to receive what happened to your leads after the form. Your CRM sends each new stage, such as "contacted", "qualified" or "customer", to Meta with the lead ID. Meta can then look for people who become customers, not only for people who fill in forms.

> **Key takeaways**
> - Store Meta's **lead ID** in your CRM from the first day.
> - Send **all stages**, not only the sale.
> - The stage you optimize for should happen within **28 days** and to **1 to 40%** of your leads, says Meta.
> - This campaign goal works with **Instant Forms** on Facebook and Instagram.
> - Events can be up to **7 days** old when they arrive. Don't send them once a month.

In this guide, you'll plan the stages and the connection. We'll also answer *"What if my leads come from my website?"*

So, why the wait? Let's begin.

## Is it a good fit for you?

[Meta names these conditions](https://developers.facebook.com/docs/marketing-api/conversions-api/conversion-leads-integration/) in its guide:

| Question | Good fit |
|---|---|
| Where do the leads come from? | Instant Forms on Facebook or Instagram |
| Is the lead ID in your CRM? | Yes, a number with 15 to 17 digits |
| How long until the important stage? | Within 28 days |
| How many leads reach it? | Between 1% and 40% |

Why the last one? If only 1 of 1,000 leads becomes a customer, Meta has too few examples. If 80% do, there's hardly any difference to learn.

Do you sell houses, and a sale takes eight months? Then don't use the sale. Choose an earlier stage, such as "visit booked".

## How does the Conversions API for CRM work?

![A lead comes from an Instant Form with a lead ID and lands in the CRM. When the stage changes to contacted, qualified or customer, the CRM sends the stage with the same lead ID to Meta. Meta learns which leads were good.](/assets/blog/conversions-api-crm-loop.svg "The lead ID is the thread that holds it all together.")

1. A person fills in your Instant Form.
2. The lead lands in your CRM, **with its lead ID**.
3. Your team works on it and changes the stage.
4. Each change is sent to Meta.
5. Meta compares: which leads became good ones?

## Step 1: Choose your stages

Keep it simple. Four stages are enough for most companies:

| Stage | When you set it | Example |
|---|---|---|
| Lead | It arrives | Everybody |
| Contacted | Somebody reached the person | 70 of 100 |
| Qualified | Need, budget and region fit | 25 of 100 |
| Customer | Paid or signed | 8 of 100 |

Then talk to your sales team. If they don't change the stages every day, you'll teach Meta nonsense. This is the hardest part of the whole project, and no software can do it for you.

## Step 2: Save the lead ID

Every lead from an Instant Form has an ID from Meta. In exports, it may appear as something like `l:1234567890123456`. Only the number counts.

Check whether your connection between Meta and the CRM saves it. Many simple connections pass on only the name, email and phone. Add a field called **Meta lead ID**, and fill it from now on. You can hardly get it back later.

If you don't have it, Meta also accepts email, phone or the click ID. That's less exact.

## Step 3: Choose the connection

| Way | Good for | Work |
|---|---|---|
| **Built-in connection** of your CRM | HubSpot, Salesforce and other big ones | Little |
| **Zapier or a similar tool** | Small teams without a developer | Little, monthly fee |
| **Your own code** | Your own or an unusual CRM | A few days |

## Step 4: Send the stages

For developers, a stage looks like this in a shortened form:

```json
{
  "data": [{
    "event_name": "Qualified",
    "event_time": 1804204800,
    "action_source": "system_generated",
    "user_data": {
      "lead_id": 1234567890123456,
      "em": ["<SHA-256 of the email>"],
      "ph": ["<SHA-256 of the phone>"]
    },
    "custom_data": {
      "event_source": "crm",
      "lead_event_source": "Your CRM name"
    }
  }]
}
```

Meta's [field list](https://developers.facebook.com/docs/marketing-api/conversions-api/conversion-leads-integration/payload-specification) is strict on some points:

- `action_source` is always `system_generated`.
- `event_source` is always `crm`.
- `event_time` is the moment when the **stage changed**, at most 7 days ago, and after the lead was created.
- A **wrong lead ID** gets the event rejected.
- If a lead becomes a customer, all earlier stages must have been sent as well.

## Step 5: Wait, then change the campaign

Meta checks the data for one to two days. Then you arrange your stages in Events Manager and choose the one to optimize for.

After that, the system learns for two to four weeks. Meta estimates about **one month** until you see the value.

So don't switch everything on the first day. Let your old campaign run next to it, and compare **cost per qualified lead**, not cost per lead.

## What if your leads come from your website?

Then the special campaign goal for Instant Forms doesn't apply. But you can still teach Meta:

1. Save `fbc`, `fbp`, email and phone with each lead from your website.
2. When the lead becomes qualified or a customer, send an event through the [normal Conversions API](/blog/meta-conversions-api), for example as a custom event.
3. Use this event for your campaign, or for an audience.

Don't mix the two formats. Meta writes that the special fields for CRM stages are only meant for this one purpose.

> **Recommended article:** [Server-side tracking for lead generation](/blog/server-side-tracking-lead-generation)

> **Recommended article:** [Google Ads offline conversion import](/blog/google-ads-offline-conversion-import)

## Which mistakes cost the most time?

- **Only the sale is sent.** Meta misses the way there.
- **Sent once a month.** Events older than 7 days are refused.
- **All leads are "qualified".** Somebody clicked the default value.
- **No consent.** Tell people in your form and privacy policy what you do with their data. A CRM isn't a free pass.
- **Lost leads disappear.** Keep them in the CRM. The comparison needs both groups.
- **Too small.** With 15 leads a month, nobody can learn anything. Make the offer better first.

## How do you set this up with Tagioo?

Tagioo doesn't have a direct connection to CRM systems, and it doesn't send stages in the special format for Instant Forms. Use your CRM's own connection for that.

What you can do, on Pro and Enterprise, is upload **offline conversions** to Meta from a CSV file. It fits sales that were closed by phone or in a shop:

1. Open **Offline conversions** and download the template.
2. Fill in one row for each sale: event, time, value, currency, order number, email or phone.
3. Upload the file **at least once a week**.

For leads from your website, Tagioo can send the form event through your server, so the click ID and browser details aren't lost. [See the plans](/pricing).

## Sources and further reading

- [Meta for Developers: Conversions API for CRM](https://developers.facebook.com/docs/marketing-api/conversions-api/conversion-leads-integration/): conditions, steps and timeline
- [Meta for Developers: Payload specification](https://developers.facebook.com/docs/marketing-api/conversions-api/conversion-leads-integration/payload-specification): required fields
- [Google Ads Help: Offline conversions](https://support.google.com/google-ads/answer/2998031): the same idea for Google

## Related questions

### Which CRMs work with Meta's Conversions API?

Large ones such as HubSpot and Salesforce have connections. Others work through tools like Zapier or your own code.

### Where do I find the lead ID?

In the lead export, in Meta's lead notifications to your CRM, or through its API. It has 15 to 17 digits.

### Do I need a separate Pixel for CRM events?

Meta lets you create a new one or choose an existing one. Ask who will use the reports before you decide.

### Will my leads become cheaper?

The single lead may even cost more. What should improve is the share of good ones. Nobody can promise it.

### Can I send old leads?

Only stage changes from the last 7 days. Start now, and the history will build up.

### Does this work for Google Ads too?

Google has its own way with the click ID or hashed customer details. Look for "enhanced conversions for leads".
