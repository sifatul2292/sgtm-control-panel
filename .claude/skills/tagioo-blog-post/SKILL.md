---
name: tagioo-blog-post
description: Research, write, check, schedule and publish Tagioo blog posts (tagioo.com/blog) in the owner's house style, using this repo's Markdown blog generator. Use this skill whenever the user wants a new Tagioo article, guide, tutorial or SEO post ("write a post about X", "next blog topic", "article for this keyword"), wants an existing post refreshed, fact-checked, re-dated or given diagrams/videos, wants to pick the next topic from the keyword research backlog, or asks about the blog's drip schedule, covers, build or publishing, even if they never say "skill" or "blog generator".
---

# Tagioo blog post

Tagioo's blog is a static site built from Markdown. Each post is one file,
`docs/marketing/blog/<slug>.md`. `npm run build:blog` (scripts/build-blog.mjs) turns the posts
into `public/blog/*.html` and also regenerates the blog index, the homepage "Journal" slider,
`public/sitemap.xml` and `public/llms.txt`. Posts with a future `published:` date are held back,
so a post goes live when the build runs on or after its date (America/New_York). That is how
the one-post-a-day drip works.

The posts exist to rank on Google for server-side tracking searches (US launch, Oct 2026) and
to bring signups. The owner reads them, so they must sound like the owner, and they must be
true, because a wrong claim about a competitor or about Tagioo costs trust that a ranking can't
buy back.

## Sources of truth: read these first, every time

1. **`docs/marketing/blog-writing-brief.md`**: file format, supported Markdown, voice and
   structure, SEO rules, honesty rules, Tagioo product facts and the list of slugs that exist.
   It is updated as the product changes, so read it fresh rather than relying on memory.
   This skill doesn't repeat it; it adds the workflow around it.
2. **`docs/marketing/seo-keyword-research.md`**: the topic backlog (sections A to I), which
   queries each existing post targets, and their LIVE / QUEUED status.
   `docs/marketing/google-autocomplete-2026-10-20.csv` has the 771 raw queries.
3. **`CURRENT_WORK.md`** (top entries) for product changes newer than the brief. The brief's
   product facts can lag behind the code. Example: the Shopify post says the Shopify app is
   "coming soon" while the app was already in App Store review.

## Workflow

### 1. Pick the topic and keyword

- If the user gives no topic, suggest 2-3 from the backlog's unwritten candidates, weighing
  commercial intent and how few strong pages compete. Let the user choose.
- Check the "Already covered" table and the existing slugs so you don't write a second post for
  a query that an existing post targets. Two posts on one query compete with each other in
  Google. If the overlap is large, propose a refresh of the existing post instead.
- Slug = the primary keyword in kebab case (`google-tag-gateway-vs-server-side-tagging`).

### 2. Research before writing

The owner's rule: study what already ranks, then answer those questions better.

- Search the primary keyword. Read the top 5-8 results and note the questions they answer,
  their structure, their gaps and any outdated claims.
- Collect "People also ask" questions and related autocomplete queries from the CSV. These
  become question-style H2s and FAQ entries.
- Find 2-4 primary sources (Google developer docs, Meta developer docs, TikTok business docs,
  WebKit blog, MDN or W3C). Open every URL you plan to cite to confirm it loads and says what
  you'll say it says.
- For any competitor price or feature, use the competitor's own current page and write
  "as of <Month YYYY>" with a link. If you can't verify a number, leave it out.
- Check each Tagioo claim against the brief's product facts. For anything recent or unsure
  (plans, trials, Shopify, plugin features), confirm it in the code or `public/pricing.html`.

Keep short research notes (sources, PAA list, competitor gaps) in the scratchpad. They help
with the outline and the sources list.

### 3. Outline

Start from `references/post-skeleton.md`. It is the house structure as a fill-in template.
Map each PAA question to an H2 or a FAQ entry. Plan where each diagram, table, video and
"Recommended article" box goes before writing prose. Existing posts run about 2,300-4,000
words, 6-8 FAQ entries, 3-6 tables, 3-5 diagrams and 1-4 videos. Match the depth the topic
needs, not a word count.

### 4. Write

Follow the brief's voice and structure section. The parts that matter most to the owner:

- **Short paragraphs, 1-3 sentences.** The owner's feedback on the first draft was that three
  long opening paragraphs were hard to read, and they shared their 2021 articles as the model.
  White space is the style.
- Open with the reader's situation in 2-4 one-line paragraphs, then the bold answer that
  repeats the question (`**What is X?** X is ...`, 40-60 words), then the Key takeaways
  callout, then "In this guide, you'll…" and "So, why the wait? Let's begin."
- Question-style H2s, numbered steps with bold labels, tables for comparisons.
- Honest, conditional language. Server-side tracking doesn't bypass consent, and never promise
  a % recovery or "100% of events". Re-read the brief's honesty rules before finishing.
- Write in US English, for ecommerce owners, marketers and agencies.
- Add a "How do you set this up with Tagioo?" section near the end. It should be useful, not
  a sales pitch, and use only facts from the brief.
