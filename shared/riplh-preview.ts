import type { AuditResult, FullAuditOutput } from 'riplh'
import { classifyResource } from './page-weight.ts'

export type RiplhMetricRating = 'good' | 'needs-improvement' | 'poor'

export interface RiplhPreviewMetric {
  value: number
  displayValue: string
  score: number
  rating: RiplhMetricRating
}

export interface RiplhPreviewLcpPhase {
  id: string
  label: string
  duration: number
}

export interface RiplhPreviewLcpElement {
  tagName: string
  snippet: string
  selector: string
  type: 'image' | 'video' | 'svg' | 'text'
  src?: string
}

export interface RiplhPreviewResource {
  type: string
  label: string
  count: number
  size: number
}

export interface RiplhPreviewLargestResource {
  url: string
  size: number
  type: string
}

export interface RiplhPreviewThirdParty {
  entity: string
  category?: string
  size: number
  requests: number
}

export interface RiplhPreviewUnsizedImage {
  url: string
  snippet: string
  selector: string
}

export interface RiplhPreviewFontDisplayIssue {
  fontFamily: string
  fontDisplay: string
}

export interface RiplhPreviewOpportunityItem {
  url?: string
  snippet?: string
  wastedBytes?: number
  totalBytes?: number
}

export interface RiplhPreviewOpportunity {
  id: string
  title: string
  description: string
  displayValue: string
  score: number | null
  items?: RiplhPreviewOpportunityItem[]
}

export interface RiplhPreviewNeedsBrowser {
  emptySpaShell: boolean
  heavyJsTbtRisk: boolean
  predictedTbtMs: number
}

export interface RiplhPreviewResponse {
  source: 'riplh'
  url: string
  fetchedUrl: string
  timestamp: number
  strategy: 'mobile' | 'desktop'
  framework: string | null
  performanceScore: number | null
  metrics: {
    fcp: RiplhPreviewMetric | null
    lcp: RiplhPreviewMetric | null
    ttfb: RiplhPreviewMetric | null
  }
  lcp: {
    value: number | null
    displayValue: string
    score: number | null
    phases: RiplhPreviewLcpPhase[]
    element: RiplhPreviewLcpElement | null
  }
  resources: RiplhPreviewResource[]
  largestResources: RiplhPreviewLargestResource[]
  totalSize: number
  totalRequests: number
  thirdParties: RiplhPreviewThirdParty[]
  unusedCssBytes: number
  unsizedImages: RiplhPreviewUnsizedImage[]
  fontDisplayIssues: RiplhPreviewFontDisplayIssue[]
  clsFloor: number | null
  opportunities: RiplhPreviewOpportunity[]
  needsBrowser: RiplhPreviewNeedsBrowser
}

const TAG_RE = /^<([a-z][a-z0-9-]*)/i
const IMG_SRC_RE = /(?<![\w-])src\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'>]+))/i

const THRESHOLDS = {
  fcp: { good: 1800, poor: 3000 },
  lcp: { good: 2500, poor: 4000 },
  ttfb: { good: 800, poor: 1800 },
} as const

const SUBPART_ID_MAP: Record<string, string> = {
  'time to first byte': 'timeToFirstByte',
  'resource load delay': 'resourceLoadDelay',
  'resource load duration': 'resourceLoadDuration',
  'element render delay': 'elementRenderDelay',
}

const OPPORTUNITY_AUDIT_IDS = [
  'render-blocking-insight',
  'unused-css-rules',
  'image-delivery-insight',
  'unminified-css',
  'unminified-javascript',
  'server-response-time',
] as const

const RESOURCE_URL_AUDIT_IDS = [
  'total-byte-weight',
  'render-blocking-insight',
  'unused-css-rules',
  'image-delivery-insight',
  'unminified-css',
  'unminified-javascript',
  'cache-insight',
  'duplicated-javascript-insight',
  'legacy-javascript-insight',
] as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function getAuditItems(audit: AuditResult | undefined): Record<string, unknown>[] {
  const items = audit?.details?.items
  if (!Array.isArray(items))
    return []
  return items.filter(isRecord)
}

function getMetricRating(value: number, metric: keyof typeof THRESHOLDS): RiplhMetricRating {
  const { good, poor } = THRESHOLDS[metric]
  if (value <= good)
    return 'good'
  if (value <= poor)
    return 'needs-improvement'
  return 'poor'
}

function formatDurationMs(value: number): string {
  if (value >= 1000)
    return `${(value / 1000).toFixed(1)} s`
  return `${Math.round(value)} ms`
}

