# Diagram style

The blog has 60+ hand-written SVG diagrams in `public/assets/blog/`. New ones should look like
they belong to the same set. Open one similar to what you need first
(`meta-capi-woocommerce-seven-day-window.svg` is a timeline, `meta-capi-woocommerce-dedup.svg` is
a flow with good and bad paths). Copy its structure and change the content.

## Canvas

- `viewBox="0 0 1200 H"`, H between 500 and 770 (600 and 640 are most common). Leave out width
  and height; the generator reads the viewBox for layout.
- Background `<rect width="1200" height="H" fill="#f3f3f5"/>`.
- `font-family="Inter,-apple-system,Segoe UI,sans-serif"` on the root `<svg>`.
- Margins: content starts at x=48 and stays inside x=1152.

## Accessibility

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 600" font-family="Inter,-apple-system,Segoe UI,sans-serif" role="img" aria-labelledby="t d">
<title id="t">Short title of the diagram</title>
<desc id="d">A full sentence description of everything the diagram shows, including the numbers.</desc>
```

The Markdown alt text should say the same as the `<desc>`.

## Type

| Use | Size | Weight | Fill |
|---|---|---|---|
| Diagram title (x=48, y=56) | 22 | 700 | `#0c0c0e` |
| Subtitle (x=48, y=84) | 15 | 400 | `#58585e` |
| Section label (caps, letter-spacing 2) | 15 | 700 | `#a83400`, or `#0c0c0e` for the "before" or "without" side |
| Card heading | 15-17 | 700 | `#0c0c0e` |
| Card body | 14 | 400 | `#58585e` |
| Axis labels, footnotes | 13 | 400 | `#58585e` |
| Source line (bottom) | 13 | 400 | `#6e6e76` |

Text never goes below 13. The diagram is shown at up to 1200 px wide and shrinks on phones, so
small text becomes unreadable.

## Colors

Same palette as the site. Orange means "works" or "your server"; grey and black mean "lost",
"stops here" or "the other option". No red, green, blue or purple.

| Role | Color |
|---|---|
| Text | `#0c0c0e` |
| Muted text, neutral arrows | `#58585e` |
| Faint text / source | `#6e6e76` |
| Card | `#fff` with stroke `#e4e4e8`, `rx="14"` |
| Neutral fill (chips, neutral outcomes) | `#e9e9ed` |
| Your server, recorded, kept, the recommended option | solid `#d44200`, all text on it `#fff` |
| Orange text and small labels on light backgrounds | `#a83400` |
| Soft highlight (notes, partly, matches) | `#ffe9df` with `#a83400` text |
| In between (paused, capped, shorter) | `#ffb48c`, text on it `#0c0c0e` |
| Lost, removed, counted twice | `#dfdfe4` with `#0c0c0e` text |
| Stop here, number discs, dark cards, second data series | `#17171a`, text on it `#fff` |
| Bars that are only context | `#b6b6bd`, lighter `#d2d2d8` |
| Code on dark | `#fff`, strings `#ffd2bd`, highlights `#ff9361` |

- White on `#d44200` is only just readable (4.6:1), so don't use muted or see-through text on it.
- A number disc on an orange card is `#17171a`, never orange.
- A label next to a line takes the line's color.
- Say it in words or with a tick or cross too ("Recorded", "Lost"), never by color alone.

## Arrows

Define markers in `<defs>` and reuse them:

```xml
<defs>
<marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#58585e"/></marker>
</defs>
<line x1="430" y1="194" x2="520" y2="194" stroke="#58585e" stroke-width="2" marker-end="url(#a)"/>
```

## Content rules

- One idea per diagram, stated in the title. The Markdown caption gives the takeaway in one line.
- Example numbers are labeled "illustrative" in the source line. Real numbers name their source
  ("Source: Meta for Developers, Conversions API parameters").
- No logos or brand marks of other companies. Product names as plain text are fine.
- File name: `<slug>-<what>.svg`, for example `ga4-server-side-tracking-flow.svg`.
- Check the result: open the SVG in the preview browser, or render it to PNG at 1200 wide and look
  at it. Text overflowing a card is the most common mistake.
