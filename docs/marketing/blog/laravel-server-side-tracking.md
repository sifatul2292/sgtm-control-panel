---
title: "Laravel Server-Side Tracking: Send Orders to Meta and GA4"
seoTitle: "Laravel Server-Side Tracking for Shops"
description: "Laravel server-side tracking for shops: push the data layer in Blade, send paid orders to Meta from a queue, avoid double purchases and test each step."
category: Getting started
art: flow | Order is paid = Laravel event | *Queue = Sends in the background | Meta and GA4 = One purchase
keyword: laravel server-side tracking
published: 2027-03-14
updated: 2027-03-14
summary: "Your customer waits at the checkout while your code chats with Facebook. Let's not do that."
related: gtm-ecommerce-data-layer, meta-capi-parameters, nextjs-server-side-tracking
featured: false
---
# Laravel Server-Side Tracking: Send Orders to Meta and GA4

You've built your shop with Laravel. No app store, no plugin, no "install in one click".

That's a disadvantage for about an hour. After that, it's a gift. You own the order, the database and the moment when a payment is confirmed. Tracking can hardly get more exact.

You just have to avoid the one classic mistake: letting your customer wait while your server talks to Facebook.

**How do you set up Laravel server-side tracking?** For Laravel server-side tracking, put the shop events into the data layer from your Blade views, and send the paid order from your backend in a queued job. Save the visitor's cookies, IP address and consent with the order. Use the order number as the event ID in both places, so Meta counts one purchase.

> **Key takeaways**
> - Send events in a **queue**, never during the checkout request.
> - Start the job **after the database transaction** is complete.
> - Save **fbp, fbc, IP, browser and consent** with the order.
> - The order number is your **event ID**.
> - A failed tracking call must never cost you an order.

In this guide, you'll build the browser part and the server part. We'll also answer *"Do I need a package for this?"*

So, why the wait? Let's begin.

*The code is shortened to show the idea. Adapt names to your own models.*

## What does Laravel server-side tracking look like?

![The customer pays and Laravel saves the order. The customer sees the thank-you page at once. In the background, a queued job sends the purchase to Meta. The browser sends its own copy with the same order number.](/assets/blog/laravel-server-side-tracking-flow.svg "The customer never waits for the tracking.")

- **The browser** sends product views, carts and the checkout, plus a copy of the purchase.
- **Laravel** sends the paid order.
- **The order number** connects both copies.

## Step 1: Load your web container

Add Google Tag Manager's code to your main Blade layout, high up in the `<head>`. Then every page has it.

If you use Inertia or Livewire, pages change without a full reload. Check afterwards that each page change is counted once.

## Step 2: Push the shop events

In your product view:

```php
<script>
window.dataLayer = window.dataLayer || [];
dataLayer.push({ ecommerce: null });
dataLayer.push(@json([
    'event' => 'view_item',
    'ecommerce' => [
        'currency' => 'USD',
        'value' => (float) $product->price,
        'items' => [[
            'item_id' => (string) $product->id,
            'item_name' => $product->name,
            'price' => (float) $product->price,
            'quantity' => 1,
        ]],
    ],
]));
</script>
```

Use `@json` instead of building the text by hand. A product called *5" Phone Case* breaks hand-made JavaScript immediately.

Do the same for `add_to_cart`, `begin_checkout` and `purchase`.

> **Recommended article:** [The ecommerce data layer explained](/blog/gtm-ecommerce-data-layer)

## Step 3: Save what the server needs later

When the payment is confirmed, your customer's browser is long gone. So save the information when the order is created:

```php
$order->tracking = [
    'fbp' => $_COOKIE['_fbp'] ?? null,
    'fbc' => $_COOKIE['_fbc'] ?? null,
    'ip' => $request->ip(),
    'user_agent' => $request->userAgent(),
    'url' => $request->headers->get('referer'),
    'consent' => $request->boolean('marketing_consent'),
];
$order->save();
```

Three notes:

- `$_COOKIE` is used on purpose. Laravel encrypts its own cookies, and `$request->cookie('_fbp')` gives you nothing for a cookie that Meta's script has set. You can also add the names to the exceptions in your cookie settings.
- Behind Cloudflare or a load balancer, set up **trusted proxies**. Otherwise `$request->ip()` is your own proxy.
- In your `Order` model, cast `tracking` as `array`, and delete the data when you no longer need it.

## Step 4: Send the order in a queued job

