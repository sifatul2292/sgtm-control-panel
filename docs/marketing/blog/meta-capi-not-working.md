---
title: "Meta CAPI Not Working? Read the Error, Then Fix It"
seoTitle: "Meta CAPI Not Working? Errors and Fixes"
description: "Meta CAPI not working? Read what Meta's server answered. This guide explains token, permission, time and data errors, and how to test a repaired setup."
category: Troubleshooting
art: marks | + 200 = Meta took it | - 400 = Your event has a mistake | - No answer = It never left
keyword: meta capi not working
published: 2027-02-28
updated: 2027-02-28
summary: "A pixel fails in silence. The Conversions API at least writes you a letter. Open it."
related: conversions-api-access-token, meta-capi-parameters, meta-capi-deduplication-checklist
featured: false
---
# Meta CAPI Not Working? Read the Error, Then Fix It

The setup is done. The guide said: "You'll see your server events in a few minutes."

It's been two hours. You've refreshed the page so often that Meta knows your face.

Here's the good part: unlike the Pixel, the Conversions API answers. Somewhere, there's a message that tells you what's wrong.

**Why is my Meta CAPI not working?** When Meta CAPI is not working, there are three possibilities: the event never left your server, Meta rejected it, or Meta accepted it and you're looking in the wrong place. Check the answer from Meta's server. A 200 means accepted. A 400 comes with a reason, such as an expired token, a wrong Pixel ID or an old timestamp.

> **Key takeaways**
> - Find the **response** first. Don't guess.
> - **No request** means that the problem is before Meta: trigger, consent, server.
> - **Error 190** means a token problem.
> - Events older than **7 days** make the whole request fail.
> - Accepted events can still be **unmatched** or doubled. Check those afterwards.

In this guide, you'll learn to read the answer and act on it. We'll also answer *"Why do test events work, but real ones don't?"*

So, why the wait? Let's begin.

## Meta CAPI not working: where does it stop?

![Three places where a server event can stop. Your store sends no event to the server. Your server sends the event and Meta answers with an error. Meta accepts the event, but it is unmatched, doubled or filed under another Pixel.](/assets/blog/meta-capi-not-working-stops.svg "Find the place first. Then read the matching section.")

**In a server container:** open **Preview**, place a test order, click the purchase event, then the Meta tag. Under the outgoing request, you see Meta's response.

**In a plugin or app:** look for a log. WooCommerce has one under **WooCommerce → Status → Logs**.

**In your own code:** write the response to your log. Meta's answer contains a field called `fbtrace_id`. Keep it, support will ask for it.

## Stop 1: the event never leaves

| Question | How to check |
|---|---|
| Does the store send the event to the server? | Look for the request in the browser's network list |
| Does the trigger fire? | Preview, "Tags not fired" |
| Does consent hold it back? | Test once with "Accept" and once with "Reject" |
| Is the server reachable? | Open your tracking domain's health address |
| Did you publish the container? | Look at the live version, not only at preview |

The last one deserves its own trophy. Preview works, everyone celebrates, and nobody clicks **Publish**.

> **Recommended article:** [GTM server-side preview: how to debug it](/blog/gtm-server-side-preview)

## Stop 2: Meta sends an error

These are the common ones. The exact wording may differ a little.

### Error 190: invalid or expired access token

The token is wrong, was cancelled, or belonged to a person who lost access.

**Fix:** create a new token in Events Manager, under your dataset's **Settings**, in the Conversions API section. Paste it without spaces. Update it in **every** place that used the old one.

> **Recommended article:** [Conversions API access token: create it and keep it safe](/blog/conversions-api-access-token)

### Error 100: "Unsupported post request" or "Object does not exist"

The Pixel ID is wrong, or your token has no right to use this Pixel.

**Fix:** compare the ID. Then create the token inside the **same** dataset. A token from Pixel A doesn't open Pixel B.

### Error 200 or 10: missing permission

A small trap: this is an **error code** 200, not the good status 200. The person or system user behind the token isn't allowed to do this.

**Fix:** give the system user access to the dataset in your business settings, or create the token in Events Manager.

