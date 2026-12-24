---
title: "Meta Advanced Matching: Automatic vs Manual Setup"
description: "Meta advanced matching sends hashed emails and phone numbers with your Pixel events. See what automatic and manual do, how to format data, and how to test it."
category: Meta
art: flow | Email = anna@example.com | Hash = 9f3c... | Meta = finds the account
keyword: meta advanced matching
published: 2099-01-01
updated: 2099-01-01
summary: "Meta sees a sale but doesn't know who bought. Advanced matching gives it a hint. Turn it on, then check that it works."
related: event-match-quality, meta-capi-parameters, meta-pixel-vs-conversions-api
featured: false
---
# Meta Advanced Matching: Automatic vs Manual Setup

Someone buys a lamp in your store. Your Pixel tells Meta: "A lamp was sold!"

Meta asks: "To whom?"

If the Pixel can't answer, the sale can't be connected to an ad. It's like getting a thank-you card without a name on it.

**What is Meta advanced matching?** Meta advanced matching sends customer details, such as an email or phone number, along with your Pixel events so Meta can find the right person. The details are hashed in the browser first, which turns them into a code. Automatic matching reads your forms and needs one switch. Manual matching needs code, but works on more checkouts.

> **Key takeaways**
> - It helps Meta **match** a sale to a person. It doesn't create sales.
> - **Automatic** is a switch in Events Manager. **Manual** is code in your Pixel.
> - Phone numbers need the **country code**, or they won't match.
> - It only covers the **browser Pixel**. The Conversions API sends its own details.
> - Tell your customers about it, and respect a "no" in your cookie banner.

In this guide, you'll turn it on, format your data and test it. We'll also answer *"Is advanced matching safe?"*

So, why the wait? Let's begin.

## How does Meta advanced matching work?

![Flow diagram. The shopper types an email in the checkout. The browser cleans it and turns it into a SHA-256 hash. The Pixel sends the hash with the Purchase event. Meta compares it with hashes of its own users and connects the sale to an account.](/assets/blog/meta-advanced-matching-flow.svg "Meta gets the code, not the readable address.")

A hash is a one-way code. The same email always gives the same code. So Meta can compare codes without you sending the address in plain text.

Is it anonymous? No. Meta can recognize its own users, and that's the point. Treat it as personal data.

## Automatic or manual: which one do you need?

| | Automatic | Manual |
|---|---|---|
| **Setup** | One switch | Code in your theme or tag |
| **Where the data comes from** | Fields on your page, like the email box | Whatever your store knows |
| **Works for logged-in customers** | Only if a field is visible | Yes |
| **Works on a hosted or unusual checkout** | Often not | Depends on your access |
| **Risk** | Misses some fields | Wrong format if done badly |

**Start with automatic.** Add manual if your store knows the customer but the page has no form, such as on the thank-you page.

You can use both. Neither replaces the Conversions API.

## How do you turn on automatic advanced matching?

1. Open **Events Manager** and choose your dataset.
2. Open **Settings**.
3. Find **Automatic advanced matching** and switch it on.
4. Choose the details you want to share, such as email, phone, name and city.

It then looks for these details when people fill in forms on your site.

## How do you set up manual advanced matching?

Add the details as a third part when your Pixel starts. This follows [Meta's guide](https://developers.facebook.com/documentation/meta-pixel/advanced/advanced-matching):

```
fbq('init', 'YOUR_PIXEL_ID', {
  em: 'anna@example.com',
  ph: '14155550123',
  fn: 'anna',
  ln: 'smith',
  external_id: 'customer_1042'
});
```

The Pixel hashes the values for you.

It must be in the **init** line. If you put it in the `track` line, Meta doesn't treat it as advanced matching.

And be careful with page caching. If your cache stores a page with Anna's details and shows it to Ben, you've sent the wrong person to Meta and leaked Anna's email. Never print customer details into a cached page.

## How should you format each value?

| Detail | Key | Right | Wrong |
|---|---|---|---|
| **Email** | `em` | `anna@example.com` | `Anna@Example.com ` |
| **Phone** | `ph` | `14155550123` | `(415) 555-0123` |
| **First name** | `fn` | `anna` | `Mrs. Anna` |
| **City** | `ct` | `newyork` | `New York` |
| **State** | `st` | `ny` | `New York` |
| **ZIP** | `zp` | `10001` | empty |
| **Country** | `country` | `us` | `USA` |

The phone number is the one that goes wrong most. People type it without the country code, and it matches nobody.

> **Recommended article:** [Phone numbers in the wrong format](/blog/phone-number-format-enhanced-conversions)

## How do you test it?

1. Install **Meta Ads Data Advisor** in Chrome. It's the new name of Meta's Pixel Helper.
2. Place a test order.
3. Click the extension and open the **Purchase** event.
4. Look for the advanced matching section. You should see `em` and `ph` with long codes.

Then wait a day or two and look at **Event Match Quality** in Events Manager.

| What you see | Why | Fix |
|---|---|---|
| **No matching section** | It's off, or no field was found | Turn it on, or use manual |
| **Only on the checkout page** | The thank-you page has no form | Add manual matching |
| **Codes are there, quality is low** | Wrong format, often the phone | Check the table above |
| **Readable text in the request** | Your code sends it somewhere else too | Stop and fix that first |

> **Recommended article:** [What is a good Event Match Quality score?](/blog/event-match-quality)

## Is it allowed?

It depends on where your customers live and what you told them. In general:

- Mention it in your **privacy policy**.
- If you need consent for ads cookies, you need it for this too.
- Don't use it on pages about **health, money problems or other sensitive topics**.

Hashing doesn't replace permission. If you aren't sure, ask a lawyer in your country.

## Do you need it if you have the Conversions API?

They cover different roads. Advanced matching improves **browser** events. The Conversions API sends **server** events with their own hashed details.

If both send the same purchase with the same event ID, Meta keeps one. Good details on both sides give the best chance of a match.

> **Recommended article:** [Meta Pixel vs Conversions API](/blog/meta-pixel-vs-conversions-api)

## How do you set this up with Tagioo?

Tagioo sends the customer's details with the server event: email, phone, name and address when the shopper gave them, cleaned and hashed. Phone numbers get the right country code from the order's country.

For the browser Pixel, you can still switch on automatic advanced matching in Events Manager. The two work side by side.

If you use the consent setting in the [WooCommerce plugin](/woocommerce), Meta gets nothing from Tagioo's server tag after a "no". You can test it on the [Free plan](/pricing).

## Sources and further reading

- [Meta: Advanced matching for the Pixel](https://developers.facebook.com/documentation/meta-pixel/advanced/advanced-matching): code and formats
- [Meta: Customer information parameters](https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/customer-information-parameters): the same details for the Conversions API

## Related questions

### Is Meta advanced matching safe?

The values are hashed before they're sent, so nobody can read them on the way. Meta can still match them to its users, so you need a legal reason to send them.

### Does advanced matching improve results?

It can help Meta connect more sales to ads. How much depends on your customers and data. Be careful with promises of a fixed percentage.

### Should I hash the values myself?

You don't have to with the Pixel. It accepts plain lowercase values and hashes them. If you hash them yourself, clean them first.

### Does it work on Shopify?

Shopify's own Facebook & Instagram app shares customer details with Meta when your Pixel is connected there. If you use that, you don't need extra code.

### What is external_id?

It's your own ID for a customer, such as a customer number. Send the same one from the browser and the server.
