---
title: "PageSpeed Insights Alternatives: Bulk, Site-Wide, and CI Tools"
description: "Choose a PageSpeed Insights alternative for site-wide crawling, bulk URL checks, CI score budgets, or network waterfalls while keeping lab data and CrUX field data separate."
navigation:
  title: PSI Alternatives
icon: i-heroicons-squares-2x2
publishedAt: "2026-12-14"
updatedAt: "2026-12-14"
readTime: "6 min"
keywords:
  - pagespeed insights alternative
  - pagespeed alternative
  - bulk pagespeed test
  - site wide lighthouse audit
  - google pagespeed alternative
  - pagespeed insights bulk tool
  - crux field data alternatives
tags:
  - comparison
  - pagespeed
  - lighthouse
  - core web vitals
relatedPages:
  - path: /learn-lighthouse/pagespeed-insights-vs-lighthouse
    title: PageSpeed Insights vs Lighthouse
  - path: /learn-lighthouse/pagespeed-insights-api
    title: PageSpeed Insights API Guide
  - path: /learn-lighthouse/gtmetrix-alternatives
    title: GTmetrix Alternatives
  - path: /learn-lighthouse/lhci-vs-unlighthouse
    title: LHCI vs Unlighthouse
  - path: /tools/bulk-pagespeed
    title: Bulk PageSpeed Test
  - path: /tools/cwv-checker
    title: Core Web Vitals Checker
  - path: /tools/cwv-compare
    title: Core Web Vitals Compare
---

**PageSpeed Insights (PSI) combines two separate datasets: a single-URL Lighthouse lab run and Google's Chrome UX Report (CrUX) field data.** Pick an alternative based on which part of PSI is blocking you: single-URL limits, missing CI gates, missing network waterfalls, or private staging URLs.

## Quick decision guide

