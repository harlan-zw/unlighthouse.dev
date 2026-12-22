---
name: Unlighthouse
description: White canvas, Warm Obsidian dark mode, neutral greys, and five chromatic sparks as the only colour. Matches the Unlighthouse dashboard.
colors:
  primary: "#10B981"
  neutral: "#111316"
  white: "#FFFFFF"
  muted: "#F4F4F5"
  control: "#FFFFFF"
  obsidian: "#07080A"
  panel: "#11141B"
  onDark: "#FAFAFA"
  cyan: "#0EA5E9"
  amber: "#F59E0B"
  coral: "#F43F5E"
typography:
  display:
    fontFamily: Mona Sans
    fontSize: 2.25rem
    fontWeight: 600
    lineHeight: "1.1"
  body:
    fontFamily: Mona Sans
    fontSize: 1rem
    lineHeight: "1.5"
  mono:
    fontFamily: Geist Mono
    fontSize: 0.875rem
    lineHeight: "1.5"
rounded:
  sm: 0.5rem
  tile: 0.75rem
  card: 1.25rem
  pill: 999px
spacing:
  sm: 0.5rem
  md: 1rem
  lg: 1.5rem
  xl: 3rem
components:
  button-primary:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.onDark}"
    rounded: "{rounded.pill}"
    padding: 0.75rem
  button-secondary:
    backgroundColor: "{colors.white}"
    textColor: "{colors.neutral}"
    rounded: "{rounded.pill}"
    padding: 0.75rem
  card-default:
    backgroundColor: "{colors.white}"
    rounded: "{rounded.card}"
    padding: 1.5rem
  band-dark:
    backgroundColor: "{colors.obsidian}"
    textColor: "{colors.onDark}"
  panel-dark:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.onDark}"
    rounded: "{rounded.card}"
  badge-pass:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.obsidian}"
    rounded: "{rounded.pill}"
  badge-info:
    backgroundColor: "{colors.cyan}"
    textColor: "{colors.obsidian}"
    rounded: "{rounded.pill}"
  badge-warn:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.obsidian}"
    rounded: "{rounded.pill}"
  badge-alert:
    backgroundColor: "{colors.coral}"
    textColor: "{colors.obsidian}"
    rounded: "{rounded.pill}"
---

# Design: Unlighthouse

> This file records the Unlighthouse design system. Front matter contains machine-readable tokens. The sections below explain when and why to use them.

## Aesthetic Direction

- **Theme**: Chromatic optical instrument (White & Warm Obsidian)
- **Mode**: Light and dark
- **Vibe**: Tactile, precise, kinetic
- **Influences**: 1980s chromatic light strobes, Dieter Rams optical glass, and sibling `usecrab` / `pulldemon` gallery surfaces
- **Design principle**: We prioritize immediate developer clarity and physical optical craft over decorative SaaS polish.
- **Personality of motion**: Quick and useful. Transitions finish within 200ms for routine navigation. Reduced motion removes spatial movement.

## Two-Layer Split

- **Layer 1 (Timeless Instrument, ~80% marketing / ~95% docs and tools):** White (`#FFFFFF`) canvas, cards, and controls separated by hairlines, Warm Obsidian (`#07080A`) dark surfaces, Pitch Ink (`#111316`) primary actions, `Mona Sans` text, `Geist Mono` commands, and borderless pill navigation.
- **Layer 2 (1980s Chromatic Strobe World, ~20% marketing / ~5% app UI):** 85mm gallery studio photography of five overlapping translucent glass 4-point star prisms on pale travertine stone (`/brand/hero-stage.webp`), plus the vector `1F-A` mark (`Logo.vue`) and the same five sparks during page changes (`PageSparks.vue`).

## Color Decisions

| Role | Value | Why |
|------|-------|-----|
| Light surface | White `#FFFFFF` | Canvas, cards, and controls share one white. Hairlines separate them, so the sparks carry the colour. |
| Quiet fills | `#F7F7F8`, `#F4F4F5`, `#E4E4E7` | Neutral greys for code, tracks, and hover. No warm or violet cast. |
| Dark surface | Warm Obsidian `#07080A` | Dark canvas shared with the dashboard. Cards step up to `#11141B`. |
| Primary status | Signal Emerald `#10B981` | Passing Lighthouse 90-100 scores and focus rings. Inline links use the darker `#047857` in light mode. |
| Optical spectrum | Cyan `#0EA5E9`, Emerald `#10B981`, Amber `#F59E0B`, Coral `#F43F5E` | Reserved strictly for the `1F-A` Chromatic Strobe mark, optical glass photography, and Lighthouse score states. |