function extractMetric(
  audit: AuditResult | undefined,
  metric: keyof typeof THRESHOLDS,
): RiplhPreviewMetric | null {
  if (!audit || typeof audit.numericValue !== 'number' || !Number.isFinite(audit.numericValue))
    return null

  const value = Math.round(audit.numericValue)
  const rating = getMetricRating(value, metric)
  const score = typeof audit.score === 'number' && Number.isFinite(audit.score)
    ? Math.round(audit.score * 100)
    : rating === 'good'
      ? 100
      : rating === 'needs-improvement'
        ? 60
        : 20

  const rawDisplay = audit.displayValue?.trim()
  const displayValue = metric === 'ttfb' || !rawDisplay
    ? formatDurationMs(value)
    : rawDisplay

  return {
    value,
    displayValue,
    score,
    rating,
  }
}

export function extractSrcFromSnippet(snippet: string): string | undefined {
  const match = snippet.match(IMG_SRC_RE)
  const src = (match?.[1] ?? match?.[2] ?? match?.[3] ?? '').trim()
  return src || undefined
}

function normalizePhaseId(raw: string): string {
  const lower = raw.trim().toLowerCase()
  if (SUBPART_ID_MAP[lower])
    return SUBPART_ID_MAP[lower]
  return lower.replace(/[^a-z0-9]+(.)/g, (_, ch: string) => ch.toUpperCase()).replace(/[^a-z0-9]/gi, '')
}

function extractLcpPhases(audit: AuditResult | undefined): RiplhPreviewLcpPhase[] {
  const items = getAuditItems(audit)
  if (!items.length)
    return []

  const phases: RiplhPreviewLcpPhase[] = []

  // riplh perf.rs emits flat table rows: { subpart: string, duration: number }
  for (const item of items) {
    if (typeof item.subpart === 'string' && typeof item.duration === 'number' && Number.isFinite(item.duration)) {
      const label = typeof item.label === 'string' && item.label.trim()
        ? item.label.trim()
        : item.subpart.trim()
      phases.push({
        id: normalizePhaseId(item.subpart),
        label,
        duration: Math.round(item.duration),
      })
      continue
    }

    // Fallback for nested Lighthouse table structure: { type: 'table', items: [...] }
    if (item.type === 'table' && Array.isArray(item.items)) {
      for (const sub of item.items) {
        if (!isRecord(sub))
          continue
        if (typeof sub.subpart === 'string' && typeof sub.duration === 'number' && Number.isFinite(sub.duration)) {
          const label = typeof sub.label === 'string' && sub.label.trim()
            ? sub.label.trim()
            : sub.subpart.trim()
          phases.push({
            id: normalizePhaseId(sub.subpart),
            label,
            duration: Math.round(sub.duration),
          })
        }
      }
    }
  }

  return phases
}

function extractNodeFromItems(items: Record<string, unknown>[]): Record<string, unknown> | null {
  for (const item of items) {
    if (isRecord(item.node))
      return item.node
    if (item.type === 'node')
      return item
  }
  return null
}

function extractLcpElement(audits: Record<string, AuditResult>): RiplhPreviewLcpElement | null {
  const node = extractNodeFromItems(getAuditItems(audits['lcp-discovery-insight']))
    ?? extractNodeFromItems(getAuditItems(audits['lcp-breakdown-insight']))

  if (!node)
    return null

  const snippet = typeof node.snippet === 'string'
    ? node.snippet
    : ''
  const nodeLabel = typeof node.nodeLabel === 'string'
    ? node.nodeLabel
    : ''
  const selector = typeof node.selector === 'string'
    ? node.selector
    : ''

  const tagMatch = snippet.match(TAG_RE)
  const tagName = (tagMatch?.[1] || nodeLabel || 'unknown').toLowerCase()
  const type: RiplhPreviewLcpElement['type'] = tagName === 'img' || tagName === 'picture'
    ? 'image'
    : tagName === 'video'
      ? 'video'
      : tagName === 'svg'
        ? 'svg'
        : 'text'

  const src = type === 'image' || type === 'video'
    ? extractSrcFromSnippet(snippet)
    : undefined

  return {
    tagName,
    snippet: snippet || nodeLabel,
    selector,
    type,
    ...(src
      ? { src }
      : {}),
  }
}

function inferResourceType(url: string, auditId: string): string {
  if (auditId === 'unused-css-rules' || auditId === 'unminified-css')
    return 'stylesheet'
  if (auditId === 'unminified-javascript' || auditId === 'duplicated-javascript-insight' || auditId === 'legacy-javascript-insight')
    return 'script'
  if (auditId === 'image-delivery-insight')
    return 'image'
  return classifyResource(url)
}

