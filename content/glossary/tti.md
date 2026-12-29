---
title: "What is time to interactive (TTI)?"
description: "TTI measured page interactivity but was deprecated in Lighthouse 10. Learn what replaced it."
keywords:
  - what is time to interactive
  - tti meaning
  - tti deprecated
updatedAt: 2026-12-29
navigation:
  title: "TTI (Deprecated)"
relatedPages:
  - path: /glossary/tbt
    title: Total Blocking Time (TBT)
  - path: /glossary/inp
    title: Interaction to Next Paint (INP)
  - path: /learn-lighthouse/inp
    title: INP Guide
---

::warning
Time to Interactive (TTI) was **removed from the Lighthouse Performance score in Lighthouse 10** (February 2023), and its 10% weight moved to [CLS](/learn-lighthouse/cls). Use [TBT](/glossary/tbt) for load-time lab blocking and [INP](/glossary/inp) for field responsiveness.
::

[Historical TTI](https://web.dev/articles/tti) estimated when the page became responsive.
It did not check whether a particular button had a working event handler.

Starting at First Contentful Paint, look for five seconds with no long tasks and at most two outstanding GET requests.
Then look back to the end of the last long task before that interval.
If there was none after First Contentful Paint, use First Contentful Paint.

For example, a third active GET during the interval interrupts network quiet.
The five seconds confirm the quiet window. The reported timestamp can be earlier.

## Why TTI was deprecated

[Google removed TTI](https://developer.chrome.com/blog/lighthouse-10-0) because:

- **Overly sensitive to outliers:** a late long task or a burst of requests could delay the quiet window
- **Better alternatives exist:** [TBT](/glossary/tbt) measures blocking more robustly
- **Poor correlation with real experience:** a slow TTI could still feel responsive

## What replaced TTI

### Lab testing

[Total Blocking Time (TBT)](/glossary/tbt): measures cumulative main-thread blocking during load. TBT already held 30% of the Lighthouse Performance score; when TTI was removed in Lighthouse 10, its 10% weight moved to [CLS](/learn-lighthouse/cls) (raising CLS from 15% to 25%).

### Field measurement

[Interaction to Next Paint (INP)](/glossary/inp): measures actual interaction responsiveness. Core Web Vital since March 2024.

## Historical mobile thresholds

| TTI (mobile) | Rating |
|-------|--------|
| ≤ 3.8s | Good |
| > 3.8s and ≤ 7.3s | Needs improvement |
| > 7.3s | Poor |

## Migration

| Old | New |
|----|-----|
| TTI in Lighthouse | Use [TBT](/glossary/tbt) |
| Interactivity in field/RUM | Use [INP](/glossary/inp) (replaced FID) |
| TTI CI assertions | Switch to TBT thresholds |
