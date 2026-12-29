# Article sources

Established 15 September 2026. Scores rank editorial usefulness, not accuracy probabilities.
Open each exact supporting page before recording a documented claim. Discovery patterns are not citations.

| Authority | Priority /100 | Exact entry and discovery pattern | Scope and limits |
| --- | --- | --- | --- |
| Chrome Lighthouse documentation and release source | 100 | <https://developer.chrome.com/docs/lighthouse/overview> ; `/docs/lighthouse/*` ; <https://github.com/GoogleChrome/lighthouse/releases> | Controls, score calculation, audit IDs, and version history. Pin the actual report version; prose can retain retired labels. |
| PSI and CrUX documentation | 100 | <https://developers.google.com/speed/docs/insights/v5/about> ; `/speed/docs/insights/v5/*` ; <https://developer.chrome.com/docs/crux/methodology> ; `/docs/crux/*` | Lab/field boundaries, aggregation, eligibility, APIs. UI, API, and BigQuery have different scopes and schedules. |
| Web Vitals and DevTools documentation | 100 | <https://web.dev/articles/inp> ; `/articles/*` ; <https://developer.chrome.com/docs/performance/insights/> ; `/docs/devtools/*` | Metric definitions and debugging. Distinguish navigation tests, recorded interactions, and field measurements. |
| W3C and WAI standards | 100 | <https://www.w3.org/TR/WCAG22/> ; <https://www.w3.org/WAI/WCAG22/Understanding/> ; `/WAI/*` | Accessibility requirements and techniques. Automated audit success does not establish full conformance. |
| Unlighthouse released source and CLI | 95 | <https://github.com/harlan-zw/unlighthouse> ; `/blob/<commit>/*` ; `/releases/tag/<tag>` | Inspect implementation and installed help for product claims. Website copy and unreleased local branches are not release proof. |
| Browser platform references | 95 | <https://developer.mozilla.org/en-US/docs/Web> ; `/en-US/docs/Web/*` ; <https://html.spec.whatwg.org/> | Browser behavior and APIs, with compatibility and specification scope. |
| HTTP Archive research | 90 | <https://almanac.httparchive.org/> ; `/<locale>/<year>/*` ; <https://httparchive.org/methodology> | Attributed findings within the named dataset, period, sample, and method. Never claim these as our own measurements. |
| Original practitioner reporting | 70 | <https://www.debugbear.com/blog/> ; <https://www.speedcurve.com/blog/> ; exact dated article | Discovery and scoped experiments. Reopen primary references; vendor observations are not universal guarantees. |
| Community discussion and old local SEO plans | 30 | Original thread; `.claude/plans/seo-*.md` | Leads only. No current keyword volume, causal proof, or unqualified product claims. |

## Pilot sources opened

- <https://developers.google.com/speed/docs/insights/v5/about>
- <https://developer.chrome.com/docs/crux/methodology>
- <https://developer.chrome.com/docs/crux/api/>
- <https://developer.chrome.com/docs/lighthouse/overview>
- <https://developer.chrome.com/docs/lighthouse/performance/performance-scoring>
- <https://github.com/GoogleChrome/lighthouse/blob/main/docs/variability.md>
- <https://web.dev/articles/tbt>
- <https://web.dev/articles/inp>
- <https://developer.chrome.com/blog/lighthouse-13-0>

Use VERIFIED-CLAIMS.md for exact accepted scope and source-date conflicts.
For releases, inspect the current report and pinned source instead of converting an old announcement into a latest-version claim.

## Accessibility examples, 28 December 2026

