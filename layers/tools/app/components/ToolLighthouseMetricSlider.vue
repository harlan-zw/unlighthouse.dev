<script setup lang="ts">
import type { MetricDefinition } from '../composables/useToolLighthouseScoring'

const props = defineProps<{
  metric: MetricDefinition
  value: number
  score: number
  guideUrl?: string
}>()

const emit = defineEmits<{
  'update:value': [value: number]
}>()

const rating = computed(() => calculateRating(props.score))
const ratingColor = computed(() => {
  switch (rating.value) {
    case 'pass': return '#10B981'
    case 'average': return '#F59E0B'
    case 'fail': return '#F43F5E'
    default: return '#94A3B8'
  }
})
const ratingBadgeClass = computed(() => {
  switch (rating.value) {
    case 'pass': return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
    case 'average': return 'bg-amber-500/15 text-amber-800 dark:text-amber-400'
    case 'fail': return 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
    default: return 'bg-muted text-muted'
  }
})
const displayValue = computed(() => formatMetricValue(props.value, props.metric.unit))
const displayScore = computed(() => Math.round(props.score * 100))

const sliderMin = computed(() => 0)

const sliderMax = computed(() => {
  if (props.metric.unit === 'unitless')
    return 1
  return props.metric.curve.median * 3
})

const sliderStep = computed(() => {
  if (props.metric.unit === 'unitless')
    return 0.01
  return 10
})

const normalizedValue = computed(() => {
  return (props.value - sliderMin.value) / (sliderMax.value - sliderMin.value)
})

function handleInput(e: Event) {
  const target = e.target as HTMLInputElement
  const newValue = Number.parseFloat(target.value)
  emit('update:value', newValue)
}

const thresholds = computed(() => {
  const p10 = props.metric.curve.p10
  const median = props.metric.curve.median
  return {
    good: (p10 - sliderMin.value) / (sliderMax.value - sliderMin.value) * 100,
    average: (median - sliderMin.value) / (sliderMax.value - sliderMin.value) * 100,
  }
})
</script>

<template>
  <div class="group">
    <div class="flex items-center justify-between gap-2 mb-2">
      <div class="flex items-center gap-1.5 min-w-0 flex-wrap">
        <span
          class="size-2.5 rounded-full shrink-0"
          :style="{ backgroundColor: metric.color }"
        />
        <span class="font-medium text-sm text-highlighted">{{ metric.name }}</span>
        <span class="text-xs font-mono text-muted tabular-nums">{{ Math.round(metric.weight * 100) }}%</span>
        <span
          v-if="metric.isCWV"
          class="inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium bg-(--ui-bg-control) border border-primary/30 text-primary"
        >
          Core Web Vital
        </span>
        <UPopover>
          <button
            type="button"
            class="inline-flex items-center justify-center min-w-11 min-h-11 sm:min-w-7 sm:min-h-7 -my-3 sm:-my-1 rounded-full text-muted hover:text-highlighted hover:bg-muted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
            :aria-label="`About ${metric.name}`"
          >
            <UIcon name="i-carbon-help" class="size-4" aria-hidden="true" />
          </button>
          <template #content>
            <div class="p-3.5 max-w-xs space-y-2 text-xs text-muted">
              <div class="flex items-center justify-between gap-2">
                <span class="font-semibold text-highlighted">{{ metric.name }}</span>
                <span class="font-mono text-xs px-1.5 py-0.5 rounded bg-muted text-toned shrink-0">
                  {{ Math.round(metric.weight * 100) }}% weight
                </span>
              </div>
              <p>{{ metric.description }}</p>
              <p class="text-xs text-muted font-mono tabular-nums">
                Good threshold: ≤{{ formatMetricValue(metric.curve.p10, metric.unit) }}
              </p>
              <NuxtLink
                v-if="guideUrl"
                :to="guideUrl"
                class="inline-block text-primary hover:underline font-medium"
              >
                Read {{ metric.id }} guide →
              </NuxtLink>
            </div>
          </template>
        </UPopover>
      </div>
      <div class="flex items-center gap-3 shrink-0">
        <span class="font-mono text-sm tabular-nums text-highlighted">{{ displayValue }}</span>
        <span
          class="inline-flex items-center justify-center min-w-[3rem] px-2 py-0.5 rounded-full font-mono text-xs font-semibold tabular-nums"
          :class="ratingBadgeClass"
        >
          {{ displayScore }}
        </span>
      </div>
    </div>

    <div class="relative h-6">
      <!-- Track background with threshold zones -->
      <div class="absolute inset-y-0 left-0 right-0 flex items-center">
        <div class="relative w-full h-2 rounded-full bg-[var(--ui-border)] overflow-hidden">
          <div
            class="absolute left-0 h-full bg-emerald-500/20"
            :style="{ width: `${thresholds.good}%` }"
          />
          <div
            class="absolute h-full bg-amber-500/20"
            :style="{ left: `${thresholds.good}%`, width: `${thresholds.average - thresholds.good}%` }"
          />
          <div
            class="absolute right-0 h-full bg-rose-500/15"
            :style="{ left: `${thresholds.average}%` }"
          />
        </div>
      </div>

      <!-- Filled track -->
      <div
        class="absolute inset-y-0 left-0 flex items-center pointer-events-none"
        :style="{ width: `${normalizedValue * 100}%` }"
      >
        <div
          class="w-full h-2 rounded-full transition-colors motion-reduce:transition-none"
          :style="{ backgroundColor: ratingColor }"
        />
      </div>

      <!-- Input slider -->
      <input
        type="range"
        :min="sliderMin"
        :max="sliderMax"
        :step="sliderStep"
        :value="value"
        :aria-label="`${metric.name} value`"
        class="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        @input="handleInput"
      >

      <!-- Thumb -->
      <div
        class="absolute top-1/2 -translate-y-1/2 pointer-events-none"
        :style="{ left: `calc(${normalizedValue * 100}% - 8px)` }"
      >
        <div
          class="size-4 rounded-full border-2 border-[var(--ui-bg)] shadow-xs transition-transform motion-reduce:transition-none group-hover:scale-110"
          :style="{ backgroundColor: ratingColor }"
        />
      </div>
    </div>

    <div class="flex justify-between mt-1 text-xs font-mono tabular-nums text-muted">
      <span>{{ formatMetricValue(sliderMin, metric.unit) }}</span>
      <span>{{ formatMetricValue(sliderMax, metric.unit) }}</span>
    </div>
  </div>
</template>
