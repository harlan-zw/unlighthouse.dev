---
scope: every user-facing string on unlighthouse.dev, including pages, tools, meta tags, and social cards
owns: the words. DESIGN.md owns the visual system. GLOSSARY.md owns what a concept is called. The dashboard has its own COPY.md in harlan-zw/unlighthouse
---

# Copy

This file is the source for the site's reused strings and its voice.
Change a canonical string here first, then change every place that uses it.

## Canonical assets

Use these exact strings. Do not paraphrase them per page.

| Asset | String | Where it goes |
| --- | --- | --- |
| Name | Unlighthouse. The logo wordmark is lowercase; text never is | everywhere |
| Tagline | Lighthouse for your entire site. | home hero, set in capitals by the poster style |
| Home title | Unlighthouse: Site-Wide Google Lighthouse Audits | home title tag and link previews |
| Main action | Try v1 beta | home hero, home closing section, glossary, LCP Element Finder |
| Main action, short | Try v1 | header, where space is tight |
| Scan command | `npx unlighthouse@beta --site https://example.com` | home hero, home closing section, glossary |
| Copy button | Copy, then Copied | every command and snippet |
| Tools index | Performance Tools | page title, home, Learn |
| Learn section | Learn Lighthouse | navigation, footer, home |
| Glossary | Web Performance Glossary | page title, home |
| Feedback failure | Could not save feedback. Try again in a moment. | feedback forms |

## Register by context

| Context | Register | Example |
| --- | --- | --- |
| Home hero | Short, loud, one claim | "Lighthouse for your entire site." |
| Section headings | A full sentence about the reader's result, with a full stop | "Stop score drops before they merge." |
| Index headings | A plain name, no full stop | "Tools and documentation" |
| Body text | One idea per sentence, plain words | "Set a minimum score, and CI fails when a page drops below it." |
| Buttons | A verb and what it acts on | "Load the report" |
| Links to docs | Name the destination | "Read the CI guide" |
| Card descriptions | What the reader can do there | "Fix LCP, CLS and INP, and understand why an audit fails." |
| Data labels | The full name of the measure | "Overall score 97" |
| Errors | What failed, then what to do | "Could not load the release notes. Read them on GitHub." |
| Empty states | State the fact | "No releases yet." |

## Copy principles

1. **Lead with the reader's result.** Name the feature after it. Reject "26 audit tools" as a heading; put the count in the sentence below.
2. **Take every figure from its source.** Scan figures on the home page come from `SITE_SCAN` in `app/sections/landing/siteScan.ts`, which matches the demo report. Never type one into a component.
3. **Name the score.** Say overall score, SEO score, or Lighthouse Performance score. Reject "Avg 97".
4. **Say page to readers.** Use route for configuration, commands, and result tables that show a path.
5. **Say what a control does.** A button that replays an animation says replay.
6. **State the auditor when it matters.** The default scan uses static checks and opens Chrome when needed. Examples that promise full Lighthouse include `--auditor local`.

## Banned language

| Never | Use instead | Why |
| --- | --- | --- |
| Live scan, for the demo report | full report | The report is a saved scan, so nothing runs live |
| Scan again, for the home page grid | Replay scan | The button replays an animation and starts no scan |
| riplh, on the home page | static checks | New readers do not know the name. Docs and config keep it |
| Couldn't, in errors | Could not | The site's other errors use this form |

## Open questions

1. The site's shared description in `nuxt.config.ts` says "Google Lighthouse for your entire site."
   The npm package says "Delightfully scan your entire website with Google Lighthouse. Navigate your performance, accessibility and SEO."
   The GitHub repository says "Run Google Lighthouse on your entire site."
   The home page description explains static checks first. Recommended: one shared sentence, "Scan every page of your site with Lighthouse."
2. "Try v1 beta" and "Try v1" need a new string when v1 leaves beta.
