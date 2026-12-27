# Color, zoom, and touch targets

Read [sources](../../SOURCES.md), [claims](../../VERIFIED-CLAIMS.md), [voice](../../COPY.md) and [captures](../../SCREENSHOTS.md).
Base `a9b21dc90`. Audience: developers following a Lighthouse Accessibility result.
Use the existing code blocks and headings. Readers need editable values and examples they can measure.
No screenshot or account is necessary.

## Decisions for 28 December 2026

Paths below are relative to `content/learn-lighthouse/accessibility/` and `/learn-lighthouse/accessibility`.
Keep publication dates and navigation. The hub links all three guides under Color, zoom, and touch targets.

| File and path | Decision and reader question | Before and after | Evidence |
| --- | --- | --- | --- |
| `14.meta-viewport.md` at `/meta-viewport` | Refresh first. Why does the report mention 5? | The guide treats the label as the rule. Show how to find duplicate tags, remove caps and check zoom. Keep Nuxt and Next.js guidance. | A11Y-1, 2 |
| `16.target-size.md` at `/target-size` | Refresh. How much space do two buttons need? | Replace the fixed gap and mandatory 44px advice. Measure two buttons and explain the spacing exception. Keep CSS and icon examples. | A11Y-3 |
| `6.color-contrast.md` at `/color-contrast` | Refresh. Does my text pass on white? | Replace palette guarantees with a borderline pair. Check placeholders, focus and hover. Keep the background and token examples. | A11Y-4 |
| `0.index.md` at the hub | Repair the lookup table. Which guide applies? | Match each row to its audit. Preserve the three links and the group anchor. | A11Y-1, 3, 4 |

Nuxt SEO stored web results for unlighthouse.dev cover all markets, 27 November to 24 December 2026.
The English pages have mixed trends against the preceding 28 days. A December edit overlaps the comparison.
Different query mixes could explain movement. No traffic outcome follows from a correction.
The existing guides answer these questions at their current URLs. No new page or redirect is needed.

## Reader test

Serve a local HTML page with a viewport tag, two adjacent buttons and one paragraph.
Use `width=device-width, initial-scale=1` as the starting viewport.
Place two square 20px buttons without borders or padding in a flex row. Set the paragraph in 16px Arial on white.
Run Lighthouse 13.6.0 with Chrome 151 and `--only-audits=meta-viewport,target-size,color-contrast`.
Use the following fixtures to reproduce the three individual audit results.

| Additional viewport setting | Gap | Text | Result for each audit |
| --- | --- | --- | --- |
| `maximum-scale=1` | 2px | `#777777` | Failed |
| `maximum-scale=2` | 4px | `#767676` | Passed |
| None | 4px | `#767676` | Passed |

These synthetic pages test specific values. They cannot establish physical pinch zoom, touch comfort or full WCAG conformance.
Repeat the examples and check all three hub links at publication. The site maintainer owns the live check.
Review search separately after 28 complete days following a new crawl. Exclude peers edited during that period.

## Review record

Codex coordinated the refresh on `docs/refresh-learn-december`.
The brief reviewer checked the spacing exception and the two distinct axe viewport rules.
The factual review caught two details. The icon example requires Nuxt UI.
The report displays 4.47 for a calculated ratio near 4.478.
Both values fall below 4.5.

The first writing pass removed blanket size rules and unsupported claims about color palettes.
The second put the failing examples before the framework details.
An independent reviewer checked the final viewport, target and contrast guides and the three overview rows.
Their SHA256 prefixes are `3be41ac86b18`, `6bf1d1a0c9fe`, `2471a8e9ce01` and `cc2b48c6d08d`, respectively.

The local reader test improved for all three guides.
The Console examples found both viewport tags and both 20px buttons.
The CSS produced a 32px icon box and a 44px toolbar link.
Framework snippets illustrate placement. The review did not run separate Next.js and React applications.
The live reader outcome and search impact remain inconclusive until publication and recrawl.
