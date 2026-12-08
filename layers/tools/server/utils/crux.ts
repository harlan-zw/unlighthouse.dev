import type { H3Event } from 'h3'
import type { CruxEndpoint } from '~~/shared/crux-request'
import { createError } from 'h3'
import { useRuntimeConfig } from 'nuxt/server'
import { $fetch } from 'ofetch'
import { buildCruxRequestUrl, cruxFailureErrorOptions, readUpstreamStatus } from '~~/shared/crux-request'

export type FormFactor = 'PHONE' | 'DESKTOP' | 'TABLET' | 'ALL_FORM_FACTORS'

export interface CrUXHistoryResult {
  key: {
    formFactor: 'PHONE' | 'DESKTOP' | 'TABLET'
    origin?: string
    url?: string
  }
  metrics: {
    cumulative_layout_shift?: MetricTimeseries
    largest_contentful_paint?: MetricTimeseries
    interaction_to_next_paint?: MetricTimeseries
    first_input_delay?: MetricTimeseries
    first_contentful_paint?: MetricTimeseries
    experimental_time_to_first_byte?: MetricTimeseries
    round_trip_time?: MetricTimeseries
  }
  collectionPeriods: Array<{
    firstDate: { year: number, month: number, day: number }
    lastDate: { year: number, month: number, day: number }
  }>
}

interface MetricTimeseries {
  histogramTimeseries: Array<{
    start: number | string
    end?: number | string
    densities: (number | string)[]
  }>
  percentilesTimeseries: {
    p75s: (number | string | null)[]
  }
}

export interface NormalizedCrUXHistoryResult {
  date: string
  collectionStart: string
  collectionEnd: string
  cls75?: number
  lcp75?: number
  inp75?: number
  fcp75?: number
  ttfb75?: number
  rtt75?: number
  // Histogram distributions
  lcpGood?: number
  lcpNeedsImprovement?: number
  lcpPoor?: number
  clsGood?: number
  clsNeedsImprovement?: number
  clsPoor?: number
  fcpGood?: number
  fcpNeedsImprovement?: number
  fcpPoor?: number
  ttfbGood?: number
  ttfbNeedsImprovement?: number
  ttfbPoor?: number
  inpGood?: number
  inpNeedsImprovement?: number
  inpPoor?: number
  [key: string]: any
}

