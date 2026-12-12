import { defineExternalCheck, pass, unavailable, warn } from '@harlan-zw/nuxt-checkin/external'
import { deployment, isStagedPulldCheckout, isUnavailableError } from '../lib/commands.mjs'

export default defineExternalCheck({
  id: 'site.deployment',
  async run(context) {
    try {
      const latest = await deployment(context)
      if (!latest.versionId)
        return unavailable('A single deployed Worker version is unavailable.')
      if (isStagedPulldCheckout(context) && !latest.approxDeployedSha) {
        return {
          ...warn('Deployed commit SHA could not be read from the active Worker version tag.', { latest }),
          coverage: 'incomplete',
        }
      }
      return pass({ latest })
    }
    catch (error) {
      if (isUnavailableError(error))
        return unavailable(error.message)
      throw error
    }
  },
})
