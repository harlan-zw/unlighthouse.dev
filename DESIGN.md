---
name: Unlighthouse
description: Gallery-grade optical instrument pairing Warm Chalk, Warm Obsidian, and 1980s Chromatic Spark Strobe light optics.
colors:
  primary: "#10B981"
  neutral: "#111316"
  chalk: "#F7F6F2"
  chalkCard: "#FCFBF9"
  control: "#FFFFFF"
  obsidian: "#07080A"
  panel: "#0E1118"
  cyan: "#0EA5E9"
  amber: "#F59E0B"
  coral: "#F43F5E"
typography:
  poster:
    fontFamily: Anton
    fontSize: 7rem
    fontWeight: 400
    lineHeight: "0.9"
  display:
    fontFamily: Bricolage Grotesque
    fontSize: 3rem
    fontWeight: 800
    lineHeight: "1.1"
  body:
    fontFamily: Bricolage Grotesque
    fontSize: 1rem
    lineHeight: "1.5"
  mono:
    fontFamily: Fira Code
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
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.pill}"
    padding: 0.75rem
  button-secondary:
    backgroundColor: "{colors.chalkCard}"
    textColor: "{colors.neutral}"
    rounded: "{rounded.pill}"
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
- **Personality of motion**: Quick and useful. Transitions finish within 200ms for routine navigation. Reduced motion removes spatial movement and poster tilt.

## Two-Layer Split

- **Layer 1 (Timeless Instrument, ~80% marketing / ~95% docs and tools):** Light Warm Chalk (`#F7F6F2`) canvas, Warm Paper (`#FCFBF9`) cards, purest White (`#FFFFFF`) inputs and controls, Warm Obsidian (`#07080A`) dark surfaces, Pitch Ink (`#111316`) primary actions, `Bricolage Grotesque` prose, `Fira Code` commands, and borderless pill navigation.
- **Layer 2 (1980s Chromatic Strobe World, ~20% marketing / ~5% app UI):** 85mm gallery studio photography of five overlapping translucent glass 4-point star prisms on pale travertine stone (`/brand/hero-stage.webp`), plus the vector `1F-A` Chromatic Spark Strobe SVG mark (`Logo.vue`).

## Color Decisions

| Role | Value | Why |
|------|-------|-----|
| Light surface | Warm Chalk `#F7F6F2` | Soft gallery paper canvas stepping up to `#FCFBF9` cards and `#FFFFFF` inputs/controls. |
| Dark surface | Warm Obsidian `#07080A` | Deep tactile dark canvas avoiding sterile grey wash. |
| Primary status | Signal Emerald `#10B981` | Passing Lighthouse 90-100 scores, active indicators, and focus accents. |
| Optical spectrum | Cyan `#0EA5E9`, Emerald `#10B981`, Amber `#F59E0B`, Coral `#F43F5E` | Reserved strictly for the `1F-A` Chromatic Strobe mark, optical glass photography, and Lighthouse score states. |

- **Neutral surfaces dominate**: Reserve chromatic spectrum hues for the logo, score bands, and hero photography. Never bring back purple gradients or violet tinting.

## Typography

| Role | Font | Why |
|------|------|-----|
| Poster (`--font-poster`) | Anton | Giant condensed uppercase hero statements matching `pulldemon` and `usecrab`. |
| Display & Body (`--font-display`, `--font-sans`) | Bricolage Grotesque | Warm geometric letterforms for wordmark, headings, and documentation. |
| Mono (`--font-mono`) | Fira Code | CLI commands, paths, metrics, and tabular telemetry. |

- **Type system**: Responsive Tailwind scale with a `1rem` body minimum and `tabular-nums` for download and star counters.

## Brand Mark & Icons

- **Product logo**: True vector `1F-A` Chromatic Spark Strobe in `app/components/Logo.vue` (`5` overlapping `multiply`/`screen` sparks at `>20px`; `3` bold sparks at `<=20px` and in `/favicon.svg`).
- **Interface icons**: Carbon collection via `@nuxt/icon`. Interface icons inherit text color and never decorate plain nav labels.
- **Keep Lighthouse separate**: Use Lighthouse's own mark only when referring directly to Google Lighthouse.

## Component Rules

- Header uses a floating rounded-lg card (`max-w-[1120px]`, matching `gscdump.com`) with `<Logo />`, words-only center navigation with a short Signal Emerald active underline, quiet ghost Search / GitHub / color mode controls, and a compact `Try v1` action; on desktop scroll it condenses to `lg:w-fit` by folding the wordmark and secondary icons.
- Cards use elevated Warm Paper (`#FCFBF9`) or Panel Dark (`#0E1118`) surfaces with a single subtle border (`border-default`) and zero nested card chrome; inputs, outline buttons, popovers, and active pills lift to `--ui-bg-control` (`#FFFFFF` light / `#141923` dark).
- Tool pages and OG cards (`Docs.satori.vue`, `NuxtSeo.satori.vue`) stay strictly inside the optical spectrum (`#0EA5E9`, `#10B981`, `#F59E0B`, `#F43F5E`) with no violet, indigo, or teal regressions.
- Mobile interactive targets stay at least `44x44px` with visible focus outlines.

## Avoid

- Literal lighthouse tower clip-art or legacy violet gradients
- Floating bordered header boxes or decorative icons beside top-level nav links
- Low contrast muted text on tinted backgrounds or unlabelled icon controls
- Fake stats, baked-in photo text, or long bouncing motion

## Design Decisions

- The embedded report remains the homepage product proof, loading on demand (`#demo`) to protect initial LCP.
- Header menus open on the next frame (`40ms` hover delay, pre-mounted after idle, Escape returns focus to the open menu's trigger).
- Hero copy uses canonical product nouns from `GLOSSARY.md` (`Unlighthouse`, `Lighthouse`, `scan`, `CLI`, `CI`, `MCP`).
