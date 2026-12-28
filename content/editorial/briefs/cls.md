# Diagnosing layout shifts

Read [sources](../../SOURCES.md), [claims](../../VERIFIED-CLAIMS.md), [voice](../../COPY.md) and [captures](../../SCREENSHOTS.md).
Codex owns this batch on `docs/refresh-cls` from `c02583fa7`.
Keep the three URLs, sidebar labels, dates of publication and CLS playground.
Write for developers with a Lighthouse report and access to the page. Leave the tools and other guides alone.

## Decisions on 28 December 2026

Files live in `content/learn-lighthouse/cls/`. Paths extend `/learn-lighthouse/cls`.

| File and path | Decision and reader task | Claims |
| --- | --- | --- |
| `0.index.md` at the overview | Refresh. Interpret a score, work out which shifts count and reproduce late movement. Replace the revenue claims with an example. | CWV-01 to CWV-03, CLS-1, CLS-4, CLS-5 to CLS-7 |
| `1.unsized-images.md` at `/unsized-images` | Refresh. Separate the warning from observed movement. Keep responsive sizing, CSS alternatives and checks for the rendered image. | CLS-1 to CLS-3, CLS-6 |
| `2.layout-shifts.md` at `/layout-shifts` | Refresh. Follow the affected node to a likely cause. Replace the old DevTools steps. Keep font, image and embed diagnosis. | CWV-03, CLS-2, CLS-4, CLS-5, CLS-6 |

Nuxt SEO data for English on unlighthouse.dev covers Google web search across all markets, 27 November to 24 December 2026.
The overview received seven clicks on 1353 impressions. The glossary merge on 22 December complicates comparison.
The image guide received one click on five impressions. The shifts guide had no page row.
Stored inspections excluded both child pages. Neither had visible queries. Reproducible errors justify these changes.

## Repeat the lab example

Serve this page locally with an 800 by 600 SVG at `/lake.svg`. Delay the image response by 950 ms.
Use a fresh navigation for each case with the same viewport. The paragraph stays visible.

```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Lake</title>
<style>
  body { margin: 0 }
  p { margin: 0; height: 180px; background: #ddd }
  img { display: block; width: 100%; height: auto }
</style>
<body>
  <img src="/lake.svg" alt="Lake">
  <p>Choose a trail</p>
</body>
</html>
```

Use Lighthouse 13.9.0 with Chrome for Testing 151.0.7922.34, mobile 412 by 823 CSS pixels.
Run `lighthouse URL --only-audits=cumulative-layout-shift,unsized-images,cls-culprits-insight --output=json`.
Read the numeric CLS, image rows and insight nodes. Each row records one navigation, rounded to three decimals.

| Change from the initial page | Image listed | CLS |
| --- | --- | --- |
| None | Yes | 0.164 |
| HTML width 800 and height 600 | No | 0 |
| CSS aspect ratio 4 / 3 | No | 0 |
| HTML width 800 and height 400 | No | 0.043 |
| Move the unsized image below the paragraph | Yes | 0 |

The first report listed the paragraph above the unsized image suggestion.
These observations illustrate the difference between the two checks. They cannot predict another page's CLS.
After publication, follow both links from the overview and repeat the diagnostic steps. Reassess search after 28 complete days from recrawl.

## Reader checks and review

The independent brief review flagged the playground's simplified sum.
The writer used the same image in each case. The factual review caught two details.
A cluster can contain more shifts than Lighthouse lists. The incorrect ratio still drew an image suggestion under the paragraph.
Codex separated the warning from the suggested cause and explained the simulation before readers use it.

In Chrome 151, the Console example returned the paragraph and its two rectangles.
It covered y = 0 to 180 before the shift and y = 309 to 489 afterwards.
Multiplying 360 / 823 by 309 / 823 gives 0.164 to three decimals.
With either responsive sizing rule, the paragraph started and ended at y = 309.
The video example kept the next paragraph in place when a blank iframe filled its 320 by 180 slot.
These checks exclude live third-party players, framework builds and real-user measurements.

The independent article reviewer accepted all three revised texts after the writing passes.
The SHA-256 prefixes in file order are `bb1c0a272737`, `7216a658456b` and `faa52edc3688`.
The overview explains that the interactive formula illustrates a single shift. The playground itself stays unchanged.
Codex followed both links from the overview through the image guide to the layout guide in the local build.
The image table fits at 390 and 1440 pixels. Selecting Reserve space reset the playground and kept the image slot stable.
