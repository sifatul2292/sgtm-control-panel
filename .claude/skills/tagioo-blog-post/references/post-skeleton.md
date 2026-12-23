# Post skeleton

Copy this into `docs/marketing/blog/<slug>.md` and replace every `<...>`. It is the owner's
house structure, taken from the posts that are already live (for example
`meta-capi-woocommerce.md`). Leave out sections the topic doesn't need, but keep the opening
sequence and the closing order (Tagioo section → Sources → FAQ last).

```markdown
---
title: <Primary keyword, then the promise> (2026)
seoTitle: <Only if title is over 60 chars: a version of 60 chars or fewer>
description: "<140-160 chars. Contains the primary keyword. Says what the reader gets.>"
category: <Getting started | Ecommerce | Meta | Google | TikTok | Privacy | Comparisons | Troubleshooting | Lead generation>
art: <optional drawing, e.g. flow | Your website = page_view | track.yourstore.com = server container | Google Ads = conversion; kinds and syntax at the top of scripts/blog-art.mjs>
keyword: <primary keyword, lowercase>
published: <YYYY-MM-DD from check_post.mjs --schedule>
updated: <same as published>
summary: "<Card teaser for the blog index, 140 chars or fewer.>"
related: <slug-one>, <slug-two>, <slug-three>
featured: false
---
# <H1: same as or close to title, contains the primary keyword>

<One-line scene from the reader's day, with a concrete (illustrative) number.>

<One line: what they've heard or tried.> <One or two questions they're asking.>

Ahh, so many questions. Let's go through them one by one.

**<What is / How do you ... ?>** <40-60 word direct answer that repeats the question and uses the
primary keyword. This is the featured-snippet paragraph.>

The good news: <one line>.

The catch: <one line>.

> **Key takeaways**
> - <Takeaway with the key fact in **bold**.>
> - <Takeaway>
> - <Takeaway>
> - <Takeaway>

In this guide, you'll <what they'll learn, one or two sentences>. We'll also answer questions
like *"<PAA question>"* and *"<PAA question>"*

So, why the wait? Let's begin.

## <Question-style H2: the basic concept>

<1-3 sentence paragraphs.>

| <Compare> | <Option A> | <Option B> |
|---|---|---|
| <row> | <cell> | <cell> |

<Short intro line for the video:>

@[youtube](<11-char ID> "<Video title> (<Channel>)" <YYYY-MM-DD>)

> **Recommended article:** [<Title of related post>](/blog/<slug>)

## <Question-style H2 containing the primary keyword>

![<Alt text describing everything the diagram shows>](/assets/blog/<slug>-<what>.svg "<Caption: the one-line point of the diagram.>")

## How do you <do the thing> step by step?

1. **<Bold label.>** <What to do, where to click, what you should see.>
2. **<Bold label.>** <...>
3. **<Bold label.>** <...>

## <N> common <topic> mistakes

- **<Mistake.>** <Why it hurts, and the fix.>

## How do you set this up with Tagioo?

<Useful, factual steps using only product facts from the brief. Link /signup, /pricing, /docs,
/woocommerce or /shopify where they fit.>

## Sources and further reading

- [<Primary source title>](<verified URL>): <what it covers>
- [<Primary source title>](<verified URL>): <what it covers>

## Related questions

### <PAA question ending with "?">

<1-3 short paragraphs.>

### <Question?>

<Answer.>
```

## Notes

- **Numbers in the opening scene** are illustrative ("WooCommerce shows 44 orders. Meta shows
  31."). Never present them as data or as a customer's result.
- **Tables:** step overviews, "what you see → what it means", option comparisons and timelines.
- **Lists:** a continuation line must be indented by 2+ spaces, or the generator starts a new
  paragraph.
- **Links:** use `/blog/<slug>` only for slugs that exist. The build fails on a broken one. Links
  to scheduled posts are fine; they show as plain text until the post is live.
- **FAQ:** 4-8 `###` questions. Write answers that stand alone, because Google may show them
  without the rest of the page.
