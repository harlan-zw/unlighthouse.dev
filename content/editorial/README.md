# Content refresh ledger

The [December collection review](briefs/collection-review.md) covers the 66 entries that still needed sources.
The September inventory below includes a retired glossary route.

September history. Foundations reviewed. Owner: request_content_lead. Root and sources_reviewer accepted the seven files on 15 September 2026.
Original site Git revision: `8a8b40c004f22e27e12c5ec632bd54c58fae568b`. Checked 15 September 2026.

## Scope and authority in September 2026

Inventory: 90 local learning articles and 8 public glossary entries. Preserve existing URLs and publication dates.
September authorization covered foundations, the accepted PSI pilot, and batch 01: Core Web Vitals and the LCP overview. The checkpoint covered two articles.
Imported package documentation, unrelated tools, and site-wide product redesign are outside this rewrite.
Factual Vue components used by an article are part of that article's review, including their tooltips and hidden labels.

## Imported source boundary in September 2026

`content.config.ts` selects these sources in order. No selector change is proposed.

| Source | Observed Git revision | Non-glossary Markdown files | Meaning |
| --- | --- | --- | --- |
| `~/pkg/unlighthouse-alt/docs` | `71afaa9afa0e3210e5b2bda890224aa924e0da54` | 29 | Selected in this environment |
| `~/pkg/unlighthouse/docs` | `b90c3b407e930f5a0eeb66e290845fb50dfb85ca` | 34 | Second local candidate |
| [GitHub](https://github.com) `harlan-zw/unlighthouse` main | `9c69fb998e6a5253251793a2da6456e0a46d8ce9` | Not counted | Remote HEAD observed with git ls-remote; fallback is not pinned by current config |

Record the resolved source again for each build. This is not proof of the production deployment's imported revision.
Do not mutate either package checkout or rewrite imported docs here. Verify product examples against a deliberately selected released package.

## Publication boundary in September 2026

The `learnLighthouse` collection reads only `content/learn-lighthouse/**/*.md`.
The `glossary` collection reads only `content/glossary/**/*.md`.
The `root` collection imports package docs outside this repository's `content/`.
The four top-level policy files and `content/editorial/` sit outside all three roots.
Navigation and `/api/search.json` query those named collections; the sitemap content integration uses the collections too.
Generated index, search, and navigation artifacts contain 90 learning pages, 8 glossary entries, and 29 imported pages, with no editorial records.
All 98 local paths below match generated collection paths. HTTP routes and sitemap remain unverified: local Nitro startup fails inside bundled Sharp before rendering.

## Search evidence

Read `.claude/plans/seo-q1-execution.md` and `seo-strategy-2026.md` as historical leads only.
Published NuxtSEO CLI 0.2.0 `whoami --json` failed `contract_violation account.token` on 15 September 2026.
Request ID: `5d44efe4-9208-4bc5-8297-580062abe5b9`. No Site or locale resolved. No paid research ran.
No current measured demand is claimed. Continue primary-source work without platform repair.

## Pilot and review

Pilot: [PSI versus Lighthouse brief](briefs/pagespeed-insights-vs-lighthouse.md). State: article reviewed. Brief reviewed by sources_reviewer and root on 15 September 2026; factual draft submitted by product_writer.
The root coordinator owns all live browser captures. Root assigns the writer and independent article reviewer separately.
Three real report captures and local execution evidence now exist in the pilot brief. Independent factual review passed; both writing passes completed. Independent final prose review passed at the brief’s recorded file digest. Root accepted the production Worker rendering, links and final media on 15 September 2026. Production publication is unverified.

## Inventory

Routes below match generated collection paths on 15 September 2026. HTTP route checks remain outstanding.
The state `sources needed` is inventory, not authorization to mass rewrite. Unassigned rows have no brief or accepted claims yet.

| File | Generated route | Reader topic | State |
| --- | --- | --- | --- |
| content/learn-lighthouse/1.core-web-vitals.md | /learn-lighthouse/core-web-vitals | Core web vitals guide | article reviewed |
| content/learn-lighthouse/2.bulk-lighthouse-testing.md | /learn-lighthouse/bulk-lighthouse-testing | Bulk Lighthouse testing & scanner.maxRoutes config | refreshed (2026-12-29) |
| content/learn-lighthouse/3.pagespeed-insights-vs-lighthouse.md | /learn-lighthouse/pagespeed-insights-vs-lighthouse | PageSpeed Insights vs Lighthouse: Key Differences & Why Scores Differ | refreshed (2026-12-14) |
| content/learn-lighthouse/4.lighthouse-cli.md | /learn-lighthouse/lighthouse-cli | Lighthouse CLI: Install, Flags, and JSON/HTML Output | refreshed (2026-12-14) |
| content/learn-lighthouse/accessibility/0.index.md | /learn-lighthouse/accessibility | Lighthouse Accessibility Audit: Scoring and 16 Common Fixes | lookup table repaired (2026-12-29) |
| content/learn-lighthouse/accessibility/1.aria-hidden-focus.md | /learn-lighthouse/accessibility/aria-hidden-focus | Fix Focusable Elements Inside aria-hidden | refreshed (2026-12-29) |
| content/learn-lighthouse/accessibility/10.html-has-lang.md | /learn-lighthouse/accessibility/html-has-lang | Fix Missing HTML Lang Attribute for Better Accessibility | refreshed (2026-12-29) |
| content/learn-lighthouse/accessibility/11.image-alt.md | /learn-lighthouse/accessibility/image-alt | Fix Missing Image Alt Text for Better Accessibility | refreshed (2026-12-29) |
| content/learn-lighthouse/accessibility/12.label.md | /learn-lighthouse/accessibility/label | Fix Form Labels for Better Accessibility | refreshed (2026-12-29) |
| content/learn-lighthouse/accessibility/13.link-name.md | /learn-lighthouse/accessibility/link-name | Fix links without discernible names for better accessibility | link repaired (2026-12-14) |
| content/learn-lighthouse/accessibility/14.meta-viewport.md | /learn-lighthouse/accessibility/meta-viewport | Fix disabled zoom in the Lighthouse meta-viewport audit | refreshed (2026-12-28) |
| content/learn-lighthouse/accessibility/15.tabindex.md | /learn-lighthouse/accessibility/tabindex | Fix tabindex values greater than zero for better accessibility | refreshed (2026-12-29) |
| content/learn-lighthouse/accessibility/16.target-size.md | /learn-lighthouse/accessibility/target-size | Fix touch target size and spacing in Lighthouse | refreshed (2026-12-28) |
| content/learn-lighthouse/accessibility/2.aria-required-attr.md | /learn-lighthouse/accessibility/aria-required-attr | Fix Missing Required ARIA Attributes | refreshed (2026-12-29) |
| content/learn-lighthouse/accessibility/3.aria-valid-attr.md | /learn-lighthouse/accessibility/aria-valid-attr | Fix Invalid or Misspelled ARIA Attributes | refreshed (2026-12-29) |
| content/learn-lighthouse/accessibility/4.button-name.md | /learn-lighthouse/accessibility/button-name | Fix Buttons Without Accessible Names | refreshed (2026-12-29) |
| content/learn-lighthouse/accessibility/5.bypass.md | /learn-lighthouse/accessibility/bypass | Fix missing bypass blocks for keyboard navigation | refreshed (2026-12-29) |
| content/learn-lighthouse/accessibility/6.color-contrast.md | /learn-lighthouse/accessibility/color-contrast | Fix low text contrast in Lighthouse | refreshed (2026-12-28) |
| content/learn-lighthouse/accessibility/7.document-title.md | /learn-lighthouse/accessibility/document-title | Fix Missing Document Title | refreshed (2026-12-29) |
| content/learn-lighthouse/accessibility/8.frame-title.md | /learn-lighthouse/accessibility/frame-title | Fix Frame Title for Better Accessibility | refreshed (2026-12-29) |
| content/learn-lighthouse/accessibility/9.heading-order.md | /learn-lighthouse/accessibility/heading-order | Fix heading order for better accessibility | refreshed (2026-12-29) |
| content/learn-lighthouse/best-practices/0.index.md | /learn-lighthouse/best-practices | Lighthouse Best Practices Guide | lookup table repaired (2026-12-29) |
| content/learn-lighthouse/best-practices/1.bf-cache.md | /learn-lighthouse/best-practices/bf-cache | Fix back/forward cache restoration in Lighthouse | refreshed (2026-12-28) |
| content/learn-lighthouse/best-practices/10.is-on-https.md | /learn-lighthouse/best-practices/is-on-https | Find insecure requests in the Lighthouse HTTPS audit | refreshed (2026-12-29) |
| content/learn-lighthouse/best-practices/11.notification-on-start.md | /learn-lighthouse/best-practices/notification-on-start | Request notification permission after a click | refreshed (2026-12-29) |
| content/learn-lighthouse/best-practices/12.paste-preventing-inputs.md | /learn-lighthouse/best-practices/paste-preventing-inputs | Fix blocked paste in form fields with Lighthouse | refreshed (2026-12-28) |
| content/learn-lighthouse/best-practices/13.redirects-http.md | /learn-lighthouse/best-practices/redirects-http | Check the HTTP to HTTPS redirect in Lighthouse | refreshed (2026-12-29) |
| content/learn-lighthouse/best-practices/2.charset.md | /learn-lighthouse/best-practices/charset | Fix the Lighthouse charset warning | refreshed (2026-12-29) |
| content/learn-lighthouse/best-practices/3.deprecations.md | /learn-lighthouse/best-practices/deprecations | Fix deprecated browser APIs | refreshed (2026-12-29) |
| content/learn-lighthouse/best-practices/4.doctype.md | /learn-lighthouse/best-practices/doctype | Fix a missing HTML doctype and check for quirks mode | refreshed (2026-12-28) |
| content/learn-lighthouse/best-practices/5.errors-in-console.md | /learn-lighthouse/best-practices/errors-in-console | Trace errors in the Lighthouse browser console audit | refreshed (2026-12-29) |
| content/learn-lighthouse/best-practices/6.geolocation-on-start.md | /learn-lighthouse/best-practices/geolocation-on-start | Request location only when a visitor asks | refreshed (2026-12-29) |
| content/learn-lighthouse/best-practices/7.image-aspect-ratio.md | /learn-lighthouse/best-practices/image-aspect-ratio | Fix an incorrect image aspect ratio in Lighthouse | refreshed (2026-12-29) |
| content/learn-lighthouse/best-practices/8.image-size-responsive.md | /learn-lighthouse/best-practices/image-size-responsive | Fix low resolution images in Lighthouse | refreshed (2026-12-29) |
| content/learn-lighthouse/best-practices/9.inspector-issues.md | /learn-lighthouse/best-practices/inspector-issues | Match Lighthouse inspector issues to Chrome DevTools | refreshed (2026-12-29) |
| content/learn-lighthouse/cls/0.index.md | /learn-lighthouse/cls | Cumulative Layout Shift (CLS): Good scores and how to fix shifts | refreshed (2026-12-28) |
| content/learn-lighthouse/cls/1.unsized-images.md | /learn-lighthouse/cls/unsized-images | Fix images without explicit width and height in Lighthouse | refreshed (2026-12-28) |
| content/learn-lighthouse/cls/2.layout-shifts.md | /learn-lighthouse/cls/layout-shifts | How to find and fix layout shifts in Lighthouse and Chrome DevTools | refreshed (2026-12-28) |
| content/learn-lighthouse/cls/3.web-fonts-causing-foit.md | /learn-lighthouse/cls/web-fonts-causing-foit | Fix Web Fonts Causing Layout Shifts (FOIT/FOUT) | refreshed (2026-12-29) |
| content/learn-lighthouse/cls/4.dynamic-content-injection.md | /learn-lighthouse/cls/dynamic-content-injection | Fix Dynamic Content Injection for Better CLS | refreshed (2026-12-29) |
| content/learn-lighthouse/cls/5.ads-embeds-iframes.md | /learn-lighthouse/cls/ads-embeds-iframes | Fix Ads, Embeds & iframes for Better CLS | refreshed (2026-12-29) |
| content/learn-lighthouse/cls/6.animations-transitions.md | /learn-lighthouse/cls/animations-transitions | Fix Animations & Transitions for Better CLS | refreshed (2026-12-29) |
| content/learn-lighthouse/inp/0.index.md | /learn-lighthouse/inp | Interaction to Next Paint (INP): How to measure and improve it | refreshed (2026-12-28) |
| content/learn-lighthouse/inp/1.long-running-javascript.md | /learn-lighthouse/inp/long-running-javascript | Fix Long-Running JavaScript for Better INP | refreshed (2026-12-29) |
| content/learn-lighthouse/inp/2.total-blocking-time.md | /learn-lighthouse/inp/total-blocking-time | How to reduce Total Blocking Time (TBT) in Lighthouse | refreshed (2026-12-28) |
| content/learn-lighthouse/inp/3.heavy-dom-operations.md | /learn-lighthouse/inp/heavy-dom-operations | Fix Heavy Main Thread Work for Better INP | refreshed (2026-12-29) |
| content/learn-lighthouse/inp/4.dom-size.md | /learn-lighthouse/inp/dom-size | Fix Excessive DOM Size for Better INP | refreshed (2026-12-29) |
| content/learn-lighthouse/inp/5.third-party-scripts.md | /learn-lighthouse/inp/third-party-scripts | Fix Third-Party Script Impact on INP | refreshed (2026-12-29) |
| content/learn-lighthouse/inp/6.event-handler-delays.md | /learn-lighthouse/inp/event-handler-delays | How to find and fix slow event handlers | refreshed (2026-12-28) |
| content/learn-lighthouse/inp/7.hydration-issues.md | /learn-lighthouse/inp/hydration-issues | Fix Hydration Issues for Better INP | refreshed (2026-12-29) |
| content/learn-lighthouse/lcp/0.index.md | /learn-lighthouse/lcp | Largest Contentful Paint (LCP): good score and how to fix it | article reviewed; child links expanded (2026-12-14) |
| content/learn-lighthouse/lcp/1.slow-server-response.md | /learn-lighthouse/lcp/slow-server-response | Fix Slow Server Response (TTFB) for Better LCP | refreshed (2026-12-29) |
| content/learn-lighthouse/lcp/10.total-byte-weight.md | /learn-lighthouse/lcp/total-byte-weight | Fix Enormous Network Payloads for Better LCP | refreshed (2026-12-29) |
| content/learn-lighthouse/lcp/11.unminified-javascript.md | /learn-lighthouse/lcp/unminified-javascript | Fix Unminified JavaScript for Better LCP | refreshed (2026-12-29) |
| content/learn-lighthouse/lcp/12.unused-javascript.md | /learn-lighthouse/lcp/unused-javascript | Fix Unused JavaScript for Better LCP | refreshed (2026-12-29) |
| content/learn-lighthouse/lcp/13.best-practices-2026.md | /learn-lighthouse/lcp/best-practices-2026 | LCP Optimization Best Practices 2026: The Complete Guide | refreshed (2026-12-29) |
| content/learn-lighthouse/lcp/2.render-blocking-resources.md | /learn-lighthouse/lcp/render-blocking-resources | Eliminate Render-Blocking Resources: Lighthouse Audit Fix | refreshed (2026-12-29) |
| content/learn-lighthouse/lcp/3.prioritize-lcp-image.md | /learn-lighthouse/lcp/prioritize-lcp-image | Preload & Prioritize Your LCP Image | refreshed (2026-12-29) |
| content/learn-lighthouse/lcp/4.resource-load-delay.md | /learn-lighthouse/lcp/resource-load-delay | Fix Resource Load Delay for Better LCP | refreshed (2026-12-29) |
| content/learn-lighthouse/lcp/5.client-side-rendering.md | /learn-lighthouse/lcp/client-side-rendering | Fix Client-Side Rendering for Better LCP | internal links updated (2026-12-14) |
| content/learn-lighthouse/lcp/6.lcp-lazy-loaded.md | /learn-lighthouse/lcp/lcp-lazy-loaded | Don't Lazy-Load Your LCP Image: How to Fix lcp-lazy-loaded | refreshed (2026-12-14) |
| content/learn-lighthouse/lcp/7.large-images.md | /learn-lighthouse/lcp/large-images | Fix Large Images for Better LCP | refreshed (2026-12-29) |
| content/learn-lighthouse/lcp/8.lazy-loading-above-fold.md | /learn-lighthouse/lcp/lazy-loading-above-fold | Fix Lazy-Loading Above the Fold for Better LCP | refreshed (2026-12-29) |
| content/learn-lighthouse/lcp/9.redirects.md | /learn-lighthouse/lcp/redirects | Fix Page Redirects for Better LCP | refreshed (2026-12-29) |
| content/learn-lighthouse/ai-agent-lighthouse-mcp.md | /learn-lighthouse/ai-agent-lighthouse-mcp | Site-Wide Lighthouse Audits with MCP and AI Agents | added (2026-12-14) |
| content/learn-lighthouse/gtmetrix-alternatives.md | /learn-lighthouse/gtmetrix-alternatives | GTmetrix Alternatives: Open-Source, Bulk, and Waterfall Tools | added (2026-12-14) |
| content/learn-lighthouse/lhci-vs-unlighthouse.md | /learn-lighthouse/lhci-vs-unlighthouse | LHCI vs Unlighthouse: Which Lighthouse CI Tool Should You Use? | indexed in nav (2026-12-14) |
| content/learn-lighthouse/lighthouse-ci/0.index.md | /learn-lighthouse/lighthouse-ci | Lighthouse CI (@lhci/cli): Setup, Config, and GitHub Actions | assertion guidance repaired (2026-12-28) |
| content/learn-lighthouse/lighthouse-ci/1.github-actions.md | /learn-lighthouse/lighthouse-ci/github-actions | Lighthouse CI GitHub Actions: Setup Guide & Documentation | assertion guidance repaired (2026-12-28) |
| content/learn-lighthouse/lighthouse-ci/2.gitlab-ci.md | /learn-lighthouse/lighthouse-ci/gitlab-ci | Lighthouse CI with GitLab CI/CD: Setup Guide | assertion guidance repaired (2026-12-28) |
| content/learn-lighthouse/lighthouse-ci/3.configuration.md | /learn-lighthouse/lighthouse-ci/configuration | Lighthouse CI Configuration Reference | preset example clarified (2026-12-29) |
| content/learn-lighthouse/lighthouse-ci/4.budgets.md | /learn-lighthouse/lighthouse-ci/budgets | Performance Budgets with Lighthouse CI: Assertions & budget.json | refreshed (2026-12-28) |
| content/learn-lighthouse/lighthouse-ci/5.server.md | /learn-lighthouse/lighthouse-ci/server | LHCI Server: Self-Host Lighthouse CI Dashboard | refreshed (2026-12-29) |
| content/learn-lighthouse/lighthouse-ci/6.troubleshooting.md | /learn-lighthouse/lighthouse-ci/troubleshooting | Lighthouse CI Troubleshooting Guide | refreshed (2026-12-29) |
| content/learn-lighthouse/pagespeed-insights-alternatives.md | /learn-lighthouse/pagespeed-insights-alternatives | PageSpeed Insights Alternatives: Bulk, Site-Wide, and CI Tools | added (2026-12-14) |
| content/learn-lighthouse/pagespeed-insights-api/0.index.md | /learn-lighthouse/pagespeed-insights-api | PageSpeed Insights API Guide: Setup, Node.js Fetch & Rate Limits | refreshed (2026-12-29) |
| content/learn-lighthouse/pagespeed-insights-api/1.get-api-key.md | /learn-lighthouse/pagespeed-insights-api/get-api-key | Get a PageSpeed Insights API Key | refreshed (2026-12-29) |
| content/learn-lighthouse/pagespeed-insights-api/2.node-example.md | /learn-lighthouse/pagespeed-insights-api/node-example | PageSpeed Insights API Node.js Example (googleapis.com/pagespeedonline) | refreshed (2026-12-29) |
| content/learn-lighthouse/pagespeed-insights-api/3.python-example.md | /learn-lighthouse/pagespeed-insights-api/python-example | PageSpeed Insights API Python Example (googleapis.com/pagespeedonline) | refreshed (2026-12-29) |
| content/learn-lighthouse/pagespeed-insights-api/4.bulk-testing.md | /learn-lighthouse/pagespeed-insights-api/bulk-testing | Bulk Testing with PageSpeed Insights API | refreshed (2026-12-29) |
| content/learn-lighthouse/pagespeed-insights-api/5.rate-limits.md | /learn-lighthouse/pagespeed-insights-api/rate-limits | PageSpeed Insights API Rate Limits | refreshed (2026-12-29) |
| content/learn-lighthouse/playwright/0.index.md | /learn-lighthouse/playwright | Lighthouse with Playwright: Performance Testing Guide | refreshed (2026-12-29) |
| content/learn-lighthouse/playwright/1.authentication.md | /learn-lighthouse/playwright/authentication | Lighthouse on Authenticated Pages with Playwright | refreshed (2026-12-29) |
| content/learn-lighthouse/playwright/2.ci-cd.md | /learn-lighthouse/playwright/ci-cd | Playwright Lighthouse in GitHub Actions | refreshed (2026-12-29) |
| content/learn-lighthouse/playwright/3.troubleshooting.md | /learn-lighthouse/playwright/troubleshooting | Troubleshooting Playwright Lighthouse Integration | refreshed (2026-12-29) |
| content/learn-lighthouse/seo/0.index.md | /learn-lighthouse/seo | Lighthouse SEO Audits: Scored Checks and How to Fix Them | lookup table repaired (2026-12-29) |
| content/learn-lighthouse/seo/1.canonical.md | /learn-lighthouse/seo/canonical | Fix Invalid Canonical URL for Better SEO | refreshed (2026-12-29) |
| content/learn-lighthouse/seo/2.crawlable-anchors.md | /learn-lighthouse/seo/crawlable-anchors | Fix “Links are not crawlable” in Lighthouse | refreshed (2026-12-28) |
| content/learn-lighthouse/seo/3.hreflang.md | /learn-lighthouse/seo/hreflang | Fix Invalid hreflang Tags for Better International SEO | refreshed (2026-12-29) |
| content/learn-lighthouse/seo/4.http-status-code.md | /learn-lighthouse/seo/http-status-code | Fix Unsuccessful HTTP Status Code for Better SEO | refreshed (2026-12-29) |
| content/learn-lighthouse/seo/5.is-crawlable.md | /learn-lighthouse/seo/is-crawlable | Fix Page Blocked from Indexing for Better SEO | refreshed (2026-12-29) |
| content/learn-lighthouse/seo/6.link-text.md | /learn-lighthouse/seo/link-text | Fix “Links do not have descriptive text” in Lighthouse | refreshed (2026-12-28) |
| content/learn-lighthouse/seo/7.meta-description.md | /learn-lighthouse/seo/meta-description | Fix a missing meta description in Lighthouse | refreshed (2026-12-28) |
| content/learn-lighthouse/seo/8.robots-txt.md | /learn-lighthouse/seo/robots-txt | Fix Invalid robots.txt for Better SEO | refreshed (2026-12-29) |
| content/learn-lighthouse/cls/0.index.md | /glossary/cls | What is cumulative layout shift (CLS)? | merged into /learn-lighthouse/cls (2026-12-22) |
| content/glossary/fcp.md | /glossary/fcp | What is first contentful paint (FCP)? | refreshed (2026-12-29) |
| content/glossary/inp.md | /glossary/inp | What is interaction to next paint (INP)? | refreshed (2026-12-29) |
| content/glossary/lcp.md | /glossary/lcp | What is largest contentful paint (LCP)? | refreshed (2026-12-29) |
| content/glossary/speed-index.md | /glossary/speed-index | Lighthouse Speed Index: What It Means, Good Scores & How to Fix | refreshed (2026-12-29) |
| content/glossary/tbt.md | /glossary/tbt | What is total blocking time (TBT)? | refreshed (2026-12-29) |
| content/glossary/ttfb.md | /glossary/ttfb | What is time to first byte (TTFB)? | keep (2026-12-29) |
| content/glossary/tti.md | /glossary/tti | What is time to interactive (TTI)? | refreshed (2026-12-29) |

## Pilot writer handoff, 15 September 2026

Writer branch: `docs/psi-lighthouse-visual-pilot`, based on Git revision `660319a43570ff21ae57452b716971f3c77246c7`.
Foundation [PR #110](https://github.com/harlan-zw/unlighthouse.dev/pull/110); article [PR #111](https://github.com/harlan-zw/unlighthouse.dev/pull/111).
See the [pilot brief](briefs/pagespeed-insights-vs-lighthouse.md#current-factual-handoff-15-september-2026) for the factual file digest, real reports, replay command and image evidence.
Factual review passed before both humanize passes. Root owns final browser checks. Root accepted the final pilot. Live publication remains unverified.

Final pilot article SHA256 file digest: `1bd179cd1307e74816cfd3ef9060726911a613132aae5467075c18296497a1ce`.
Full lint, typecheck, 203 existing tests and authenticated production build passed. All three image keyboard links and three internal client links passed root review.
Local Worker unknown paths return self-redirect 301, so local private 404 checks are not claimed. Generated collections, search and sitemap exclude editorial records.
Root final media and bounded evidence are recorded in the pilot brief. Article [PR #111](https://github.com/harlan-zw/unlighthouse.dev/pull/111) is stacked on foundation #110. Remaining work: remote CI and authorized publication.

Reviewed pilot delivery Git revision: `e22b5b8`, carrying the final article file digest recorded above. Later record-only commits do not change that article.

## Batch 01 factual handoff, 15 September 2026

Branch `docs/content-batch-01`, based on accepted pilot Git revision `f1c66d74d1a2feeb6bffd516cf4929e1f8702878`. Root and sources_reviewer accepted both briefs. Writer completed both factual drafts and inspected the accepted LCP capture.

See [Core Web Vitals brief](briefs/core-web-vitals.md) and [LCP brief](briefs/lcp.md). Independent factual review, both writing passes, final review and root browser acceptance remain pending. One of 98 local articles is reviewed; these two drafts are not yet counted as reviewed. No publication or deployment claim is made.

Batch 01 update, 15 September 2026: independent factual review accepted both articles after the external LCP fragment correction. Both humanize passes and writer meaning recheck completed. Final independent review and browser acceptance remain pending; reviewed count remains one of 98.

## Current batch 01 acceptance, 15 September 2026

Root accepted both final articles after independent factual review, both humanize passes, independent final meaning review and actual production Worker checks. Three of 98 local articles are reviewed; 95 remain. Earlier batch pending states are dated history.

Final article SHA256 file digests: CWV `c541735e924c3d73bd093c081055c5ecca6458aba885b21c70fe8910e8add938`; LCP `5a526aafc178933316eed0b5658302f6c2795f229855ec7bbc3c455d4a45eb6f`. Full lint, typecheck, 203 tests and final authenticated production build passed. Root verified both themes and desktop/mobile rendering, caption keyboard navigation, internal links, metadata and legacy LCP anchor.

Public filenames, generated search, sitemap and both article HTML outputs exclude the new briefs and claim records. Local unknown-route 301 behavior remains a limitation, not a successful private 404 check. No publication or deployment has been verified. Batch [PR #117](https://github.com/harlan-zw/unlighthouse.dev/pull/117) targets pilot #111 in [stack #112](https://github.com/harlan-zw/unlighthouse.dev/pull/112), after foundation #110. Reviewed implementation Git revision: `d809189caf408c858c3d5084ca4af26c08ecb5e7`. Remote CI remains pending at this handoff; no further articles are authorized in this batch.

## Learn refresh and comparison guides, 14 December 2026

Branch `docs/learn-lighthouse-refresh-and-comparisons`.

- Refreshed high-opportunity guides against `GLOSSARY.md`, `content/COPY.md`, and current Lighthouse 13 / `unlighthouse@beta` sources: `lcp/6.lcp-lazy-loaded.md`, `lighthouse-ci/0.index.md`, `4.lighthouse-cli.md`, `3.pagespeed-insights-vs-lighthouse.md` (preserving all September 2026 captures and claims), `seo/0.index.md`, `accessibility/0.index.md`, and `pagespeed-insights-api/0.index.md`.
- Repaired links and child hub coverage in `accessibility/13.link-name.md`, `lcp/5.client-side-rendering.md`, and `lcp/0.index.md` (linking all 13 LCP child guides).
- Published three comparison and workflow guides: `gtmetrix-alternatives.md`, `pagespeed-insights-alternatives.md`, and `ai-agent-lighthouse-mcp.md` (verified against `harlan-zw/unlighthouse` `origin/v1` `1.0.0-beta.6` MCP docs and `packages/mcp`).
- Added the **Comparisons & Workflows** section across `app/layouts/learn.vue`, `app/components/LearnMenu.vue`, and `app/pages/learn-lighthouse/index.vue` so `lhci-vs-unlighthouse` and the three new guides are linked in navigation and the hub index.

## Site-wide Brundlefly correctness pass, 14 December 2026

Branch `docs/correctness-pass`.

- Audited and repaired 99 files across `content/glossary/` (7 updated) and `content/learn-lighthouse/` (92 updated across root guides, `accessibility/`, `best-practices/`, `cls/`, `inp/`, `lcp/`, `lighthouse-ci/`, `pagespeed-insights-api/`, `playwright/`, and `seo/`) against `GLOSSARY.md`, `content/COPY.md`, `content/VERIFIED-CLAIMS.md`, installed `lighthouse@13.6.0` / `axe-core@4.14.0`, and `harlan-zw/unlighthouse` `0.x` and `v1` source.
- Removed fabricated or unsupported claims (including "Engagement Reliability (ER)", unverified ranking weights, retired Unlighthouse Cloud references, removed Cloudflare Auto Minify and [Next.js](https://nextjs.org) `swcMinify`, and retired `web-vitals` / Lighthouse <13 audit patterns).
- Repaired broken code, CLI, and config examples (including PSI API 100x field CLS scaling, Playwright `launchPersistentContext` auth sharing, `lighthouserc.cjs` exports and LHCI options, `web-vitals/attribution` imports, and broken `curl`/`grep`/`jq`/Nginx/Apache snippets).

## Accessibility refresh, 28 December 2026

[Color, zoom, and touch targets](briefs/accessibility-visual-checks.md) records the reader tests and review for the three guides and their overview.
The refresh uses the existing URLs and publication dates.
The Learn Lighthouse and glossary collections contain 94 and 7 local articles respectively.
The local build also imports package documentation from `0.x` (`d8f0ce1`) and `main` (`d918074`).
These revisions describe this checkout only. The four editorial references and briefs sit outside all four collection roots.

Hold a further rewrite of [Lighthouse CI](../learn-lighthouse/lighthouse-ci/0.index.md).
Searches include both single audits and CI setup. The guide already directs those readers to different instructions.
The site maintainer can reassess after 28 complete days following a crawl of the 14 December revision.

## Browser audits, 28 December 2026

[Back/forward cache, HTML doctype and paste](briefs/browser-audits.md) records the reader tests and review on `docs/refresh-browser-audits`.
The three guides and their overview keep their URLs, sidebar labels and publication dates.
The local build imported the same package documentation revisions as the accessibility refresh.

## SEO links and descriptions, 28 December 2026

[Links and descriptions](briefs/seo-links-and-descriptions.md) records the reader tests on `docs/refresh-seo-audits`.
The three guides and the overview keep their URLs, sidebar labels and original publication dates.
The local build imported the same documentation revisions as the browser audit refresh.

## Lighthouse CI budgets, 28 December 2026

[Lighthouse CI budgets](briefs/lhci-budgets.md) records the examples and review on `docs/refresh-lhci-budgets`.
The budget guide covers all four ways to select results. Four related pages needed corrections to their assertions.
Keep the wider overview rewrite on hold until the next search review.

## Cumulative Layout Shift, 28 December 2026

[Diagnosing layout shifts](briefs/cls.md) records five lab examples and review on `docs/refresh-cls`.
The overview links the calculation to the image diagnostic and the shift investigation.
The guides keep the same routes, sidebar labels and publication dates.

## Interaction to Next Paint, 28 December 2026

[Diagnosing a slow interaction](briefs/inp.md) records the filter example and review on `docs/refresh-inp`.
The overview, Total Blocking Time and event handler guides keep their routes, publication dates and sidebar labels.

## Collection review, 29 December 2026

The [route decisions and reader checks](briefs/collection-review.md) cover 59 learning pages and seven glossary entries.
The TTFB definition already distinguishes the field guideline from server timing. Keep its review date.
Five related pages needed corresponding corrections to overview tables, API usage or preset behavior.
The full Lighthouse CI overview remains on hold for a separate search comparison.
