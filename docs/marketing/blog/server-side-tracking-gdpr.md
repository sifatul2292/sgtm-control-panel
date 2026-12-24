---
title: "Is Server-Side Tracking GDPR Compliant? What Stores Must Know"
seoTitle: "Is Server-Side Tracking GDPR Compliant?"
description: "Is server-side tracking GDPR compliant? It can be, but a server doesn't replace consent. See what the rules say, where stores go wrong and what to check."
category: Privacy
art: marks | + Consent = Still needed | + Your server = Can share less | - Hiding it = Not a loophole
keyword: is server-side tracking gdpr compliant
published: 2027-02-20
updated: 2027-02-20
summary: "Moving the data to a server doesn't move the law. It's surprisingly quick at following you."
related: server-side-tracking-consent-mode, google-consent-mode-v2-basic-vs-advanced, first-party-tracking
featured: false
---
# Is Server-Side Tracking GDPR Compliant? What Stores Must Know

"With server-side tracking, you don't need a cookie banner anymore."

You'll find this sentence in forums, in sales calls and sometimes on websites that should know better.

It would be wonderful. It's also wrong. But the opposite, "server-side tracking is illegal", is wrong too.

**Is server-side tracking GDPR compliant?** Server-side tracking can be GDPR compliant, but it isn't automatically. The law looks at which data you use, why, and whether the person agreed, not at the machine that sends it. For advertising and analytics cookies, stores in Europe normally still need consent. A server helps because you decide which data leaves it.

> **Key takeaways**
> - A server is a **place**, not a permission.
> - In Europe, **reading or storing** information on a device usually needs consent, unless it's strictly necessary.
> - A refusal must reach **the server** as well, not only the browser.
> - Hashed email addresses are **still personal data**.
> - The real advantage: you can send **less**, on purpose.

In this guide, you'll learn what changes with a server and what doesn't. We'll also answer *"Is hashing enough?"*

So, why the wait? Let's begin.

*We build tracking software. We aren't lawyers, and this isn't legal advice. Rules differ from country to country. For your store, ask somebody who's allowed to answer.*

## Which rules are important?

In Europe, two sets of rules work together:

**1. The ePrivacy rules.** They're about the visitor's **device**. [Article 5(3) of the directive](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:02002L0058-20091219) says that storing information on it, or reading information from it, needs consent, except when it's strictly necessary for the service the person asked for. Each country has its own version of this law.

**2. The GDPR.** It's about **personal data**: why you use it, on which legal basis, who receives it, how long you keep it and how you protect it.

The UK has its own, similar rules.

A shopping cart cookie is necessary. A cookie that helps Meta to recognize an ad click isn't. Your customer can order without it.

## Is server-side tracking GDPR compliant without consent?

For advertising, normally no. [First-party cookies](/blog/first-party-vs-third-party-cookies) don't change that either.

Look at what happens in a typical setup: the browser still sends an event, a cookie is still read, and a click ID is still used. That all happens on the visitor's device. Then your server passes it to Google or Meta.

The European data protection authorities have also looked at newer ways of tracking. Their [guidelines from October 2024](https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-22023-technical-scope-art-53-eprivacy-directive_en) explain that Article 5(3) covers more than classic cookies.

![Two visitors. The first accepts: the event goes to the server and on to the ad platforms. The second refuses: the server receives the refusal and sends nothing to the ad platforms. The order itself is processed in both cases.](/assets/blog/server-side-tracking-gdpr-consent.svg "The order goes through either way. The ad platforms only hear about the first one.")

**What about orders from your shop's backend?** No cookie is read at that moment. But you'd still give a customer's data to an ad company. That needs a legal basis too. If a customer has refused marketing, sending the purchase in secret is exactly what they said no to.

## What does a server make better?

Now the good part. With a pixel, the platform's script runs in your page and collects what it can. With a server, **you** stand in between.

| You can | Example |
|---|---|
| Send fewer fields | No search terms, no notes from the order |
| Remove personal data from addresses | `?email=anna@…` never leaves your server |
| Shorten or remove the IP address | Where a platform doesn't need it |
| Load fewer foreign scripts | Fewer companies see your visitors directly |
| Keep one list of what goes where | Easier to explain to customers and authorities |

That's called data minimization, and the GDPR likes it a lot.

But it only counts if you really do it. A server that passes on everything is just a longer cable.

