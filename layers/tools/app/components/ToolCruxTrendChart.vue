<script setup lang="ts">
import { serializeCsv } from '../utils/csv'

export interface CruxTrendPoint {
  date: string
  value: number | null
}

export interface CruxTrendSeries {
  label: string
  color: string
  points: CruxTrendPoint[]
}

const {
  series,
  unit,
  thresholds,
  metricLabel,
  exportFilename,
} = defineProps<{
  series: CruxTrendSeries[]
  unit: 'ms' | 's' | 'score'
  thresholds: { good: number, poor: number }
  metricLabel: string
  exportFilename?: string
}>()

const VIEW_WIDTH = 680
const VIEW_HEIGHT = 250
const PAD = {
  top: 20,
  right: 18,
  bottom: 32,
  left: 56,
}
const PLOT_WIDTH = VIEW_WIDTH - PAD.left - PAD.right
const PLOT_HEIGHT = VIEW_HEIGHT - PAD.top - PAD.bottom

const activeIndex = ref<number | null>(null)
const svgRef = ref<SVGSVGElement | null>(null)

function formatValue(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val))
    return '-'
  if (unit === 'score')
    return val.toFixed(2)
  if (unit === 's')
    return `${Number(val.toFixed(2))} s`
  if (val >= 1000)
    return `${(val / 1000).toFixed(1)} s`
  return `${Math.round(val)} ms`
}

function formatDelta(absDiff: number): string {
  if (unit === 'score')
    return absDiff.toFixed(2)
  if (unit === 's')
    return `${Number(absDiff.toFixed(2))} s`
  if (absDiff >= 1000)
    return `${Number((absDiff / 1000).toFixed(2))} s`
  return `${Math.round(absDiff)} ms`
}

function getRating(val: number): 'good' | 'needs-improvement' | 'poor' {
  if (val <= thresholds.good)
    return 'good'
  if (val <= thresholds.poor)
    return 'needs-improvement'
  return 'poor'
}

function getRatingLabel(rating: 'good' | 'needs-improvement' | 'poor'): string {
  if (rating === 'good')
    return 'Good'
  if (rating === 'needs-improvement')
    return 'Needs improvement'
  return 'Poor'
}

function getRatingBadgeClass(rating: 'good' | 'needs-improvement' | 'poor'): string {
  if (rating === 'good')
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
  if (rating === 'needs-improvement')
    return 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
  return 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
}

const dates = computed<string[]>(() => {
  const seen = new Set<string>()
  const ordered: string[] = []
  for (const s of series) {
    for (const pt of s.points) {
      if (!seen.has(pt.date)) {
        seen.add(pt.date)
        ordered.push(pt.date)
      }
    }
  }
  return ordered.sort()
})

const seriesMaps = computed(() => {
  return series.map((s) => {
    const map = new Map<string, number | null>()
    for (const pt of s.points)
      map.set(pt.date, pt.value)
    return {
      ...s,
      valuesByDate: map,
    }
  })
})

const yMax = computed(() => {
  let maxVal = thresholds.poor * 1.15
  for (const s of series) {
    for (const pt of s.points) {
      if (pt.value !== null && pt.value > maxVal)
        maxVal = pt.value
    }
  }
  const padded = maxVal * 1.08
  const floor = unit === 'score'
    ? 0.1
    : unit === 's'
      ? 0.5
      : 10
  return Math.max(padded, floor)
})

function xFor(index: number): number {
  const count = dates.value.length
  if (count <= 1)
    return PAD.left + PLOT_WIDTH / 2
  return PAD.left + (index / (count - 1)) * PLOT_WIDTH
}

function yFor(value: number): number {
  const ratio = Math.min(1, Math.max(0, value / yMax.value))
  return PAD.top + PLOT_HEIGHT - ratio * PLOT_HEIGHT
}

