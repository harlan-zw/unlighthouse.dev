import type { RequestEvent } from 'nuxt/schema'
import type { ServerFetchResponse } from 'nuxt/server'
import { createError } from 'nuxt/server'
import { logger } from '~~/logger'

/** The portable request slice `serverFetch` needs. */
export type RouteRequest = Pick<RequestEvent, 'req' | 'context'>

export async function readRouteJson<Data>(request: Promise<ServerFetchResponse<Data>>): Promise<Data> {
  const response = await request
  if (!response.ok)
    throw createError({ status: response.status, statusText: response.statusText })
  return response.json()
}

interface ReadOptionalRouteJsonOptions {
  /** Route label named in the degradation warning. */
  label: string
  /** True while Nitro prerenders. Outside prerender the failure propagates. */
  prerendering?: boolean
}

/**
 * Read route JSON, degrading to undefined when the upstream route fails during prerender.
 *
 * The stats endpoints are prerendered through `$production.routeRules`, so an
 * unavailable upstream (stale credential, outage) fails the whole build. A
 * degraded snapshot keeps the build green. Live requests keep failing fast, so
 * the SWR cache never pins a degraded snapshot past its revalidate.
 */
export async function readOptionalRouteJson<Data>(
  request: Promise<ServerFetchResponse<Data>>,
  options: ReadOptionalRouteJsonOptions,
): Promise<Data | undefined> {
  try {
    return await readRouteJson(request)
  }
  catch (error) {
    if (!options.prerendering) {
      throw error
    }
    logger.warn(`[prerender] optional route data unavailable, degrading ${options.label}: ${error}`)
    return undefined
  }
}
