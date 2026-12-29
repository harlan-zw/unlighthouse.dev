# Verified article claims

## Accessibility guide correction, 4 October 2026

These primary pages support the accessibility hub's scoring and search guidance.
The correction preserves the hub URL and links to its audit guides.

| Claim | Source | Scope |
| --- | --- | --- |
| Lighthouse accessibility scoring uses a weighted average based on axe user impact. Each scored audit passes or fails. | <https://developer.chrome.com/docs/lighthouse/accessibility/scoring> | Manual checks and low-impact or best-practices checks outside the scoring table do not affect the score. Checked 4 October 2026. |
| Tools alone cannot determine accessibility conformance. Human evaluation is required. | <https://www.w3.org/WAI/test-evaluate/> | A perfect Lighthouse score does not establish WCAG conformance. |
| Descriptive anchor text helps people and Google understand destinations. Crawlable links generally use anchors with an href. | <https://developers.google.com/search/docs/crawling-indexing/links-crawlable> | Accessible naming and crawlable URLs are separate checks. No ranking gain is promised. |
| Google uses alt text and surrounding content to understand images. | <https://developers.google.com/search/docs/appearance/google-images#use-descriptive-alt-text> | Write useful alt text for informative images. |
| Core Web Vitals contribute to ranking. Other page experience aspects do not directly raise rankings. | <https://developers.google.com/search/docs/appearance/page-experience> | No Lighthouse accessibility score ranking signal is established by this guidance. |

## TTFB correction, 4 October 2026

These primary pages support the glossary correction and its index classification.
The correction separates navigation TTFB, server response latency, and the Lighthouse Performance score.
The same sources support the slow-server-response guide and the TTFB Checker's definition and performance FAQs.
The guide does not promise matching TTFB and LCP improvements.

| Claim | Source | Scope |
| --- | --- | --- |
| TTFB runs from navigation start to the first response byte. It includes connection setup and server work. | <https://web.dev/articles/ttfb> | Service worker startup and redirects can contribute. Early Hints can precede the final document response. |
| Field guidance uses good ≤800ms and poor >1800ms at the 75th percentile. TTFB is not a Core Web Vital. | <https://web.dev/articles/ttfb> | Diagnostic guidance does not decide the Core Web Vitals assessment. |
| Document request latency checks redirects, compression, and server response above 600ms. | <https://developer.chrome.com/docs/performance/insights/document-latency> | Server response excludes DNS and redirects. It measures part of navigation TTFB. |
| TTFB does not directly contribute to the Lighthouse Performance score. | <https://developer.chrome.com/docs/lighthouse/performance/performance-scoring> | The documented weighted metrics exclude TTFB. |
| DevTools Waiting (TTFB) includes a round trip and server processing. | <https://developer.chrome.com/docs/devtools/network/reference/#timing-explanation> | Other connection phases have separate timing rows. |
| curl time_starttransfer reports seconds until the first byte. | <https://curl.se/docs/manpage.html#-w> | The article command makes one request without following redirects. |
| Slow server work, caching, redirects, and network distance need separate checks. | <https://web.dev/articles/optimize-ttfb> | Repeat comparable requests. A lab request does not establish field percentiles. |

Writing review removed the original hyphen dash and unsupported universal claims.
The article leads with measurement scope, then gives a request example and cause-specific checks.

Pilot seed, checked 15 September 2026 by request_content_lead through opened primary pages.
sources_reviewer independently reopened the pilot sources and accepted this seed on 15 September 2026.
Status identifies evidence, not publication approval.
Statuses: Documented, Observed, Unresolved, Withdrawn. Evidence kind remains separate.

