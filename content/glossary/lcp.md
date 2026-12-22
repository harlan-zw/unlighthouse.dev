---
title: "What is largest contentful paint (LCP)?"
description: "LCP measures loading performance. Learn what it is, thresholds, and how to reduce LCP time."
keywords:
  - what is largest contentful paint
  - lcp meaning
  - lcp definition
navigation:
  title: "LCP"
relatedPages:
  - path: /learn-lighthouse/lcp
    title: LCP Guide
  - path: /tools/cwv-checker
    title: Core Web Vitals Checker
  - path: /learn-lighthouse/cls
    title: Cumulative Layout Shift (CLS)
  - path: /glossary/inp
    title: Interaction to Next Paint (INP)
---

::interactive-lcp-timeline
::

Largest Contentful Paint (LCP) measures how long it takes for the largest eligible visible element in the viewport to render. It is one of Google's three [Core Web Vitals](/glossary), which Google uses in its ranking systems.

## Thresholds

| LCP | Rating |
|-------|--------|
| ≤ 2.5s | Good |
| > 2.5s and ≤ 4.0s | Needs improvement |
| > 4.0s | Poor |

Aim for an LCP of 2.5 seconds or less at the 75th percentile of page loads to pass the [Google threshold](https://web.dev/articles/lcp).

## What triggers LCP

LCP considers `<img>`{lang="html"} elements, `<image>`{lang="html"} elements inside an `<svg>`{lang="html"}, `<video>`{lang="html"} poster images or the first painted video frame, elements with a CSS `url()`{lang="ts"} background image, and block-level text elements. Reporting stops as soon as the user interacts with the page (such as a tap, click, or keypress). [73% of mobile pages have an image as their LCP element](https://almanac.httparchive.org/en/2024/performance).

## Why it matters

LCP is the [hardest Core Web Vital to pass](https://almanac.httparchive.org/en/2024/performance): only 59% of mobile pages achieve a good LCP. [Vodafone improved LCP by 31% and saw 8% more sales](https://web.dev/case-studies/vitals-business-impact).

## Common issues

- Slow server response ([TTFB](/glossary/ttfb))
- Render-blocking CSS/JavaScript
- Large unoptimized images
- Client-side rendering delays

## Measure LCP

- [Core Web Vitals Checker](/tools/cwv-checker): check CrUX field data for any public URL or origin
- Chrome DevTools Performance panel
- Lighthouse audit
- [PageSpeed Insights](https://pagespeed.web.dev/) (field data)
- Search Console Core Web Vitals report

→ [Complete LCP guide](/learn-lighthouse/lcp)