- **Neutral surfaces dominate**: Primary buttons, active nav, and selected rows use ink or neutral fills. Reserve chromatic spectrum hues for the logo, score bands, and hero photography. Never bring back purple gradients or violet tinting.

## Typography

| Role | Font | Why |
|------|------|-----|
| Poster (`--font-poster`) | Anton | Giant condensed uppercase hero statements matching `pulldemon` and `usecrab`. |
| Display & Body (`--font-display`, `--font-sans`) | Mona Sans | One variable family for headings and text, shared with the dashboard. |
| Wordmark (`--font-brand`) | Bricolage Grotesque | The lowercase `unlighthouse` wordmark only. |
| Mono (`--font-mono`) | Geist Mono | CLI commands, paths, metrics, and tabular telemetry. |

- **Headings**: `font-bold` and `font-extrabold` both resolve to weight 600.
- **Labels**: Use sentence case. Never set uppercase on a label.
- **Type system**: Responsive Tailwind scale with a `1rem` body minimum and `tabular-nums` for small columns of figures only. Mona Sans draws tabular zeros with a slash, so headings and large scores use the default figures.

## Brand Mark & Icons

- **Product logo**: True vector `1F-A` Chromatic Spark Strobe in `app/components/Logo.vue` (`5` overlapping `multiply`/`screen` sparks at `>20px`; `3` bold sparks at `<=20px` and in `/favicon.svg`).
- **Interface icons**: Carbon collection via `@nuxt/icon`. Interface icons inherit text color and never decorate plain nav labels.
- **Keep Lighthouse separate**: Use Lighthouse's own mark only when referring directly to Google Lighthouse.

## Component Rules

- Header is one `56px` row inside the `80rem` page width, and it scrolls away with the page: `<Logo />`, words-only navigation with the active section in ink, a small search field, quiet GitHub and color mode controls, and `Try v1`. On the homepage the row is transparent and sits on the hero stage. Below `1024px` the search field takes its own row and navigation moves to the menu.
- Docs, Learn and tool pages use `SectionSidebar.vue`: a plain column on the left edge with text links, no icons. The active page has a soft grey fill. On desktop the docs version and section links sit at the top of this column.
- The footer keeps the header's left and right edge. It lists docs, Learn and tool pages in plain columns, then one small legal and project row.
- Header, page content and footer share the same left and right edge (`--ui-container`). The sidebar is `260px`.
- Desktop spacing uses a tighter `--spacing` unit. Page content changes without animation. `PageSparks.vue` lights the five sparks while the next page loads and never delays it.
- Nothing is sticky. The header, the sidebars and the "On this page" column all scroll with the page.
- Link lists have no rules, arrows or category marks. Space groups them, and hover adds a soft grey fill.
- Cards use `--ui-card-bg` (`#FFFFFF` light / `#11141B` dark) with one hairline and no shadow. `bg-elevated` with `border-default` or `ring-default` resolves to this fill.
- Cards use one 20px radius (`rounded-xl` and `rounded-2xl` are equal). Tiles inside a card use 12px (`rounded-lg`).
- Buttons, chips, badges, and single-line fields are pills. Plain elements use `.ul-primary-button` or `.ul-outline-button`. One choice out of a few is a `.ul-segments` group. Segmented controls keep a rounded rectangle and lift the active tile with `--ui-segmented-active-bg`.
- Popovers and fields use `--ui-bg-control` (`#FFFFFF` light / `#141923` dark).
- Tool pages and OG cards (`Docs.satori.vue`, `NuxtSeo.satori.vue`) stay strictly inside the optical spectrum (`#0EA5E9`, `#10B981`, `#F59E0B`, `#F43F5E`) with no violet, indigo, or teal regressions.
- Mobile interactive targets stay at least `44x44px` with visible focus outlines.

## Avoid

- Beige, cream, or warm grey page surfaces outside the hero photograph
- Literal lighthouse tower clip-art or legacy violet gradients
- Floating bordered header boxes or decorative icons beside top-level nav links
- Low contrast muted text on tinted backgrounds or unlabelled icon controls
- Fake stats, baked-in photo text, or long bouncing motion

## Design Decisions

- Below the hero, the homepage shows a real scan of this site, one tile per page (`LandingScanField.vue`, `siteScan.ts`). The live report follows it. A passing page is a grey tile. A page below 90 shows the logo spark in the colour of the selected category, so shape and colour both mark it.
- The five categories always have equal size. Lighthouse is not only a speed test, so homepage copy never reduces it to speed.
- Header menus open on the next frame (`40ms` hover delay, pre-mounted after idle, Escape returns focus to the open menu's trigger).
- Hero copy uses canonical product nouns from `GLOSSARY.md` (`Unlighthouse`, `Lighthouse`, `scan`, `CLI`, `CI`, `MCP`).
