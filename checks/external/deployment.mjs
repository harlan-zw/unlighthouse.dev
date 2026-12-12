import { defineExternalCheck, pass, unavailable } from '@harlan-zw/nuxt-checkin/external'
import { deployment, isUnavailableError } from '../lib/commands.mjs'

export default defineExternalCheck({
  id: 'site.deployment',
  async run(context) {
    try {
      const latest = await deployment(context)
      return latest.versionId
        ? pass({ latest })
        : unavailable('A single deployed Worker version is unavailable.')
    }
    catch (error) {
      if (isUnavailableError(error))
        return unavailable(error.message)
      throw error
    }
  },
})
