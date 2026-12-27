# Browser behavior in Lighthouse

Read [sources](../../SOURCES.md), [claims](../../VERIFIED-CLAIMS.md), [voice](../../COPY.md) and [captures](../../SCREENSHOTS.md).
Base `4a0be311e`. Codex owns the review for developers debugging a Lighthouse result.
Use existing examples, Console output and tables. No new components, captures or routes are needed.

## Decisions on 28 December 2026

These files live under `content/learn-lighthouse/best-practices/`.
Their routes start at `/learn-lighthouse/best-practices`. Keep the original publication dates and sidebar labels.

| File and suffix | Decision | Reader task and change | Claims |
| --- | --- | --- | --- |
| `1.bf-cache.md` at `/bf-cache` | Refresh first | Prove a restore using pageshow. Replace the network silence test. Keep DevTools, connection and header guidance. | BR-1 to BR-3 |
| `4.doctype.md` at `/doctype` | Refresh | Compare the response and rendering mode. Correct the claims about line one, legacy identifiers and CSS1Compat. Keep template fixes. | BR-4 |
| `12.paste-preventing-inputs.md` at `/paste-preventing-inputs` | Refresh | Explain why a passing audit can miss a form handler. Keep a direct fix and test actual paste. | BR-5 |
| `0.index.md` at the hub | Repair | Align the lookup rows and avoid promising instant navigation. Keep all guide links. | BR-3 to BR-5 |

Nuxt SEO web data for unlighthouse.dev covers all markets from 27 November through 24 December 2026.
The English guides had mixed results against the previous 28 days. Query mix and the December edits complicate interpretation.
Stored inspection checks date to 23 December. No causal traffic claim follows from these corrections.

## Reproduce the examples

Serve two local HTML documents with distinct paths. In Chrome 151, follow a link from one to the other.
Return with Back. Read `persisted` on pageshow in the first document. A true result confirms this visit only.

For the other examples, serve a page with one text input in a form.
Use Lighthouse 13.6.0 navigation mode with `--only-audits=bf-cache,doctype,paste-preventing-inputs`.
Read the mode in Chrome. Copy sample text, clear the field and paste with the keyboard.

| HTML before the root element | Paste cancellation | Mode | Doctype audit | Paste audit | Keyboard paste |
| --- | --- | --- | --- | --- | --- |
| Short HTML doctype | None | CSS1Compat | Pass | Pass | Inserted |
| No doctype | Inline on the input | BackCompat | Fail | Fail | Blocked |
| HTML 4.01 Strict with its DTD URL | Bubbling listener on the form | CSS1Compat | Pass | Pass | Blocked |
| Comment before short doctype | None | CSS1Compat | Pass | Pass | Untested |
| Debug text before short doctype | None | BackCompat | Fail | Pass | Untested |

Keep these observations specific to the fixtures. No browser extension or third-party form behavior follows from them.
Recheck the reader tasks on publication. The site maintainer can compare 28 complete days after the next crawl.

## Review record

Codex coordinated the work on `docs/refresh-browser-audits`.
The brief reviewer checked the evidence and scope. Factual review removed an untested Express example.
It also distinguished synthetic event cancellation from clipboard insertion.

The first writing pass moved the Back test and the form listener example ahead of the fixes.
The second shortened the setup steps and separated the browser observations from the audit results.
An independent reviewer checked the final guides and requested the full Lighthouse Performance score name in the overview.
The reviewed SHA256 prefixes for cache, doctype, paste and overview are
`2e01c2086132`, `7edc36a1c3a3`, `733e3549070e` and `10738fba8149`.

The local reader tests improved for all three guides.
Back produced `persisted: true`. The Console identified a legacy doctype that passed.
Only the bubbling probe caught the form handler that blocked keyboard paste.
A simulated Chrome failure without a frame tree produced a reason with no frame URLs.
The tests covered local documents, without authenticated sessions, third-party forms or a live WebSocket.
Search impact remains inconclusive until recrawl and a full comparison period.
