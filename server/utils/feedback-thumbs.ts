import type { FeedbackReason } from '../../types/schemas.ts'
import { parseURL } from 'ufo'

/** The slice of D1 needed to tag an existing thumbs-down row with a reason. */
export interface FeedbackThumbsDatabase {
  prepare: (sql: string) => {
    bind: (...values: unknown[]) => {
      run: () => Promise<{ meta: { changes: number } }>
    }
  }
}

export type FeedbackThumbReasonResult
  = | { readonly _tag: 'Ok', readonly feedbackId: string, readonly reason: FeedbackReason }
    | { readonly _tag: 'Err', readonly reason: 'not-found' }

/** A thumbs-down row can receive a structured reason for 30 minutes after creation. */
const THUMB_REASON_WINDOW_SECONDS = 30 * 60

const UPDATE_THUMB_REASON_SQL = `
UPDATE feedback
SET metadata = json_set(
  CASE WHEN metadata IS NOT NULL AND json_valid(metadata) THEN metadata ELSE '{}' END,
  '$.reason',
  ?1
)
WHERE id = ?2
  AND path = ?3
  AND thumb = 'down'
  AND created_at >= ?4
`

/**
 * Normalizes a feedback target path.
 *
 * Tool feedback keeps its bare canonical `toolId` to match admin and check-in
 * aggregations. Doc paths always normalize to a single leading `/` with no
 * trailing slash (except `/`).
 */
export function resolveFeedbackPath(input: {
  toolId?: string | null
  path?: string | null
  referer?: string | null
}): string {
  const toolId = input.toolId?.trim()
  if (toolId)
    return toolId

  const raw = input.path?.trim() || input.referer?.trim() || '/'
  const pathname = parseURL(raw).pathname || '/'
  const collapsed = `/${pathname}`.replace(/\/+/g, '/')
  return collapsed.length > 1
    ? collapsed.replace(/\/+$/, '')
    : '/'
}

/** Server-owned metadata keys that untrusted client `context` must never overwrite. */
const RESERVED_METADATA_KEYS = new Set([
  'reason',
  'operatorAlert',
  'toolId',
  'thumbFeedbackId',
])

/** Drops server-owned keys from client context before storing into `feedback.metadata`. */
export function sanitizeFeedbackContext(context?: Record<string, unknown>): Record<string, unknown> {
  if (!context)
    return {}
  const cleaned: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(context)) {
    if (!RESERVED_METADATA_KEYS.has(key))
      cleaned[key] = value
  }
  return cleaned
}

/**
 * Attaches or updates `metadata.reason` on a recent matching thumbs-down row
 * without inserting a duplicate thumb entry.
 */
export async function updateFeedbackThumbReason(
  db: FeedbackThumbsDatabase,
  input: {
    feedbackId: string
    path: string
    reason: FeedbackReason
    now?: Date
  },
): Promise<FeedbackThumbReasonResult> {
  const nowSec = Math.floor((input.now ?? new Date()).getTime() / 1000)
  const earliestCreatedAt = nowSec - THUMB_REASON_WINDOW_SECONDS
  const { meta } = await db
    .prepare(UPDATE_THUMB_REASON_SQL)
    .bind(input.reason, input.feedbackId, input.path, earliestCreatedAt)
    .run()

  if (meta.changes === 0)
    return { _tag: 'Err', reason: 'not-found' }

  return {
    _tag: 'Ok',
    feedbackId: input.feedbackId,
    reason: input.reason,
  }
}
