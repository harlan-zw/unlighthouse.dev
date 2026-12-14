import { z } from 'zod'
import { FEEDBACK_REASON_LABELS } from '../../types/schemas.ts'

// The operator alert for one feedback report: the email that tells the operator
// a visitor left a note.
//
// The feedback row is the outbox. The POST route writes an `Owed` marker in the
// same INSERT as the report, then attempts the send inline. Only a confirmed
// send transitions the marker to `Delivered`. There is no terminal failure
// state: an owed alert retries with exponential backoff (capped at 24h) until
// delivered.
//
// Each attempt is claimed BEFORE the send via compare-and-set on `attempts`.
// That prevents two concurrent dispatchers from sending duplicate emails and
// counts attempts even if an isolate dies mid-send. Rows stored before the
// marker existed carry no marker and are never selected by the sweep.

export type FeedbackAlertSource = 'site' | 'tool'

export interface FeedbackEmailMessage {
  from: string | { email: string, name: string }
  to: string
  subject: string
  html: string
  text: string
}

export interface FeedbackEmailBinding {
  send: (message: FeedbackEmailMessage) => Promise<{ messageId: string }>
}

export interface FeedbackAlertStatement {
  first: {
    <T = unknown>(colName: string): Promise<T | null>
    <T = Record<string, unknown>>(): Promise<T | null>
  }
  all: <T = Record<string, unknown>>() => Promise<{ results: T[] }>
  run: () => Promise<{ meta: { changes: number } }>
}

/** The slice of D1 this store uses, so tests can supply real SQLite directly. */
export interface FeedbackAlertDatabase {
  prepare: (sql: string) => {
    bind: (...values: unknown[]) => FeedbackAlertStatement
  }
}

/** From this many prior attempts on, every further attempt logs an overdue error. */
const OVERDUE_AFTER_ATTEMPTS = 8
/** First retry waits 10 minutes so the inline send can finish before the sweep runs. */
const FIRST_RETRY_DELAY_MS = 10 * 60_000
const MAX_RETRY_DELAY_MS = 24 * 60 * 60_000
const SWEEP_BATCH = 25
const ADMIN_URL = 'https://unlighthouse.dev/admin'
const SENDER_NAME = 'Unlighthouse Feedback'

const owedMarkerSchema = z.object({
  _tag: z.literal('Owed'),
  source: z.enum(['site', 'tool']),
  attempts: z.number().int().nonnegative(),
  /** Epoch ms. The sweep starts no attempt before it. */
  nextAttemptAt: z.number(),
  lastError: z.string().optional(),
})

type OwedMarker = z.infer<typeof owedMarkerSchema>

export type FeedbackOperatorAlert
  = | OwedMarker
    | {
      readonly _tag: 'Delivered'
      readonly source: FeedbackAlertSource
      readonly attempts: number
      readonly messageId: string
    }

export type FeedbackAlertAttempt
  = | { readonly _tag: 'Delivered', readonly messageId: string }
    | { readonly _tag: 'Retrying', readonly attempts: number, readonly error: string }
    /** Nothing owed: no marker, already delivered, unreadable JSON, or a concurrent attempt won the claim. */
    | { readonly _tag: 'NotOwed' }
    /** Owed, but the next attempt is not due yet. */
    | { readonly _tag: 'NotDue' }

export interface FeedbackAlertEmailInput {
  feedbackId: string
  source: FeedbackAlertSource
  path: string
  comment: string | null
  toolId?: string | null
  reason?: string | null
  context?: Record<string, unknown> | null
}

export interface FeedbackAlertSweepResult {
  selected: number
  delivered: number
  retrying: number
  unreadable: number
}

interface StoredFeedbackRow {
  id: string
  path: string
  comment: string | null
  metadata: string | null
}

/**
 * Lenient junk filter for the operator email only; every comment is still
 * stored in D1. Drops obvious noise ("sssss", "terst", "yo") while letting
 * short useful notes ("links are broken") through.
 */
export function isQualityComment(comment?: string | null): boolean {
  if (!comment)
    return false
  const t = comment.trim()
  if (t.length < 10)
    return false
  if (/^(.)\1+$/.test(t))
    return false
  const words = t.split(/\s+/).filter(w => w.length > 1)
  return words.length >= 2 || t.length >= 20
}

/** Delay before the next attempt, after `attempts` attempts were claimed. */
function retryDelayMs(attempts: number): number {
  return Math.min(FIRST_RETRY_DELAY_MS * 2 ** Math.max(0, attempts - 1), MAX_RETRY_DELAY_MS)
}

