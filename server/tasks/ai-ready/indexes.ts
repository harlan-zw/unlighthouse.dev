import type { D1Database } from '@cloudflare/workers-types'
import { defineTask } from '#nuxtseo/nitro'

interface IndexTaskContext {
  cloudflare?: {
    env?: { DB?: D1Database }
  }
}

const pendingRouteIndex = 'idx_ai_ready_pages_indexed_error_route'

export default defineTask<{ indexReady: boolean }>({
  meta: {
    name: 'ai-ready:indexes',
    description: 'Ensures the pending AI Ready route index exists',
  },
  async run(event) {
    const { DB } = (event.context as IndexTaskContext).cloudflare?.env ?? {}
    if (!DB) {
      return {
        result: { indexReady: false },
      }
    }

    const { results } = await DB.prepare('PRAGMA index_list("ai_ready_pages")').all<{ name: string }>()
    // Nuxt AI Ready creates the table with unique indexes during initialization.
    if (!results.length) {
      return {
        result: { indexReady: false },
      }
    }

    if (!results.some(index => index.name === pendingRouteIndex)) {
      await DB.prepare(`CREATE INDEX IF NOT EXISTS ${pendingRouteIndex} ON ai_ready_pages(indexed, is_error, route)`).run()
    }
    return {
      result: { indexReady: true },
    }
  },
})