- End with `## Sources and further reading`, then the FAQ as the very last H2
  (`## Related questions` or `## Frequently asked questions`). The generator turns the FAQ into
  FAQPage schema and appends the sign-up CTA after it.

### 5. Diagrams and videos

- **Diagrams:** 3-5 SVGs in `public/assets/blog/<slug>-<what>.svg`. Follow
  `references/diagram-style.md` so they match the existing 60+ diagrams. Each one should
  explain something the prose can't do as quickly: a flow, a timeline, a comparison or a
  decision. Write alt text that describes the content fully, because screen readers and
  Google read it. Label example data "Illustrative".
- **Videos:** 1-4 YouTube videos from official or neutral channels (Google, Meta for Business,
  TikTok, Analytics Mania and similar). Don't use videos from competitors such as Stape; they
  were removed from the older posts. Verify every ID before using it:
  `curl -s "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=ID&format=json"`.
  Add the upload date when you know it, so the generator emits VideoObject schema.

### 6. Front matter and schedule

- Fill in every field from the brief's file format section. `category` must be one of the
  generator's categories.
- Generator gotchas: the front matter parser strips anything after a space followed by `#`, so
  quote values containing ` #`. Quotes around a value are removed. Raw HTML is not supported.
- **Pick the `published` date** with `node .claude/skills/tagioo-blog-post/scripts/check_post.mjs --schedule`.
  It prints the drip queue and the next free day, which keeps one post per day. Use the same
  date for `updated`.
- Refreshing an existing post: keep `published`, set `updated` to the day the change goes
  live, and recheck every price and product claim in it.

### 7. Link it into the site

- Add the new slug to "Existing slugs" in the brief, and add a row (queries targeted, QUEUED +
  date) to the keyword research "Already covered" table.
- Add a `> **Recommended article:**` box or an in-text link to the new post from 1-3 related
  existing posts. Links and boxes that point to a post that isn't live yet are hidden
  automatically until its publish day, so this is safe to do now.

### 8. Check

Run the checker. It finds the mechanical problems (front matter, keyword placement, long
paragraphs, link counts, missing images, FAQ position, risky phrases, schedule clashes):

```bash
node .claude/skills/tagioo-blog-post/scripts/check_post.mjs <slug> --verify-links
```

(If this skill is installed outside the repo, run the script from the skill's own folder, with
the repo root as the working directory.) Fix every error. Read each warning and either fix it
or decide it's fine. For example, a
"bypass" warning on "server-side tracking does not bypass consent" is fine. `--verify-links`
fetches the outbound URLs and YouTube IDs, so it needs network access. Then do the read-through
the script can't: is every claim true and sourced, does it sound like the owner, and would a
store owner finish it knowing what to do next?

### 9. Covers, build and preview

1. `npm run build:covers`: renders `public/assets/blog/covers/<slug>.jpg`, the social share
   image, from the title, category and `art:` drawing. Page cards draw `art:` directly. It needs local Google Chrome, so run it on the Mac and commit the JPG. The VPS
   doesn't render covers.
2. Preview with the post visible: `BUILD_DATE=<its published date> npm run build:blog`, then
   start the preview server from `.claude/launch.json` (`tagioo-blog-preview`, port 3110) and
   open `/blog/<slug>`. Check the hero, TOC, diagrams, tables, video facades and FAQ, and
   check the page at mobile width.
3. **Before committing, rebuild with the real date: `npm run build:blog`.** The generated files
   are tracked in git. A preview build commits future posts as if they were live, and it moves
   the sitemap and homepage slider ahead of schedule.
4. `npm run build:blog` fails on a broken `/blog/` link or a missing image. Treat that as a
   real error, not something to work around.

### 10. Publish

Publishing is outward-facing (the live site, Google), so confirm with the user before
deploying. The facts:

- Production runs on a Hostinger VPS at `/var/www/tagioo` under pm2, deployed through the
  Hostinger web terminal (no SSH). A post goes live when `node scripts/build-blog.mjs` runs
  there on or after its date. A daily cron for this is planned but needs the owner's OK. If
  there's no cron, someone has to run the build on each publish day.
- Generated files are tracked, so on the VPS run
  `git checkout -- public/blog public/sitemap.xml public/llms.txt public/landing.html` before
  merging, then merge, then rebuild.
- After the build: purge the Cloudflare cache (`/blog`, `/blog/<slug>`, `/sitemap.xml`,
  `/llms.txt`, `/`), confirm the post returns 200 on tagioo.com, and request indexing in
  Search Console.
- Blog changes don't touch live tracking (nginx, sGTM containers, `/g/collect`), so they're
  safe to deploy on their own.

## When you finish

Tell the user the slug, title, publish date, word count, and the diagrams and videos you
added. List any claims you couldn't verify and left out, and any checker warnings you decided
to keep. Update `CURRENT_WORK.md` if the drip queue or a publishing step changed.