/** The marker the feedback route writes into `feedback.metadata.operatorAlert` with the row. */
export function owedFeedbackOperatorAlert(source: FeedbackAlertSource, now: Date): FeedbackOperatorAlert {
  return {
    _tag: 'Owed',
    source,
    attempts: 0,
    nextAttemptAt: now.getTime() + FIRST_RETRY_DELAY_MS,
  }
}

function escHtml(value: string): string {
  return value.replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    '\'': '&#39;',
  }[ch]!))
}

// Strip CR, LF, and other ASCII control characters so untrusted paths or
// tool identifiers can never break out of email header lines.
function sanitizeHeaderText(value: string, maxLength = 120): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u001F\u007F]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength)
}

function parseMetadata(raw: string | null): Record<string, unknown> | null {
  if (!raw)
    return null
  try {
    const parsed: unknown = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null
  }
  catch {
    return null
  }
}

function readOwed(metadata: Record<string, unknown> | null): OwedMarker | null {
  const parsed = owedMarkerSchema.safeParse(metadata?.operatorAlert)
  return parsed.success ? parsed.data : null
}

function readString(metadata: Record<string, unknown> | null, key: string): string | null {
  const value = metadata?.[key]
  return typeof value === 'string' && value.trim()
    ? value
    : null
}

function extractSafeContextFacts(metadata: Record<string, unknown> | null): Array<{ label: string, value: string }> {
  if (!metadata)
    return []
  const reserved = new Set([
    'operatorAlert',
    'toolId',
    'thumbFeedbackId',
    'reason',
  ])
  const facts: Array<{ label: string, value: string }> = []
  for (const [key, value] of Object.entries(metadata)) {
    if (reserved.has(key) || value === null || value === undefined)
      continue
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      facts.push({
        label: key,
        value: String(value).slice(0, 300),
      })
    }
    else if (Array.isArray(value)) {
      const items = value
        .filter(item => typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean')
        .map(item => String(item))
      if (items.length) {
        facts.push({
          label: key,
          value: items.join(', ').slice(0, 300),
        })
      }
    }
  }
  return facts
}

function formatFeedbackReason(reason?: string | null): string | null {
  const trimmed = reason?.trim()
  if (!trimmed)
    return null
  return Object.hasOwn(FEEDBACK_REASON_LABELS, trimmed)
    ? FEEDBACK_REASON_LABELS[trimmed as keyof typeof FEEDBACK_REASON_LABELS]
    : trimmed
}

