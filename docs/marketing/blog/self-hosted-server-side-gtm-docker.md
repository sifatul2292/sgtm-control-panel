---
title: "Self-Hosted Server-Side GTM With Docker: A Practical Guide"
seoTitle: "Self-Hosted Server-Side GTM With Docker"
description: "Self-hosted server-side GTM with Docker: run the tagging and preview servers, add HTTPS, health checks and restarts, and see what the work really costs."
category: Getting started
art: flow | Your store = track.yourstore.com | *Docker = Tagging server | Second container = Preview server
keyword: self-hosted server-side gtm
published: 2027-03-12
updated: 2027-03-12
summary: "Starting the container takes one command. Keeping it alive takes the other 364 days."
related: server-side-gtm-setup, server-side-tagging-cost, server-side-gtm-custom-domain
featured: false
---
# Self-Hosted Server-Side GTM With Docker: A Practical Guide

You have a server. You know Docker. And you just saw that companies charge money every month to run one container.

"I can do that myself," you think. And you're right.

It really is one command. The interesting part is what comes after: HTTPS, preview, restarts, and the Tuesday when it stops and nobody notices.

**How do you self-host server-side GTM?** For self-hosted server-side GTM, you run Google's Docker image twice: once as the preview server and once as the tagging server. Both get the container config from Tag Manager. Put a web server with HTTPS in front, connect a subdomain of your store, and add health checks and restarts. Then enter the address in your container settings.

> **Key takeaways**
> - You need **two** containers: one tagging server and exactly one preview server.
> - The preview server needs its **own HTTPS address**.
> - Google suggests **no more than one CPU** per server. More isn't used.
> - Restart **regularly**, so the software stays up to date.
> - A container that has stopped sends no alarm. **You** have to build one.

In this guide, you'll set up both servers and keep them running. We'll also answer *"Is it cheaper than a hosted service?"*

So, why the wait? Let's begin.

*This guide is for people who are comfortable with a terminal, DNS and a web server. If those words make you nervous, take a hosted service and have a nice evening.*

## What do you need for self-hosted server-side GTM?

- A Linux server with **Docker** and a fixed address
- A **subdomain** of your store, for example `track.yourstore.com`
- A second address for preview, for example `preview-track.yourstore.com`
- A web server in front, such as Nginx or Caddy, with **HTTPS**
- A **server container** in Tag Manager

![Visitors reach the web server with HTTPS on track.yourstore.com. It passes requests to the tagging server in Docker. A second container, the preview server, has its own address. A health check watches both.](/assets/blog/self-hosted-server-side-gtm-docker-layout.svg "Two containers, two addresses, one web server in front.")

## Step 1: Get the container config

1. Open your **server container** in Tag Manager.
2. Click the container ID at the top right.
3. Choose **Manually provision tagging server**.
4. Copy the **Container Config**.

Treat this text like a password. Don't put it into a public repository or a screenshot.

## Step 2: Start the preview server

You need this one first, because the tagging server wants its address.

```bash
docker run -d --name sgtm-preview --restart unless-stopped \
  -p 127.0.0.1:8081:8080 \
  -e CONTAINER_CONFIG='<your config>' \
  -e RUN_AS_PREVIEW_SERVER=true \
  gcr.io/cloud-tagging-10302018/gtm-cloud-image:stable
```

Google is strict here: **exactly one** preview server, no automatic scaling.

`127.0.0.1` in front of the port means that only your own web server can reach the container, not the whole internet.

## Step 3: Start the tagging server

```bash
docker run -d --name sgtm-live --restart unless-stopped \
  -p 127.0.0.1:8080:8080 \
  -e CONTAINER_CONFIG='<your config>' \
  -e PREVIEW_SERVER_URL='https://preview-track.yourstore.com' \
  gcr.io/cloud-tagging-10302018/gtm-cloud-image:stable
```

Check both:

```bash
curl -i http://127.0.0.1:8080/healthy
```

You want to see a **200**. If not, `docker logs sgtm-live` usually tells you why. The most common reason is a config that wasn't copied completely.

## Step 4: Put HTTPS in front

This is a small example for Nginx. You need a second block like this for the preview address and port 8081.

```nginx
server {
  listen 443 ssl;
  server_name track.yourstore.com;

  # ssl_certificate and ssl_certificate_key go here

  location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto https;
    proxy_read_timeout 30s;
  }
}
```

Two lines matter more than they look:

- **`X-Forwarded-For`** passes on the visitor's IP address. Without it, all your visitors seem to live inside your server.
- **`proxy_read_timeout`** must be longer than 20 seconds. Google writes that preview doesn't work properly otherwise.

