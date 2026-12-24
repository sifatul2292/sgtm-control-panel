---
title: "GA4 DebugView Not Working? 7 Reasons It's Empty"
description: "GA4 DebugView not working? Usually debug mode is off, a blocker is on, or you're in the wrong property. Run through seven checks and see your events in minutes."
category: Troubleshooting
art: marks | - Debug mode off = nothing shows | - Ad blocker on = nothing shows | + Tag Assistant connected = events appear
keyword: ga4 debugview not working
published: 2027-02-11
updated: 2027-02-11
summary: "You're testing. DebugView says it's waiting for events. Seven quick checks, sorted by how often they're the cause."
related: ga4-not-tracking-purchases, gtm-server-side-preview, ga4-duplicate-purchases
featured: false
---
# GA4 DebugView Not Working? 7 Reasons It's Empty

You click around your store. You add things to the cart. You look at DebugView.

Nothing. Just an empty timeline and a zero.

Did you break something? Probably not. DebugView is picky, and most of the time it's one small switch.

**Why is GA4 DebugView not working?** If GA4 DebugView is not working, debug mode is usually off. DebugView only shows devices that send events with debug mode on. Connect your site with Google Tag Assistant or Tag Manager's preview to switch it on. If it's still empty, check for an ad blocker, refused cookies, the wrong property, or the wrong device in the selector.

> **Key takeaways**
> - DebugView **doesn't show normal visitors**. It only shows devices in debug mode.
> - The easiest way to switch it on is **Tag Assistant**.
> - Test in a **clean browser** with no ad blocker, and accept cookies.
> - Setting `debug_mode` to **false doesn't turn it off**. You have to remove it.
> - It covers the **last 30 minutes**. Older events disappear.

In this guide, you'll go through seven checks, with the most common first. We'll also answer *"Why does DebugView work, but my reports are empty?"*

So, why the wait? Let's begin.

## How does DebugView work?

Your browser sends events to GA4 as usual. In debug mode, each event also carries a small note: *I'm a test, show me live.*

No note, no DebugView. The event still counts in GA4. You just don't see it here.

![Decision path. An event leaves your browser. If a blocker or refused consent stops it, it reaches nothing. If it arrives without debug mode, it appears in reports only. If it arrives with debug mode, it appears in DebugView within seconds.](/assets/blog/ga4-debugview-not-working-path.svg "An empty DebugView doesn't always mean an empty GA4.")

## How do you turn on debug mode?

Choose one:

| Way | Best for | How |
|---|---|---|
| **Tag Assistant** | Everyone | Open tagassistant.google.com, enter your site, click Connect |
| **Tag Manager preview** | If you use GTM | Click **Preview** in your container |
| **`debug_mode` in the tag** | Developers | Add it to the tag or to one event |

[Google recommends](https://support.google.com/analytics/answer/7201382) debug mode for your own device only. If you switch it on for every visitor, DebugView fills up with strangers.

## GA4 DebugView not working: what are the 7 reasons?

### 1. Debug mode is off

Connect with Tag Assistant and keep that tab open. Closing it ends the session.

### 2. Something blocks the request

Ad blockers and privacy browsers can stop GA4 completely. Use a normal Chrome window without extensions.

To be sure, open developer tools, go to **Network**, and type `collect` in the filter. Reload the page. If you see requests, your site is sending events.

### 3. You refused cookies

You clicked "Reject" on your own banner last week. We've all done it. Clear your site's cookies, reload, and accept this time.

### 4. You're in the wrong property

Compare the `G-` code in Tag Assistant with the one in **Admin**, then **Data streams**. If they differ, you've been looking at the wrong place all along.

### 5. The wrong device is selected

Look at **Debug Device** in the top left of DebugView. If a colleague is testing too, you may be watching their phone.

### 6. Your server container changes the event

If GA4 goes through your own server, check the server preview. The event must arrive there, and the GA4 tag must pass it on.

> **Recommended article:** [GTM server-side preview: how to debug it](/blog/gtm-server-side-preview)

### 7. You didn't wait long enough

It normally takes a few seconds. Sometimes it takes a minute or two. Get a coffee before you change anything.

Analytics Mania covers more rare cases:

@[youtube](1A0Gr2ZNDHA "Google Analytics 4 DebugView not working? Here are the solutions (Analytics Mania)" 2023-08-29)

## How do you check a purchase in DebugView?

1. Connect your store with Tag Assistant.
2. Place a test order.
3. In DebugView, click the **purchase** event in the timeline.
4. Open **Parameters** and check `transaction_id`, `value` and `currency`.
5. Open **Items** and check your products.
6. Reload the thank-you page. You shouldn't see a second purchase with a **different** ID.

> **Recommended article:** [GA4 not tracking purchases](/blog/ga4-not-tracking-purchases)

## Why does DebugView work, but my reports are empty?

- **Reports are slower.** They can take a day or two.
- **A filter removes you.** If your office is marked as internal traffic, your visits may be excluded from reports.
- **You're looking at yesterday.** Change the date to today and use the Realtime report.

## How do you turn debug mode off again?

If you used Tag Assistant or preview, close the session. That's all.

If you added `debug_mode` to a tag, **remove the line**. Google is clear about this: setting it to `false` doesn't switch it off.

Forgot it on a live site? Your reports aren't broken, but DebugView is crowded with real customers. Remove it and publish.

## How do you set this up with Tagioo?

DebugView only shows the GA4 side. With Tagioo you also see what happened before that:

- **Event Logs** show the events that reached your server container, without debug mode.
- **Purchase Inspector** shows one order at a time.
- **The tracking test** in the setup guide checks that your GA4 server container is published and your Meta details work.

So if DebugView is empty and Event Logs is full, the problem sits between your server and GA4. That cuts your search in half. Try it on the [Free plan](/pricing), or read the [docs](/docs).

## Sources and further reading

- [Google Analytics Help: Monitor events in DebugView](https://support.google.com/analytics/answer/7201382): how to switch on debug mode
- [Google Analytics: Verify your ecommerce setup](https://developers.google.com/analytics/devguides/collection/ga4/validate-ecommerce): checking purchase events

## Related questions

### How long does DebugView take to show events?

Usually seconds. If nothing appears after a few minutes, start with check 1 again.

### Do DebugView events count in my reports?

Yes. Test orders are real events for GA4. If you want to keep them out, set up a filter for developer traffic.

### What's the difference between DebugView and Realtime?

Realtime shows all visitors from the last 30 minutes. DebugView shows only devices in debug mode, with the details of every event.

### Can I use DebugView on my phone?

Yes. Open your store through Tag Assistant or Tag Manager preview on the phone, or add `debug_mode` to one test event.

### Can I delete events from DebugView?

No. They disappear from the view after 30 minutes. The events themselves stay in GA4.
