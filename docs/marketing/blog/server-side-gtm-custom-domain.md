---
title: "Server-Side GTM Custom Domain: Why and How"
description: "A server-side GTM custom domain, such as track.yourstore.com, makes your tracking first-party. See which option to pick, the DNS steps and how to test it."
category: Google
art: flow | Shopper = on yourstore.com | track.yourstore.com = your server | Google and Meta = get the events
keyword: server-side gtm custom domain
published: 2027-02-10
updated: 2027-02-10
summary: "Without your own subdomain, you pay for server-side tracking and miss half of its benefit. One DNS record changes that."
related: server-side-gtm-setup, safari-itp-ios-tracking,
featured: false
---
# Server-Side GTM Custom Domain: Why and How

You set up a server container. It works. Events arrive. You're proud, and you should be.

Then you look at the address: `something-123.a.run.app`.

To the shopper's browser, that's a stranger. Your store talks to a company it has never heard of. And browsers have become careful with strangers.

**What is a server-side GTM custom domain?** A server-side GTM custom domain is an address on your own website, such as `track.yourstore.com`, that points to your tagging server. Because it belongs to your site, the browser treats it as first-party. Your server can then set longer-lasting cookies. You create it with a DNS record at your domain provider, and it usually takes less than an hour.

> **Key takeaways**
> - Use a **subdomain of your own store**, not the hosting provider's default address.
> - The main benefit is **longer-lasting cookies** set by your server.
> - It takes one **DNS record** plus an SSL certificate.
> - Avoid names like `ads` or `analytics`. Some blockers look for them.
> - Safari can still shorten cookies if the server's **IP address** looks unrelated to your site.

In this guide, you'll choose a name, add the record and test it. We'll also answer *"Subdomain or path: which is better?"*

So, why the wait? Let's begin.

## What changes with a server-side GTM custom domain?

| | Default address | Your own subdomain |
|---|---|---|
| **Example** | `something-123.a.run.app` | `track.yourstore.com` |
| **How the browser sees it** | Third party | First party |
| **Server-set cookies for your store** | Not possible | Possible |
| **Blocked by simple lists** | More likely | Less likely |
| **Looks trustworthy in the network log** | No | Yes |

[Google calls](https://developers.google.com/tag-platform/tag-manager/server-side/custom-domain) serving from your own domain a best practice, because it lets you use the security and durability of server-set cookies.

![Two rows. With the default address, the shopper's browser on yourstore.com sends events to an unknown domain and server-set cookies for the store are not possible. With track.yourstore.com, the browser stays within the same site and the server can set a first-party cookie.](/assets/blog/server-side-gtm-custom-domain-compare.svg "Same server, new address. The browser now sees one website, not two.")

## Subdomain or path: which should you choose?

There are two ways:

| | Subdomain | Same path |
|---|---|---|
| **Looks like** | `track.yourstore.com` | `yourstore.com/metrics` |
| **What you need** | One DNS record | A CDN or load balancer that forwards the path |
| **Difficulty** | Easy | For developers |
| **Safari's IP check** | Can be a problem | Strongest option |
| **Shopify** | Works | Usually not available |

**For most stores:** choose the subdomain. If a lot of your sales come from Safari and you have a developer, look at the path option later.

## Which name should you use?

Pick something short and calm:

- **Good:** `track`, `data`, `sst`, `t`, `metrics`
- **Better avoid:** `ads`, `analytics`, `pixel`, `gtm`, `facebook`

And use the **same main domain** as your store. `track.yourstore.com` for `yourstore.com`. A server on `track.yourbrand-group.com` is a stranger again.

## How do you set it up?

### Step 1: Tell your host the name

In your server container's hosting panel, enter the subdomain. You'll get one or two DNS records to add.

### Step 2: Add the DNS record

Log in where your domain is managed, such as GoDaddy, Namecheap or Cloudflare. Add the record exactly as you got it:

| Type | Name | Value |
|---|---|---|
| `CNAME` | `track` | The address from your host |
| or `A` | `track` | An IP address from your host |

Enter only `track` as the name. Many providers add the rest by themselves. Otherwise, you'll end up with `track.yourstore.com.yourstore.com`. It happens to everyone once.

**On Cloudflare:** ask your host if the cloud icon should be gray or orange. The wrong one can stop the certificate.

### Step 3: Wait for the certificate

DNS often works after a few minutes, but it can take up to a day. Then your host creates an SSL certificate. Don't switch your tags before `https://track.yourstore.com` opens without a warning.

### Step 4: Change the address in Tag Manager

- In your **server container**, open **Admin**, then **Container settings**, and enter the new URL.
- In your **web container**, open the Google tag and set `server_container_url` to the new address.
- **Publish both.**

![Google tag settings in Google Tag Manager with the server_container_url field filled in with a first-party tracking address.](/assets/blog/screens/gtm-server-container-url.webp "The address must be the same one that your DNS record points to.")

> **Recommended article:** [Server-side GTM setup guide](/blog/server-side-gtm-setup)

## How do you test it?

1. Open your store, then developer tools, then **Network**.
2. Type `collect` in the filter and reload.
3. The requests should go to `track.yourstore.com`, with status 200.
4. Under **Application**, **Cookies**, look for cookies on `.yourstore.com`.
5. Open the server preview and check that events arrive.

| Problem | Likely cause |
|---|---|
| **Certificate warning** | The certificate isn't ready, or the DNS record is wrong |
| **404 or 400** | The address works, but the server doesn't know your container |
| **Still the old address** | The web container isn't published, or a cache holds the old version |
| **Works for you, not for others** | DNS is still spreading |

## Does a custom domain beat ad blockers?

Not reliably, and it shouldn't be your reason. Simple blockers look for known domains. Better ones look at the content of the request.

And if a visitor says no to tracking, your own domain doesn't change that answer.

> **Recommended article:** [How ad blockers affect your tracking](/blog/ad-blocker-tracking-loss)

## What about Safari?

Safari limits cookies when it thinks that a subdomain hides another company. It compares the IP address of your server with the one of your website. If they're very different, the cookie may be limited to seven days.

So a custom domain helps, but it isn't a magic key for Safari.

> **Recommended article:** [Safari ITP and iOS tracking](/blog/safari-itp-ios-tracking)

## How do you set this up with Tagioo?

1. Enter your subdomain in the setup guide.
2. Copy the DNS record that Tagioo shows you, and add it at your domain provider.
3. Tagioo checks the record and creates the **SSL certificate** for you.
4. The web container file already contains your tracking address.

A custom subdomain is included in every plan, also in the [Free plan](/pricing). The [docs](/docs) have steps for common DNS providers.

## Sources and further reading

- [Google: Custom domain configuration](https://developers.google.com/tag-platform/tag-manager/server-side/custom-domain): subdomain and same-path options
- [WebKit: Tracking prevention](https://webkit.org/tracking-prevention/): how Safari treats cookies

## Related questions

### Do I need a new domain for server-side GTM?

No. You use a subdomain of the one you have. It costs nothing extra.

### Will this affect my website or email?

Adding a new record for `track` doesn't touch your website or email. Don't change existing records.

### Can I use one tracking domain for several stores?

Each store should have its own, on its own domain. Otherwise it's a third party for all but one of them.

### Can I change the subdomain later?

Yes. Set up the new one first, update both containers, test, and remove the old record last.

### Does a custom domain make my store faster?

Not by itself. Speed depends on how many scripts your pages load.