function extractLargestResources(audits: Record<string, AuditResult>): RiplhPreviewLargestResource[] {
  const byUrl = new Map<string, RiplhPreviewLargestResource>()

  for (const auditId of RESOURCE_URL_AUDIT_IDS) {
    const items = getAuditItems(audits[auditId])
    for (const item of items) {
      const url = typeof item.url === 'string'
        ? item.url.trim()
        : ''
      if (!url)
        continue
      const rawSize = typeof item.totalBytes === 'number'
        ? item.totalBytes
        : typeof item.transferSize === 'number'
          ? item.transferSize
          : null
      if (rawSize === null || !Number.isFinite(rawSize) || rawSize <= 0)
        continue

      const size = Math.round(rawSize)
      const existing = byUrl.get(url)
      if (!existing || size > existing.size) {
        byUrl.set(url, {
          url,
          size,
          type: inferResourceType(url, auditId),
        })
      }
    }
  }

  return [
    ...byUrl.values(),
  ]
    .sort((a, b) => b.size - a.size)
    .slice(0, 10)
}

function detectFrameworkFromAudits(audits: Record<string, AuditResult>, htmlHint?: string): string | null {
  const urlFragments: string[] = []
  for (const auditId of RESOURCE_URL_AUDIT_IDS) {
    for (const item of getAuditItems(audits[auditId])) {
      if (typeof item.url === 'string')
        urlFragments.push(item.url)
    }
  }

  const haystack = `${urlFragments.join(' ')} ${htmlHint ?? ''}`
  if (haystack.includes('/_nuxt/'))
    return 'nuxt'
  if (haystack.includes('/_next/'))
    return 'next'
  if (haystack.includes('/_astro/'))
    return 'astro'
  if (haystack.includes('/assets/') && haystack.includes('vite'))
    return 'vite'

  return null
}

function extractOpportunityItems(audit: AuditResult): RiplhPreviewOpportunityItem[] {
  const items = getAuditItems(audit)
  const out: RiplhPreviewOpportunityItem[] = []

  for (const item of items.slice(0, 5)) {
    const entry: RiplhPreviewOpportunityItem = {}
    if (typeof item.url === 'string' && item.url)
      entry.url = item.url
    if (typeof item.snippet === 'string' && item.snippet)
      entry.snippet = item.snippet
    else if (isRecord(item.node) && typeof item.node.snippet === 'string' && item.node.snippet)
      entry.snippet = item.node.snippet
    if (typeof item.wastedBytes === 'number' && Number.isFinite(item.wastedBytes))
      entry.wastedBytes = Math.round(item.wastedBytes)
    if (typeof item.totalBytes === 'number' && Number.isFinite(item.totalBytes))
      entry.totalBytes = Math.round(item.totalBytes)
    else if (typeof item.transferSize === 'number' && Number.isFinite(item.transferSize))
      entry.totalBytes = Math.round(item.transferSize)

    if (entry.url || entry.snippet || entry.wastedBytes !== undefined || entry.totalBytes !== undefined)
      out.push(entry)
  }

  return out
}

