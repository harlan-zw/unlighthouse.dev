---
title: "Site-Wide Lighthouse Audits with MCP and AI Agents"
description: "Connect Unlighthouse MCP (unlighthouse-mcp) and Chrome DevTools MCP to Claude Code, Cursor, or any stdio MCP client for site-wide Lighthouse triage and single-URL traces."
navigation:
  title: AI Agents & MCP
icon: i-carbon-bot
publishedAt: "2026-12-14"
updatedAt: "2026-12-14"
readTime: "7 min"
keywords:
  - lighthouse mcp
  - chrome mcp
  - chrome devtools mcp
  - unlighthouse mcp
  - ai agent lighthouse
  - claude code lighthouse
  - claude seo
  - cursor mcp lighthouse
  - model context protocol performance
tags:
  - mcp
  - ai
  - lighthouse
  - automation
relatedPages:
  - path: /v1/integrations/mcp
    title: Unlighthouse v1 MCP Docs
  - path: /learn-lighthouse/lighthouse-cli
    title: Lighthouse CLI Guide
  - path: /learn-lighthouse/lhci-vs-unlighthouse
    title: LHCI vs Unlighthouse
  - path: /learn-lighthouse/bulk-lighthouse-testing
    title: Bulk Lighthouse Testing
---

**Connect `unlighthouse-mcp` (from `unlighthouse@beta`) to Claude Code, Cursor, or any stdio Model Context Protocol (MCP) client to let an AI agent crawl your entire site, read sub-1KB scan summaries, and run focused pack reports instead of guessing from source files.** Pair it with Google's [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp) when the agent needs a single-URL network waterfall, DOM snapshot, or live runtime trace.

