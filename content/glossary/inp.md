---
title: "What is interaction to next paint (INP)?"
description: "INP measures responsiveness. Learn what it is, thresholds, and how to improve interaction speed."
keywords:
  - what is interaction to next paint
  - inp meaning
  - inp definition
updatedAt: 2026-12-29
navigation:
  title: "INP"
relatedPages:
  - path: /learn-lighthouse/inp
    title: INP Guide
  - path: /tools/cwv-checker
    title: Core Web Vitals Checker
  - path: /glossary/lcp
    title: Largest Contentful Paint (LCP)
  - path: /learn-lighthouse/cls
    title: Cumulative Layout Shift (CLS)
---

::interactive-inp-lab
::

Interaction to Next Paint (INP) measures how long a page takes to show the next frame after an interaction.
The cart above uses simulated delays. A visit without a qualifying interaction has no INP value.

## Thresholds

| INP | Rating |
|-------|--------|
| ≤ 200ms | Good |
| > 200ms and ≤ 500ms | Needs improvement |
| > 500ms | Poor |

Aim for an INP of 200 milliseconds or less at the 75th percentile of page loads to pass the [Google threshold](https://web.dev/articles/inp).

## INP vs FID

FID only measured the first interaction's input delay. INP observes click, tap, and keyboard interactions (excluding scrolling and hovering) throughout the page lifecycle, measuring input delay, event handler processing time, and presentation delay through the next paint. It reports the longest interaction (or near-longest on pages with many interactions).

## Why it matters

Scroll through a product list without clicking, tapping or typing. Scrolling alone produces no INP value.
Now open the filter menu. The time until the next paint includes waiting for earlier work and running the handler.

## Common issues

- Long-running JavaScript blocking main thread
- Heavy event handlers
- Third-party scripts (analytics, ads)
- Hydration delays in SPAs

## Measure INP

- [Core Web Vitals Checker](/tools/cwv-checker): check available CrUX field data for a URL or origin
- [PageSpeed Insights](https://pagespeed.web.dev/) (CrUX field data when available)
- Search Console Core Web Vitals report
- Chrome DevTools Performance panel (Live Metrics view and interaction traces)
- [TBT](/glossary/tbt) as a load-time lab indicator (does not measure INP)

→ [Complete INP guide](/learn-lighthouse/inp)