export function normaliseCruxHistory(data: CrUXHistoryResult): NormalizedCrUXHistoryResult[] {
  const {
    cumulative_layout_shift,
    largest_contentful_paint,
    interaction_to_next_paint,
    first_contentful_paint,
    experimental_time_to_first_byte,
    round_trip_time,
  } = data.metrics

  const dates = data.collectionPeriods.map((period) => {
    const date = new Date(period.firstDate.year, period.firstDate.month - 1, period.firstDate.day)
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  })

  const collectionPeriods = data.collectionPeriods.map((period) => {
    const startDate = new Date(period.firstDate.year, period.firstDate.month - 1, period.firstDate.day)
    const endDate = new Date(period.lastDate.year, period.lastDate.month - 1, period.lastDate.day)
    return {
      start: `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}-${String(startDate.getDate()).padStart(2, '0')}`,
      end: `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}`,
    }
  })

  function normaliseP75(segment: number | string | null, i: number) {
    const value = typeof segment === 'string'
      ? Number.parseFloat(segment)
      : segment
    return {
      value: typeof value === 'number' && Number.isFinite(value) && value >= 0
        ? value
        : undefined,
      date: dates[i],
    }
  }

  const cls = (cumulative_layout_shift?.percentilesTimeseries?.p75s || []).map(normaliseP75)
  const lcp = (largest_contentful_paint?.percentilesTimeseries?.p75s || []).map(normaliseP75)
  const inp = (interaction_to_next_paint?.percentilesTimeseries?.p75s || []).map(normaliseP75)
  const fcp = (first_contentful_paint?.percentilesTimeseries?.p75s || []).map(normaliseP75)
  const ttfb = (experimental_time_to_first_byte?.percentilesTimeseries?.p75s || []).map(normaliseP75)
  const rtt = (round_trip_time?.percentilesTimeseries?.p75s || []).map(normaliseP75)

  function extractHistogram(histogramTimeseries: MetricTimeseries['histogramTimeseries'] | undefined) {
    if (!histogramTimeseries?.length)
      return { good: [], needsImprovement: [], poor: [] }

    const good = histogramTimeseries[0]?.densities || []
    const needsImprovement = histogramTimeseries[1]?.densities || []
    const poor = histogramTimeseries[2]?.densities || []

    const clean = (v: number | string) => Number.isFinite(Number(v))
      ? Number(v)
      : undefined

    return {
      good: good.map(clean),
      needsImprovement: needsImprovement.map(clean),
      poor: poor.map(clean),
    }
  }

  const lcpHistogram = extractHistogram(largest_contentful_paint?.histogramTimeseries)
  const clsHistogram = extractHistogram(cumulative_layout_shift?.histogramTimeseries)
  const fcpHistogram = extractHistogram(first_contentful_paint?.histogramTimeseries)
  const ttfbHistogram = extractHistogram(experimental_time_to_first_byte?.histogramTimeseries)
  const inpHistogram = extractHistogram(interaction_to_next_paint?.histogramTimeseries)

  // Find valid data range
  const clsStart = cls.findIndex(v => v.value !== undefined)
  const lcpStart = lcp.findIndex(v => v.value !== undefined)
  const inpStart = inp.findIndex(v => v.value !== undefined)
  const fcpStart = fcp.findIndex(v => v.value !== undefined)
  const ttfbStart = ttfb.findIndex(v => v.value !== undefined)
  const indexes = [
    clsStart,
    lcpStart,
    inpStart,
    fcpStart,
    ttfbStart,
  ].filter(i => i > -1)

  if (!indexes.length)
    return []

  const start = Math.min(...indexes)
  const end = Math.max(
    cls.findLastIndex(v => v.value !== undefined),
    lcp.findLastIndex(v => v.value !== undefined),
    inp.findLastIndex(v => v.value !== undefined),
    fcp.findLastIndex(v => v.value !== undefined),
    ttfb.findLastIndex(v => v.value !== undefined),
  )

  return dates.slice(start, end + 1).map((date, idx) => {
    const actualIdx = start + idx
    return {
      date,
      collectionStart: collectionPeriods[actualIdx]?.start || '',
      collectionEnd: collectionPeriods[actualIdx]?.end || '',
      cls75: cls.find(v => v.date === date)?.value,
      lcp75: lcp.find(v => v.date === date)?.value,
      inp75: inp.find(v => v.date === date)?.value,
      fcp75: fcp.find(v => v.date === date)?.value,
      ttfb75: ttfb.find(v => v.date === date)?.value,
      rtt75: rtt.find(v => v.date === date)?.value,
      lcpGood: lcpHistogram.good[actualIdx],
      lcpNeedsImprovement: lcpHistogram.needsImprovement[actualIdx],
      lcpPoor: lcpHistogram.poor[actualIdx],
      clsGood: clsHistogram.good[actualIdx],
      clsNeedsImprovement: clsHistogram.needsImprovement[actualIdx],
      clsPoor: clsHistogram.poor[actualIdx],
      fcpGood: fcpHistogram.good[actualIdx],
      fcpNeedsImprovement: fcpHistogram.needsImprovement[actualIdx],
      fcpPoor: fcpHistogram.poor[actualIdx],
      ttfbGood: ttfbHistogram.good[actualIdx],
      ttfbNeedsImprovement: ttfbHistogram.needsImprovement[actualIdx],
      ttfbPoor: ttfbHistogram.poor[actualIdx],
      inpGood: inpHistogram.good[actualIdx],
      inpNeedsImprovement: inpHistogram.needsImprovement[actualIdx],
      inpPoor: inpHistogram.poor[actualIdx],
    }
  })
}

export async function fetchCrUXHistory(event: H3Event, url: string, mode: 'origin' | 'url', formFactor: FormFactor) {
  const apiKey = useRuntimeConfig().googleApiToken
  if (!apiKey)
    throw createError({ statusCode: 500, message: 'Google API key not configured' })

  return fetchCrux<CrUXHistoryResult>(event, 'history', apiKey, buildCruxPayload(url, mode, formFactor))
}

function buildCruxPayload(url: string, mode: 'origin' | 'url', formFactor: FormFactor): Record<string, unknown> {
  const payload: Record<string, unknown> = {}
  if (formFactor !== 'ALL_FORM_FACTORS')
    payload.formFactor = formFactor

  if (mode === 'origin') {
    // Normalize to origin only (strip path)
    const parsed = new URL(url.startsWith('http')
      ? url
      : `https://${url}`)
    payload.origin = `${parsed.protocol}//${parsed.host}`
  }
  else {
    payload.url = url
  }

  return payload
}

