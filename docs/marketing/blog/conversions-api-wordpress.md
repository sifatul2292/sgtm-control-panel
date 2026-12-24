---
title: "Conversions API for WordPress: Setup Without WooCommerce"
seoTitle: "Conversions API for WordPress: 3 Ways to Set Up"
description: "Conversions API for WordPress sites without a shop: compare Meta's free plugin, Tag Manager with a server and form plugins, then test your first lead."
category: Meta
art: flow | Contact form = Lead | *WordPress = Sends from the server | Meta = Browser and server
keyword: conversions api wordpress
published: 2027-03-19
updated: 2027-03-19
summary: "You have no shop, just a form. That form is your cash register, so track it like one."
related: meta-capi-woocommerce, server-side-tracking-lead-generation, meta-capi-google-tag-manager
featured: false
---
# Conversions API for WordPress: Setup Without WooCommerce

Most guides about the Conversions API and WordPress start with: "First, open WooCommerce."

You don't have WooCommerce. You have a dentist's website, a course, a law firm or a hotel. Your "purchase" is a form that someone sends at 10 p.m.

That works too. It's even simpler, because you have one important event instead of ten.

**How do you set up the Conversions API on WordPress?** You can set up the Conversions API on WordPress in three ways: with Meta's free plugin, with a form or pixel plugin that supports it, or with Google Tag Manager and a server container. For a small site with one contact form, the free plugin is a good start. Send the lead only when the form was really accepted, and test it in Meta's Test events.

> **Key takeaways**
> - Meta's own plugin is **free** and supports the Conversions API.
> - Check that it knows **your form plugin**. If not, choose another way.
> - A lead counts when the form was **sent successfully**, not at the click.
> - Don't send **what people wrote** in the form.
> - The access token belongs in the plugin's settings, never in your theme.

In this guide, you'll choose a way and test the first lead. We'll also answer *"Do I need the Pixel as well?"*

So, why the wait? Let's begin.

*Do you run a shop? Then read [Meta CAPI for WooCommerce](/blog/meta-capi-woocommerce) instead.*

## Which way to use the Conversions API on WordPress fits you?

| Way | Cost | Good for | Think about |
|---|---|---|---|
| **1. Meta's plugin** | Free | One site, common form plugin | Few settings, mixed reviews |
| **2. Pixel or form plugin** | Free to about $100 a year | Special forms, courses, memberships | Another plugin to update |
| **3. Tag Manager with a server** | $0 to $30 a month | Several ad platforms | More setup work |