::note
**Preview version and runtime:** `unlighthouse-mcp` ships inside Unlighthouse v1 beta (`unlighthouse@beta`, tested on `1.0.0-beta.6`) and requires [Node.js](https://nodejs.org) 24.13.1 or later. See the [Unlighthouse v1 MCP reference](/v1/integrations/mcp) for the latest package docs.
::

## Two MCP servers, two jobs

Running a raw Lighthouse JSON dump straight into an AI context window wastes tens of thousands of tokens on a single page. Splitting site-wide triage from single-page browser debugging keeps context compact and accurate:

| MCP server | Package | Strength | Typical question |
| --- | --- | --- | --- |
| **Unlighthouse MCP** | `unlighthouse@beta` (`unlighthouse-mcp`) | Site-wide crawling, template summaries, pack reports, scan diffs, CI assertions | "Which routes across my site have the worst LCP or missing alt text, and did this branch regress?" |
| **Chrome DevTools MCP** | `chrome-devtools-mcp@latest` | Live Chrome control, single-URL Lighthouse traces, network waterfall, console and DOM inspection | "Open `/pricing`, record a trace, inspect the blocking script, and verify my fix in the live DOM." |

Use Unlighthouse MCP first to find which URLs and templates fail across the site. Hand the worst URL to Chrome DevTools MCP when you need live DevTools inspection.

## Install and configure `unlighthouse-mcp`

The `unlighthouse-mcp` executable ships inside the `unlighthouse` v1 beta package. On first run, it downloads `@modelcontextprotocol/sdk` (keep [npm](https://npmjs.com) and network access available, or set `UNLIGHTHOUSE_RUNTIME_CACHE` to reuse a shared cache directory).

### Claude Code

Register the server directly with `claude mcp add` using `npx`:

```bash
claude mcp add unlighthouse -- npx -y -p unlighthouse@beta unlighthouse-mcp --site https://example.com
```

Or install globally first for faster startup:

```bash
npm install -g unlighthouse@beta
claude mcp add unlighthouse -- unlighthouse-mcp --site https://example.com
```

### Cursor, Claude Desktop, and other stdio MCP clients

Add the `unlighthouse` block to your client's `mcpServers` JSON configuration:

```json
{
  "mcpServers": {
    "unlighthouse": {
      "command": "npx",
      "args": ["-y", "-p", "unlighthouse@beta", "unlighthouse-mcp", "--site", "https://example.com"]
    }
  }
}
```

### Adding Chrome DevTools MCP alongside it

To give the same agent live single-URL browser inspection via Google's official [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp), add a second entry in `mcpServers`:

```json
{
  "mcpServers": {
    "chrome-devtools": {
      "command": "npx",
      "args": ["-y", "chrome-devtools-mcp@latest"]
    }
  }
}
```

### `unlighthouse-mcp` CLI flags

| Flag | Short | Behavior |
| --- | --- | --- |
| `--site <url>` | `-s` | Target site URL; resolves storage under `.unlighthouse/<hostname>/<key>/`. If omitted, auto-discovers the `.unlighthouse/` site directory with the most stored scans. |
| `--root <path>` | `-r` | Project root where `unlighthouse.config.ts` and `.unlighthouse/` live (defaults to current working directory; relative paths escaping CWD are rejected). |
| `--debug` | `-d` | Stream discovery, database, and storage diagnostics to `stderr`, and include internal error details in MCP error responses. |

## Exposed MCP tools

`unlighthouse-mcp` projects 25 tools from the Unlighthouse command registry (replacing `.` with `_`, so `scan.start` becomes `scan_start`). Destructive, live-session control, and streaming commands (`scan.cancel`, `scan.pause`, `scan.resume`, `scan.delete`, `sites.delete`, and eight others) are hidden from MCP.

| Group | Tool names | Purpose |
| --- | --- | --- |
| **Scan** | `scan_start`, `scan_status`, `scan_summary`, `scan_results`, `scan_meta`, `scan_categories` | Trigger a scan, poll status, and read compact summaries or full results. |
| **Route** | `route_get`, `route_audits`, `route_rescan` | Inspect one route's failing audits or re-audit it (with optional `auditor` or `layer`). |
| **Pack** | `pack_list`, `pack_summaries`, `pack_run` | Discover, summarize, and run structured report packs without dumping raw Lighthouse JSON. |
| **Compare** | `compare_run`, `compare_detail`, `compare_markdown`, `compare_findPrevious` | Diff two scans and generate Markdown regression summaries. |
| **Query & Assert** | `query_routes`, `assert_evaluate` | Filter routes by metric thresholds or evaluate CI assertions against a scan. |
| **History & Sites** | `history_list`, `history_prune`, `sites_list` | Inspect stored scan history or prune old runs (`dryRun: true` supported). |
| **Meta** | `manifest`, `health`, `ready`, `auditors_list` | Inspect tool schemas, runtime readiness, and available auditors. |

### Built-in report packs

Packs turn a full-site scan into focused, token-efficient reports for specific audit areas. Call `pack_list` to see every pack available in your project; built-in packs include:

- `overview` and `insights`: High-level site health and Lighthouse 13 Insights rollups
- `cwv` and `crux`: Performance metrics (LCP, CLS, INP, FCP, TTFB, TBT, SI) and Chrome UX Report (CrUX) field lookups
- `images` and `js-bundle`: Oversized media and JavaScript payload offenders
- `a11y-quick-wins`, `seo-basics`, `best-practices`, and `agentic-browsing`: Category-focused issue lists

## Step-by-step agent audit workflow

Prompt your agent to start small and drill down only on failing routes:

1. **Discover packs and prior scans:** Call `pack_list` and `history_list` to check whether a recent scan already exists on disk.
2. **Run a fresh scan when needed:** Call `scan_start` with `{ site: "https://example.com" }`, then poll `scan_status` until it reports `complete`.
3. **Read the sub-1KB summary:** Call `scan_summary` with the `scanId` to get category averages, score distribution, worst 5 routes, and template groupings.
4. **Run a targeted pack:** Call `pack_run` with `{ pack: "cwv", scanId }` (or `"seo-basics"` / `"a11y-quick-wins"`). Pass `device` for multi-device scans or `refresh: true` to bypass cached pack output.
5. **Drill into one failing route:** Call `query_routes` or `route_audits` on the worst template route, apply the code fix, and call `route_rescan` to recheck that URL.
6. **Verify no site-wide regression:** Call `compare_findPrevious` and `compare_markdown` after a follow-up scan to produce a pull-request diff table.

Example prompt for Claude Code or Cursor:

```text
Check history_list for https://example.com. If there is no recent scan, run scan_start and wait for scan_status to complete. Read scan_summary, then run the cwv and seo-basics packs. List the top 3 failing route templates with their exact audit IDs before editing any code.
```

## When not to use MCP

- **Deterministic pull-request gates:** Run `unlighthouse-ci` or `@lhci/cli` directly in CI instead of routing pass/fail budgets through an AI agent. See [LHCI vs Unlighthouse](/learn-lighthouse/lhci-vs-unlighthouse).
- **One-off single-URL checks:** Running `npx lighthouse https://example.com --view` in a terminal is faster when you already know the exact failing route.

## Operational caveats

Keep three real constraints in mind before letting autonomous loops run scans:

- **No rate limit on `scan_start`:** A looping agent can trigger repeated full-site crawls against production. Restrict scope in `unlighthouse.config.ts` with `scanner.maxRoutes` and `scanner.exclude`, or point the agent at a local preview server.
- **One active scan per host process:** Calling `scan_start` while another scan is still running returns `ACTIVE_SCAN_CONFLICT`. Wait for `scan_status` to finish before starting a new run.
- **Cached pack reports:** Pack outputs cache by `(scanId, packName, packVersion)`. Pass `refresh: true` to `pack_run` when recomputing after config or pack updates.
