---
title: "What is first contentful paint (FCP)?"
description: "FCP measures when the first content renders. Learn what it is, thresholds, and how to improve it."
keywords:
  - what is first contentful paint
  - fcp meaning
  - fcp definition
updatedAt: 2026-12-29
navigation:
  title: "FCP"
relatedPages:
  - path: /glossary/lcp
    title: Largest Contentful Paint (LCP)
  - path: /glossary/ttfb
    title: Time to First Byte (TTFB)
---

First Contentful Paint (FCP) measures the time from navigation until the browser draws the first content. Text, images, SVG and a non-white canvas can count.
A plain background color alone does not count.

## Thresholds

### Field FCP and mobile Lighthouse

| FCP | Rating |
|-------|--------|
| ≤ 1.8s | Good |
| > 1.8s and ≤ 3.0s | Needs improvement |
| > 3.0s | Poor |

For desktop Lighthouse, these rounded bands are approximate. Good FCP is `≤ 0.9s`, needs improvement is `> 0.9s and ≤ 1.6s`, and poor is `> 1.6s`.

[Google recommends](https://web.dev/articles/fcp) aiming for an FCP of 1.8 seconds or less at the 75th percentile of field page loads. FCP is a diagnostic metric and does not decide the Core Web Vitals assessment.

## FCP vs LCP

| Metric | Measures | Question It Answers |
|--------|----------|---------------------|
| FCP | First content appears | "Is anything happening?" |
| [LCP](/glossary/lcp) | Largest content appears | "Is the main content loaded?" |

A page can have fast FCP (spinner appears) but slow LCP (actual content takes longer). Both matter for UX.

## Why it matters

In a performance recording, compare the first change in background color with the first visible heading.
If the heading is the first content, the FCP marker belongs with the heading.
FCP contributes 10% to the default Lighthouse Performance score.

## Common issues

- Slow server response ([TTFB](/glossary/ttfb))
- Render-blocking CSS/JavaScript
- Large CSS files blocking first paint
- Web fonts with `font-display: block`

## Measure FCP

- Chrome DevTools Performance panel
- Lighthouse audit
- [PageSpeed Insights](https://pagespeed.web.dev/)

::note
FCP is a diagnostic metric, not a Core Web Vital. Improving FCP can help improve [LCP](/glossary/lcp), which is a Core Web Vital that Google uses in its ranking systems.
::
