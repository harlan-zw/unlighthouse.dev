---
title: "What is cumulative layout shift (CLS)?"
description: "CLS measures visual stability. Learn what it is, thresholds, and how to prevent layout shifts."
keywords:
  - what is cumulative layout shift
  - cls meaning
  - cls definition
navigation:
  title: "CLS"
relatedPages:
  - path: /learn-lighthouse/cls
    title: CLS Guide
  - path: /tools/cwv-checker
    title: Core Web Vitals Checker
  - path: /glossary/lcp
    title: Largest Contentful Paint (LCP)
  - path: /glossary/inp
    title: Interaction to Next Paint (INP)
---

::interactive-cls-playground
::

Cumulative Layout Shift (CLS) measures visual stability, tracking how much visible content shifts unexpectedly across the entire lifespan of a page. It is one of Google's three [Core Web Vitals](/glossary), which Google uses in its ranking systems.

## Thresholds

| Score | Rating |
|-------|--------|
| ≤ 0.1 | Good |
| > 0.1 and ≤ 0.25 | Needs improvement |
| > 0.25 | Poor |

Aim for a score of 0.1 or less at the 75th percentile of page loads to pass the [Google threshold](https://web.dev/articles/cls).

## How browsers calculate CLS

Each unexpected layout shift score multiplies the **impact fraction** (the portion of the viewport affected) by the **distance fraction** (the greatest distance any unstable element moved relative to the viewport). Rather than summing every shift for the whole visit, browsers report the **largest session window**: a burst of shifts with gaps under 1 second and a maximum total duration of 5 seconds.

Shifts within 500ms of a discrete user interaction (such as a click, tap, or keypress) are excluded. Navigation-mode Lighthouse only observes the initial page load, so it can miss layout shifts that happen later in a visit.

## Why it matters

Layout shifts cause accidental clicks and lost reading position. [79% of mobile sites pass CLS](https://almanac.httparchive.org/en/2024/performance), making it the most commonly passed Core Web Vital. In Google's [Core Web Vitals case studies](https://web.dev/case-studies/vitals-business-impact), redBus cut CLS from 1.65 to 0 as part of broader Core Web Vitals work that raised mobile conversion rates.

## Common issues

- Images without width/height dimensions
- Ads and embeds without reserved space
- Web fonts causing text reflow
- Dynamically injected content

## Measure CLS

- [Core Web Vitals Checker](/tools/cwv-checker): check CrUX field data for any public URL or origin
- Chrome DevTools Performance panel (Live Metrics view and layout shift traces)
- Lighthouse audit
- [PageSpeed Insights](https://pagespeed.web.dev/): CrUX field data (when available) and Lighthouse lab diagnostics

→ [Complete CLS guide](/learn-lighthouse/cls)
