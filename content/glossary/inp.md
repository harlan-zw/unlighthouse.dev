---
title: "What is interaction to next paint (INP)?"
description: "INP measures responsiveness. Learn what it is, thresholds, and how to improve interaction speed."
keywords:
  - what is interaction to next paint
  - inp meaning
  - inp definition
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

Interaction to Next Paint (INP) measures how quickly your page responds to user interactions. It [replaced FID as a Core Web Vital](https://web.dev/blog/inp-cwv-march-12) in March 2024, and Google uses Core Web Vitals in its ranking systems.

## Thresholds

| INP | Rating |
|-------|--------|
| ≤ 200ms | Good |
| > 200ms and ≤ 500ms | Needs improvement |
| > 500ms | Poor |

Aim for an INP of 200 milliseconds or less at the 75th percentile of page loads to pass the [Google threshold](https://web.dev/articles/inp).

## INP vs FID

FID only measured the first interaction's input delay. INP observes click, tap, and keyboard interactions (excluding scrolling and hovering) throughout the page lifecycle, measuring input delay, event handler processing time, and presentation delay through the next paint. It reports the longest interaction (or near-longest on pages with many interactions). Since [90% of user time is spent after page load](https://web.dev/articles/inp), INP better reflects actual responsiveness.

## Why it matters

While [93% of sites had good FID](https://web.dev/blog/inp-cwv), only [74% of mobile sites have good INP](https://almanac.httparchive.org/en/2024/performance). Users expect instant feedback; slow interactions make sites feel broken.

## Common issues

- Long-running JavaScript blocking main thread
- Heavy event handlers
- Third-party scripts (analytics, ads)
- Hydration delays in SPAs

## Measure INP

- [Core Web Vitals Checker](/tools/cwv-checker): check CrUX field data for any public URL or origin
- [PageSpeed Insights](https://pagespeed.web.dev/) (CrUX field data when available)
- Search Console Core Web Vitals report
- Chrome DevTools Performance panel (Live Metrics view and interaction traces)
- [TBT](/glossary/tbt) as a load-time lab indicator (does not measure INP)

→ [Complete INP guide](/learn-lighthouse/inp)