| What is blocking you in PSI | Tool | Data type | Where it runs |
| --- | --- | --- | --- |
| Auditing every template across a domain without a manual URL list | [Unlighthouse](/integrations/cli) | Lab (local Lighthouse) | Local machine or CI |
| Spot-checking up to 10 public URLs in a browser without scripts | [Bulk PageSpeed Test](/tools/bulk-pagespeed) | Lab only (PSI Lighthouse) | Hosted via PSI API |
| Checking CrUX field data across multiple sites or automated dashboards | [Core Web Vitals Compare](/tools/cwv-compare) or [CrUX API](https://developer.chrome.com/docs/crux/api/) | Field (CrUX p75) | Google CrUX dataset |
| Failing pull requests on a fixed list of 5 to 10 key routes | [Lighthouse CI (`@lhci/cli`)](/learn-lighthouse/lighthouse-ci) | Lab (local/CI Lighthouse) | Local machine or CI |
| Inspecting raw network waterfalls, TLS handshakes, or overseas regions | [WebPageTest](https://www.webpagetest.org/) | Lab (real browsers) | Hosted regions or private instance |
| Managed scheduled alerts, waterfalls, CrUX trends, and RUM in one SaaS | [DebugBear](https://www.debugbear.com/) or [SpeedVitals](https://speedvitals.com/) | Lab + CrUX + optional RUM | Hosted SaaS |

## Keep lab data and field data separate

Before switching tools, keep the boundary from [PageSpeed Insights vs Lighthouse](/learn-lighthouse/pagespeed-insights-vs-lighthouse) clear:

- **Lab data** (Lighthouse Performance score, lab LCP, lab CLS, TBT) comes from one controlled browser run. Local CLIs, CI runners, and synthetic test platforms produce lab data.
- **Field data** (Chrome UX Report / CrUX Core Web Vitals assessment for LCP, INP, and CLS at the trailing 28-day 75th percentile) comes from eligible Chrome users. Only Google's CrUX dataset (via PSI, the [CrUX API](https://developer.chrome.com/docs/crux/api/), or Search Console) or your own Real User Monitoring (RUM) script supplies field data.

Lab tools never establish a field Core Web Vitals assessment. A high Lighthouse Performance score does not prove real users pass Core Web Vitals.

## Architectural comparison

Pricing and quotas change frequently across hosted vendors; check each provider's site for current plan limits. The durable differences are execution model, URL scope, and data source:

| Tool | Lab data | Field data | URL / crawl scope | `localhost` and staging | Distribution |
| --- | --- | --- | --- | --- | --- |
| **[Unlighthouse](/integrations/cli)** | Local Lighthouse | Lab only (`crux` pack in v1 beta queries CrUX API) | Auto-crawls domain via `robots.txt`, sitemap, and links | Yes | Open-source CLI |
| **[Bulk PageSpeed Test](/tools/bulk-pagespeed)** | PSI Lighthouse (Performance, LCP, CLS, FCP, TBT, SI) | None (lab only) | Up to 10 pasted public URLs per run | No | Free web tool |
| **[Core Web Vitals Compare](/tools/cwv-compare)** | None | CrUX field p75 and history | 2 to 4 public origins side by side | No | Free web tool |
| **[Lighthouse CI (`@lhci/cli`)](/learn-lighthouse/lighthouse-ci)** | Local/CI Lighthouse | None | Fixed URL list in `lighthouserc.cjs` | Yes | Open-source CLI + optional server |
| **[WebPageTest](https://www.webpagetest.org/)** | Real browsers + Lighthouse | Optional CrUX lookup | Single URL in UI; batch via API | Public URLs (or private instance) | Hosted freemium / commercial |
| **[DebugBear](https://www.debugbear.com/)** | Hosted Lighthouse + waterfalls | CrUX + built-in RUM | Scheduled multi-page projects | Hosted + CI hooks | Commercial SaaS |
| **[SpeedVitals](https://speedvitals.com/)** | Hosted Lighthouse | CrUX + optional RUM | Batch tests and multi-region probes | Public URLs | Hosted freemium / commercial |

## Pick by workflow

### Site-wide template discovery: Unlighthouse

When you need to audit every route on a domain and find which templates fail Performance, Accessibility, or SEO audits, run Unlighthouse locally:

```bash
npx unlighthouse --site https://example.com
```

Unlighthouse reads `robots.txt` and `sitemap.xml`, crawls internal links, and groups dynamic routes with Dynamic Sampling so large sites finish faster. In CI, `unlighthouse-ci --site https://staging.example.com --budget 80` fails builds when category scores drop below your threshold.

#### When Unlighthouse is not the right choice

Skip Unlighthouse if you need any of the following:

- **Real-user CrUX monitoring across countries or devices:** Unlighthouse runs controlled lab audits from your machine or CI runner. Read field metrics from PSI, Search Console, or the CrUX API.
- **Multi-region network waterfalls from overseas PoPs:** Local runs measure from your own network. Use WebPageTest or a hosted synthetic probe to inspect overseas latency and TLS handshakes.
- **Managed 24/7 alerting without running CI:** Unlighthouse runs on demand or inside your own CI pipeline. Use a hosted monitoring service if you want scheduled alerts and hosted dashboards without maintaining runners.

### Quick lab batch of up to 10 public URLs: Bulk PageSpeed Test

When you want Google's hosted Lighthouse lab metrics (Performance score, LCP, CLS, FCP, TBT, and Speed Index) across up to 10 public URLs without writing a script, use [Bulk PageSpeed Test](/tools/bulk-pagespeed). It runs up to 10 URLs per batch and returns lab data only.

### Field Core Web Vitals at scale: CrUX API and CWV tools

When you specifically need real-user field data (LCP, INP, and CLS from eligible Chrome users) without running full Lighthouse lab audits:

- Inspect one URL or origin's CrUX metrics and field histogram in [Core Web Vitals Checker](/tools/cwv-checker).
- Compare 2 to 4 origins side by side in [Core Web Vitals Compare](/tools/cwv-compare).
- Query Google's dedicated [CrUX API](https://developer.chrome.com/docs/crux/api/) for automated dashboards and bulk URL lists. Google has announced plans to discontinue CrUX field blocks inside the [PageSpeed Insights API](/learn-lighthouse/pagespeed-insights-api), so new field pipelines should target the CrUX API directly.

### Strict PR budgets on 5 to 10 fixed routes: Lighthouse CI

If you guard a small set of core routes (homepage, pricing, product, checkout) on every pull request and want per-audit median assertions plus an optional self-hosted history server, use [`@lhci/cli`](/learn-lighthouse/lighthouse-ci). Compare both workflows in [LHCI vs Unlighthouse](/learn-lighthouse/lhci-vs-unlighthouse).

### Network waterfalls, multi-region tests, and managed RUM

- **WebPageTest:** Use when PSI hides the detail you need: DNS, TCP, TLS, and TTFB waterfalls, frame-by-frame filmstrips, and scripted multi-step flows from specific test regions.
- **DebugBear / SpeedVitals:** Evaluate hosted SaaS platforms when your team wants scheduled synthetic waterfalls, CrUX trend tracking, and optional RUM alerting in one dashboard without maintaining CI infrastructure.

## Standard two-tool setup

Most production teams separate field truth from pre-release lab checks:

1. **Field truth:** Track trailing 28-day CrUX field metrics via PSI, Search Console, or the CrUX API to see what eligible Chrome users experience.
2. **Pre-release lab coverage:** Run [Unlighthouse](/integrations/cli) across templates or [Lighthouse CI](/learn-lighthouse/lighthouse-ci) on pull requests to catch regressions before deploys ship.

Comparing hosted waterfall tools instead? See [GTmetrix Alternatives](/learn-lighthouse/gtmetrix-alternatives).