| ID | Status | Evidence kind | Claim | Scope and qualifications | Supporting URL or evidence | Checked | Source date/version |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PSI-01 | Documented | Official documentation | PSI presents Lighthouse lab diagnostics and available CrUX field data. | The two sections answer different questions; field values do not form the Lighthouse score. | <https://developers.google.com/speed/docs/insights/v5/about> | 2026-09-15 | Updated 2024-10-21 |
| PSI-02 | Documented | Official documentation | PSI field metrics summarize the previous 28-day collection period at P75. | Check device and URL/origin scope; not a daily arithmetic average. | <https://developers.google.com/speed/docs/insights/v5/about> | 2026-09-15 | Updated 2024-10-21 |
| PSI-03 | Documented | Official documentation | Insufficient URL data can lead to origin data or no field data. | Neither state establishes good or bad performance for the tested page. | <https://developers.google.com/speed/docs/insights/v5/about> | 2026-09-15 | Updated 2024-10-21 |
| PSI-04 | Documented | Official documentation | With insufficient INP data, good P75 LCP and CLS can still pass the PSI assessment. | Missing INP does not establish good responsiveness; insufficient LCP or CLS prevents assessment. | <https://developers.google.com/speed/docs/insights/v5/about#core_web_vitals> | 2026-09-15 | Updated 2024-10-21 |
| CRUX-01 | Documented | Official documentation | Google does not disclose the exact popularity threshold. | Page/origin eligibility also involves discoverability and eligible users. No 1,000-visits rule. | <https://developer.chrome.com/docs/crux/methodology> | 2026-09-15 | Updated 2024-06-20 |
| CRUX-02 | Documented | Official documentation | CrUX API exposes page/origin field metrics, including INP. | PSI is not the only interface for this dataset. API use requires its own authorization and scope checks. | <https://developer.chrome.com/docs/crux/api/> | 2026-09-15 | Current page, not version pinned |
| LH-01 | Documented | Official documentation | A Lighthouse Performance score is a weighted combination of metric scores. | Distinguish metric weights from audit findings and field thresholds. | <https://developer.chrome.com/docs/lighthouse/performance/performance-scoring> | 2026-09-15 | Page labels table Lighthouse 10; footer 2019-09-19 |
| LH-02 | Documented | Release announcement | Lighthouse 13 replaced specified older audits with insights without changing performance scoring in that release. | Audit JSON changed too. This announcement does not prove the latest deployed PSI version. | <https://developer.chrome.com/blog/lighthouse-13-0> | 2026-09-15 | Published 2025-10-10 |
| LH-03 | Documented | Official source documentation | Page, browser, hardware, network, and resource contention can vary results. Repeated comparable runs are more useful than one score. | Local runs are not guaranteed consistent; shared-machine concurrent runs can distort results. | <https://github.com/GoogleChrome/lighthouse/blob/main/docs/variability.md> | 2026-09-15 | Moving main, inspected this date |
| METRIC-01 | Documented | Official documentation | TBT can indicate responsiveness problems but does not substitute for INP. | Navigation TBT covers a loading window; Lighthouse timespan measurement can extend beyond page load. | <https://web.dev/articles/tbt> | 2026-09-15 | Article update 2025-10-15; footer 2024-11-04 |
| METRIC-02 | Documented | Official documentation | INP concerns user interactions across the page lifecycle. | Do not describe every tap duration as the final INP, or claim all lab interaction measurement is impossible. | <https://web.dev/articles/inp> | 2026-09-15 | Current page, version not pinned |
| SOURCE-01 | Observed | Implementation inspection | Local imported documentation selects unlighthouse-alt before unlighthouse; absent both, it fetches [GitHub](https://github.com) docs. | This environment's imported docs are not proof of production docs or a released package. | content.config.ts at Git revision 8a8b40c004f22e27e12c5ec632bd54c58fae568b | 2026-09-15 | See editorial/README.md for resolved Git revisions |

## Withdrawn or unresolved pilot assertions

These treatments are applied in the reviewed pilot; production publication remains unverified.

| ID | Status | Existing assertion | Required treatment |
| --- | --- | --- | --- |
| OLD-01 | Withdrawn | CrUX needs about 1,000 page loads; component says 1000+ visits. | Replace with CRUX-01 in prose, tables, FAQ, and LabVsFieldFlow.vue usage. |
| OLD-02 | Withdrawn | PSI is the only source of INP without custom RUM. | CRUX-02 supplies another official interface. |
| OLD-03 | Withdrawn | Local scores are consistently high quality; applied throttling always lowers scores and is more realistic. | Explain environment differences with LH-03; remove unmeasured winner labels. |
| OLD-04 | Unresolved | PSI quota universally grants 25,000 free daily requests. | Outside pilot outcome. Omit number and link a separately reviewed API guide only after its own check. |
| OLD-05 | Unresolved | PSI routes to the nearest named city shown by PsiServerMapClient.vue. | Current primary page names broad regions, not that routing algorithm. Remove map from pilot or support every claim. |
| OLD-06 | Unresolved | Unlighthouse audits every discovered page, including INP. | Pin released implementation and sampling behavior before product claims; imported docs are not evidence. |
| OLD-07 | Unresolved | PSI and local Lighthouse always use version 13, cold cache, or separate clean profiles. | Record actual run version/settings; omit universal claims without current evidence. |

## Source conflicts and next evidence

PSI's overview still lists TTI among lab metrics. The scoring page labels its newer table Lighthouse 10 despite an older footer.
The TBT page has different article and footer update dates. Preserve both; use the specific metric discussion for scope.
Do not copy stale version or audit labels from a high-priority page without checking the captured report and matching release source.

Pilot captures and exact Lighthouse execution are recorded below. No additional Unlighthouse capability is established.
No original performance benchmark, live API entitlement, or search-demand measurement is established by this seed.

## Pilot observations, 15 September 2026

Root captured the reports; product_writer inspected the exports and local report settings.
Full replay instructions and image SHA256 file digests: [pilot brief](editorial/briefs/pagespeed-insights-vs-lighthouse.md#real-run-evidence).

| ID | Status | Evidence kind | Claim and limit | Evidence |
| --- | --- | --- | --- | --- |
| OBS-PSI-01 | Observed | Real PSI report | Mobile origin data for `https://unlighthouse.dev` passed, LCP 1.8s, CLS 0.03, INP N/A, latest 28-day period. No URL-level or good-INP inference. | Root capture 15 September 2026 at 19:26 GMT+10; public/images/learn-lighthouse/psi-field-data-2026-09-15.png |
| OBS-PSI-02 | Observed | Real PSI report | One mobile Lighthouse 13.4.1 run scored 48: LCP 5.9s, TBT 700ms, CLS 0. Environment: Moto G Power, Slow 4G, HeadlessChromium 151.0.7922.173. | Same capture; public/images/learn-lighthouse/psi-lab-report-2026-09-15.png |
| OBS-LH-01 | Observed | Local Lighthouse JSON/HTML | Same URL, separate run 2026-09-15T09:28:02.976Z scored 66: LCP 4.5s, TBT 140ms, CLS 0.001. [Node.js](https://nodejs.org) 24.18.0, Lighthouse 13.4.1, HeadlessChrome 153.0.0.0, mobile simulated throttling. One run cannot establish cause or tool accuracy. | Root scratch local-lighthouse.report.json and local-observation.json; public/images/learn-lighthouse/local-lighthouse-report-2026-09-15.png |
| LH-04 | Documented | Official source documentation | Lighthouse defaults to simulated throttling, including PSI and DevTools. Request-level throttling is another approximation, not a guarantee of lower scores. | <https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md>, opened 15 September 2026 |
| LH-05 | Documented | Official documentation | DevTools exposes Clear storage; local browser/device state can influence reports. Do not assert DevTools uses a separate profile. | <https://developer.chrome.com/docs/devtools/lighthouse#advanced-settings>, opened 15 September 2026 |

Root accepted the pilot article and rendered figures on 15 September 2026. The [pilot brief](editorial/briefs/pagespeed-insights-vs-lighthouse.md#final-acceptance-15-september-2026) records exact file digests, browser evidence and limits. Observation status does not imply a controlled benchmark or live publication.

## Batch 01 documented claims, 15 September 2026

Primary sources reopened by request_content_lead and independently accepted by sources_reviewer and root before drafting. Independent article factual and final meaning reviews passed. Root accepted both rendered articles on 15 September 2026.

| ID | Status / kind | Claim and qualification | Definitive source | Source date |
| --- | --- | --- | --- | --- |
| CWV-01 | Documented / official | LCP, INP and CLS cover loading, responsiveness and stability. Field targets use P75, segmented by device. This is not 75% of unique visitors or a Lighthouse score. | <https://web.dev/articles/vitals> | Updated 2024-10-31 |
| CWV-02 | Documented / official | Good limits: LCP≤2.5s, INP≤200ms, CLS≤0.1. Poor: LCP>4s, INP>500ms, CLS>0.25. Intermediate ranges exclude the good boundary and include the poor cutoff. | <https://developers.google.com/speed/docs/insights/v5/about> | Updated 2024-10-21 |
| CWV-03 | Documented / official | CLS aggregates the largest session window of unexpected shifts, not a simple lifetime sum. Windows use gaps below one second and last at most five seconds. Individual shift scores use impacted union area and displacement relative to the largest viewport dimension. | <https://web.dev/articles/cls> | Updated 2023-04-12 |
| CWV-04 | Documented / official | INP assesses click, tap and keyboard responsiveness through the next paint. It excludes asynchronous completion and gestures such as scrolling alone. Real interaction testing can measure INP; an ordinary navigation-only Lighthouse audit cannot establish it. | <https://web.dev/articles/inp> | Updated 2025-09-02 |
| SEO-01 | Documented / official | Google uses Core Web Vitals in ranking systems. Passing does not guarantee top rankings. Do not infer individual ranking weights, a ranking eligibility threshold or guaranteed conversion gains. | <https://developers.google.com/search/docs/appearance/page-experience> | Updated 2025-12-10 |
| LCP-01 | Documented / official | LCP times the largest eligible visible image, text block or video from navigation. It does not establish that all main content finished loading. Candidates can change; reporting stops after user interaction. | <https://web.dev/articles/lcp> | Updated 2025-09-04 |
| LCP-02 | Documented / official | Candidate types include img, SVG image, video poster/first frame, URL background images and text blocks. Browser heuristics exclude some elements. Do not say the hero image is always LCP. | <https://web.dev/articles/lcp> | Updated 2025-09-04 |
| LCP-03 | Documented / official | LCP breakdown separates TTFB, resource load delay, resource load duration and element render delay. If no resource is needed, resource phases are zero. The insight is informational when LCP is measured, not an audit to pass. | <https://developer.chrome.com/docs/performance/insights/lcp-breakdown> | Published/updated 2025-10-08 |
| LCP-04 | Documented / official | Phase percentages are diagnostic guidance, not strict budgets. Google explicitly advises against converting them to absolute times. A smaller asset can leave LCP unchanged when rendering remains blocked. | <https://web.dev/articles/optimize-lcp> | Updated 2025-03-31 |
| LCP-05 | Documented / official | Diagnose discovery/priority, transfer and rendering separately. Avoid lazy-loading the LCP image; prioritize only relevant resources and remeasure. These mechanisms do not establish a guaranteed improvement for the captured page. | <https://web.dev/articles/optimize-lcp> | Updated 2025-03-31 |
| LIB-01 | Documented / official README | web-vitals attribution requires its attribution entry point. Current main documents target, not element, and an optional URL for image LCP. This moving source is enough to reject the current snippet, not a tested package example. | <https://github.com/GoogleChrome/web-vitals#attribution> | Moving main read 2026-09-15 |

### OBS-LCP-01: paragraph LCP example

Observed local report, 15 September 2026, <https://unlighthouse.dev/>. Lighthouse 13.4.1, HeadlessChrome 153.0.0.0, mobile emulation, throttling method `provided` (no Lighthouse-added throttling). Displayed LCP 1.3 s, TTFB 100 ms and element render delay 1,210 ms. The selected element is a paragraph. The screenshot shows two rows only. This is one local observation, not a benchmark or proof of the delay’s cause.

Final PNG SHA256 file digest: `f326e7d45607634b4d3c82cd1e7a379140a77b272ca59a7e2a920921a13d47ab`, 1600 × 710. See [LCP brief](editorial/briefs/lcp.md) for provenance and replay limits. Root accepted the capture; writer inspected the final PNG. Root accepted both article renderings on 15 September 2026; production publication remains unverified.

## Accessibility examples, 28 December 2026

The [brief](editorial/briefs/accessibility-visual-checks.md) gives the inputs for these local observations.
The examples use Lighthouse 13.6.0 with axe-core 4.14.0 in headless Chrome 151.

| ID | Evidence | Scope and result |
| --- | --- | --- |
| A11Y-1 | Observed in the [viewport audit](https://www.npmjs.com/package/lighthouse/v/13.6.0). See [axe rule](https://dequeuniversity.com/rules/axe/4.14/meta-viewport). | The title in `core/audits/accessibility/meta-viewport.js` mentions 5. The gatherer enables `meta-viewport`. That rule in `axe.js` uses 2. A cap of 1 failed. Both 2 and no cap passed. |
| A11Y-2 | Documented [resize text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html), [Nuxt defaults](https://nuxt.com/docs/4.x/getting-started/seo-meta), [Next.js Pages Router](https://nextjs.org/docs/messages/no-document-viewport-meta) and [App Router](https://nextjs.org/docs/app/api-reference/functions/generate-viewport). | Check text at 200% without lost content or functionality. The criterion excludes captions and images of text. Nuxt 4 supplies the viewport. Keep viewport tags out of Next.js Document. |
| A11Y-3 | Documented [AA geometry](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) and [AAA size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html). Observed `target-size`. | AA uses a 24 CSS pixel square or an exception. Check a 24px diameter circle on each undersized bounding box against other targets and circles. The isolated 20px buttons failed at 2px and passed at 4px. AAA uses 44px with its own exceptions. |
| A11Y-4 | Documented [contrast minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). Observed `color-contrast`. | Normal text needs 4.5:1 and large text needs 3:1. Compare before rounding. Placeholder and focus text count. On white, opaque `#777777` failed. The calculation gives about 4.478:1 and the report displays 4.47:1. Opaque `#767676` passed at about 4.54:1. |

## Browser behavior, 28 December 2026

See the [local examples](editorial/briefs/browser-audits.md) for the Chrome 151 inputs.
Implementation paths refer to the released Lighthouse 13.6.0 package under `core/`.

| ID | Evidence and scope | What the reader can conclude |
| --- | --- | --- |
| BR-1 | [Page lifecycle](https://web.dev/articles/bfcache), [DevTools test](https://developer.chrome.com/docs/devtools/application/back-forward-cache), observed Back navigation. | A true `pageshow.persisted` confirms restoration. A true `pagehide.persisted` only signals intent. Check the top document and child frames. |
| BR-2 | [Chrome policy](https://developer.chrome.com/docs/web-platform/bfcache-ccns), [WebSocket lifecycle](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API/Writing_WebSocket_client_applications). | Chrome can restore some pages with `no-store`. Preserve required cache controls. An open socket can prevent restoration. Close it on `pagehide` and reconnect on restore. |
| BR-3 | [Lighthouse diagnostic](https://developer.chrome.com/docs/lighthouse/performance/bf-cache), inspected `config/default-config.js`, `gather/gatherers/bf-cache-failures.js` and `audits/bf-cache.js`. | Performance Diagnostics gives `bf-cache` zero weight. Failure reasons can appear without frame URLs. The audit can pass with no recorded failure. It cannot guarantee a future restore. |
| BR-4 | [Compatibility mode](https://developer.mozilla.org/en-US/docs/Web/API/Document/compatMode), [HTML modes](https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Quirks_mode_and_standards_mode), inspected `audits/dobetterweb/doctype.js`. | Both standards and limited quirks return `CSS1Compat`. The audit can pass before checking public and system identifiers. Limited quirks detection depends on additional inspector evidence. |
| BR-5 | [Paste](https://developer.mozilla.org/en-US/docs/Web/API/Element/paste_event), [event defaults](https://developer.mozilla.org/en-US/docs/Web/API/Event/Event), [dispatch](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/dispatchEvent). Inspected `gather/gatherers/inputs.js` and `audits/dobetterweb/paste-preventing-inputs.js`. | Lighthouse dispatches a cancelable, non-bubbling paste event on collected input, textarea and select controls unless readOnly is true. A form's bubbling listener can block actual paste despite a passing audit. |

## Links and descriptions, 28 December 2026

See [the examples](editorial/briefs/seo-links-and-descriptions.md) and the [sources](SOURCES.md#links-and-descriptions-28-december-2026).
Paths below start at `core/` in Lighthouse 13.6.0.

| ID | Evidence | Scope |
| --- | --- | --- |
| SEO-1 | `audits/seo/crawlable-anchors.js` and `gather/gatherers/anchor-elements.js` | The audit flags the click-only anchor in our example. A nonempty role skips this check. A role cannot supply a destination. A pass cannot prove a successful fetch. |
| SEO-2 | `audits/seo/link-text.js` and the same gatherer | For HTML anchors, the audit compares trimmed, lowercased innerText against lists of phrases. The language matters. The audit skips same-page fragments and nofollow examples. An aria-label cannot change innerText. |
| SEO-3 | `audits/seo/meta-description.js` and `gather/gatherers/meta-elements.js` | The first description collected from head must contain text after trimming. An Open Graph description alone fails. The audit sets no target length and cannot establish uniqueness. |
| SEO-4 | Google Search Central link and snippet guidance | Use a resolvable href and descriptive text. Google primarily draws snippets from page content and may use the description. The query and display width matter. No fixed character count guarantees display. |
| SEO-5 | [Next.js streaming metadata](https://nextjs.org/docs/app/api-reference/functions/generate-metadata#streaming-metadata) and the Lighthouse meta gatherer | Next.js can append streamed metadata to the body. A description that remains there falls outside this audit. Inspect the rendered location. |
| SEO-6 | Lighthouse 13.6.0 `config/default-config.js`, SEO category | Ten weighted entries and one manual structured data check. The weight for `is-crawlable` is 93/23. Each other scored check has weight 1. |

## Lighthouse CI assertions, 28 December 2026

See [the evidence](SOURCES.md#lighthouse-ci-assertions-28-december-2026) and [CLI cases](editorial/briefs/lhci-budgets.md).
The results below use numeric values for a single URL.

| ID | Evidence | Scope |
| --- | --- | --- |
| CI-1 | CLI 0.18.0 package metadata and local collection | Requires Node.js 22.19.0 or later. The CLI depends on Lighthouse 13.9.0. A navigation report measures lab performance. |
| CI-2 | `assertions.js` and four aggregation cases | The default picks the most favorable value per comparison. Pessimistic picks the least favorable. Median works per metric and averages the two central values for an even count. |
| CI-3 | `representative-runs.js`, representative case | For median-run, LHCI chooses one report by proximity to the middle FCP and interactive values. It uses zero when either value is absent. Its LCP can differ from the median LCP. |
| CI-4 | `assert.js`, `assertions.js`, invalid and corrected examples | Put the aggregation method inside each matrix entry. An unmatched URL can yield no checks and exit zero. A failed error assertion returns 1. A warning alone returns 0. |
| CI-5 | `budgets-converter.js` and size failure | A budget file uses KiB for transfer sizes. Direct size assertions use bytes. Use a budget file separately from a preset, assertions or a matrix. Multiple matching entries can apply. |
| CI-6 | `lighthouserc.js`, presets and local file assertions in 0.18.0 | The first matching configuration wins. Explicit rules override preset rules. Budget file conversion drops the option to show passing assertions. Direct assertions and matrices retain it. |
| CI-7 | `upload.js` and the 0.18.0 configuration reference | Filesystem output skips LHCI GitHub statuses. Server and public uploads support statuses by URL. The reference only promises temporary storage for a few days. |

## Cumulative Layout Shift, 28 December 2026

See [the sources](SOURCES.md#cumulative-layout-shift-28-december-2026) and [the test cases](editorial/briefs/cls.md).
CWV-01 through CWV-03 cover the field thresholds and scoring formula.

| ID | Evidence | Scope |
| --- | --- | --- |
| CLS-1 | Lighthouse 13.9.0 default configuration | The CLS metric carries weight 25 in the default Performance category. The image diagnostic and culprit insight each carry zero direct weight. |
| CLS-2 | Insight source and delayed image report | Tables show up to five shifts per cluster and a total. The affected node can differ from a suggested cause underneath. |
| CLS-3 | Sizing source and five reports | Explicit HTML dimensions or CSS width with an explicit aspect ratio can satisfy the check. It does not verify that the ratio matches the file. |
| CLS-4 | Performance panel and LayoutShift API | Purple diamonds mark shifts. The observer can report affected nodes and recent input. The entries alone do not provide a field percentile. |
| CLS-5 | CLS definition and optimization guidance | Recent discrete input can exclude movement within 500 ms. Scrolling does not grant that exclusion. A page load can miss later shifts. |
| CLS-6 | Local console and CSS checks with Chrome 151 | The paragraph moved from y = 0 to y = 309, retaining its full width and 180 pixel height. Both sizing fixes held its top at 309. The player slot stayed 320 by 180 on iframe insertion. |
| CLS-7 | `InteractiveClsPlayground.vue` | The playground adds simulated event scores. It omits window grouping and the recent input rule. |

## Interaction to Next Paint, 28 December 2026

See [the sources](SOURCES.md#interaction-to-next-paint-28-december-2026) and [local observations](editorial/briefs/inp.md).
CWV-01, CWV-02 and PSI-04 cover field thresholds and missing data.

| ID | Evidence | Scope |
| --- | --- | --- |
| INP-1 | web.dev and PSI | For 1 to 49 qualifying interactions use the slowest. At 50 use the second slowest. The field assessment compares the 75th percentile across visits with data. |
| INP-2 | Navigation and timespans in Lighthouse 13.9.0 | The navigation had 0 ms TBT and no INP metric. The recorded click had an INP breakdown even though the separate metric returned not applicable. |
| INP-3 | TBT source and default weights | For observed navigation, measure blocking between FCP and interactive time. For an observed timespan, use the recorded interval. Default navigation gives TBT 30% of the Performance score. |
| INP-4 | Chrome Performance panel and Event Timing | Input delay, processing duration and presentation delay cover distinct parts of an interaction. Event durations overlap and can share an interaction ID. Chrome rounds durations to 8 ms. |
| INP-5 | Filter demo and InteractiveInpLab.vue | The filter uses an artificial delay. The cart uses preset times. Neither provides field data. |

## Remaining guides and glossary, 29 December 2026

The [collection review](editorial/briefs/collection-review.md) maps each route to its evidence and reader check.
Use each route as the claim identifier within its group.

| ID | Evidence | Scope |
| --- | --- | --- |
| IMG-1 | Lighthouse 13.9.0, `core/audits/image-size-responsive.js` | For eligible images above 64 CSS pixels in either dimension, the test uses 75% of the target density. The report displays the full target. |
| BP-HTTP | Lighthouse 13.9.0, `core/audits/redirects-http.js` | A nonlocal HTTP start and HTTPS finish can pass without establishing the redirect status or hop count. An HTTPS start gives Not applicable. |
| BP-ENC | Lighthouse 13.9.0, `core/audits/dobetterweb/charset.js` | The header, a leading byte order mark or a matching early declaration can satisfy the check. The string slice cannot prove a byte offset. |