async function fetchCrux<RecordType>(event: H3Event, endpoint: CruxEndpoint, apiKey: string, payload: Record<string, unknown>) {
  return $fetch<{ record: RecordType }>(buildCruxRequestUrl(endpoint), {
    method: 'POST',
    timeout: 120_000, // 2 min - matches the PSI cap so a hang cannot hold the route open
    headers: { 'X-Goog-Api-Key': apiKey },
    body: payload,
  }).catch((error) => {
    // The 404 and 400 cases mean "no data for this URL", which is a normal outcome.
    const status = readUpstreamStatus(error)
    if (status === 404 || status === 400)
      return null

    // ofetch puts the full request URL in its message, so never forward it.
    throw createError(cruxFailureErrorOptions(error))
  })
}

// Current CrUX data types
export interface CrUXCurrentResult {
  key: {
    formFactor: 'PHONE' | 'DESKTOP' | 'TABLET'
    origin?: string
    url?: string
  }
  metrics: {
    cumulative_layout_shift?: CrUXMetric
    largest_contentful_paint?: CrUXMetric
    interaction_to_next_paint?: CrUXMetric
    first_contentful_paint?: CrUXMetric
    experimental_time_to_first_byte?: CrUXMetric
    round_trip_time?: CrUXMetric
  }
  collectionPeriod: {
    firstDate: { year: number, month: number, day: number }
    lastDate: { year: number, month: number, day: number }
  }
}

export interface CrUXMetric {
  histogram: Array<{
    start: number | string
    end?: number | string
    density: number | string
  }>
  percentiles: {
    p75: number | string
  }
}

export interface NormalizedCrUXCurrentResult {
  collectionStart: string
  collectionEnd: string
  lcp?: { p75: number, good: number, needsImprovement: number, poor: number }
  cls?: { p75: number, good: number, needsImprovement: number, poor: number }
  inp?: { p75: number, good: number, needsImprovement: number, poor: number }
  fcp?: { p75: number, good: number, needsImprovement: number, poor: number }
  ttfb?: { p75: number, good: number, needsImprovement: number, poor: number }
  tbt?: { p75: number, good: number, needsImprovement: number, poor: number }
  si?: { p75: number, good: number, needsImprovement: number, poor: number }
  [key: string]: any
}

function normalizeMetric(metric: CrUXMetric | undefined): { p75: number, good: number, needsImprovement: number, poor: number } | undefined {
  if (!metric)
    return undefined
  const p75 = typeof metric.percentiles.p75 === 'string'
    ? Number.parseFloat(metric.percentiles.p75)
    : metric.percentiles.p75
  if (!Number.isFinite(p75) || p75 < 0)
    return undefined
  const histogram = metric.histogram || []
  const good = typeof histogram[0]?.density === 'string'
    ? Number.parseFloat(histogram[0].density)
    : (histogram[0]?.density || 0)
  const needsImprovement = typeof histogram[1]?.density === 'string'
    ? Number.parseFloat(histogram[1].density)
    : (histogram[1]?.density || 0)
  const poor = typeof histogram[2]?.density === 'string'
    ? Number.parseFloat(histogram[2].density)
    : (histogram[2]?.density || 0)
  return { p75, good, needsImprovement, poor }
}

export function normalizeCruxCurrent(data: CrUXCurrentResult): NormalizedCrUXCurrentResult {
  const { metrics, collectionPeriod } = data
  const startDate = new Date(collectionPeriod.firstDate.year, collectionPeriod.firstDate.month - 1, collectionPeriod.firstDate.day)
  const endDate = new Date(collectionPeriod.lastDate.year, collectionPeriod.lastDate.month - 1, collectionPeriod.lastDate.day)
  return {
    collectionStart: `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}-${String(startDate.getDate()).padStart(2, '0')}`,
    collectionEnd: `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}`,
    lcp: normalizeMetric(metrics.largest_contentful_paint),
    cls: normalizeMetric(metrics.cumulative_layout_shift),
    inp: normalizeMetric(metrics.interaction_to_next_paint),
    fcp: normalizeMetric(metrics.first_contentful_paint),
    ttfb: normalizeMetric(metrics.experimental_time_to_first_byte),
  }
}

export async function fetchCrUXCurrent(event: H3Event, url: string, mode: 'origin' | 'url', formFactor: FormFactor) {
  const apiKey = useRuntimeConfig().googleApiToken
  if (!apiKey)
    throw createError({ statusCode: 500, message: 'Google API key not configured' })

  return fetchCrux<CrUXCurrentResult>(event, 'current', apiKey, buildCruxPayload(url, mode, formFactor))
}