/** Renders sanitized HTML and plain-text email bodies for one feedback submission. */
export function renderFeedbackAlertEmail(input: FeedbackAlertEmailInput): { subject: string, html: string, text: string } {
  const isTool = input.source === 'tool'
  const safePath = sanitizeHeaderText(input.path, 120) || '/'
  const subject = sanitizeHeaderText(
    isTool
      ? `Unlighthouse tool feedback \u00B7 ${safePath}`
      : `Unlighthouse feedback \u00B7 ${safePath}`,
    200,
  )
  const heading = isTool
    ? 'New tool feedback on Unlighthouse'
    : 'New site feedback on Unlighthouse'
  const commentText = input.comment?.trim() || 'No comment provided.'
  const reasonLabel = formatFeedbackReason(input.reason ?? readString(input.context ?? null, 'reason'))

  const facts: Array<{ label: string, value: string }> = [
    { label: 'Page', value: input.path },
    ...(input.toolId
      ? [
          { label: 'Tool', value: input.toolId },
        ]
      : []),
    ...(reasonLabel
      ? [
          { label: 'Reason', value: reasonLabel },
        ]
      : []),
    { label: 'Feedback ID', value: input.feedbackId },
    { label: 'Triage', value: ADMIN_URL },
    ...extractSafeContextFacts(input.context ?? null),
  ]

  const factRowsHtml = facts
    .map(row => `<tr>
      <td style="padding:6px 12px 6px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:11px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#64748b;vertical-align:top;white-space:nowrap">${escHtml(row.label)}</td>
      <td style="padding:6px 0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;color:#0f172a;vertical-align:top;overflow-wrap:anywhere">${escHtml(row.value)}</td>
    </tr>`)
    .join('')

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:24px 16px;background:#f8fafc;color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;border-collapse:collapse;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">
          <tr>
            <td style="padding:24px 24px 12px">
              <div style="font-size:11px;font-weight:600;letter-spacing:0.05em;text-transform:uppercase;color:#475569;margin-bottom:6px">${escHtml(isTool ? 'Tool feedback' : 'Site feedback')}</div>
              <h1 style="margin:0;font-size:18px;line-height:1.35;color:#0f172a">${escHtml(heading)}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 24px 16px">
              <div style="padding:14px 16px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0;font-size:14px;line-height:1.6;color:#0f172a;white-space:pre-wrap;overflow-wrap:anywhere">${escHtml(commentText)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:0 24px 24px">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">${factRowsHtml}</table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`

  const textLines = [
    isTool ? 'Tool feedback' : 'Site feedback',
    heading,
    '',
    commentText,
    '',
    ...facts.map(row => `${row.label}: ${row.value}`),
  ]

  return { subject, html, text: `${textLines.join('\n')}\n` }
}

const SELECT_ROW_SQL = 'SELECT id, path, comment, metadata FROM feedback WHERE id = ?1'

// Guard every `json_extract` with `json_valid(metadata)` so a single malformed
// JSON row can never break CAS updates or the scheduled sweep query.
const TRANSITION_MARKER_SQL = `
UPDATE feedback
SET metadata = json_set(coalesce(metadata, '{}'), '$.operatorAlert', json(?1))
WHERE id = ?2
  AND CASE WHEN json_valid(metadata) THEN json_extract(metadata, '$.operatorAlert._tag') END = 'Owed'
  AND CASE WHEN json_valid(metadata) THEN json_extract(metadata, '$.operatorAlert.attempts') END = ?3
`

const COUNT_UNREADABLE_SQL = `
SELECT count(*) AS count
FROM feedback
WHERE metadata IS NOT NULL AND NOT json_valid(metadata)
`

const SELECT_DUE_ALERTS_SQL = `
SELECT id
FROM feedback
WHERE CASE WHEN json_valid(metadata) THEN json_extract(metadata, '$.operatorAlert._tag') END = 'Owed'
  AND CASE WHEN json_valid(metadata) THEN json_extract(metadata, '$.operatorAlert.nextAttemptAt') END <= ?1
ORDER BY CASE WHEN json_valid(metadata) THEN json_extract(metadata, '$.operatorAlert.nextAttemptAt') END ASC, id ASC
LIMIT ?2
`

async function transitionMarker(
  db: FeedbackAlertDatabase,
  feedbackId: string,
  fromAttempts: number,
  next: FeedbackOperatorAlert,
): Promise<boolean> {
  const { meta } = await db
    .prepare(TRANSITION_MARKER_SQL)
    .bind(JSON.stringify(next), feedbackId, fromAttempts)
    .run()
  return meta.changes > 0
}

type SendOutcome
  = | { readonly _tag: 'Sent', readonly messageId: string }
    | { readonly _tag: 'Failed', readonly error: unknown }

async function sendAlertEmail(input: {
  mailer: FeedbackEmailBinding | undefined
  notifyTo: string | undefined
  notifyFrom: string | undefined
  row: StoredFeedbackRow
  source: FeedbackAlertSource
  metadata: Record<string, unknown> | null
}): Promise<SendOutcome> {
  const to = input.notifyTo?.trim()
  const from = input.notifyFrom?.trim()
  if (!to) {
    return {
      _tag: 'Failed',
      error: new Error('feedbackNotifyTo is not configured'),
    }
  }
  if (!from) {
    return {
      _tag: 'Failed',
      error: new Error('feedbackNotifyFrom is not configured'),
    }
  }
  if (!input.mailer) {
    return {
      _tag: 'Failed',
      error: new Error('Cloudflare EMAIL binding is not configured'),
    }
  }

  const rendered = renderFeedbackAlertEmail({
    feedbackId: input.row.id,
    source: input.source,
    path: input.row.path,
    comment: input.row.comment,
    toolId: readString(input.metadata, 'toolId'),
    reason: readString(input.metadata, 'reason'),
    context: input.metadata,
  })

  try {
    const result = await input.mailer.send({
      from: { email: from, name: SENDER_NAME },
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })
    return { _tag: 'Sent', messageId: result.messageId || 'sent' }
  }
  catch (error) {
    return { _tag: 'Failed', error }
  }
}

/**
 * Makes one CAS-guarded attempt at the operator email alert for a stored
 * feedback row. Never throws for an email send failure; returns the outcome.
 */
export async function attemptFeedbackOperatorAlert(
  db: FeedbackAlertDatabase,
  input: {
    feedbackId: string
    mailer: FeedbackEmailBinding | undefined
    notifyTo: string | undefined
    notifyFrom: string | undefined
    now: Date
  },
): Promise<FeedbackAlertAttempt> {
  const row = await db.prepare(SELECT_ROW_SQL).bind(input.feedbackId).first<StoredFeedbackRow>()
  const metadata = row
    ? parseMetadata(row.metadata)
    : null
  const owed = readOwed(metadata)
  if (!row || !owed)
    return { _tag: 'NotOwed' }

  // Retries wait for their scheduled slot. Only the inline first attempt
  // (`attempts === 0`) runs before `nextAttemptAt`.
  if (owed.attempts > 0 && owed.nextAttemptAt > input.now.getTime())
    return { _tag: 'NotDue' }

  const attempts = owed.attempts + 1
  const claimed: OwedMarker = {
    ...owed,
    attempts,
    nextAttemptAt: input.now.getTime() + retryDelayMs(attempts),
  }
  if (!await transitionMarker(db, row.id, owed.attempts, claimed))
    return { _tag: 'NotOwed' }

  if (owed.attempts >= OVERDUE_AFTER_ATTEMPTS) {
    console.error('[feedback] operator alert overdue', {
      feedbackId: row.id,
      source: owed.source,
      attempt: attempts,
      lastError: owed.lastError ?? 'Earlier attempts did not finish',
    })
  }

  const outcome = await sendAlertEmail({
    mailer: input.mailer,
    notifyTo: input.notifyTo,
    notifyFrom: input.notifyFrom,
    row,
    source: owed.source,
    metadata,
  })

  if (outcome._tag === 'Sent') {
    const won = await transitionMarker(db, row.id, attempts, {
      _tag: 'Delivered',
      source: owed.source,
      attempts,
      messageId: outcome.messageId,
    })
    return won
      ? { _tag: 'Delivered', messageId: outcome.messageId }
      : { _tag: 'NotOwed' }
  }

  const errorMessage = outcome.error instanceof Error
    ? outcome.error.message
    : String(outcome.error)
  if (!await transitionMarker(db, row.id, attempts, { ...claimed, lastError: errorMessage }))
    return { _tag: 'NotOwed' }
  console.warn('[feedback] operator alert failed; will retry', {
    feedbackId: row.id,
    source: owed.source,
    attempt: attempts,
    error: errorMessage,
  })
  return { _tag: 'Retrying', attempts, error: errorMessage }
}

/**
 * Inline wrapper for the POST route: never rejects so a delivery or database
 * fault after the feedback insert can never fail the user's submission.
 */
export async function deliverFeedbackAlertInline(
  db: FeedbackAlertDatabase | null,
  input: {
    feedbackId: string
    mailer: FeedbackEmailBinding | undefined
    notifyTo: string | undefined
    notifyFrom: string | undefined
    now: Date
  },
): Promise<FeedbackAlertAttempt | null> {
  if (!db)
    return null
  return attemptFeedbackOperatorAlert(db, input).catch((error: unknown) => {
    console.warn('[feedback] inline operator alert failed; scheduled task will retry', {
      feedbackId: input.feedbackId,
      error: error instanceof Error
        ? error.message
        : String(error),
    })
    return null
  })
}

/** Counts rows whose metadata column SQLite cannot parse as valid JSON. */
export async function countUnreadableFeedbackRows(db: FeedbackAlertDatabase): Promise<number> {
  const count = await db.prepare(COUNT_UNREADABLE_SQL).bind().first<number>('count')
  return count ?? 0
}

/** Selects owed alerts whose next retry slot is due, most overdue first. */
export async function selectDueFeedbackAlerts(db: FeedbackAlertDatabase, now: Date): Promise<string[]> {
  const { results } = await db
    .prepare(SELECT_DUE_ALERTS_SQL)
    .bind(now.getTime(), SWEEP_BATCH)
    .all<{ id: string }>()
  return results.map(row => row.id)
}

/** Runs one scheduled retry sweep over all due feedback operator alerts. */
export async function sweepDueFeedbackAlerts(
  db: FeedbackAlertDatabase,
  input: {
    mailer: FeedbackEmailBinding | undefined
    notifyTo: string | undefined
    notifyFrom: string | undefined
    now: Date
  },
): Promise<FeedbackAlertSweepResult> {
  const unreadable = await countUnreadableFeedbackRows(db)
  if (unreadable > 0) {
    console.warn(`[feedback] ${unreadable} feedback row(s) have metadata SQLite cannot read as JSON`)
  }

  const ids = await selectDueFeedbackAlerts(db, input.now)
  let delivered = 0
  let retrying = 0

  for (const feedbackId of ids) {
    const attempt = await attemptFeedbackOperatorAlert(db, {
      feedbackId,
      mailer: input.mailer,
      notifyTo: input.notifyTo,
      notifyFrom: input.notifyFrom,
      now: input.now,
    })
    if (attempt._tag === 'Delivered')
      delivered++
    else if (attempt._tag === 'Retrying')
      retrying++
  }

  return {
    selected: ids.length,
    delivered,
    retrying,
    unreadable,
  }
}
