import type { D1Database } from '@cloudflare/workers-types'
import type { SentryRuntimeConfig } from '@harlan-zw/nuxt-sentry/server'
import type { H3Event } from 'h3'
import type { HealthMetrics, HealthSummary, Probe } from './health'
import { useRuntimeConfig } from 'nuxt/server'
import { getD1 } from './db'
import { parseFeedbackMetrics, parseToolBreakdown, parseToolWindow, summarizeHealth } from './health'

/** Read aggregate health evidence through the existing site policy. */

const DAY_SECONDS = 24 * 60 * 60
const SLOW_MS = 10_000
// Ordered by errors first, so a low-traffic tool that is failing cannot fall
// off the end of the list and read as healthy.
const TOP_TOOLS = 12

interface HealthResponse extends HealthSummary {
  generatedAt: string
  release: string | null
  window: { from: string, to: string }
  metrics: HealthMetrics | null
}

async function readMetrics(db: D1Database, nowSeconds: number): Promise<Probe<HealthMetrics>> {
  const dayAgo = nowSeconds - DAY_SECONDS
  const weekAgo = nowSeconds - 7 * DAY_SECONDS
  // Like-for-like traffic baseline: the same 24h window one and two weeks
  // back, so a quiet Sunday is measured against quiet Sundays. A rolling
  // six-day window mixed weekends into the weekday average and flagged every
  // quiet Sunday as a collapse.
  const weekdayOneStart = nowSeconds - 8 * DAY_SECONDS
  const weekdayOneEnd = weekAgo
  const weekdayTwoStart = nowSeconds - 15 * DAY_SECONDS
  const weekdayTwoEnd = nowSeconds - 14 * DAY_SECONDS

  const toolWindowSql = `SELECT
      COUNT(*) AS lookups,
      COALESCE(SUM(status IS NOT NULL), 0) AS statused,
      COALESCE(SUM(status = 'error'), 0) AS errors,
      COALESCE(SUM(duration_ms > ?), 0) AS slow,
      AVG(duration_ms) AS avg_ms,
      MAX(duration_ms) AS max_ms
    FROM tool_lookups WHERE created_at >= ?`

  const batch = await db.batch<Record<string, unknown>>([
    db.prepare(`SELECT
        COALESCE(SUM(created_at >= ?1), 0) AS total24h,
        COALESCE(SUM(created_at >= ?1 AND thumb = 'up'), 0) AS up24h,
        COALESCE(SUM(created_at >= ?1 AND thumb = 'down'), 0) AS down24h,
        COALESCE(SUM(created_at >= ?1 AND comment IS NOT NULL AND comment != ''), 0) AS comments24h,
        COALESCE(SUM(created_at >= ?2), 0) AS total7d,
        COALESCE(SUM(created_at >= ?2 AND thumb = 'up'), 0) AS up7d,
        COALESCE(SUM(created_at >= ?2 AND thumb = 'down'), 0) AS down7d,
        COALESCE(SUM(created_at >= ?2 AND comment IS NOT NULL AND comment != ''), 0) AS comments7d,
        MAX(created_at) AS last_at
      FROM feedback`).bind(dayAgo, weekAgo),
    db.prepare(toolWindowSql).bind(SLOW_MS, dayAgo),
    db.prepare(`${toolWindowSql} AND created_at < ?`).bind(SLOW_MS, weekdayOneStart, weekdayOneEnd),
    db.prepare(`${toolWindowSql} AND created_at < ?`).bind(SLOW_MS, weekdayTwoStart, weekdayTwoEnd),
    db.prepare(`SELECT tool,
        COUNT(*) AS lookups,
        COALESCE(SUM(status IS NOT NULL), 0) AS statused,
        COALESCE(SUM(status = 'error'), 0) AS errors,
        COUNT(DISTINCT CASE WHEN status = 'error' THEN query END) AS error_queries,
        AVG(duration_ms) AS avg_ms,
        MAX(duration_ms) AS max_ms
      FROM tool_lookups WHERE created_at >= ? GROUP BY tool ORDER BY errors DESC, lookups DESC LIMIT ?`).bind(dayAgo, TOP_TOOLS),
  ]).then(results => ({ _tag: 'ok' as const, results })).catch((error: unknown) => ({
    _tag: 'error' as const,
    message: error instanceof Error
      ? error.message
      : String(error),
  }))

  if (batch._tag === 'error')
    return batch

  const [feedbackResult, dayResult, weekdayOneResult, weekdayTwoResult, byToolResult] = batch.results
  const feedbackRow = feedbackResult?.results?.[0] ?? {}

  return {
    _tag: 'ok',
    value: {
      feedback: parseFeedbackMetrics(feedbackRow),
      tools: {
        last24h: parseToolWindow(dayResult?.results?.[0]),
        priorSameWeekdays: [weekdayOneResult, weekdayTwoResult].map(window => parseToolWindow(window?.results?.[0])),
        byTool: (byToolResult?.results ?? []).map(parseToolBreakdown),
      },
    },
  }
}

/** The release identity `@harlan-zw/nuxt-sentry` resolved for this build. */
function sentryRelease(): string | null {
  const { target } = useRuntimeConfig().public.nuxtSentry as SentryRuntimeConfig
  return target._tag === 'enabled'
    ? target.release
    : null
}

export default async function readHealthReport(event: H3Event, now: Date): Promise<HealthResponse> {
  const nowSeconds = Math.floor(now.getTime() / 1000)
  const db = getD1(event)
  const database: Probe<HealthMetrics> = db
    ? await readMetrics(db, nowSeconds)
    : { _tag: 'error', message: 'D1 binding DB is not available' }

  const summary = summarizeHealth({ database })

  return {
    ...summary,
    generatedAt: now.toISOString(),
    release: sentryRelease(),
    window: {
      from: new Date((nowSeconds - DAY_SECONDS) * 1000).toISOString(),
      to: now.toISOString(),
    },
    metrics: database._tag === 'ok'
      ? database.value
      : null,
  }
}