export function extractRiplhPreview(
  output: FullAuditOutput,
  url: string,
  strategy: 'mobile' | 'desktop',
  htmlHint?: string,
): RiplhPreviewResponse {
  const audits = output.lhr?.audits ?? {}
  const rawPerfScore = output.lhr?.categories?.performance?.score
  const performanceScore = typeof rawPerfScore === 'number' && Number.isFinite(rawPerfScore)
    ? Math.round(rawPerfScore * 100)
    : null

  const fcp = extractMetric(audits['first-contentful-paint'], 'fcp')
  const lcpMetric = extractMetric(audits['largest-contentful-paint'], 'lcp')
  const ttfb = extractMetric(audits['server-response-time'], 'ttfb')

  const lcpPhases = extractLcpPhases(audits['lcp-breakdown-insight'])
  const lcpElement = extractLcpElement(audits)

  // Resource summary
  const rawResources = getAuditItems(audits['resource-summary']).map(item => ({
    type: String(item.resourceType ?? 'other'),
    label: String(item.label ?? item.resourceType ?? 'Other'),
    count: typeof item.requestCount === 'number' && Number.isFinite(item.requestCount)
      ? Math.round(item.requestCount)
      : 0,
    size: typeof item.transferSize === 'number' && Number.isFinite(item.transferSize)
      ? Math.round(item.transferSize)
      : 0,
  }))

  const totalRow = rawResources.find(r => r.type === 'total')
  const resources = rawResources.filter(r => r.type !== 'total')
  const totalSize = totalRow?.size ?? resources.filter(r => r.type !== 'third-party').reduce((sum, r) => sum + r.size, 0)
  const totalRequests = totalRow?.count ?? resources.filter(r => r.type !== 'third-party').reduce((sum, r) => sum + r.count, 0)

  // Third parties
  const thirdParties: RiplhPreviewThirdParty[] = getAuditItems(audits['third-parties-insight'])
    .map((item) => {
      const entity = typeof item.entity === 'string'
        ? item.entity
        : isRecord(item.entity) && typeof item.entity.text === 'string'
          ? item.entity.text
          : ''
      if (!entity)
        return null
      const category = typeof item.category === 'string' && item.category
        ? item.category
        : undefined
      const size = typeof item.transferSize === 'number' && Number.isFinite(item.transferSize)
        ? Math.round(item.transferSize)
        : 0
      const requests = typeof item.requests === 'number' && Number.isFinite(item.requests)
        ? Math.round(item.requests)
        : typeof item.requestCount === 'number' && Number.isFinite(item.requestCount)
          ? Math.round(item.requestCount)
          : 0
      return {
        entity,
        ...(category
          ? { category }
          : {}),
        size,
        requests,
      }
    })
    .filter((item): item is RiplhPreviewThirdParty => item !== null)

  // Unused CSS bytes
  const unusedCssAudit = audits['unused-css-rules']
  const unusedCssBytes = typeof unusedCssAudit?.numericValue === 'number' && Number.isFinite(unusedCssAudit.numericValue)
    ? Math.round(unusedCssAudit.numericValue)
    : getAuditItems(unusedCssAudit).reduce((sum, item) => sum + (typeof item.wastedBytes === 'number'
        ? Math.round(item.wastedBytes)
        : 0), 0)

  // Unsized images
  const unsizedImages: RiplhPreviewUnsizedImage[] = getAuditItems(audits['unsized-images'])
    .slice(0, 10)
    .map((item) => {
      const node = isRecord(item.node)
        ? item.node
        : item
      const snippet = typeof node.snippet === 'string'
        ? node.snippet
        : ''
      const selector = typeof node.selector === 'string'
        ? node.selector
        : ''
      const explicitUrl = typeof item.url === 'string'
        ? item.url
        : ''
      const resolvedUrl = explicitUrl || extractSrcFromSnippet(snippet) || ''
      return {
        url: resolvedUrl,
        snippet,
        selector,
      }
    })
    .filter(item => Boolean(item.url || item.snippet || item.selector))

  // Font display issues
  const fontDisplayIssues: RiplhPreviewFontDisplayIssue[] = getAuditItems(audits['font-display-insight'])
    .map((item) => {
      const fontFamily = typeof item.fontFamily === 'string'
        ? item.fontFamily
        : ''
      const fontDisplay = typeof item.fontDisplay === 'string'
        ? item.fontDisplay
        : ''
      if (!fontFamily && !fontDisplay)
        return null
      return { fontFamily, fontDisplay }
    })
    .filter((item): item is RiplhPreviewFontDisplayIssue => item !== null)

  // CLS floor
  const clsInsight = audits['cls-culprits-insight']
  const clsFloor = typeof clsInsight?.numericValue === 'number' && Number.isFinite(clsInsight.numericValue)
    ? Math.round(clsInsight.numericValue * 1000) / 1000
    : typeof output.stats?.ssrImageCls === 'number' && Number.isFinite(output.stats.ssrImageCls)
      ? Math.round(output.stats.ssrImageCls * 1000) / 1000
      : null

  // Opportunities
  const opportunities: RiplhPreviewOpportunity[] = []
  for (const id of OPPORTUNITY_AUDIT_IDS) {
    const audit = audits[id]
    if (!audit || audit.score === null || audit.score >= 1)
      continue
    const items = extractOpportunityItems(audit)
    opportunities.push({
      id,
      title: audit.title,
      description: audit.description,
      displayValue: audit.displayValue || '',
      score: audit.score,
      ...(items.length > 0
        ? { items }
        : {}),
    })
  }

  return {
    source: 'riplh',
    url,
    fetchedUrl: output.lhr?.finalDisplayedUrl || output.lhr?.finalUrl || url,
    timestamp: Date.now(),
    strategy,
    framework: detectFrameworkFromAudits(audits, htmlHint),
    performanceScore,
    metrics: {
      fcp,
      lcp: lcpMetric,
      ttfb,
    },
    lcp: {
      value: lcpMetric?.value ?? null,
      displayValue: lcpMetric?.displayValue ?? '',
      score: lcpMetric?.score ?? null,
      phases: lcpPhases,
      element: lcpElement,
    },
    resources,
    largestResources: extractLargestResources(audits),
    totalSize,
    totalRequests,
    thirdParties,
    unusedCssBytes,
    unsizedImages,
    fontDisplayIssues,
    clsFloor,
    opportunities,
    needsBrowser: {
      emptySpaShell: Boolean(output.needsBrowser?.emptySpaShell),
      heavyJsTbtRisk: Boolean(output.needsBrowser?.heavyJsTbtRisk),
      predictedTbtMs: Math.round(output.needsBrowser?.predictedTbtMs ?? 0),
    },
  }
}
