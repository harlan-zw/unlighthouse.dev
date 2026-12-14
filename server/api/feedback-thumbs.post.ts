import type { ThumbsFeedbackResponse } from '~~/types/schemas'
import { eq, sql } from 'drizzle-orm'
import { createError, defineEventHandler, getHeader, readValidatedBody } from 'h3'
import { ThumbsFeedbackSchema } from '~~/types/schemas'
import { getSessionId } from '#server/utils/analytics'
import { feedback } from '../database/schema'
import { getD1, getDB } from '../utils/db'
import { resolveFeedbackPath, sanitizeFeedbackContext, updateFeedbackThumbReason } from '../utils/feedback-thumbs'
import { checkFeedbackRateLimit } from '../utils/rate-limit'

export default defineEventHandler(async (event): Promise<ThumbsFeedbackResponse> => {
  await checkFeedbackRateLimit(event)
  const { thumbs, path: explicitPath, toolId, feedbackId: existingFeedbackId, reason, context } = await readValidatedBody(event, ThumbsFeedbackSchema.parse)
  const path = resolveFeedbackPath({
    toolId,
    path: explicitPath,
    referer: getHeader(event, 'Referer'),
  })
  const isReasonUpdate = Boolean(existingFeedbackId && reason && thumbs === 'down')
  const feedbackId = isReasonUpdate
    ? existingFeedbackId!
    : crypto.randomUUID()

  if (!import.meta.dev) {
    const db = getDB(event)

    if (isReasonUpdate) {
      const d1 = getD1(event)
      if (!d1)
        throw createError({ statusCode: 500, message: 'Database not available' })

      const updated = await updateFeedbackThumbReason(d1, {
        feedbackId,
        path,
        reason: reason!,
        now: new Date(),
      }).catch((err) => {
        console.error('Failed to update feedback reason:', err)
        throw createError({ statusCode: 500, message: 'Failed to save feedback' })
      })

      if (updated._tag === 'Err')
        throw createError({ statusCode: 404, message: 'Feedback entry not found' })
    }
    else {
      const session = await getUserSession(event).catch((error) => {
        console.warn('[feedback] Failed to read the user session; recording anonymous feedback', error)
        return null
      })

      await db.insert(feedback).values({
        id: feedbackId,
        path,
        thumb: thumbs,
        metadata: {
          ...sanitizeFeedbackContext(context),
          toolId,
          ...(reason
            ? { reason }
            : {}),
        },
        userId: (session?.user as Record<string, string> | undefined)?.id || null,
        sessionId: getSessionId(event),
      }).catch((err) => {
        console.error('Failed to save thumbs feedback:', err)
        throw createError({ statusCode: 500, message: 'Failed to save feedback' })
      })
    }

    const rows = await db.select({
      thumb: feedback.thumb,
      count: sql<number>`count(*)`.as('count'),
    }).from(feedback).where(eq(feedback.path, path)).groupBy(feedback.thumb)

    const stats = { up: 0, down: 0 }
    for (const row of rows) {
      if (row.thumb === 'up' || row.thumb === 'down')
        stats[row.thumb] = row.count
    }

    return { feedbackId, thumbs, stats }
  }

  return {
    feedbackId,
    thumbs,
    stats: {
      up: thumbs === 'up'
        ? 1
        : 0,
      down: thumbs === 'down'
        ? 1
        : 0,
    },
  }
})
