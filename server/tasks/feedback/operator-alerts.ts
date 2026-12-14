import type { FeedbackAlertDatabase, FeedbackAlertSweepResult, FeedbackEmailBinding } from '../../utils/feedback-operator-alert'
import { resolveCloudflareBindings, useCloudflareRuntimeConfig } from '@harlan-zw/nuxt-cloudflare/bindings'
// `#nuxtseo/nitro` is a virtual module re-exporting the Nitro runtime, the
// same import the rate-limit cleanup and nuxt-ai-ready tasks use.
import { defineTask } from '#nuxtseo/nitro'
import { sweepDueFeedbackAlerts } from '../../utils/feedback-operator-alert'

interface OperatorAlertsEnv {
  DB?: FeedbackAlertDatabase
  EMAIL?: FeedbackEmailBinding
}

export default defineTask<FeedbackAlertSweepResult>({
  meta: {
    name: 'feedback:operator-alerts',
    description: 'Retries undelivered feedback operator email alerts',
  },
  async run(event) {
    const env = resolveCloudflareBindings<OperatorAlertsEnv>(event)
    if (!env?.DB) {
      console.warn('[feedback] No database binding; skipped the operator alert retry sweep')
      return {
        result: {
          selected: 0,
          delivered: 0,
          retrying: 0,
          unreadable: 0,
        },
      }
    }

    const config = useCloudflareRuntimeConfig()
    const notifyTo = typeof config.feedbackNotifyTo === 'string'
      ? config.feedbackNotifyTo
      : undefined
    const notifyFrom = typeof config.feedbackNotifyFrom === 'string'
      ? config.feedbackNotifyFrom
      : undefined

    const result = await sweepDueFeedbackAlerts(env.DB, {
      mailer: env.EMAIL,
      notifyTo,
      notifyFrom,
      now: new Date(),
    })

    return { result }
  },
})