```php
class SendMetaPurchase implements ShouldQueue
{
    use Queueable;

    public int $tries = 5;
    public array $backoff = [60, 300, 900, 3600];

    public function __construct(public Order $order) {}

    public function handle(): void
    {
        $t = $this->order->tracking ?? [];

        if (empty($t['consent'])) {
            return;
        }

        $hash = fn (?string $v) => $v
            ? hash('sha256', mb_strtolower(trim($v)))
            : null;

        Http::timeout(5)->post(
            sprintf(
                'https://graph.facebook.com/%s/%s/events',
                config('services.meta.version'),
                config('services.meta.pixel_id'),
            ),
            [
                'access_token' => config('services.meta.token'),
                'data' => [[
                    'event_name' => 'Purchase',
                    'event_time' => $this->order->paid_at->timestamp,
                    'event_id' => (string) $this->order->number,
                    'action_source' => 'website',
                    'event_source_url' => $t['url'] ?? url('/'),
                    'user_data' => array_filter([
                        'em' => $hash($this->order->email),
                        'fbp' => $t['fbp'] ?? null,
                        'fbc' => $t['fbc'] ?? null,
                        'client_ip_address' => $t['ip'] ?? null,
                        'client_user_agent' => $t['user_agent'] ?? null,
                    ]),
                    'custom_data' => [
                        'value' => (float) $this->order->total,
                        'currency' => $this->order->currency,
                    ],
                ]],
            ],
        )->throw();
    }
}
```

`throw()` makes the job fail when Meta reports an error, so Laravel tries again later. Trying again is safe, because the event ID stays the same.

For phone numbers, bring them into the international form first. Lowercase and trimming aren't enough.

> **Recommended article:** [Phone number format for ad platforms](/blog/phone-number-format-enhanced-conversions)

## Step 5: Start the job at the right moment

```php
DB::transaction(function () use ($order) {
    $order->markAsPaid();
    SendMetaPurchase::dispatch($order)->afterCommit();
});
```

Without `afterCommit()`, a fast worker may look for an order that isn't in the database yet. Or worse: the transaction fails, and Meta has a sale that never happened.

**When is an order "paid"?**

| Payment | Start the job when |
|---|---|
| Card | The payment provider's webhook arrives |
| Cash on delivery | You accept the order, or it's delivered. Choose one and keep it |
| Bank transfer | The money is there |

> **Recommended article:** [Cash on delivery conversion tracking](/blog/cash-on-delivery-conversion-tracking)

## Step 6: Give the browser copy the same ID

On the thank-you page:

```php
<script>
window.dataLayer = window.dataLayer || [];
dataLayer.push(@json([
    'event' => 'purchase',
    'event_id' => (string) $order->number,
    'ecommerce' => [
        'transaction_id' => (string) $order->number,
        'value' => (float) $order->total,
        'currency' => $order->currency,
        'items' => $items,
    ],
]));
</script>
```

Print this only **once** per order. A simple way: save `purchase_tracked_at` when you show it the first time, and leave it out afterwards.

## Do you need a package?

For one platform, no. The job above is about 50 lines, and you understand each of them.

There are community packages for Meta's API. They save some typing. Before you use one, look at the last update, how it handles errors, and whether it works in a queue.

For three platforms or more, a **tagging server** is often simpler. You send one event, and the platforms are managed in Tag Manager instead of your code.

## How do you test it?

1. Put Meta's **test event code** into the job for the test. Remove it later.
2. Place an order. Is the thank-you page as fast as before?
3. Look at the job: `php artisan queue:work` must run on your server **permanently**, for example with Supervisor.
4. In Meta's **Test events**, look for the purchase from the browser and the server.
5. Reload the thank-you page. No second purchase.
6. Turn off the internet connection of your test server and order again. The order must still work.

Number 3 is the most common reason for "it works on my computer". There, the queue often runs immediately. On the live server, nobody started the worker.

## How do you set this up with Tagioo?

For Laravel, you use Tagioo as a **custom shop**:

1. In the setup guide, choose **Laravel / Custom Ecommerce**.
2. Import the web and server container files.
3. Add the container to your Blade layout and push the events from steps 2 and 6.
4. Place a test order and look at **Event Logs**.

The server container then sends your events to GA4, Meta, TikTok and Google Ads.

We also have a small Laravel package that sends paid orders straight from your database, with its own list for repeated attempts. It's in a **limited pilot** and not on Packagist yet. If you want to try it, write to hello@tagioo.com.

The [Free plan](/pricing) is enough for your first test.

## Sources and further reading

- [Laravel: Queues](https://laravel.com/docs/queues): jobs, attempts and database transactions
- [Laravel: HTTP client](https://laravel.com/docs/http-client): time limits and errors
- [Meta for Developers: Using the Conversions API](https://developers.facebook.com/docs/marketing-api/conversions-api/using-the-api): request format
- [Google: Measure ecommerce](https://developers.google.com/analytics/devguides/collection/ga4/ecommerce): event names and fields

## Related questions

### Can I send GA4 purchases from Laravel too?

Yes, with GA4's Measurement Protocol. You need the visitor's client ID from the `_ga` cookie, or GA4 can't connect the order with the visit.

### What if I have no queue on my hosting?

Use the database queue with a scheduled task that runs every minute. For a small shop, that's enough.

### Should I use model events?

Be careful. An "updated" event runs for each small change. Start the job in the place where the payment is confirmed.

### Where do I store the access token?

In the `.env` file, read through the config. Never in Blade or JavaScript.

### Does this work with Livewire or Inertia?

Yes for the server part. In the browser, make sure that page changes and purchases are counted only once.

### How do I handle refunds?

Meta doesn't have a standard way to take back a purchase. For GA4, there's a `refund` event.