> **Recommended article:** [Transformations in server-side GTM](/blog/server-side-gtm-transformations)

## Is hashing enough to be GDPR compliant?

No. Hashing turns `anna@example.com` into a long code. It protects the address on the way.

But the purpose is that Meta or Google finds **the same person** with it. So the person can still be recognized, and the code is still personal data. You need consent or another legal basis, just as for the readable address.

Hash the data, because platforms require it and it's safer. Just don't call it anonymous.

## Who is responsible for the server?

You are the **controller**. You decide what's collected and why.

The company that runs your tracking server is usually your **processor**. For this, [Article 28 of the GDPR](https://gdpr-info.eu/art-28-gdpr/) requires a contract, often called a data processing agreement or DPA.

Ask your provider:

1. Do you offer a **data processing agreement**?
2. In which **country** are the servers?
3. Which **other companies** are involved?
4. How long do you keep **logs**, and what's in them?
5. How do I **delete** the data of one person?

If the data goes to a country outside the EU, there are extra rules. A server in Frankfurt alone doesn't solve this, because Meta and Google get the data afterwards anyway.

## Where do stores go wrong?

- **The banner stops the browser, but not the server.** The pixel is quiet, while the purchase still goes out through the [Conversions API](/blog/meta-conversions-api).
- **The backend doesn't know the choice.** The order is saved without the consent, so the server sends it to be safe. Safe for whom?
- **The privacy policy describes the past.** It mentions the pixel, but not the server or the provider.
- **Logs are forgotten.** They contain IP addresses and email codes, and nobody ever deletes them.
- **"Legitimate interest" for everything.** This basis doesn't replace consent for advertising cookies.

## A checklist for your store

1. Write down which **data** you send to which **platform**.
2. Delete everything from the list that you can't explain.
3. Test a **refusal**: open a private window, click "Reject", and place an order. Look in Meta's Test events. Nothing should arrive.
4. Save the consent **with the order**, so your backend can respect it.
5. Test **changing one's mind**: accept first, then refuse.
6. Update your **privacy policy**: server, provider, platforms, purposes, duration.
7. Sign the **agreements** with your providers.
8. Set a **deletion time** for logs.
9. Show it to your data protection officer or lawyer.

> **Recommended article:** [Server-side tracking and consent mode](/blog/server-side-tracking-consent-mode)

## What about stores outside Europe?

If you sell to people in the EU or watch their behavior there, the GDPR can apply to you even if your company is in Texas or Dhaka.

Other places have their own rules. In California, for example, visitors have a right to say no to the sale or sharing of their data. The idea stays the same: know what you send, tell people, and respect their choice.

## How do you set this up with Tagioo?

Tagioo gives you tools. The legal decision stays with you.

- **Connect your banner.** In the setup, choose the Tagioo banner or your own. It works with CookieYes, Complianz, Cookiebot, OneTrust and the WP Consent API.
- **This setting is off by default.** If you sell to Europe, turn it on before you go live.
- When a visitor refuses, nothing goes to Meta or TikTok.
- In the server container, you can remove fields before they go out.
- **Event Logs** shows what arrives, so you can test a refusal yourself.

Do you need a data processing agreement or details about hosting? Write to hello@tagioo.com **before** you send real customer data.

## Sources and further reading

- [EUR-Lex: ePrivacy Directive](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:02002L0058-20091219): Article 5(3) about information on devices
- [European Data Protection Board: Guidelines 2/2023](https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-22023-technical-scope-art-53-eprivacy-directive_en): which techniques are covered
- [GDPR, Article 28](https://gdpr-info.eu/art-28-gdpr/): contracts with processors

## Related questions

### Do I need a cookie banner with server-side tracking?

If you use advertising or analytics that need consent, yes. The server doesn't change that.

### Is server-side tracking legal in Germany or France?

The technology isn't forbidden. National authorities have their own guidance on consent, so check the rules of each country in which you sell.

### Can I use GA4 through a server in the EU?

Many companies do, to control what reaches Google. Whether your setup is fine depends on its details.

### Is a first-party cookie allowed without consent?

Not automatically. What counts is the purpose. A cart is necessary, advertising isn't.

### Does Consent Mode make me compliant?

No. It passes on the visitor's choice to Google. Asking correctly is your job.

### May I send data of people who refused, if it's anonymous?

If nobody can be recognized, the GDPR doesn't apply. But truly anonymous is a high bar. An order number with a time and an IP address isn't.
