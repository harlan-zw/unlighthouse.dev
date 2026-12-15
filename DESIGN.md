---
name: Unlighthouse
description: Gallery-grade optical instrument pairing Warm Chalk, Warm Obsidian, and 1980s Chromatic Spark Strobe light optics.
colors:
  primary: "#0B7A5B"
  neutral: "#24282E"
  chalk: "#FFFFFF"
  chalkCard: "#FAFAF9"
  control: "#FFFFFF"
  obsidian: "#1A1C20"
  panel: "#202328"
  cyan: "#0EA5E9"
  amber: "#F59E0B"
  coral: "#F43F5E"
typography:
  display:
    fontFamily: Funnel Display
    fontSize: 2.375rem
    fontWeight: 700
    lineHeight: "1.1"
  body:
    fontFamily: Funnel Sans
    fontSize: 1rem
    lineHeight: "1.5"
  mono:
    fontFamily: Geist Mono
    fontSize: 0.875rem
    lineHeight: "1.5"
rounded:
  sm: 0.5rem
  md: 0.75rem
  lg: 1rem
  pill: 999px
spacing:
  sm: 0.5rem
  md: 1rem
  lg: 1.5rem
  xl: 3rem
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.chalk}"
    rounded: 10px
    padding: 0.75rem
  button-secondary:
    backgroundColor: "{colors.chalk}"
    textColor: "{colors.neutral}"
    rounded: 10px
    padding: 0.75rem
  card-default:
    backgroundColor: "{colors.chalkCard}"
    rounded: "{rounded.lg}"
    padding: 1.5rem
  band-dark:
    backgroundColor: "{colors.obsidian}"
    textColor: "{colors.chalk}"
  panel-dark:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.lg}"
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

- **Theme**: Chromatic optical instrument (Warm Chalk & Obsidian)
- **Mode**: Light and dark
- **Vibe**: Tactile, precise, kinetic
- **Influences**: 1980s chromatic light strobes, Dieter Rams optical glass, and sibling `usecrab` / `pulldemon` gallery surfaces
- **Design principle**: We prioritize immediate developer clarity and physical optical craft over decorative SaaS polish.
- **Personality of motion**: Quick and useful. Transitions finish within 200ms for routine navigation. Reduced motion removes spatial movement.

## Two-Layer Split

- **Layer 1 (Timeless Instrument, ~80% marketing / ~95% docs and tools):** Light Warm Chalk (`#FFFFFF`) canvas, Warm Paper (`#FAFAF9`) cards, purest White (`#FFFFFF`) inputs and controls, Warm Obsidian (`#1A1C20`) dark surfaces, Signal Emerald primary actions, `Funnel Sans` prose, `Geist Mono` commands, and words-only navigation.
- **Layer 2 (five prisms, ~20% marketing / ~5% app UI):** Five equal glass prisms, one for each Lighthouse category, drawn on the page colour without a wall or bench (`LandingPrisms.vue`), plus the vector `1F-A` mark (`Logo.vue`) and the same five sparks during page changes (`PageSparks.vue`).

## Color Decisions

| Role | Value | Why |
|------|-------|-----|
| Light surface | White `#FFFFFF` | Clean canvas with one light grey, `#FAFAF9`, for bands, sidebars and cards, and `#FFFFFF` inputs/controls. |
| Dark surface | Soft grey `#1A1C20` | Dark canvas that is never near-black. `#202328` is the only second surface. |
| Primary status | Signal Emerald `#0B7A5B` light, `#5CC4A0` dark | Passing Lighthouse 90-100 scores, active indicators, and focus accents. |
| Optical spectrum | Cyan `#0EA5E9`, Emerald `#10B981`, Amber `#F59E0B`, Coral `#F43F5E` | Reserved strictly for the `1F-A` Chromatic Strobe mark, optical glass photography, and Lighthouse score states. |

