import type { CommentFeedbackResponse } from '~~/types/schemas'
import type { FeedbackAlertSource, FeedbackEmailBinding } from '../utils/feedback-operator-alert'
import { createError, defineEventHandler, getHeader, readValidatedBody } from 'h3'
import { useRuntimeConfig } from 'nuxt/server'
import { CommentFeedbackSchema } from '~~/types/schemas'
import { getSessionId } from '#server/utils/analytics'
import { feedback } from '../database/schema'
import { getD1, getDB } from '../utils/db'
import {
  deliverFeedbackAlertInline,
  isQualityComment,
  owedFeedbackOperatorAlert,
} from '../utils/feedback-operator-alert'
import { resolveFeedbackPath, sanitizeFeedbackContext } from '../utils/feedback-thumbs'
import { checkFeedbackRateLimit } from '../utils/rate-limit'
import { getWorkerEnv } from '../utils/worker-env'

export default defineEventHandler(async (event): Promise<CommentFeedbackResponse> => {
  await checkFeedbackRateLimit(event)
  const { comment, path: explicitPath, toolId, thumbFeedbackId, reason, context } = await readValidatedBody(event, CommentFeedbackSchema.parse)
  const path = resolveFeedbackPath({
    toolId,
    path: explicitPath,
    referer: getHeader(event, 'Referer'),
  })
  const feedbackId = crypto.randomUUID()

  if (!import.meta.dev) {
    const session = await getUserSession(event).catch((error) => {
      console.warn('[feedback] Failed to read the user session; recording anonymous feedback', error)
      return null
    })

    const config = useRuntimeConfig()
    const notifyTo = typeof config.feedbackNotifyTo === 'string'
      ? config.feedbackNotifyTo
      : undefined
    const notifyFrom = typeof config.feedbackNotifyFrom === 'string'
      ? config.feedbackNotifyFrom
      : undefined
    const source: FeedbackAlertSource = toolId ? 'tool' : 'site'
    const now = new Date()
    const owesAlert = Boolean(notifyTo?.trim()) && isQualityComment(comment)

    const db = getDB(event)
    await db.insert(feedback).values({
      id: feedbackId,
      path,
      comment,
      metadata: {
        ...sanitizeFeedbackContext(context),
        toolId,
        thumbFeedbackId,
        ...(reason
          ? { reason }
          : {}),
        ...(owesAlert
          ? {
              operatorAlert: owedFeedbackOperatorAlert(source, now),
            }
          : {}),
      },
      userId: (session?.user as Record<string, string> | undefined)?.id || null,
      sessionId: getSessionId(event),
    }).catch((err) => {
      console.error('Failed to save comment feedback:', err)
      throw createError({ statusCode: 500, message: 'Failed to save feedback' })
    })

    // A delivery failure must never fail the submission: the report is stored
    // with an `Owed` marker and retried by `feedback:operator-alerts`.
    if (owesAlert) {
      const mailer = getWorkerEnv<{ EMAIL: FeedbackEmailBinding }>(event)?.EMAIL
      await deliverFeedbackAlertInline(getD1(event), {
        feedbackId,
        mailer,
        notifyTo,
        notifyFrom,
        now,
      })
    }
  }

  return { feedbackId, linkedFeedbackId: thumbFeedbackId }
})