Use the WAI explanations for [target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html),
[enhanced target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html),
[text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) and
[resizing text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html).
For audit behavior, compare [Lighthouse 13.6.0](https://www.npmjs.com/package/lighthouse/v/13.6.0)
with [axe-core 4.14.0](https://www.npmjs.com/package/axe-core/v/4.14.0) and its
[viewport rule](https://dequeuniversity.com/rules/axe/4.14/meta-viewport).
Use the installed packages and a local page to resolve differences between report wording and behavior.

## Browser behavior, 28 December 2026

Use [Chrome's back/forward cache test](https://developer.chrome.com/docs/devtools/application/back-forward-cache),
[web.dev's page lifecycle guide](https://web.dev/articles/bfcache) and
[Chrome's no-store policy](https://developer.chrome.com/docs/web-platform/bfcache-ccns) for restoration.
Use MDN for [compatibility modes](https://developer.mozilla.org/en-US/docs/Web/API/Document/compatMode),
[paste events](https://developer.mozilla.org/en-US/docs/Web/API/Element/paste_event) and
[event dispatch](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/dispatchEvent).
Check the [Lighthouse 13.6.0 package](https://www.npmjs.com/package/lighthouse/v/13.6.0) for the audit conditions.
A synthetic event can test cancellation. It cannot demonstrate clipboard insertion.

## Links and descriptions, 28 December 2026

Use Google Search Central for [link discovery and anchor text](https://developers.google.com/search/docs/crawling-indexing/links-crawlable)
and [snippet selection](https://developers.google.com/search/docs/appearance/snippet).
Check audit behavior in the [Lighthouse 13.6.0 package](https://www.npmjs.com/package/lighthouse/v/13.6.0).
Use [HTML anchor guidance](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/a) to distinguish links from actions.
For framework examples, use [NuxtLink](https://nuxt.com/docs/4.x/api/components/nuxt-link),
[useSeoMeta](https://nuxt.com/docs/4.x/api/composables/use-seo-meta),
[Next.js Link](https://nextjs.org/docs/app/api-reference/components/link),
[Next.js metadata](https://nextjs.org/docs/app/api-reference/functions/generate-metadata) and
[React meta](https://react.dev/reference/react-dom/components/meta).

## Lighthouse CI assertions, 28 December 2026

Use the [0.18.0 release](https://github.com/GoogleChrome/lighthouse-ci/releases/tag/v0.18.0)
and [configuration reference](https://github.com/GoogleChrome/lighthouse-ci/blob/v0.18.0/docs/configuration.md#assert) for the public options.
Check the installed packages against the tagged [assert command](https://github.com/GoogleChrome/lighthouse-ci/blob/v0.18.0/packages/cli/src/assert/assert.js),
[assertion logic](https://github.com/GoogleChrome/lighthouse-ci/blob/v0.18.0/packages/utils/src/assertions.js),
[representative run selection](https://github.com/GoogleChrome/lighthouse-ci/blob/v0.18.0/packages/utils/src/representative-runs.js)
and [budget conversion](https://github.com/GoogleChrome/lighthouse-ci/blob/v0.18.0/packages/utils/src/budgets-converter.js).
Use [web.dev on lab and field data](https://web.dev/articles/lab-and-field-data-differences) for measurement scope.
For configuration precedence and preset overrides, see the [file lookup order](https://github.com/GoogleChrome/lighthouse-ci/blob/v0.18.0/packages/utils/src/lighthouserc.js)
and [preset definitions](https://github.com/GoogleChrome/lighthouse-ci/tree/v0.18.0/packages/utils/src/presets).
Check the [upload command](https://github.com/GoogleChrome/lighthouse-ci/blob/v0.18.0/packages/cli/src/upload/upload.js) for GitHub status reporting by target.

## Cumulative Layout Shift, 28 December 2026

Use [the CLS definition](https://web.dev/articles/cls), [layout fixes](https://web.dev/articles/optimize-cls) and [PSI thresholds](https://developers.google.com/speed/docs/insights/v5/about).
Check the [Performance panel](https://developer.chrome.com/docs/devtools/performance/reference), [Layout shift culprits](https://developer.chrome.com/docs/performance/insights/cls-culprit) and [LayoutShift entries](https://developer.mozilla.org/en-US/docs/Web/API/LayoutShift).
For Lighthouse 13.9.0 see [configuration](https://github.com/GoogleChrome/lighthouse/blob/v13.9.0/core/config/default-config.js),
[image sizing](https://github.com/GoogleChrome/lighthouse/blob/v13.9.0/core/audits/unsized-images.js)
and [shift tables](https://github.com/GoogleChrome/lighthouse/blob/v13.9.0/core/audits/insights/cls-culprits-insight.js).
The [reproduction](editorial/briefs/cls.md) uses local lab data.
MDN documents [object-fit](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/object-fit),
[buffered observation](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceObserver/observe) and [shift attribution](https://developer.mozilla.org/en-US/docs/Web/API/LayoutShiftAttribution).

## Interaction to Next Paint, 28 December 2026

Read [INP](https://web.dev/articles/inp), [the three phases](https://web.dev/articles/optimize-inp) and [field assessment rules](https://developers.google.com/speed/docs/insights/v5/about).
Use [Total Blocking Time](https://web.dev/articles/tbt), [Lighthouse TBT ranges](https://developer.chrome.com/docs/lighthouse/performance/lighthouse-total-blocking-time) and [long tasks](https://web.dev/articles/optimize-long-tasks).
Check [Chrome's Performance panel](https://developer.chrome.com/docs/devtools/performance/reference),
[PerformanceEventTiming](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceEventTiming) and [interaction IDs](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceEventTiming/interactionId).

For Lighthouse 13.9.0 see [default weights](https://github.com/GoogleChrome/lighthouse/blob/v13.9.0/core/config/default-config.js),
[TBT timing](https://github.com/GoogleChrome/lighthouse/blob/v13.9.0/core/computed/metrics/total-blocking-time.js),
[the INP audit](https://github.com/GoogleChrome/lighthouse/blob/v13.9.0/core/audits/metrics/interaction-to-next-paint.js)
and [INP breakdown](https://github.com/GoogleChrome/lighthouse/blob/v13.9.0/core/audits/insights/inp-breakdown-insight.js).
The [filter test](editorial/briefs/inp.md) describes local results.
For timing limits see [the throttling default](https://github.com/GoogleChrome/lighthouse/blob/v13.9.0/core/config/constants.js),
[the TBT audit](https://github.com/GoogleChrome/lighthouse/blob/v13.9.0/core/audits/metrics/total-blocking-time.js),
[animation frame callbacks](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) and
[Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers).

## Remaining guides and glossary, 29 December 2026

Use the primary links and replay instructions in the [collection review](editorial/briefs/collection-review.md).
Check audit predicates against the published [Lighthouse 13.9.0 package](https://www.npmjs.com/package/lighthouse/v/13.9.0).
Check the matching browser rule separately. An audit can skip a case that still affects readers.
Use the [PageSpeed Insights response schema](https://developers.google.com/speed/docs/insights/rest/v5/pagespeedapi/runpagespeed) for field scope.
