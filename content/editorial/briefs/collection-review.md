# Learn Lighthouse and glossary review

On 29 December 2026, four writers reviewed the 66 open entries in the [inventory](../README.md) at `46ee1a9f3`.
The inventory maps each identifier to its file and route. Short names below refer to the existing section.
The review also covers the affected Accessibility, SEO, Best Practices and PageSpeed Insights API overviews and Lighthouse CI configuration.
No new routes, tools, imported articles or glossary redirects.

## Reader and evidence

A developer following a report needs to find the affected resource, repeat a case and check the result.
Keep current navigation and publication dates. Update the example first and explain limits beside it.
Use the current [sources](../../SOURCES.md), [claims](../../VERIFIED-CLAIMS.md), [copy](../../COPY.md) and [figure policy](../../SCREENSHOTS.md).
The existing [PageSpeed Insights pilot](pagespeed-insights-vs-lighthouse.md) sets the level of detail.
The examples below use local fixtures and selected source checks. They cannot establish a field improvement.

All 71 destinations returned their own canonical URLs before editing.
Nuxt SEO CLI 0.23.0 covered English pages on unlighthouse.dev across all markets in Google web search.
The original comparison covered 30 October to 26 November and 27 November to 24 December 2026.
The 14 December rollout overlaps that window. Changes in query mix and coverage can also affect clicks.
Specific errors or missing checks drove these edits. Sparse data cannot establish demand or a cause.

The site maintainer can compare 28 complete days following an observed recrawl with the earlier baseline.
Exclude the edited button guide from comparison pages. The next crawl date and search outcome remain unknown.
Leave the broader Lighthouse CI rewrite on hold. The configuration correction concerns a reproducible merge rule.

## Browser diagnostics and metric definitions

