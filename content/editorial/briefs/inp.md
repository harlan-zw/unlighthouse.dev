# Diagnose a slow interaction

Read [sources](../../SOURCES.md), [claims](../../VERIFIED-CLAIMS.md), [voice](../../COPY.md) and [captures](../../SCREENSHOTS.md).
Codex owns this batch on `docs/refresh-inp` from `a72fa397a`.
Readers have a slow control or a field report. Keep the response time lab, publication dates, sidebar labels and URLs.
Leave the tools, glossary and remaining guides alone. No new routes or redirects.

## Decisions on 28 December 2026

Files live under `content/learn-lighthouse/inp/`. Paths extend `/learn-lighthouse/inp`.

| File and suffix | Decision and outcome | Claims |
| --- | --- | --- |
| `0.index.md` at the overview | Refresh. Replace historical rates and fix estimates with a recorded click. Explain missing INP and the two levels of aggregation. | CWV-01, CWV-02, PSI-04, INP-1 through INP-5 |
| `2.total-blocking-time.md` at `/total-blocking-time` | Refresh. Calculate blocking time, identify the measurement interval and pick a task to change. | INP-2, INP-3 |
| `6.event-handler-delays.md` at `/event-handler-delays` | Refresh. Replace paint guarantees and arbitrary time budgets with a Console check and fixes by phase. | INP-2, INP-4, INP-5 |

Nuxt SEO data covers Google web search across all markets for English pages on unlighthouse.dev.
From 27 November through 24 December 2026 the overview had four clicks and 1590 impressions.
The query “inp lighthouse” had 49 impressions. The 14 December edit complicates traffic comparisons.
TBT had three impressions. Event handler delays had no page row and a 23 December inspection reported discovery without indexing.
Neither child had visible queries. The measured discrepancies justify editing them.

## Reproduce the click

Use the local test page below. Its deliberate 260 ms wait demonstrates a busy handler. Keep it out of production.

```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Filter test</title>
<button type="button">Apply filter</button>
<p role="status">All trails</p>
<script>
  const button = document.querySelector('button')
  const result = document.querySelector('[role="status"]')
  function simulateWork() {
    const end = performance.now() + 260
    while (performance.now() < end) {
      // Simulate a busy main thread on this test page.
    }
  }
  button.addEventListener('click', () => {
    simulateWork()
    result.textContent = '3 trails'
  })
</script>
</html>
```

Use [Node.js](https://nodejs.org) 26.13.0, Chrome for Testing 151.0.7922.34 and Lighthouse 13.9.0.
Serve the file locally. Start a Lighthouse user flow with Puppeteer and throttlingMethod set to provided.
Include total-blocking-time, interaction-to-next-paint and inp-breakdown-insight.
Navigate, then record a timespan around one click on Apply filter. Wait for 3 trails and two animation frames.
Record a second timespan without input. Inspect each step's audit results.

| Observation | Result |
| --- | --- |
| Navigation | 0 ms TBT. No INP metric. |
| Click timespan | 217.422 ms TBT. Input delay 4.259 ms, processing 263.76 ms, presentation delay 4.244 ms. |
| Idle timespan | No applicable INP metric or breakdown. |

The click timespan had a breakdown but no numeric INP metric. These are individual lab observations.
A separate Chrome Console run recorded pointerdown, pointerup and click with the same ID.
Their durations were 288, 280 and 280 ms. The click spent 261.5 ms processing.
Keep these two runs separate. No claim covers real users or production timing.
After publication, follow the overview links. Reassess search after 28 complete days from recrawl.

## Reader checks and review

Codex used Puppeteer Core 26.3.0. In Chrome, the local file showed All trails until the click changed it to 3 trails.
Removing the simulated wait retained the same result. The Console snippet also stopped logging when disconnected.

The brief review separated raw timing from the displayed 220 ms TBT.
The factual review distinguished the observed navigation interval from default simulated throttling.
The writing passes used the same control across all three pages and labelled the cart simulation.
They removed universal timing promises and kept the two recordings separate.
The examples exclude real devices, field measurements and framework builds.

The independent article reviewer accepted the final guides with these SHA-256 prefixes in file order, 0, 2 and 6.
`e11205fa609b`, `3cd45774f6e5`, `72a08fab8cab`.
The existing cart simulation skips animation when the reader prefers reduced motion.

Codex followed the links between the guides in the local build and used both cart scenarios.
All tables fit at 390 pixels. Both rendered code blocks matched the files used in Chrome.