### Invalid parameter

A field has the wrong form. Frequent ones:

| Field | Wrong | Right |
|---|---|---|
| `event_time` | Milliseconds: `1798761600000` | Seconds: `1798761600` |
| `value` | `"$49.00"` | `49.00` |
| `currency` | `"Dollar"` | `"USD"` |
| `em` (email) | The readable address | Lowercase, then SHA-256 |
| `client_ip_address` | Your server's address | The visitor's address |

The answer often includes `error_user_msg`, a sentence for humans. Read that one first.

### Event too old

Meta takes web events up to **7 days** back. If one event in a request is older, [Meta's documentation](https://developers.facebook.com/docs/marketing-api/conversions-api/using-the-api) says that the whole request returns an error.

**Fix:** send events right away. When you repeat failed ones, leave out those that are too old.

### Too many requests, timeouts

Rare for normal shops. Wait a moment and try again. With the same event ID, a repeated event isn't counted twice.

## Stop 3: Meta accepted it, but something looks wrong

**You see nothing in Events Manager.** Check the dataset. The event may have gone to another Pixel. Also give it some minutes.

**Test events work, real ones don't.** Your test code is probably still active. The `test_event_code` is for tests. Remove it before you go live.

**Purchases doubled.** Browser and server copies need the same event name and the same event ID.

**The match quality is low.** You send too few customer details. Add email, phone, `fbp`, `fbc`, IP address and browser.

**The event arrives, but Ads Manager shows nothing.** The person didn't click or see your ad within the window. That's not an API problem.

> **Recommended article:** [Meta CAPI parameters: what to send](/blog/meta-capi-parameters)

## How do you test the repair?

1. Copy the code from **Test events** in Events Manager.
2. Add it to your server tag as **test event code**.
3. Place an order.
4. Look for the Purchase with the source **Server**.
5. Click it. Check value, currency, event ID and customer details.
6. **Remove the test code** and publish.
7. Place a second order and look for it in the normal overview.

![Meta Events Manager Test events screen showing a Purchase event received from the server.](/assets/blog/screens/meta-test-events-server.webp "This is what you want to see: a Purchase with the source Server.")

## How do you notice it earlier next time?

- Look at the ratio of server events to orders **once a week**.
- Use a **system token** instead of the personal token of one employee.
- Turn on **notifications** in Events Manager.
- After each change in your shop, place one test order.

## How do you set this up with Tagioo?

If you use Tagioo, you have three places to look, from left to right:

1. **Event Logs:** did the purchase reach your server? If not, look at the store and consent.
2. **Tracking test** in the setup guide: it sends a check with your saved token and tells you whether Meta accepts it.
3. **Server container preview:** it shows Meta's exact answer for each event.

Changed your token? Update it in the setup guide **and** in the server container if you imported the files earlier.

Need a server first? The [Free plan](/pricing) includes one. The [docs](/docs) show where each value goes.

## Sources and further reading

- [Meta for Developers: Using the Conversions API](https://developers.facebook.com/docs/marketing-api/conversions-api/using-the-api): request format, event time and batches
- [Meta for Developers: Troubleshoot the Conversions API](https://developers.facebook.com/docs/marketing-api/conversions-api/support): what the response codes mean
- [Meta for Developers: Error handling](https://developers.facebook.com/docs/graph-api/guides/error-handling): the list of error codes

## Related questions

### How do I know that the Conversions API works?

In Events Manager, the Purchase shows Server as a source, and Meta's response to your request is a 200.

### How long do server events take to appear?

In Test events, seconds. In the normal overview, allow some minutes up to an hour.

### Does the access token expire?

Tokens created in Events Manager are meant for long use, but they stop working if someone removes the access or cancels them.

### Can the Conversions API work without the Pixel?

Yes. Meta recommends using both, because the browser adds information that your server doesn't have.

### Why did it stop without any change?

Often the person who created the token lost access. A platform update or an expired certificate on your tracking domain are other candidates.

### Is an accepted event always used for ads?

No. "Accepted" means that it was received. Matching and attribution come later.
