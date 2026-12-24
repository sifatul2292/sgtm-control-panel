---
title: "Phone Number Format for Ads: Google, Meta, TikTok"
description: "One wrong phone number format and Google, Meta or TikTok can't match your customer. See the right format for each platform, by country, and test your own."
category: Troubleshooting
art: marks | - 0171 2345678 = no match | + +49 171 2345678 cleaned = match | + Country code first = always
keyword: phone number format
published: 2027-01-31
updated: 2027-01-31
summary: "Google wants a plus sign. Meta doesn't. A missing country code matches nobody. Here's one table that keeps it straight."
related: enhanced-conversions-not-working, event-match-quality, meta-advanced-matching
featured: false
---
# Phone Number Format for Ads: Google, Meta, TikTok

A customer types `0171 2345678`. For you, that's a phone number. For your delivery driver too.

For Google and Meta, it's nothing. They turn it into a code, look for that code, and find nobody.

There's no error message. Your match rate is just a little lower than it should be, every single day.

**What phone number format do ad platforms need?** The right phone number format starts with the country code and has no spaces, brackets, dashes or leading zero. Google and TikTok expect a plus sign, such as `+14155550123`. Meta expects only digits, such as `14155550123`. You must clean the number before it's hashed, because one different character gives a completely different code.

> **Key takeaways**
> - Always add the **country code**, even if all your customers live in one country.
> - **Google and TikTok:** with a plus sign. **Meta:** digits only.
> - Remove the **leading zero** in countries that use one, but not in Italy.
> - Clean first, **hash second**. Never the other way round.
> - One hash **can't serve all platforms**, because the plus sign changes it.

In this guide, you'll see the right format for each platform and test your own numbers. We'll also answer *"Why does one small character matter so much?"*

So, why the wait? Let's begin.

## Which phone number format does each platform want?

| Platform | Format | Example |
|---|---|---|
| **Google Ads** | E.164, with plus sign | `+14155550123` |
| **TikTok** | E.164, with plus sign | `+14155550123` |
| **Meta** | Country code and digits only | `14155550123` |

E.164 is the international standard for phone numbers: a plus sign, the country code, then the number, with no spaces. [Google says](https://support.google.com/google-ads/answer/13262500) it should have 11 to 15 digits, including the plus sign and country code.

[Meta asks you](https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/customer-information-parameters) to remove symbols, letters and leading zeros, and to always include the country code.

## Why does one character matter so much?

Because platforms don't compare phone numbers. They compare **hashes**.

![Two rows. The number +14155550123 becomes one code. The number 14155550123 without the plus sign becomes a completely different code. A hash has no "almost the same".](/assets/blog/phone-number-format-enhanced-conversions-hash.svg "Real codes for a made-up number, shortened. A hash is either identical or useless.")

A person sees two numbers that are nearly the same. The computer sees two codes with nothing in common.

So this common shortcut fails: *hash the phone once and send it everywhere*. The hash for Google is wrong for Meta, and the other way round.

## How do you clean numbers from different countries?

Most countries write a zero at the front for local calls. It has to go when you add the country code.

| Country | Customer types | For Google and TikTok | For Meta |
|---|---|---|---|
| **United States** | `(415) 555-0123` | `+14155550123` | `14155550123` |
| **United Kingdom** | `07700 900123` | `+447700900123` | `447700900123` |
| **Germany** | `0171 2345678` | `+491712345678` | `491712345678` |
| **France** | `06 12 34 56 78` | `+33612345678` | `33612345678` |
| **Australia** | `0412 345 678` | `+61412345678` | `61412345678` |
| **Bangladesh** | `01712-345678` | `+8801712345678` | `8801712345678` |
| **Italy**, landline | `06 1234 5678` | `+390612345678` | `390612345678` |

Look at the last row. **Italian landlines keep the zero.** A simple rule like "always remove the first zero" breaks them.

Another trap is `00`. Some people type `0049` in place of `+49`. That's a country code, so the zeros go and the 49 stays.

## Where do you get the country from?

Not from your own shop's address. If your store is in Germany and someone orders from Austria, `+49` is wrong.

Use this order:

1. A number that already starts with `+` or `00`. The customer told you the country.
2. The **billing country** of the order.
3. The shipping country.
4. Your store's country, as a last resort.

If you still don't know, don't guess. **Send no phone number rather than a wrong one**, and rely on the email.

## How do you test your own numbers?

1. Place a test order with your own phone number, typed the local way, with spaces.
2. Look at the event **before** it's hashed, in your tag's preview.
3. Compare it with the table above.
4. To check the hash, put the clean number into any offline SHA-256 tool, and compare it with what your tag sends.

Use your own number or a made-up one. Don't paste customers' numbers into websites.

| What you see | Problem |
|---|---|
| `01712345678` | Country code is missing |
| `4401712345678` | The zero stayed after the country code |
| `+1 415 555 0123` | Spaces weren't removed |
| `+49491712345678` | Country code was added twice |
| The same hash for Google and Meta | One of the two is wrong |

## Does your checkout help or hurt?

Shopify usually stores phone numbers in the international format once the country is known. WooCommerce saves what the customer typed.

So on WooCommerce, the cleaning happens in your tracking or not at all. A field with a country selector helps, but don't add one only for ads. Every extra field costs you some orders.

> **Recommended article:** [Enhanced conversions not working](/blog/enhanced-conversions-not-working)

## Is a phone number really worth the trouble?

If you already send the email, the phone is a **second chance**. Many people use one email for shopping and another for Facebook, but only one phone number.

In countries where people sign up with a phone number and rarely use email, it can be the **better** one. If your checkout doesn't ask for an email at all, it's all you have.

> **Recommended article:** [What is a good Event Match Quality score?](/blog/event-match-quality)

## How do you set this up with Tagioo?

We ran into this ourselves. Google Ads wants the hash with a plus sign, and Meta wants it without. So one shared hash can't work.

Tagioo's templates now do it separately:

- The number is cleaned with the rules of the **order's country**, including the leading zero.
- If the country is missing, the **Store country** from your setup is used.
- **Google and TikTok** get the version with the plus sign. **Meta** gets digits only.

If you set up Tagioo before **December 20, 2026**, download the server template again and import it, so you get the newer rules. Then place a test order. You can try it on the [Free plan](/pricing) with [WooCommerce](/woocommerce) or [Shopify](/shopify).

## Sources and further reading

- [Google Ads Help: Set up enhanced conversions with Tag Manager](https://support.google.com/google-ads/answer/13262500): formats for email, phone and address
- [Meta: Customer information parameters](https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/customer-information-parameters): how to clean each detail
- [ITU: Recommendation E.164](https://www.itu.int/rec/T-REC-E.164/): the international standard

## Related questions

### What is E.164 format?

It's the international way to write a phone number: plus sign, country code and number, without spaces. For example, `+14155550123`.

### Do I need a phone number for enhanced conversions?

No. Email alone works. Google recommends the phone number in addition to an email.

### Should I hash phone numbers myself?

If your tag offers to hash them, send the clean number and let the tag do it. If you hash them yourself, clean them first and use SHA-256.

### Does Meta accept a plus sign?

Meta's guide asks you to remove symbols before hashing. Meta's own Pixel can clean plain values, but if you send a hash, the plus sign must already be gone.

### Can I send a landline?

Yes, but it rarely matches. People connect mobile numbers to their accounts.