const plottedSeries = computed(() => {
  return seriesMaps.value.map((s) => {
    const coords = dates.value.map((date, idx) => {
      const value = s.valuesByDate.get(date) ?? null
      return {
        date,
        index: idx,
        value,
        x: xFor(idx),
        y: value !== null
          ? yFor(value)
          : null,
      }
    })

    const segments: string[] = []
    let currentSegment: string[] = []
    for (const pt of coords) {
      if (pt.y !== null) {
        currentSegment.push(`${currentSegment.length === 0
          ? 'M'
          : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      }
      else if (currentSegment.length > 0) {
        segments.push(currentSegment.join(' '))
        currentSegment = []
      }
    }
    if (currentSegment.length > 0)
      segments.push(currentSegment.join(' '))

    return {
      label: s.label,
      color: s.color,
      coords,
      pathD: segments.join(' '),
    }
  })
})

const yTicks = computed(() => {
  const candidates = [
    {
      value: 0,
      label: formatValue(0),
    },
    {
      value: thresholds.good,
      label: formatValue(thresholds.good),
    },
    {
      value: thresholds.poor,
      label: formatValue(thresholds.poor),
    },
    {
      value: yMax.value,
      label: formatValue(yMax.value),
    },
  ]
  const kept: Array<{ value: number, label: string, y: number }> = []
  for (const tick of candidates) {
    const y = yFor(tick.value)
    if (kept.every(existing => Math.abs(existing.y - y) >= 18))
      kept.push({ ...tick, y })
  }
  return kept
})

const xTickIndices = computed<number[]>(() => {
  const count = dates.value.length
  if (count === 0)
    return []
  if (count <= 4)
    return dates.value.map((_, i) => i)
  const step = Math.floor((count - 1) / 3)
  const indices = new Set<number>([0, step, step * 2, count - 1])
  return [...indices].sort((a, b) => a - b)
})

const singleSeriesDelta = computed(() => {
  if (series.length !== 1)
    return null
  const validPoints = series[0]!.points.filter((pt): pt is { date: string, value: number } => pt.value !== null)
  if (validPoints.length < 2)
    return null
  const first = validPoints[0]!
  const latest = validPoints.at(-1)!
  const diff = latest.value - first.value
  const epsilon = unit === 'score'
    ? 0.005
    : unit === 's'
      ? 0.01
      : 1
  if (Math.abs(diff) < epsilon) {
    return {
      direction: 'flat' as const,
      summary: 'Unchanged',
      range: `${formatValue(first.value)} to ${formatValue(latest.value)}`,
      badgeClass: 'bg-muted text-muted',
    }
  }
  if (diff < 0) {
    return {
      direction: 'improved' as const,
      summary: `Improved by ${formatDelta(Math.abs(diff))}`,
      range: `${formatValue(first.value)} to ${formatValue(latest.value)}`,
      badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
    }
  }
  return {
    direction: 'regressed' as const,
    summary: `Regressed by ${formatDelta(Math.abs(diff))}`,
    range: `${formatValue(first.value)} to ${formatValue(latest.value)}`,
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-400',
  }
})

const activeSnapshot = computed(() => {
  if (activeIndex.value === null)
    return null
  const date = dates.value[activeIndex.value]
  if (!date)
    return null
  const entries = plottedSeries.value.map((s) => {
    const pt = s.coords[activeIndex.value!]
    const value = pt?.value ?? null
    const rating = value !== null
      ? getRating(value)
      : null
    return {
      label: s.label,
      color: s.color,
      value,
      formattedValue: formatValue(value),
      rating,
      ratingLabel: rating
        ? getRatingLabel(rating)
        : null,
      ratingBadgeClass: rating
        ? getRatingBadgeClass(rating)
        : '',
    }
  })
  const xPercent = ((xFor(activeIndex.value) - PAD.left) / PLOT_WIDTH) * 100
  return {
    date,
    x: xFor(activeIndex.value),
    alignRight: xPercent > 62,
    leftPercent: Math.min(92, Math.max(8, (xFor(activeIndex.value) / VIEW_WIDTH) * 100)),
    entries,
  }
})

function handlePointerMove(event: PointerEvent) {
  const svg = svgRef.value
  const count = dates.value.length
  if (!svg || count === 0)
    return
  const rect = svg.getBoundingClientRect()
  if (rect.width <= 0)
    return
  const relativeX = ((event.clientX - rect.left) / rect.width) * VIEW_WIDTH
  const clamped = Math.min(PAD.left + PLOT_WIDTH, Math.max(PAD.left, relativeX))
  const ratio = (clamped - PAD.left) / PLOT_WIDTH
  activeIndex.value = count === 1
    ? 0
    : Math.round(ratio * (count - 1))
}

function handlePointerLeave() {
  activeIndex.value = null
}

function handleKeydown(event: KeyboardEvent) {
  const count = dates.value.length
  if (count === 0)
    return
  if (event.key === 'ArrowRight') {
    event.preventDefault()
    activeIndex.value = activeIndex.value === null
      ? 0
      : Math.min(count - 1, activeIndex.value + 1)
  }
  else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    activeIndex.value = activeIndex.value === null
      ? count - 1
      : Math.max(0, activeIndex.value - 1)
  }
  else if (event.key === 'Home') {
    event.preventDefault()
    activeIndex.value = 0
  }
  else if (event.key === 'End') {
    event.preventDefault()
    activeIndex.value = count - 1
  }
  else if (event.key === 'Escape') {
    activeIndex.value = null
  }
}

function exportCsv() {
  if (!exportFilename || !import.meta.client)
    return
  const headers = [
    'Date',
    ...series.map(s => `${s.label} (${metricLabel})`),
  ]
  const rows = dates.value.map(date => [
    date,
    ...seriesMaps.value.map((s) => {
      const value = s.valuesByDate.get(date)
      return value === null || value === undefined
        ? ''
        : String(value)
    }),
  ])
  const csv = serializeCsv(headers, rows)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = exportFilename
  link.click()
  URL.revokeObjectURL(objectUrl)
}
</script>

<template>
  <div class="rounded-xl border border-default bg-elevated p-4 sm:p-5 space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2.5">
        <span class="text-sm font-semibold text-highlighted">{{ metricLabel }}</span>
        <template v-if="singleSeriesDelta">
          <span
            class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums"
            :class="singleSeriesDelta.badgeClass"
          >
            {{ singleSeriesDelta.summary }}
          </span>
          <span class="font-mono text-xs text-muted tabular-nums">
            {{ singleSeriesDelta.range }}
          </span>
        </template>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <div v-if="series.length > 1" class="flex flex-wrap items-center gap-3 text-xs text-muted">
          <span v-for="s in series" :key="s.label" class="inline-flex items-center gap-1.5">
            <span class="size-2.5 rounded-full shrink-0" :style="{ backgroundColor: s.color }" />
            <span class="text-highlighted font-medium">{{ s.label }}</span>
          </span>
        </div>

        <UButton
          v-if="exportFilename && dates.length > 0"
          type="button"
          size="xs"
          color="neutral"
          variant="outline"
          class="cursor-pointer min-h-9 sm:min-h-7"
          icon="i-carbon-document-download"
          @click="exportCsv"
        >
          Export CSV
        </UButton>
      </div>
    </div>

    <div
      v-if="dates.length > 0"
      class="relative outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
      tabindex="0"
      role="img"
      :aria-label="`${metricLabel} 25-week CrUX trend chart. Use left and right arrow keys to inspect weekly values.`"
      @keydown="handleKeydown"
      @blur="activeIndex = null"
    >
      <svg
        ref="svgRef"
        :viewBox="`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`"
        class="w-full h-auto block select-none overflow-visible"
        @pointermove="handlePointerMove"
        @pointerleave="handlePointerLeave"
      >
        <!-- Horizontal grid lines and Y ticks -->
        <g v-for="tick in yTicks" :key="tick.value">
          <line
            :x1="PAD.left"
            :y1="tick.y"
            :x2="PAD.left + PLOT_WIDTH"
            :y2="tick.y"
            stroke="currentColor"
            stroke-opacity="0.08"
            stroke-width="1"
          />
          <text
            :x="PAD.left - 8"
            :y="tick.y + 3.5"
            text-anchor="end"
            class="fill-current text-muted font-mono text-[10px]"
          >
            {{ tick.label }}
          </text>
        </g>

        <!-- Good threshold guide line -->
        <line
          :x1="PAD.left"
          :y1="yFor(thresholds.good)"
          :x2="PAD.left + PLOT_WIDTH"
          :y2="yFor(thresholds.good)"
          stroke="var(--ul-spark-emerald, #10B981)"
          stroke-opacity="0.6"
          stroke-width="1.25"
          stroke-dasharray="4 4"
        />
        <text
          :x="PAD.left + PLOT_WIDTH - 2"
          :y="yFor(thresholds.good) - 4"
          text-anchor="end"
          fill="var(--ul-spark-emerald, #10B981)"
          class="font-mono text-[9.5px] font-medium"
        >
          Good ≤ {{ formatValue(thresholds.good) }}
        </text>

        <!-- Poor threshold guide line -->
        <line
          :x1="PAD.left"
          :y1="yFor(thresholds.poor)"
          :x2="PAD.left + PLOT_WIDTH"
          :y2="yFor(thresholds.poor)"
          stroke="var(--ul-spark-coral, #F43F5E)"
          stroke-opacity="0.6"
          stroke-width="1.25"
          stroke-dasharray="4 4"
        />
        <text
          :x="PAD.left + PLOT_WIDTH - 2"
          :y="yFor(thresholds.poor) - 4"
          text-anchor="end"
          fill="var(--ul-spark-coral, #F43F5E)"
          class="font-mono text-[9.5px] font-medium"
        >
          Poor &gt; {{ formatValue(thresholds.poor) }}
        </text>

        <!-- Series lines -->
        <g v-for="s in plottedSeries" :key="s.label">
          <path
            v-if="s.pathD"
            :d="s.pathD"
            fill="none"
            :stroke="s.color"
            stroke-width="2.25"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle
            v-for="pt in s.coords.filter(c => c.y !== null)"
            :key="`${s.label}-${pt.index}`"
            :cx="pt.x"
            :cy="pt.y!"
            :r="activeIndex === pt.index ? 4.5 : 2.25"
            :fill="s.color"
            class="transition-all duration-100"
          />
        </g>

        <!-- Active crosshair -->
        <line
          v-if="activeSnapshot"
          :x1="activeSnapshot.x"
          :y1="PAD.top"
          :x2="activeSnapshot.x"
          :y2="PAD.top + PLOT_HEIGHT"
          stroke="currentColor"
          stroke-opacity="0.32"
          stroke-width="1"
          stroke-dasharray="3 3"
        />

        <!-- X-axis date labels -->
        <text
          v-for="idx in xTickIndices"
          :key="`x-${idx}`"
          :x="xFor(idx)"
          :y="VIEW_HEIGHT - 8"
          :text-anchor="idx === 0 ? 'start' : idx === dates.length - 1 ? 'end' : 'middle'"
          class="fill-current text-muted font-mono text-[10px]"
        >
          {{ dates[idx] }}
        </text>
      </svg>

      <!-- Hover / Focus Tooltip -->
      <div
        v-if="activeSnapshot"
        class="pointer-events-none absolute top-2 z-10 min-w-44 rounded-lg border border-default bg-default/95 px-3 py-2 shadow-md backdrop-blur-sm text-xs"
        :style="{
          left: activeSnapshot.alignRight ? undefined : `${activeSnapshot.leftPercent}%`,
          right: activeSnapshot.alignRight ? `${100 - activeSnapshot.leftPercent}%` : undefined,
          transform: activeSnapshot.alignRight ? 'translateX(-8px)' : 'translateX(8px)',
        }"
      >
        <div class="font-mono text-[11px] font-semibold text-highlighted mb-1.5">
          {{ activeSnapshot.date }}
        </div>
        <div class="space-y-1">
          <div
            v-for="entry in activeSnapshot.entries"
            :key="entry.label"
            class="flex items-center justify-between gap-3"
          >
            <span class="inline-flex items-center gap-1.5 text-muted truncate">
              <span class="size-2 rounded-full shrink-0" :style="{ backgroundColor: entry.color }" />
              <span class="truncate">{{ entry.label }}</span>
            </span>
            <span class="inline-flex items-center gap-1.5 shrink-0 font-mono tabular-nums text-highlighted font-medium">
              <span>{{ entry.formattedValue }}</span>
              <span
                v-if="entry.ratingLabel"
                class="rounded-full px-1.5 py-0.5 text-[10px] font-sans font-medium"
                :class="entry.ratingBadgeClass"
              >
                {{ entry.ratingLabel }}
              </span>
            </span>
          </div>
        </div>
      </div>
    </div>

    <p v-else class="text-sm text-muted py-6 text-center">
      No weekly trend points available for {{ metricLabel }}.
    </p>
  </div>
</template>