Developers can compare the report with the browser action in the last column.
Read [sources](../../SOURCES.md), [claims](../../VERIFIED-CLAIMS.md), [copy](../../COPY.md) and [screenshots](../../SCREENSHOTS.md).
The first ten identifiers match files in [Lighthouse 13.9.0](https://www.npmjs.com/package/lighthouse/v/13.9.0) under `core/audits`, including `dobetterweb`.
Keep the current URLs and code samples that demonstrate the fix. Use text for response headers and results.

| Page | Decision and evidence | Reader check |
| --- | --- | --- |
| is-on-https | Refresh. A proxy still leaves an HTTP hop. [Mixed content](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Mixed_content) can also upgrade. | Check the initiating URL and the final response for each dependency. |
| redirects-http | Refresh. BP-HTTP checks endpoints. [HSTS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security) can mask a missing server redirect. | Compare a GET without following redirects with the final address. |
| charset | Refresh. BP-ENC accepts alternative signals. [HTML](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta) specifies bytes. | Inspect the header and first 1024 bytes. Check a complete tag and accented text. |
| deprecations | Refresh. Deprecation reports vary. A parent walk cannot reproduce a [shadow path](https://developer.mozilla.org/en-US/docs/Web/API/Event/composedPath). | Inspect a click inside a shadow tree. Check the affected feature after migration. |
| errors-in-console | Refresh. An undeclared fallback can throw on a [failed response](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch). | Compare a 404 with a valid empty list. |
| geolocation-on-start | Refresh. A location [request](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/getCurrentPosition) can fail without prompting. | Check manual entry before any request and after denial. |
| notification-on-start | Refresh. [Permission](https://developer.mozilla.org/en-US/docs/Web/API/Notification/requestPermission_static) can remain undecided. | Dismiss the prompt. Distinguish permission from subscription. |
| image-aspect-ratio | Refresh. A ratio gap of 0.05 misses visible distortion. | Compare a 1200 × 800 image in a 400 × 270 box with automatic height. |
| image-size-responsive | Refresh. IMG-1 rounds density down to a supported step. [naturalWidth](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/naturalWidth) adjusts for density. | Compare 600 × 450 and 599 × 450 sources in a 400 × 300 box at DPR 2. |
| inspector-issues | Refresh. Five issue groups count. A fixed [nonce](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP) cannot serve as a deployment recipe. | Check the affected request in Issues and compare a deprecation with a mixed content report. |
| glossary/fcp | Refresh. [First content](https://web.dev/articles/fcp) excludes a plain background. | Compare the first background change with the first text in a trace. |
| glossary/inp | Refresh. A [qualifying interaction](https://web.dev/articles/inp) is necessary. Old population percentages do not diagnose a visit. | Compare a scroll without clicks or keys with a menu activation. |
| glossary/lcp | Refresh. [LCP](https://web.dev/articles/lcp) depends on eligibility and visible area. | Compare text and a later hero in the same viewport. |
| glossary/speed-index | Refresh. [Speed Index](https://developer.chrome.com/docs/lighthouse/performance/speed-index) bands round the scoring inputs. | Compare the filmstrip before the same final paint. |
| glossary/tbt | Refresh. INP-3 distinguishes navigation from recorded intervals. | Check that three tasks lie within the interval before summing 220 ms. |
| glossary/ttfb | Keep. The [TTFB guide](https://web.dev/articles/ttfb) supports the distinction between navigation and server timing. | Compare the document timing breakdown with the single curl request. |
| glossary/tti | Refresh. [Historical TTI](https://web.dev/articles/tti) also checked network activity. | Compare two active GET requests with three during a quiet interval. |

### Reproduce the browser cases

Use the audit classes in Lighthouse 13.9.0 with synthetic artifacts.
Set the viewport to 800 × 600, DPR 2, and place the image at the top left.
Use a plain JPEG source, no CSS background, no density descriptors and the default fit.

- Call `ImageSizeResponsive.audit` for the two source widths above. Only 599 failed. The report displayed 800 × 600.
- Call `ImageAspectRatio.audit` with displayed heights 267 and 270. Only 270 failed.
- Set `URL.requestedUrl` and `URL.finalDisplayedUrl` on example.org. HTTP to HTTP failed, HTTP to HTTPS passed and HTTPS to HTTPS returned Not applicable.
- Supply only a deprecation issue, then only a mixed content issue. The inspector audit failed only the second case.

With Node 26.8.1, substitute a saved permission, dismissal, denial and missing API in the click examples.
The examples made no request during setup. A synthetic products endpoint returning 404 rejected and an empty JSON array succeeded.
A 1600 × 900 test JPEG produced all four requested widths with Sharp 0.35.5.
These checks exclude device prompts, live subscriptions, third-party integrations and hosted server configuration.

## Performance guides

Review from `46ee1a9f3`. Files below use the same route under `/learn-lighthouse/` as the inventory.
Developers can repeat these checks on their own pages. Keep the existing examples that support each check.
Use selectable code and no new figures. A lab recording alone cannot show a change in field data.
Use [sources](../../SOURCES.md), [claims](../../VERIFIED-CLAIMS.md), [copy](../../COPY.md) and [images](../../SCREENSHOTS.md).
Implementation checks refer to [Lighthouse 13.9.0](https://www.npmjs.com/package/lighthouse/v/13.9.0) under `core/audits`.

| ID | Guide | Decision | Task and evidence | Reader check |
| --- | --- | --- | --- | --- |
| V01 | cls/web-fonts-causing-foit | Refresh | Match a preload to its font URL. The CSS requests a different file. [Font display](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@font-face/font-display) describes swap periods without fixed deadlines. | Filter Network by Font. Confirm one matching request and inspect line breaks after loading. |
| V02 | cls/dynamic-content-injection | Refresh | A banner height alone cannot establish [a shift score](https://web.dev/articles/cls). Late shifts can have other causes. | Use [Layout shifts](https://developer.chrome.com/docs/devtools/performance/reference) to inspect the moved node. Repeat after reserving the banner height. |
| V03 | cls/ads-embeds-iframes | Refresh | Reserve a [slot](https://web.dev/articles/optimize-cls) for the actual creative. The URL in `insights/cls-culprits-insight.js` is optional. | Check the text below an empty slot, a filled slot and a larger creative. Check inside the frame separately. |
| V04 | cls/animations-transitions | Refresh | Distinguish [paint and layout](https://web.dev/articles/animations-guide). A compositing warning alone does not demonstrate a shift. | Compare the same motion on the Animations and Layout shifts tracks. Also check movement after 500 ms. |
| V05 | inp/long-running-javascript | Refresh | Yield during [long tasks](https://web.dev/articles/optimize-long-tasks) even when input looks idle. React runs the [transition callback](https://react.dev/reference/react/useTransition) immediately. | Profile the same click during processing. Check for breaks in the loop and the delay before the handler. |
| V06 | inp/heavy-dom-operations | Refresh | Separate total work from [forced reflow](https://developer.chrome.com/docs/performance/insights/forced-reflow). [Style containment](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/contain) scopes counters, not selectors. | Compare layout events when reads alternate with writes and when reads come first. |
| V07 | inp/dom-size | Refresh | Inspect expensive updates. The [DOM insight](https://developer.chrome.com/docs/performance/insights/dom-size) reports tree statistics. See `insights/dom-size-insight.js` and trace engine `DOMSize.js`. | Inspect a filter change in Performance. A deep tree by itself does not prove a slow interaction. |
| V08 | inp/third-party-scripts | Refresh | Compare [origins](https://developer.mozilla.org/en-US/docs/Web/API/URL/origin), not string prefixes. Use a supported [Nuxt trigger](https://scripts.nuxt.com/docs/guides/script-triggers). | Compare `https://example.org` and `https://example.org:8443`. Different origins can share an owner. |
| V09 | inp/hydration-issues | Refresh | Distinguish missing handlers from queued input. [React](https://react.dev/reference/react-dom/client/hydrateRoot) can recover from some mismatches. [web-vitals 6.2.3](https://www.npmjs.com/package/web-vitals/v/6.2.3) attributes the INP candidate. | Compare an early link click and a scripted action. Match the blocking task to its call stack before assigning a cause. |
| V10 | lcp/slow-server-response | Refresh | Use [PostgreSQL execution columns](https://www.postgresql.org/docs/current/pgstatstatements.html). Separate [crawl capacity and demand](https://developers.google.com/crawling/docs/crawl-budget). Scope shared caching to public pages. | Inspect mean execution time in milliseconds and measure the final document independently. |
| V11 | lcp/total-byte-weight | Refresh | `byte-efficiency/total-byte-weight.js` sums network transfers and lists ten. Transfer duration is not [time to LCP](https://web.dev/articles/optimize-lcp). Fix the image command. | Check requests before LCP. Verify the WebP output and compression headers. |
| V12 | lcp/unminified-javascript | Refresh | `byte-efficiency/unminified-javascript.js` includes savings at the two limits. Use [Vite client settings](https://vite.dev/config/build-options.html) and declare Terser dependencies. | Check delivered JavaScript and the savings estimate. Source view can show authored code. |
| V13 | lcp/unused-javascript | Refresh | [Coverage](https://developer.chrome.com/docs/devtools/coverage) records a path. Avoid deleting code from one recording. Preserve [side effects](https://webpack.js.org/guides/tree-shaking/). | Open an initially hidden chart during recording. Check that deferring it preserves the first click. |
| V14 | lcp/best-practices-2026 | Refresh | Limit [prerender](https://developer.chrome.com/docs/web-platform/prerender-pages) to approved links. Check [yield support](https://web.dev/articles/optimize-long-tasks) and distinguish the [field population](https://developer.chrome.com/docs/crux/methodology). | Inspect eligible URLs. Exercise hydration with and without scheduling support. |
| V15 | lcp/render-blocking-resources | Refresh | The [blue marker](https://developer.chrome.com/docs/devtools/network/reference) shows DOMContentLoaded. Use [Render blocking requests](https://developer.chrome.com/docs/performance/insights/render-blocking) for attribution. | Match a reported URL with the Network row and check paint timing separately. |
| V16 | lcp/prioritize-lcp-image | Refresh | Separate [priority](https://web.dev/articles/fetch-priority) from [discovery](https://web.dev/articles/preload-responsive-images). Browser priority varies before layout. | Inspect initial priority and confirm a matching preload fetches the selected candidate once. |
| V17 | lcp/resource-load-delay | Refresh | Calculate [delay](https://web.dev/articles/optimize-lcp) from the first byte. Render delay can absorb earlier loading. | Subtract 600 ms from an 850 ms request start. Inspect the separate render phase. |
| V18 | lcp/large-images | Refresh | [Image delivery](https://developer.chrome.com/docs/performance/insights/image-delivery) estimates savings. Fix Sharp syntax and add width candidates to the sizes example. | Check the selected source and file format at two viewport widths. |
| V19 | lcp/lazy-loading-above-fold | Refresh | Check the actual LCP element. Separate [request eligibility](https://web.dev/articles/browser-level-image-lazy-loading) from [Next.js priority](https://nextjs.org/docs/app/api-reference/components/image). | Inspect the rendered image at mobile and desktop sizes. Confirm the request timing in each recording. |
| V20 | lcp/redirects | Refresh | Measure [document redirects](https://developer.chrome.com/docs/performance/insights/document-latency) with a GET. A host root already has a slash. `insights/document-latency-insight.js` reports aggregate redirect time. | Use [curl](https://curl.se/docs/manpage.html) on the entry URL and destination. Check the redirect count and final URL. |

### Reader checks for the performance guides

The factual pass checked the Lighthouse 13.9.0 audit filters, report rows and trace conditions.
For DOM size, inspect the matching trace engine’s `models/trace/insights/DOMSize.js`.
For `web-vitals` 6.2.3, compare `src/attribution/onINP.ts` and `src/attribution/onLCP.ts`.
The writing passes moved the affected interaction or request first and replaced unsupported savings with worked examples.
The editor retained all heading fragments and publication dates.

- Node 26.8.1 and TypeScript 6.0.3 parsed 108 JS, JSX and TS fences. This did not run framework applications.
- For V05, run the two loop helpers with `[2, 3, 4]`, a clock advancing 40 ms per read and a collector for `processItem`. With timer fallback, the collector received all three values in order.
- For V08, feed the observer synthetic script entries on `https://example.org`. The same origin and blank URL produced no log. Port 8443 and host `example.org.foo.test` each produced a log. Check ownership separately.
- For V11 and V18, run the shared Sharp CLI command with a local JPEG named `hero.jpg`. Version 6.1.2 produced a WebP with the same 64 × 64 dimensions. This checks syntax and format only.
- For V14, parse the rule as JSON and check the selector. Pass two components to the helper with a stub that records hydration. The scheduler stub yielded before each component. Without the scheduler, the timer fallback preserved order.
- For V20, serve `/products` → `/products/` → `/shop/` on localhost with 301, 302 and 200 responses. Substitute the local entry URL into the two curl commands. curl 8.18.0 sent GET requests and reported two redirects. The destination alone reported zero.

These examples exclude live ad networks, hosted framework deployments and production databases.

## Accessibility and SEO audit fixes

Read [sources](../../SOURCES.md), [claims](../../VERIFIED-CLAIMS.md), [copy](../../COPY.md) and [screenshots](../../SCREENSHOTS.md).
On 29 December 2026, the source review covered HTML and HTTP fixes for developers reading a Lighthouse report.
Use the existing paths under `/learn-lighthouse/accessibility/` and `/learn-lighthouse/seo/`.
Keep existing examples where the check works. No new routes, captures or redirects.
The task concerns reader outcomes. Traffic alone cannot show whether an example works.

Use [Lighthouse 13.9.0](https://www.npmjs.com/package/lighthouse/v/13.9.0) and [axe-core 4.14.1](https://www.npmjs.com/package/axe-core/v/4.14.1).
Check the rule named by each path in `axe.js` or `core/audits/seo/`.
For accessibility, inspect the computed name and keyboard behavior separately from the rule.
For SEO, compare the document response with the rendered page. A passing audit cannot predict Google's choice.
The examples exclude live indexing, speech output and full framework applications.

| ID | Page | Decision and evidence | Reader check |
| --- | --- | --- | --- |
| A12 | aria-hidden-focus | Refresh. Negative [tabindex](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/tabindex) still permits script focus. Use [inert](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert) for inactive controls. | Test Tab and focus() on the link before and after closing the menu. |
| A13 | html-has-lang | Refresh. Intl accepts “english” despite the [registry requirement](https://www.w3.org/International/articles/language-tags/). Separate presence from validity and language choice. | Compare missing lang, english and en in the Elements panel and both language audits. |
| A14 | image-alt | Refresh. The [image link](https://www.w3.org/WAI/tutorials/images/functional/) may already have text. | Compare Search alone with the same icon beside Search text. The link should say Search once. |
| A15 | label | Refresh. The telephone example names a heading and hint. Use [a field label](https://www.w3.org/WAI/tutorials/forms/labels/) and separate description. | Inspect the phone field's name and description. A broken ID reference can escape the selector. |
| A16 | tabindex | Refresh. Positive [tabindex](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/tabindex) values sort in ascending order. | In the example, compare 1, 3, 5 with document order. |
| A17 | aria-required-attr | Refresh. The [checkbox](https://www.w3.org/WAI/ARIA/apg/patterns/checkbox/) script references an undeclared variable. The [slider](https://www.w3.org/WAI/ARIA/apg/patterns/slider/) markup lacks controls. | Click and press Space. Inspect the changed state. Use the native range example for arrow keys. |
| A18 | aria-valid-attr | Refresh. A typo can leave a button [named by its text](https://www.w3.org/WAI/ARIA/apg/practices/names-and-descriptions/). | Compare × with Close dialog in computed properties. |
| A19 | button-name | Refresh. axe selects native buttons separately from ARIA commands. | Compare an empty button with a div using role=button. Look for button-name and aria-command-name respectively. |
| A20 | bypass | Refresh. The audit is informative. A heading alone cannot show whether the [skip link](https://www.w3.org/WAI/WCAG22/Techniques/general/G1) works. | Press Tab, Enter, then Tab. Check the next interactive control is in the main content. |
| A21 | document-title | Refresh. [Next.js](https://nextjs.org/docs/app/api-reference/functions/generate-metadata) prohibits both exports together. [Google](https://developers.google.com/search/docs/appearance/title-link) has no fixed character cutoff. | Use one export per route segment. Compare document.title after switching products. |
| A22 | frame-title | Refresh. Naming a wrapper leaves the [frame](https://www.w3.org/WAI/WCAG22/Techniques/html/H64) unnamed. | Inspect the iframe's own name after the embed loads. |
| A23 | heading-order | Refresh. The React example uses undefined helpers. [Closing a subsection](https://www.w3.org/WAI/tutorials/page-structure/headings/) can skip ranks. | Compare h2 to h4 with h4 back to h2. |
| S12 | canonical | Refresh. Stripping all parameters collapses [pagination](https://developers.google.com/search/docs/specialty/ecommerce/pagination-and-incremental-page-loading). Google treats [canonical URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) as a preference. | Retain page=2 when removing utm_source. Check both HTML and response headers. |
| S13 | hreflang | Refresh. The audit cannot establish [return links](https://developers.google.com/search/docs/specialty/international/localized-versions) or regional targeting. | Check both sides of the English and Spanish pair. Inspect [Nuxt i18n output](https://i18n.nuxtjs.org/docs/guide/seo). |
| S14 | http-status-code | Refresh. The fallback returns an empty 200 on errors. [Google treats 429 and 5xx differently](https://developers.google.com/search/docs/crawling-indexing/http-network-errors) from a missing page. | Use GET to compare a missing page, a move and temporary downtime. Await [route params](https://nextjs.org/docs/app/api-reference/file-conventions/route). |
| S15 | is-crawlable | Refresh. [Disallow can hide noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing). Adding index cannot override [a conflicting rule](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag). | Compare headers, returned HTML, rendered tags and robots.txt. Check Googlebot even when the audit passes. |
| S16 | robots-txt | Refresh. [Google ignores an empty Disallow](https://developers.google.com/search/docs/crawling-indexing/robots/robots_txt). The audit fails on 429 and 5xx. | Test /admin/ and /administrator against the same group. Compare 404 with 429 on the file. |

### Example checks

These local examples use the articles' HTML and scripts. They exclude speech, live Google decisions and hosted framework apps.
Use a fresh blank document for each keyboard example. In headless Chrome 159, continuing from the skip target changed the starting point.

- A12, A16 and A20. A script could focus a link with negative tabindex and could not focus its inert counterpart. Starting fresh, Tab followed 1, 3, 5. After removal, it followed Submit, input, About. With a navigation link in the header, Tab, Enter, Tab reached the skip link, main and Browse products.
- A14, A15, A17 and A18. The Chrome accessibility tree showed Search once, Phone number, × and Close dialog. Changing the phone heading ID left the field unnamed. Click changed aria-checked to true. Space changed it back.
- A13, A19, A22 and A23. Run axe with empty native and ARIA buttons, an unnamed iframe in a named div, h2 then h4, and lang="english". Both button rules, frame-title, heading-order and html-lang-valid failed. The language presence check passed. Naming the elements, using en and adding h3 cleared those findings. Returning from h4 to h2 was accepted.
- S12 and S14. Run the catalog snippets with Node 26.8.1 and PHP 8.5.4. Both produced the page 2 URL. With a stub getPost returning a record or null and promised params, the handler returned 200 or 404.
- S13 and S16. Call the Lighthouse audit methods with a head alternate pointing to `https://example.com/` or the robots.txt artifact. Both en-UK and en-GB passed. The file returned Not applicable for 404 and failed for 429 and 503. With a wildcard group disallowing /admin/ followed by an empty Disallow, robots-parser blocked /admin/ and allowed /administrator.
- S15. Compared the crawler loop and warning in is-crawlable.js with Google's noindex guidance. No request for indexing.
- Additional examples. Checked 42 JavaScript, TypeScript and Vue fences with TypeScript transpilation or the Vue SFC compiler. This checks syntax only.

The factual pass identified conflicting audit descriptions on both overviews. The first writing pass removed unsupported outcomes.
The second put the reader's check first and kept exceptions beside the affected step.

## Audit scripts, CI and PageSpeed Insights

For developers running repeatable lab checks. Review on 29 December 2026 at `46ee1a9f3`.
Use [sources](../../SOURCES.md), [claims](../../VERIFIED-CLAIMS.md), [copy](../../COPY.md) and [screenshots](../../SCREENSHOTS.md).
All paths are relative to /learn-lighthouse. Keep routes, dates of publication and related links.
The examples need code and output checks, with no new figures. Prior edits can explain search changes.
The decisions below address reproducible errors and unsupported claims independently of traffic.

| Route | Decision and task | Evidence and reader check |
| --- | --- | --- |
| bulk-lighthouse-testing | Refresh. Diagnose missing URLs after raising the cap. | [Defaults](https://github.com/harlan-zw/unlighthouse/blob/v0.20.0/packages/core/src/constants.ts) and [queue](https://github.com/harlan-zw/unlighthouse/blob/v0.20.0/packages/core/src/puppeteer/worker.ts) check dynamic sampling separately. Check nine matching routes with the same definition. Eight can queue by default even below 200. Check the route list with sampling off. |
| lighthouse-ci/server | Refresh. Start a local server and understand report access. | [Server setup and security](https://github.com/GoogleChrome/lighthouse-ci/blob/v0.18.0/docs/server.md) require CLI, server and SQL driver. Check npm metadata for the missing server binary. Verify the SQLite command locally. Replace unsafe unsupported deletion and storage guidance. |
| lighthouse-ci/troubleshooting | Refresh. Distinguish a failed run from score variation. | The [collect loop](https://github.com/GoogleChrome/lighthouse-ci/blob/v0.18.0/packages/cli/src/collect/collect.js) rethrows a failed run. Check a failed first run stops collection. Keep browser sandbox protections. Separate project upload from GitHub status access. |
| pagespeed-insights-api | Refresh the related overview. Read the response and estimate calls. | [v5 discovery schema](https://pagespeedonline.googleapis.com/$discovery/rest?version=v5), revision 20261223. Check origin_fallback before naming the URL. Request two categories together and count one call per URL and strategy. |
| pagespeed-insights-api/get-api-key | Refresh. Choose whether to use a key and check the project limit. | [Quickstart](https://developers.google.com/speed/docs/insights/v5/get-started), [restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys) and [quota view](https://docs.cloud.google.com/docs/quotas/view-manage). Remove unsupported setup time and default quota. Confirm the selected project and API in Console. |
| pagespeed-insights-api/node-example | Refresh. Interpret missing and origin data. | [API schema](https://developers.google.com/speed/docs/insights/rest/v5/pagespeedapi/runpagespeed). Pass a synthetic origin_fallback response and retain scope. Missing values must remain unavailable. HTTP 500 alone cannot establish throttling. |
| pagespeed-insights-api/python-example | Refresh. Interpret scope and absent fields. | Same schema. Test loadingExperience set to None, a fallback and a page. Keep scaled field CLS distinct from lab CLS. |
| pagespeed-insights-api/bulk-testing | Refresh. Estimate requests and preserve individual results. | [API schema](https://developers.google.com/speed/docs/insights/rest/v5/pagespeedapi/runpagespeed) accepts one URL. Check two strategies and three runs across 100 pages yield 600 calls before retries. Remove guessed throughput. Check partial failures and the retry bound. |
| pagespeed-insights-api/rate-limits | Refresh. Honor server delays and identify rate limiting. | [Retry-After](https://www.rfc-editor.org/rfc/rfc9110.html#section-10.2.3) permits seconds or HTTP dates. Test both plus zero. [429](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429) and [500](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/500) differ. Replace fixed Pacific offset and assumed daily allowance. |
| playwright | Refresh. Read typed results and attach reports. | [Lighthouse types](https://github.com/GoogleChrome/lighthouse/blob/v13.9.0/types/lhr/lhr.d.ts) and [test attachments](https://playwright.dev/docs/api/class-testinfo#test-info-attach). Keep unavailable metrics distinct from zero. Check a title containing /pricing does not create an invalid path. |
| playwright/authentication | Refresh. Reject audits of the login page. | [Persistent contexts](https://playwright.dev/docs/api/class-browsertype#browser-type-launch-persistent-context) and Lighthouse finalDisplayedUrl. Check an unexpected redirect fails before accepting a score. Avoid recommending broad credential headers. |
| playwright/ci-cd | Refresh. Audit the deployed URL. | [Deployment event](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#deployment_status) and [webServer](https://playwright.dev/docs/test-webserver). A push has no deployment_status. Reject an empty target and pass the preview to the audit. |
| playwright/troubleshooting | Refresh. Diagnose reports for the wrong page. | [Lighthouse result](https://github.com/GoogleChrome/lighthouse/blob/v13.9.0/types/lhr/lhr.d.ts) records finalDisplayedUrl. Reject a login redirect instead of passing the redirected URL back to Lighthouse. |

Checks use local examples and synthetic data only. No cloud deployments, real accounts, quota changes, or authenticated tests.

### Replay

The factual pass checked the versioned packages and the live v5 discovery schema.
The URL pattern permits an origin prefix. The revised overview shows a public URL and checks the returned scope.
The prose passes put setup before the commands and replaced estimates with explicit inputs.

- Node.js 26.8.1, LHCI 0.18.0, sqlite3 6.0.1. Install the local packages in the server example. Review the driver build if npm blocks it. Start the server on loopback. The database appeared, /healthz returned healthy and /app/ returned HTML with HTTP 200. Stop the process afterward.
- Simulate a runner that always throws in a disposable Node process. Replace the run method of @lhci/cli/src/collect/node-runner.js with a counter that throws. Call the collect command with additive true, chromePath set to process.execPath, one example URL and numberOfRuns 5. The first run made three attempts and collection failed.
- Node and Python 3.12.14. Call the field helpers with a null loadingExperience, then metrics containing a CLS percentile of 10. Toggle origin_fallback. The helpers returned no metrics or CLS 0.1 with the matching scope. The overview kept synthetic zero TBT and null SEO separate.
- Pass 0, 20 and the HTTP date for epoch second 11 into retryDelay with the clock at epoch zero. The delays were 0, 20000 and 11000 ms. Mock repeated 429 responses with Retry-After 0. Both helpers stopped after four attempts. With p-queue 10.0.0, rejecting only the second request retained two results.
- Compile the TypeScript fixture, preview test, dashboard test and typed helper with Lighthouse 13.9.0 and Playwright Test 1.66.1. Use strict checking, ES2022 and skipLibCheck. Omit AUDIT_URL in the standalone script. It failed before launch. Substituting /login for the dashboard in a synthetic finalDisplayedUrl triggered the redirect check.
- Checked JavaScript, YAML and Python example syntax. No live CI, paid API, login or cloud deployment. The Unlighthouse route example uses tagged source inspection only.

### Preset options

The [Lighthouse CI configuration reference](../../learn-lighthouse/lighthouse-ci/3.configuration.md) needed a narrower rule.
Inspect [the preset](https://github.com/GoogleChrome/lighthouse-ci/blob/v0.18.0/packages/utils/src/presets/recommended.js#L28) and [merge](https://github.com/GoogleChrome/lighthouse-ci/blob/v0.18.0/packages/utils/src/assertions.js#L438) in 0.18.0.
Adding a minimum score to the unused JavaScript assertion retains the preset's zero length limit.

## Editorial review

The coordinator checked the briefs for performance, testing, accessibility and SEO.
The accessibility reviewer checked the browser and glossary brief against the audit implementations.
Factual review separated report thresholds from display values, corrected request scopes and checked the sample inputs.
The first prose pass removed unsupported outcomes. The second moved checks beside the affected example.

| Section | Independent review | Changes after review |
| --- | --- | --- |
| Browser and glossary | Accessibility reviewer | Clarified density and slot width, recorded violations and the charset token. |
| Performance | Accessibility reviewer | Connected the chat placeholder and supplied a complete HTML response. |
| Accessibility and SEO | Testing reviewer | Checked the selectors and response fixtures against both overview tables. |
| Audit scripts, CI and PageSpeed Insights | Performance reviewer | Distinguished the build token needed for creation from admin access for deletion. |

The [project routes in Lighthouse CI 0.18.0](https://github.com/GoogleChrome/lighthouse-ci/blob/v0.18.0/packages/server/src/api/routes/projects.js#L125-L145) distinguish those operations.
The [Lighthouse default configuration](https://github.com/GoogleChrome/lighthouse/blob/v13.9.0/core/config/default-config.js) places permission checks in Trust and Safety and deprecations in General.