- **One accent**: Signal Emerald is the only accent in navigation, controls and section marks. `CategorySpark` is neutral by default. Code and terminal panels use the theme surfaces, not a fixed dark box.
- **Neutral surfaces dominate**: Reserve chromatic spectrum hues for the logo, score bands, and hero photography. Never bring back purple gradients or violet tinting.

## Typography

| Role | Font | Why |
|------|------|-----|
| Display (`--font-display`) | Funnel Display | Headings and large numbers. |
| Body (`--font-sans`) | Funnel Sans | Prose, navigation, buttons. |
| Mono (`--font-mono`) | Geist Mono | CLI commands, paths, metrics, and tabular telemetry. |
| Wordmark (`--font-brand`) | Bricolage Grotesque | The word "unlighthouse" in the logo only. |

- **Type system**: Responsive Tailwind scale with a `1rem` body minimum and `tabular-nums` for download and star counters.

## Brand Mark & Icons

- **Product logo**: True vector `1F-A` Chromatic Spark Strobe in `app/components/Logo.vue` (`5` overlapping `multiply`/`screen` sparks at `>20px`; `3` bold sparks at `<=20px` and in `/favicon.svg`).
- **Interface icons**: Carbon collection via `@nuxt/icon`. Interface icons inherit text color and never decorate plain nav labels.
- **Keep Lighthouse separate**: Use Lighthouse's own mark only when referring directly to Google Lighthouse.

## Component Rules

- Header is one `56px` row inside the `80rem` page width, and it scrolls away with the page: `<Logo />`, words-only navigation with the active section in Signal Emerald, a small search field, quiet GitHub and color mode controls, and `Try v1`. Below `1024px` the search field takes its own row and navigation moves to the menu.
- Buttons have a `10px` radius and semibold text. `UButton` gets this from `app/app.config.ts`; plain elements use `.ul-primary-button` or `.ul-outline-button`. One choice out of a few is a `.ul-segments` group, never pills.
- Docs, Learn and tool pages use `SectionSidebar.vue`: a plain column on the left edge with text links, no icons. The active page has a soft grey fill. On desktop the docs version and section links sit at the top of this column.
- The footer uses the header's layout: an ink line, then the logo and words-only links in one row, then a small legal and project row.
- Header, page content and footer share the same left and right edge (`--ui-container`). The sidebar is `260px`.
- Desktop spacing uses a tighter `--spacing` unit. Page content changes without animation. `PageSparks.vue` lights the five sparks while the next page loads and never delays it.
- Nothing is sticky. The header, the sidebars and the "On this page" column all scroll with the page.
- Link lists have no rules, arrows or category marks. Space groups them, and hover adds a soft grey fill.
- Cards use elevated Warm Paper (`#FAFAF9`) or Panel Dark (`#202328`) surfaces with a single subtle border (`border-default`) and zero nested card chrome; inputs, outline buttons, popovers, and active pills lift to `--ui-bg-control` (`#FFFFFF` light / `#262A30` dark).
- Tool pages and OG cards (`Docs.satori.vue`, `NuxtSeo.satori.vue`) stay strictly inside the optical spectrum (`#0EA5E9`, `#10B981`, `#F59E0B`, `#F43F5E`) with no violet, indigo, or teal regressions.
- Mobile interactive targets stay at least `44x44px` with visible focus outlines.

## Avoid

- Literal lighthouse tower clip-art or legacy violet gradients
- Floating bordered header boxes or decorative icons beside top-level nav links
- Low contrast muted text on tinted backgrounds or unlabelled icon controls
- Fake stats, baked-in photo text, or long bouncing motion

## Design Decisions

- The homepage product proof is a real scan of this site, one tile per page (`siteScan.ts`), with a link to the full report.
- The five categories always have equal size. Lighthouse is not only a speed test, so homepage copy never reduces it to speed.
- Header menus open on the next frame (`40ms` hover delay, pre-mounted after idle, Escape returns focus to the open menu's trigger).
- Hero copy uses canonical product nouns from `GLOSSARY.md` (`Unlighthouse`, `Lighthouse`, `scan`, `CLI`, `CI`, `MCP`).