![Three ways from a WordPress form to Meta. Meta's plugin sends the lead directly. A form plugin sends it when the form is accepted. Tag Manager sends it through your own tracking server, which can also serve Google and TikTok.](/assets/blog/conversions-api-wordpress-ways.svg "One form, three roads. Take the shortest one that fits.")

## Way 1: Meta's free plugin

It's called **Meta pixel for WordPress** in the [plugin directory](https://wordpress.org/plugins/official-facebook-pixel/), and the author is Facebook.

1. Make a backup.
2. In WordPress, open **Plugins → Add New** and search for it. Check the author.
3. Activate it and connect your Meta account.
4. Choose the right **Pixel**.
5. Turn on the **Conversions API**, if it's offered as a separate setting.
6. Remove older pixel code from your theme or header plugin.
7. Send a test form.

The plugin's page lists events such as Lead and ViewContent. Look there to see whether your form plugin is supported. Its reviews are mixed, and some people report problems with the connection. If it takes you longer than an hour, choose another way and don't fight it.

## Way 2: a form or pixel plugin

Some form plugins and pixel plugins can send events to the Conversions API themselves.

Before you buy one, look for these five points on its page:

- It sends events **from the server**, not only the pixel.
- It uses the **same event ID** in the browser and on the server.
- It waits for a **successful** form.
- It respects your **cookie banner**.
- The last **update** was in recent months.

## Way 3: Tag Manager with a server

This way is worth it if you also advertise on Google or TikTok. Your site sends one event to your own server, and the server serves all platforms.

The interesting part is the moment when the form is accepted. Contact Form 7, for example, tells the page about it with an event called `wpcf7mailsent`:

```html
<script>
document.addEventListener('wpcf7mailsent', function (e) {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event: 'generate_lead',
    form_id: String(e.detail.contactFormId),
    event_id: 'lead_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8)
  });
});
</script>
```

Other form plugins have similar signals with other names. Look for "success event" in their documentation.

In Tag Manager, use `event_id` for the browser tag and the server tag. Then Meta counts the lead once.

> **Recommended article:** [Meta CAPI with Google Tag Manager](/blog/meta-capi-google-tag-manager)

## What should you send with a lead?

| Send | Don't send |
|---|---|
| Event name `Lead` | The message |
| A shared event ID | Health or money details |
| Hashed email and phone, with consent | Uploaded files |
| `fbp`, `fbc`, IP address, browser | Readable email addresses |
| Page address without personal data | `?name=Anna&email=…` in the address |

The last line happens more often than you'd think. Some forms send people to a thank-you page with their details in the address. Every tool on that page can then read them.

If you run a clinic, a law firm or something similar, be extra careful. Even the name of a page can say something private about a person.

> **Recommended article:** [Meta health and wellness restrictions](/blog/meta-health-wellness-restrictions)

## How do you test it?

1. Open **Events Manager → your dataset → Test events**.
2. Open your site from there and accept the cookies.
3. Click the send button with an **empty** form. No lead may appear.
4. Fill in the form correctly and send it.
5. You should see one **Lead**, from the browser and the server.
6. Reload the thank-you page. No second lead.
7. Repeat it with "Reject" in your cookie banner. Nothing should arrive.

Number 3 finds the most common mistake of all: a tag that counts clicks instead of leads.

## Common problems on WordPress

- **A cache plugin delays the pixel.** Exclude it from "Delay JavaScript".
- **Two plugins send the pixel.** One of them must go.
- **The security plugin blocks the connection.** Look at its log.
- **The token has expired** or belongs to a colleague who has left.
- **Spam bots fill in your form.** Add spam protection. Otherwise you train Meta to find robots.

> **Recommended article:** [Meta CAPI not working? Read the error](/blog/meta-capi-not-working)

## How do you set this up with Tagioo?

Our WordPress plugin is made for **WooCommerce**. For a site without a shop, you use Tagioo as a custom site:

1. Create an account and add your website.
2. Import the web and server container files into Tag Manager.
3. Add Tag Manager to WordPress, and the small script for your form.
4. Send a test form and look for the event in **Event Logs**.
5. Check it in Meta's Test events.

If you only have one form and only Meta ads, honestly take the free plugin first. If more platforms join, the [Free plan](/pricing) is a good place to try a server.

## Sources and further reading

- [WordPress.org: Meta pixel for WordPress](https://wordpress.org/plugins/official-facebook-pixel/): Meta's own plugin
- [Contact Form 7: DOM events](https://contactform7.com/dom-events/): signals after a form was sent
- [Meta for Developers: Using the Conversions API](https://developers.facebook.com/docs/marketing-api/conversions-api/using-the-api): format and required fields

## Related questions

### Is the Conversions API free on WordPress?

Meta doesn't charge for it, and its plugin is free. Other plugins or a server may cost money.

### Do I need the Pixel as well?

Meta recommends both. The Pixel brings the click and browser information, the server sends the safe copy.

### Does it work with Elementor forms?

Meta's plugin may not know every form. Check the current list, or use Tag Manager with the form's success signal.

### Where do I get the access token?

In Events Manager, in your dataset's settings, in the section about the Conversions API.

### Can I track bookings instead of forms?

Yes. Use the confirmation of your booking plugin and send `Schedule` or `Lead`.

### Does the Conversions API make my site slower?

The server part hardly does. The Pixel in the browser is the heavier one.
