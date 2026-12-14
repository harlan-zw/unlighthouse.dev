import type { H3Event } from 'h3'
import { createError } from 'h3'
import { defineCachedFunction } from 'nitro/cache'
import { useRuntimeConfig } from 'nuxt/server'
import { $fetch } from 'ofetch'
import { buildPsiRequestUrl, describePsiFailure, psiFailureErrorOptions } from '../../shared/psi-request'

const NEGATIVE_CACHE_TTL_MS = 5 * 60 * 1000
const NEGATIVE_CACHE_MAX_ENTRIES = 200

interface NegativeCacheEntry {
  expiresAt: number
  errorOptions: ReturnType<typeof psiFailureErrorOptions>
}

const psiNegativeCache = new Map<string, NegativeCacheEntry>()

function getNegativeCacheKey(url: string, strategy: 'mobile' | 'desktop'): string {
  return `${strategy}:${url}`
}

function readNegativeCache(key: string): NegativeCacheEntry | null {
  const entry = psiNegativeCache.get(key)
  if (!entry)
    return null
  if (Date.now() >= entry.expiresAt) {
    psiNegativeCache.delete(key)
    return null
  }
  // Refresh insertion order for LRU eviction.
  psiNegativeCache.delete(key)
  psiNegativeCache.set(key, entry)
  return entry
}

function writeNegativeCache(key: string, errorOptions: ReturnType<typeof psiFailureErrorOptions>): void {
  const now = Date.now()
  if (psiNegativeCache.has(key))
    psiNegativeCache.delete(key)

  while (psiNegativeCache.size >= NEGATIVE_CACHE_MAX_ENTRIES) {
    const oldestKey = psiNegativeCache.keys().next().value
    if (oldestKey === undefined)
      break
    psiNegativeCache.delete(oldestKey)
  }

  psiNegativeCache.set(key, {
    expiresAt: now + NEGATIVE_CACHE_TTL_MS,
    errorOptions,
  })
}

function shouldNegativeCachePsiFailure(error: unknown): boolean {
  const failure = describePsiFailure(error)
  return failure.statusCode === 502
    && (failure.upstreamStatus === 502 || failure.upstreamStatus === 504 || failure.upstreamStatus === null)
}

export function clearPsiNegativeCache(): void {
  psiNegativeCache.clear()
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function parsePSIResponse(response: unknown): PSIResult {
  const result = isRecord(response)
    ? response.lighthouseResult
    : undefined
  if (!isRecord(result) || !isRecord(result.audits) || !isRecord(result.categories) || result.runtimeError) {
    throw createError(psiFailureErrorOptions(undefined))
  }

  return response as PSIResult
}

const _fetchPSI = defineCachedFunction(async (url: string, strategy: 'mobile' | 'desktop', token: string) => {
  const negativeKey = getNegativeCacheKey(url, strategy)
  const cachedFailure = readNegativeCache(negativeKey)
  if (cachedFailure)
    throw createError(cachedFailure.errorOptions)

  const response = await $fetch<unknown>(buildPsiRequestUrl(url, strategy), {
    retry: 0,
    timeout: 120_000, // 2 min - PSI can be slow
    headers: { 'X-Goog-Api-Key': token },
  }).catch((error) => {
    // ofetch puts the full request URL in its message, so never forward it.
    const errorOptions = psiFailureErrorOptions(error)
    if (shouldNegativeCachePsiFailure(error))
      writeNegativeCache(negativeKey, errorOptions)
    throw createError(errorOptions)
  })
  psiNegativeCache.delete(negativeKey)
  return parsePSIResponse(response)
}, {
  // Leave time to store the result after the upstream deadline.
  maxResolveTime: 125,
  base: 'psi',
  swr: true,
  // Skip raw results cached before validation.
  getKey: (url: string, strategy: string) => `raw:v2:${strategy}:${url}`,
  maxAge: 60 * 60,
  staleMaxAge: 24 * 60 * 60,
})

export function fetchPSI(_event: H3Event, url: string, strategy: 'mobile' | 'desktop' = 'mobile') {
  const token = useRuntimeConfig().googleApiToken
  if (!token)
    throw createError({ message: 'NUXT_GOOGLE_API_TOKEN not configured', statusCode: 500 })

  return _fetchPSI(url, strategy, token)
}

// Extract framework from network requests
export function detectFramework(audits: PSIResult['lighthouseResult']['audits']): string | null {
  const networkRequests = audits['network-requests']?.details?.items as Array<{ url?: string }> | undefined
  const urlString = (networkRequests || []).map(r => r.url || '').join(' ')

  if (urlString.includes('/_nuxt/'))
    return 'nuxt'
  if (urlString.includes('/_next/'))
    return 'next'
  if (urlString.includes('/assets/') && urlString.includes('vite'))
    return 'vite'

  return null
}

// Extract full page screenshot
export function extractScreenshot(result: PSIResult) {
  const screenshot = result.lighthouseResult.fullPageScreenshot?.screenshot
  if (!screenshot?.data)
    return null

  return {
    data: screenshot.data,
    width: screenshot.width || 0,
    height: screenshot.height || 0,
  }
}

// Extract opportunities from audits
export function extractOpportunities(audits: PSIResult['lighthouseResult']['audits'], auditIds: string[]) {
  return auditIds
    .map((id) => {
      const audit = audits[id]
      if (!audit || audit.score === 1 || audit.score === null)
        return null

      return {
        id,
        title: audit.title,
        description: audit.description,
        displayValue: audit.displayValue || '',
        score: audit.score,
        savings: audit.details?.overallSavingsMs
          ? { ms: audit.details.overallSavingsMs, bytes: audit.details.overallSavingsBytes }
          : null,
      }
    })
    .filter(Boolean)
}

export interface PSIResult {
  loadingExperience?: Record<string, unknown>
  originLoadingExperience?: Record<string, unknown>
  lighthouseResult: {
    finalDisplayedUrl?: string
    fullPageScreenshot?: {
      screenshot?: {
        data?: string
        width?: number
        height?: number
      }
    }
    categories: {
      performance?: { score: number }
    }
    audits: Record<string, {
      score: number | null
      numericValue?: number
      displayValue?: string
      title?: string
      description?: string
      metricSavings?: any
      details?: {
        items?: Array<{
          node?: ElementNode
          element?: ElementNode
          type?: string
          snippet?: string
          nodeLabel?: string
          selector?: string
          boundingRect?: BoundingRect
        }>
        overallSavingsMs?: number
        overallSavingsBytes?: number
      }
    }>
  }
}

interface ElementNode {
  nodeLabel?: string
  nodeName?: string
  snippet?: string
  selector?: string
  path?: string
  boundingRect?: BoundingRect
}

interface BoundingRect {
  top: number
  right: number
  bottom: number
  left: number
  width: number
  height: number
}
