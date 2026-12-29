---
title: "What is largest contentful paint (LCP)?"
description: "LCP measures loading performance. Learn what it is, thresholds, and how to reduce LCP time."
keywords:
  - what is largest contentful paint
  - lcp meaning
  - lcp definition
updatedAt: 2026-12-29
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

Largest Contentful Paint (LCP) measures the time from navigation until the largest eligible content in the viewport renders.
It is one of the three [Core Web Vitals](/learn-lighthouse/core-web-vitals). The timeline above is illustrative.

## Thresholds

| LCP | Rating |
|-------|--------|
| ≤ 2.5s | Good |
| > 2.5s and ≤ 4.0s | Needs improvement |
| > 4.0s | Poor |

Aim for an LCP of 2.5 seconds or less at the 75th percentile of page loads to pass the [Google threshold](https://web.dev/articles/lcp).

## What triggers LCP

LCP considers `<img>`{lang="html"} elements, `<image>`{lang="html"} elements inside an `<svg>`{lang="html"}, `<video>`{lang="html"} poster images or the first painted video frame, elements with a CSS `url()`{lang="ts"} background image, and block-level text elements. Reporting stops as soon as the user interacts with the page (such as a tap, click, or keypress).

## Why it matters

A heading can be the first candidate. A larger photo that appears later can replace it.
If most of the photo falls below the viewport, the heading might remain the largest visible candidate.
Select the LCP marker in a Performance recording to identify the element at that viewport size.

## Common issues

- Slow server response ([TTFB](/glossary/ttfb))
- Render-blocking CSS/JavaScript
- Large unoptimized images
- Client-side rendering delays

## Measure LCP

- [Core Web Vitals Checker](/tools/cwv-checker): check available CrUX field data for a URL or origin
- Chrome DevTools Performance panel
- Lighthouse audit
- [PageSpeed Insights](https://pagespeed.web.dev/) (field data when available)
- Search Console Core Web Vitals report

→ [Complete LCP guide](/learn-lighthouse/lcp)