Do you have Cloudflare or a load balancer in front as well? Then check that it passes on the visitor's address too, and look at its own timeout.

## Step 5: Tell Tag Manager

1. In the server container, open **Admin → Container Settings**.
2. Enter `https://track.yourstore.com` as the **Server container URL**.
3. Click **Preview**, and open any path on your tracking address in another tab.
4. The request must appear in the preview window.

Then point your web container or Google tag to this address, and place a test order.

> **Recommended article:** [GTM server-side preview: how to debug it](/blog/gtm-server-side-preview)

## Step 6: Keep it alive

This is the part most guides leave out.

### Restart policy and health check

`--restart unless-stopped` starts the container again after a crash or a reboot. The image also has its own health check, which asks `/healthy` regularly.

But "unhealthy" alone doesn't make Docker restart it. You need something that reacts: a small script, a monitoring tool or a system like Kubernetes.

### Check from outside

A health check inside the server can't tell you that DNS, the certificate or the firewall is broken. Use an external monitor that opens `https://track.yourstore.com/healthy` every few minutes and sends you a message.

We run these containers for our customers. Our own lesson: a container can stop without any drama. The website looks fine, the ads run, and only the events are missing. Now a watchdog looks after every container. Build one on day one, not after the first lost weekend.

### Updates

Google asks you to restart the servers from time to time, so they get the latest code. Pull the image, then replace the container:

```bash
docker pull gcr.io/cloud-tagging-10302018/gtm-cloud-image:stable
```

Do this for example once a month, at a quiet hour. Changes that you **publish in Tag Manager** arrive without a restart.

### Logs

Look at how much your web server and Docker write. A busy shop can fill a small disk in some weeks. Limit the size of the logs, and remember that web addresses in them may contain personal data.

## How many servers do you need?

For a small or medium shop, one tagging server often works well. But it's a **single point of failure**: while it restarts, events are lost.

Google recommends a **cluster** for live use. All servers then have the same config and the same preview address. And give each of them no more than one CPU, because the software doesn't use more.

## Is self-hosting cheaper than a hosted service?

| Cost | Self-hosted | Hosted |
|---|---|---|
| Server | A few dollars to $50 a month | Included |
| Software | Free | Included |
| Setup | Half a day to two days | Minutes to an hour |
| Updates, certificates, monitoring | 1 to 3 hours a month | Included |
| Failure on Sunday | You | The host |

The time values are our estimate for somebody with experience.

If you already run servers and have monitoring, self-hosting is a good choice. If this would be your only server, a plan for $17 to $30 a month is cheaper than your first bad weekend.

> **Recommended article:** [What does server-side tagging cost?](/blog/server-side-tagging-cost)

## Common problems

| What you see | Likely reason |
|---|---|
| Preview stays empty | Wrong preview address, or a timeout that's too short |
| 502 error | The container isn't running, or the port is wrong |
| All visitors from one city | The visitor's IP address isn't passed on |
| Works, but cookies live for 7 days only | Safari sees another network. Read about [custom domains](/blog/server-side-gtm-custom-domain) |
| 400 on `/g/collect` | The request is incomplete, or no client accepts it |

## How do you set this up with Tagioo?

Tagioo does steps 2 to 6 for you: container, HTTPS, health checks, restarts and updates. You bring your container config or use our finished container files.

Honestly: if you enjoyed this guide, you may not need us for the hosting.

What you'd still have to build yourself are the tags, the [WooCommerce](/woocommerce) or [Shopify](/shopify) connection and a log that shows single orders. If you'd rather skip that, look at the [plans](/pricing). The Free plan is enough to compare it with your own server.

## Sources and further reading

- [Google: Manual setup guide](https://developers.google.com/tag-platform/tag-manager/server-side/manual-setup-guide): Docker image, settings and health checks
- [Google: Custom domain](https://developers.google.com/tag-platform/tag-manager/server-side/custom-domain): same origin or subdomain
- [Docker: Restart policies](https://docs.docker.com/engine/containers/start-containers-automatically/): when a container starts again

## Related questions

### Is the server-side GTM image free?

Yes. You pay only for the server on which it runs.

### Can I run it on the same server as my shop?

You can, if there's enough memory. A separate small server is safer, so a busy shop and the tracking don't slow each other down.

### Do I really need the preview server?

For live traffic, no. For building and debugging, yes. Without it, preview mode doesn't work.

### Can I run it without Docker?

Google only offers the image. Any system that can run containers will do.

### How much memory does it need?

A small shop is usually fine with 512 MB to 1 GB for each container. Watch the real usage, because your tags make the difference.

### Can several shops share one tagging server?

Each server runs one container config. For separate shops, run separate containers.
