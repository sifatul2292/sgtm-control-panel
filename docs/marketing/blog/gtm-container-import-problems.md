---
title: "GTM Import Problems: Merge, Overwrite or Rename?"
description: "A GTM container import can overwrite tags or link them to the wrong template. Learn which option to choose, what to check after, and how to undo a bad import."
category: Troubleshooting
art: marks | + New workspace = safe | - Overwrite = deletes your tags | + Preview first = no surprises
keyword: gtm container import
published: 2027-02-22
updated: 2027-02-22
summary: "Two buttons look harmless: Overwrite and Merge. One of them deletes everything you had. Read this before you click."
related: server-side-gtm-setup, gtm-tag-not-firing, gtm-container-audit
featured: false
---
# GTM Container Import: Merge, Overwrite or Rename?

You download a ready-made container file. "Import it," says the guide. "It takes a minute."

Tag Manager asks: **Overwrite or Merge?** Then: **Overwrite conflicting tags, or rename them?**

You click something. The number of tags changes. Was that good?

**How do you do a safe GTM container import?** For a safe GTM container import, choose a **new workspace**, then **Merge**, and then **Rename conflicting tags**. Overwrite deletes every tag, trigger and variable that you had. After the import, look at the preview numbers, check that your IDs are right, test in preview mode, and publish only then. If something goes wrong, delete the workspace.

> **Key takeaways**
> - **Overwrite** replaces your whole container. **Merge** adds to it.
> - Import into a **new workspace**, so your live setup stays safe.
> - Conflicts are decided by **name**, not by what a tag does.
> - After an import, check the **type** of your custom variables and tags. They can be linked to the wrong template.
> - Nothing is live until you **publish**.

In this guide, you'll choose the right option and find hidden problems. We'll also answer *"Can I undo an import?"*

So, why the wait? Let's begin.

## What do the GTM container import options mean?

| Option | What happens to your old tags | Use it when |
|---|---|---|
| **Overwrite** | All of them are deleted and replaced | The container is new and empty |
| **Merge, overwrite conflicting** | Tags with the **same name** are replaced. Others stay | You update a template that you imported before |
| **Merge, rename conflicting** | Both stay. The new one gets another name | You have your own tags and want to be safe |

![Decision path for a container import. Is the container empty? Use overwrite. Are you updating the same template? Merge and overwrite conflicting. Do you have your own tags? Merge and rename conflicting. In all cases, use a new workspace and preview before publishing.](/assets/blog/gtm-container-import-problems-choose.svg "Three situations, three choices. The new workspace is always right.")

[Google's help page](https://support.google.com/tagmanager/answer/6106997) says that Tag Manager creates a new container version before it overwrites. That's your safety net.

## How do you import without fear?

1. **Export your current container first.** Admin, then **Export container**. Keep the file.
2. Click **Import container** and choose the new file.
3. Choose **New** workspace. Name it, for example `Import January 2027`.
4. Choose **Merge**.
5. Look at the summary: how many tags are **new**, **changed** and **deleted**?
6. **Deleted should be 0** if you merge. If it isn't, stop.
7. Click **Confirm**. Nothing is live yet.
8. Fill in your IDs and tokens.
9. Preview, then publish.

One more: make sure you're in the right container. Web files belong in web containers, and server files in server containers.

## What can go wrong after an import?

### Duplicate tags

You had a GA4 tag. The file brings another one. Now each page view counts twice.

**Fix:** sort your tags by type. Two tags for the same platform and event? Pause the old one, test, and delete it later.

### Placeholder IDs

Templates come with sample values, such as `YOUR_PIXEL_ID`. Tags with a placeholder fire happily and reach nobody.

**Fix:** open **Variables** and look for placeholders and empty fields.

### A tag or variable linked to the wrong template

This one is hard to spot, and it happened to us.

In December 2026, we imported a newer version of our own server template into a test store's container. The container already had some templates that had been added by hand. After the import, a variable that should have prepared a **phone number for Google Ads** was linked to our **TikTok** template.

What we saw:

- Google Ads got **no phone number**.
- TikTok answered with **errors** each time a Google Ads tag ran, on top of the normal, successful request.
- The real TikTok tag still worked, so everything looked fine at first.

**Fix:** open **Variables** and **Tags**, and look at the **Type** column. Does each type fit the name? If a phone variable has a TikTok type, open it, change the type, save and test.

### Two copies of a template

After several imports, you may have `Meta Conversions API` twice under **Templates**. Your tags may use the old one.

**Fix:** open the tag and see which template it uses. Move all tags to the newest one. Then remove the other.

### Missing permissions or terms

A custom template may ask for new permissions. If you see a notice, read it before you accept. A tag for Meta should talk to Meta's address, not to somewhere else.

## Checklist after every import

- Number of tags: does it make sense?
- **Type** column: does every type fit its name?
- Variables: no placeholders, no old IDs.
- Triggers: does each new tag have one?
- Consent settings: still there?
- Preview: each event fires **once** per platform.
- Test purchase: right value and order ID.

> **Recommended article:** [GTM tag not firing: 9 causes](/blog/gtm-tag-not-firing)

## Can you undo an import?

**Not published yet:** open the workspace menu and delete the workspace. Everything is as before.

**Already published:** open **Versions**, choose the version from before the import, and click **Publish**. Your old setup is live again in a minute. You can look for the problem in peace.

**No old version?** Import the file from step 1.

## Is it safe to import a file from someone else?

A container file can contain code that runs on your store, including your checkout. Treat it like a plugin:

- Only import from people or companies you know.
- Look at **Custom HTML** tags. Do you understand what they do?
- Check which addresses the tags send data to.

## How do you set this up with Tagioo?

Tagioo creates two files for you: one for the web container and one for the server container.

- **New containers:** import and choose Overwrite, because they're empty.
- **Existing containers**, for example on a running [WooCommerce](/woocommerce) store: use a new workspace, Merge and Rename.
- **Updating Tagioo's template:** use a new workspace, Merge and Overwrite conflicting. Then check the **Type** column, mainly for the variable *Tagioo - Google Ads phone (E.164 hash)*. Its type should be *Tagioo Phone E.164 Hash*.

On [Shopify](/shopify), you only need the server file. After publishing, run the tracking test in the dashboard. It works on the [Free plan](/pricing) too.

## Sources and further reading

- [Google Tag Manager Help: Container export and import](https://support.google.com/tagmanager/answer/6106997): the official options
- [Google Tag Manager Help: Preview and debug containers](https://support.google.com/tagmanager/answer/6107056): how to test before you publish

## Related questions

### What happens if I choose Overwrite by mistake?

If you haven't published, delete the workspace. If you have, publish the previous version again.

### Why did my tags get "_1" or similar in their names?

You chose to rename conflicting tags. Compare both versions, keep one, and delete the other.

### Can I import only some tags?

Yes. When you **export**, you can select single tags, triggers and variables. Then import the smaller file.

### Do I have to import again when a template gets an update?

Only if you need what changed. Read the notes first, then import into a new workspace.

### Does an import copy my IDs and tokens?

Yes, if they were in the exported file. Remove access tokens before you share a file with anyone.
