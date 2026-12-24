---
title: "GTM Tag Not Firing? 9 Causes and How to Fix Them"
description: "GTM tag not firing? Open preview mode and read one screen: it tells you if the trigger, a variable, consent or an unpublished change is to blame. Nine fixes."
category: Troubleshooting
art: marks | - Not published = nobody gets it | - Wrong trigger = never fires | + Preview mode = shows you why
keyword: gtm tag not firing
published: 2027-02-10
updated: 2027-02-10
summary: "Tag Manager already knows why your tag stayed quiet. You just have to click in the right place."
related: gtm-server-side-preview, google-tag-assistant, gtm-container-import-problems
featured: false
---
# GTM Tag Not Firing? 9 Causes and How to Fix Them

You built the tag. You built the trigger. You named everything nicely.

You click the button on your site and look at Tag Manager. Under "Tags Not Fired", there it sits. Your tag. Quiet as a cat.

You could rebuild it. Or you could ask Tag Manager why. It knows.

**Why is my GTM tag not firing?** A GTM tag not firing usually has one of these causes: the change isn't published, the trigger's conditions don't match, the event happened before Tag Manager was ready, or consent settings block it. Open preview mode, click the event, then click the tag. Tag Manager shows each trigger condition with a check or a cross.

> **Key takeaways**
> - **Preview mode** shows the exact condition that failed.
> - If it works in preview and not for visitors, you forgot to **publish**.
> - Names are **case sensitive**: `Purchase` isn't `purchase`.
> - Check the **consent settings** of the tag, not only the trigger.
> - "Fired" doesn't mean "worked". Check the request too.

In this guide, you'll find your cause in a few clicks. We'll also answer *"Why does it work in preview but not live?"*

So, why the wait? Let's begin.

## How do you find the reason in preview mode?

1. In Tag Manager, click **Preview** and connect your site.
2. Do the action: click the button, or place the order.
3. In the left column, click the **event** that should start your tag.
4. Click your tag under **Tags Not Fired**.
5. Scroll to **Firing Triggers**.

![Where to click in preview mode: choose the event on the left, open the tag under Tags Not Fired, and look at Firing Triggers. A green check means the condition matched. A red cross means it did not.](/assets/blog/gtm-tag-not-firing-preview.svg "The red cross is your answer. Fix that one condition first.")

You don't see the event on the left at all? Then the trigger isn't your problem. The event never reached Tag Manager. Go to cause 4.

## GTM tag not firing: what are the 9 causes?

### 1. You didn't publish

Preview shows your draft. Visitors get the last **published** version. Click **Submit**, then **Publish**.

### 2. The trigger condition doesn't match

Your trigger says *Page Path equals `/thank-you`*. The real path is `/thank-you/`. One slash.

**Fix:** open **Variables** in preview for that event, look at the real value, and copy it. Use "contains" if the value can vary.

### 3. The event name is spelled differently

A custom event trigger must match the name exactly. `add_to_cart`, `addToCart` and `Add_To_Cart` are three different events.

### 4. The event never arrives

Your plugin or theme doesn't send it, or it sends it to a data layer with another name.

**Fix:** open the browser console, type `dataLayer`, and press Enter. Look for your event. If it isn't there, the problem is in your store, not in Tag Manager.

> **Recommended article:** [Ecommerce data layer for GTM](/blog/gtm-ecommerce-data-layer)

### 5. A variable is undefined

The trigger needs `{{Order Value}}` to be more than 0, but the value isn't there yet. In preview, it says `undefined`.

**Fix:** fire on the event that **carries** the value, not on page view.

### 6. Consent blocks the tag

Preview may say that the tag is blocked by consent. Open the tag, **Advanced settings**, **Consent settings**, and look at what it needs.

If you clicked "Reject" while testing, this is correct. Clear your cookies and accept.

### 7. The tag fires only once

Under **Advanced settings**, there's a firing option: once per event, once per page, or unlimited. A click tag set to **once per page** ignores the second click.

### 8. An exception blocks it

A blocking trigger wins over a firing trigger. Someone may have added "block for internal traffic", and you're internal.

### 9. The container isn't on the page

Landing page builders, checkout pages and subdomains often have their own templates. No container, no tags. Preview will tell you that it can't connect.

Analytics Mania goes through similar cases on screen:

@[youtube](oRB-np3SyGo "8 reasons why tags don't fire in Google Tag Manager (Analytics Mania)" 2021-09-14)

## Why does it work in preview but not live?

| Reason | How to check |
|---|---|
| **Not published** | Look at **Versions**. Is your change in the live one? |
| **Old copy in a cache** | Open the site in a private window. Clear your cache plugin |
| **Another container is live** | Compare the container ID in your page's code with the one you edit |
| **An ad blocker** | Test in a clean browser |
| **Visitors refuse consent** | Compare your accept rate |
| **A different environment** | Your staging site may load a different version |

The container ID is the sneaky one. Stores that changed agencies sometimes edit container A, while the site still loads container B.

## The tag fired, but nothing arrives. Now what?

"Fired" only means that Tag Manager ran it. Next:

1. Click the tag in preview. Does it say **Succeeded** or **Failed**?
2. Open developer tools, **Network**, and look for the request to Google, Meta or your server.
3. Look at the **answer**. A 200 is a good sign, but some platforms report errors inside the answer.
4. Check the ID. A tag with last year's Pixel ID fires happily into nowhere.

## What if the tag is in a server container?

The steps are nearly the same, with one more station. The event has to reach the server first.

- **No request in the server preview?** Your web tag sends it somewhere else.
- **Request, but no event?** No client claimed it.
- **Event, but no tag?** Look at the trigger, exactly as above.

> **Recommended article:** [GTM server-side preview: how to debug it](/blog/gtm-server-side-preview)

## How do you set this up with Tagioo?

Tagioo gives you ready-made container files for web and server, so the tags, triggers and names already match each other. You import, add your IDs, preview and publish.

If a tag stays quiet afterwards:

- Check that you **published both** containers.
- Open **Event Logs**. If the event is there, your browser part works.
- Run the **tracking test** in the setup guide.

You can test it on the [Free plan](/pricing). The [docs](/docs) show each step.

## Sources and further reading

- [Google Tag Manager Help: Preview and debug containers](https://support.google.com/tagmanager/answer/6107056): how preview mode works
- [Google Tag Manager Help: About triggers](https://support.google.com/tagmanager/answer/7679316): conditions and exceptions
- [Google Tag Manager Help: Consent settings](https://support.google.com/tagmanager/answer/10718549): how consent can hold back a tag

## Related questions

### How long does it take for GTM changes to go live?

Published changes are available within minutes. A cache on your site or in the browser can delay them.

### Why does my tag fire twice?

Two triggers match, two containers are installed, or your store sends the event twice. Preview shows each time it fired.

### What does "Tag still running" mean?

The tag started, but didn't report that it finished. It's common when a page closes quickly, for example after a click on an outgoing link.

### Can an ad blocker stop Tag Manager?

Yes. Some block the container itself. Then none of your tags run for that visitor.

### How do I test a tag without affecting my data?

Use preview with test orders, and send tests to a separate GA4 property or a platform's test mode when it has one.
