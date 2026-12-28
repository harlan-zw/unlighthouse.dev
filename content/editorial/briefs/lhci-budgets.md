# Lighthouse CI budgets and run selection

Read [sources](../../SOURCES.md), [claims](../../VERIFIED-CLAIMS.md), [voice](../../COPY.md) and [captures](../../SCREENSHOTS.md).
Codex owns this batch for developers debugging a CI result on base `1fe6197f6`.
Keep the publication dates, sidebar labels and routes. Use code and tables. No new components or redirects.

## Decisions on 28 December 2026

Files live under `content/learn-lighthouse/lighthouse-ci/`. URL suffixes extend `/learn-lighthouse/lighthouse-ci`.

| File and suffix | Decision | Reader task and change | Claims |
| --- | --- | --- | --- |
| `4.budgets.md` at `/budgets` | Refresh | Replace the invalid matrix and repeated examples. Choose limits, compare results, keep presets, per-path rules and failure diagnosis. | CI-1 to CI-6 |
| `3.configuration.md` at `/configuration` | Repair | Pick the right aggregation option and place it correctly. | CI-2 to CI-7 |
| `0.index.md` at the overview | Repair | Correct the quick start explanation and version. Keep the wider rewrite on hold. | CI-1 to CI-4, CI-7 |
| `1.github-actions.md` at `/github-actions` | Repair | Explain how to enforce a median score in the repeated run example. | CI-2, CI-3, CI-7 |
| `2.gitlab-ci.md` at `/gitlab-ci` | Repair | Align the repeated run example and explain why the result may differ from a representative run. | CI-2, CI-3 |

Nuxt SEO web data for unlighthouse.dev covers all markets from 27 November to 24 December 2026.
The English budget guide gained impressions and lost clicks. Sparse queries and the 14 December edits complicate interpretation.
Stored inspections from 23 December excluded the configuration and GitLab pages from the index.
These corrections address reproducible errors. Leave the server guide, CI provider setup and broader traffic work alone.

## Replay the examples

Use Node.js 26.13.0 and `@lhci/cli` 0.18.0 with Chrome 151. Collect a local page with a script.
For the worked example, make three copies of that JSON report in a separate `.lighthouseci` directory.
Use filenames `lhr-1.json` through `lhr-3.json` and the same final URL ending in `/shop/item`.
Set numericValue for FCP, interactive and LCP. Set transferSize on the script row of resource-summary.

| Report | FCP in ms | Interactive in ms | LCP in ms | Script bytes |
| --- | --- | --- | --- | --- |
| A | 1000 | 3000 | 1800 | 358400 |
| B | 1500 | 3500 | 3200 | 204800 |
| C | 2000 | 4000 | 2400 | 327680 |

These are simulated inputs. Run `lhci assert --includePassedAssertions` with error limits of 2500 ms and 307200 bytes.
Default passed both. Median failed size. Median-run failed LCP. Pessimistic failed both.
Both CLI 0.16.1 and 0.18.0 produced those results. A separate 180 KiB budget reported a limit of 184320 bytes.
The original guide’s median example threw `Cannot use assertMatrix with other options` on 0.18.0.
Putting the method inside the matching entry checked both values. A pattern for a different path produced no results.

Verify the examples locally and repeat the reader check after publication.
Hosted runners remain outside the local test. Compare search after 28 complete days following recrawl.

## Reader checks on 28 December 2026

Codex ran the overview against two local routes. Each produced three reports and local output.
The budget quick start checked a static page with a JavaScript file. Both direct checks and the matrix returned two passes.
File mode passed with an empty results array even with `--includePassedAssertions`.
The simulated shop page failed the file limit at 204800 bytes and the matrix limit at 327680 bytes.
The configuration example selected 2400 ms for LCP and 2000 ms for FCP.

For each provider, set five Performance scores to 0.70, 0.80, 0.85, 0.89 and 0.95.
The repeated run examples passed on both CLI versions. Changing 0.85 to 0.84 failed both.
This tests the assertion settings locally. It excludes hosted GitHub Actions and GitLab CI jobs.

## Review

The brief and factual reviews separated measured reports from the three simulated inputs.
The independent article review caught an unused app token and a fixed retention claim.
The corrected quick start distinguishes job status from LHCI status checks by URL.
The reviewer accepted the final articles with these SHA-256 prefixes in file order, 0 through 4.

`a219dbfa163d`, `6d57cd020da8`, `0f0be14c3c51`, `890ddd17b243`, `53679a8a989f`.

Codex followed the overview link to the guide in the production build and checked internal links on all five pages.
Both comparison tables fit at 390 and 1440 pixels. The audit ID table scrolls within its container on mobile.
After publication, follow the same link and confirm the method table and the matrix example.
