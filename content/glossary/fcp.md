---
title: "What is first contentful paint (FCP)?"
description: "FCP measures when the first content renders. Learn what it is, thresholds, and how to improve it."
keywords:
  - what is first contentful paint
  - fcp meaning
  - fcp definition
navigation:
  title: "FCP"
relatedPages:
  - path: /glossary/lcp
    title: Largest Contentful Paint (LCP)
  - path: /glossary/ttfb
    title: Time to First Byte (TTFB)
---

First Contentful Paint (FCP) measures when the browser renders the first piece of content: text, an image, an SVG, or a non-white `<canvas>`{lang="html"} element. It answers "is anything happening?" and contributes 10% to the Lighthouse Performance score.

## Thresholds

### Field FCP and mobile Lighthouse

| FCP | Rating |
|-------|--------|
| ≤ 1.8s | Good |
| > 1.8s and ≤ 3.0s | Needs improvement |
| > 3.0s | Poor |

In desktop Lighthouse, good FCP is `≤ 0.9s`, needs improvement is `> 0.9s and ≤ 1.6s`, and poor is `> 1.6s`.

[Google recommends](https://web.dev/articles/fcp) aiming for an FCP of 1.8 seconds or less at the 75th percentile of field page loads. FCP is a diagnostic metric and does not decide the Core Web Vitals assessment.

## FCP vs LCP

| Metric | Measures | Question It Answers |
|--------|----------|---------------------|
| FCP | First content appears | "Is anything happening?" |
| [LCP](/glossary/lcp) | Largest content appears | "Is the main content loaded?" |

A page can have fast FCP (spinner appears) but slow LCP (actual content takes longer). Both matter for UX.

## Why it matters

FCP marks when users perceive the page is loading. Before FCP, they see only a blank screen. Fast FCP reassures users something is happening, reducing early abandonment.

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
