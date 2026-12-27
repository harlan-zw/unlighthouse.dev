# Links and descriptions in Lighthouse

Read [sources](../../SOURCES.md), [claims](../../VERIFIED-CLAIMS.md), [voice](../../COPY.md) and [captures](../../SCREENSHOTS.md).
Codex owns this refresh for developers investigating an SEO audit on base `eb4125edf`.
Keep the routes under `/learn-lighthouse/seo`, publication dates, navigation labels and useful framework examples.
Use code and tables. Leave the other audits, scoring, product documentation and redirects alone.

## Decisions on 28 December 2026

Files are relative to `content/learn-lighthouse/seo/`.

| File and suffix | Decision | Reader test and change | Claims |
| --- | --- | --- | --- |
| `2.crawlable-anchors.md` at `/crawlable-anchors` | Refresh | Find a missing destination. Replace the role workaround with a real link or a button for an action. Open the link separately. | SEO-1, SEO-4 |
| `6.link-text.md` at `/link-text` | Refresh | Identify the reported text. Separate the accessible name from the phrase check. Keep the examples for repeated cards. | SEO-2, SEO-4 |
| `7.meta-description.md` at `/meta-description` | Refresh | Find a blank first tag. Replace the fixed length rule and snippet promise. Show one declaration per route. | SEO-3 to SEO-5 |
| `0.index.md` at the overview | Repair | Correct the three lookup rows and link each failure to its fix. | SEO-1 to SEO-4, SEO-6 |

Nuxt SEO web data for unlighthouse.dev covers all markets from 27 November to 24 December 2026.
The English pages attracted queries about uncrawlable links, missing descriptions and duplicate descriptions.
Duplicates can mean two tags on one page or repeated summaries across pages.
Visibility and query mix changed during the comparison. The overview and crawlable links guide changed on 14 December.
Google reported no queries for the link text guide. The stored 26 December inspection said crawled but not indexed.
That observation cannot explain why. A factual correction stands on the reader test alone.

## Reproduce the reader tests

Serve local HTML with `lang="en"` in Chrome 151. Use Lighthouse 13.6.0 navigation mode.
Run `--only-audits=crawlable-anchors,link-text,meta-description`. Inspect individual rows when several links share a page.

- Use an anchor with only `onclick="location.href='/delivery'"`. It failed. Adding `role="button"` hid the failure without adding a URL.
- A plain anchor with no attributes and an anchor with `href="#"` drew no finding. Neither led to the delivery page.
- Link to different local paths. The report listed “Read more” and “Click here”. Only “Click here” had an aria-label.
  It omitted “Read more.” and “View details”. The period changed the match without improving the text.
- Replace those links with “Delivery options” and “Return policy” linking to their own URLs. Check navigation separately.
- Test a blank description followed by a filled one. It failed. Reversing the tags passed.
  One filled tag passed. Missing, whitespace-only and Open Graph only descriptions failed.

Use the rendered output to verify changes. Avoid treating a passing report as evidence of an actual Google snippet.
The site maintainer can compare 28 complete days after a new crawl. Exclude any edited peers.

## Review record

Codex coordinated this batch on `docs/refresh-seo-audits`.
The brief review separated duplicate tags from repeated copy across URLs.
The factual reviewer distinguished the two link fixtures and flagged streamed metadata in Next.js.
The first writing pass removed click predictions and the suggestion to hide failures with a role.
The second led with the failing HTML, then showed how to inspect it and verify the correction.

The local reader outcome improved for each guide.
In Chrome 159, the Console examples exposed the missing URL, the different label and the blank first description.
Tab and Enter followed the repaired delivery link. Enter opened and closed the dialog.
Lighthouse used Chrome 151. Its reports also showed that a description over 200 characters can pass.
The framework examples illustrate placement. The review did not run separate framework applications or inspect live search snippets.
Search impact remains inconclusive.

An independent reviewer approved the rendered copy and the source revisions for the four pages.
The SHA256 prefixes for the overview, crawlable anchors, link text and description are
`f5b6383fe08f`, `8fbf05bea3f8`, `2a1521ebb90b` and `95f3fc66a368`, respectively.
