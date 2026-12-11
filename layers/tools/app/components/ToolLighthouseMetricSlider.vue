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
    case 'pass': return '#22c55e'
    case 'average': return '#f97316'
    case 'fail': return '#ef4444'
    default: return '#94a3b8'
  }
})
const displayValue = computed(() => formatMetricValue(props.value, props.metric.unit))
const displayScore = computed(() => Math.round(props.score * 100))

// Slider range based on metric type
const sliderMin = computed(() => {
  if (props.metric.unit === 'unitless')
    return 0
  return 0
})

const sliderMax = computed(() => {
  if (props.metric.unit === 'unitless')
    return 1
  // For ms metrics, go to ~3x median for full range
  return props.metric.curve.median * 3
})

const sliderStep = computed(() => {
  if (props.metric.unit === 'unitless')
    return 0.01
  return 10
})

// Normalize value to 0-1 for slider position
const normalizedValue = computed(() => {
  return (props.value - sliderMin.value) / (sliderMax.value - sliderMin.value)
})

function handleInput(e: Event) {
  const target = e.target as HTMLInputElement
  const newValue = Number.parseFloat(target.value)
  emit('update:value', newValue)
}

// Thresholds for visual markers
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
    <div class="flex items-center justify-between mb-2">
      <div class="flex items-center gap-1.5">
        <span
          class="size-2.5 rounded-full shrink-0"
          :style="{ backgroundColor: metric.color }"
        />
        <span class="font-medium text-sm">{{ metric.name }}</span>
        <span class="text-xs text-gray-500 dark:text-gray-400 tabular-nums">{{ Math.round(metric.weight * 100) }}%</span>
        <UBadge v-if="metric.isCWV" color="primary" variant="subtle" size="xs">
          CWV
        </UBadge>
        <UPopover>
          <button
            type="button"
            class="inline-flex items-center justify-center min-w-11 min-h-11 sm:min-w-7 sm:min-h-7 -my-3 sm:-my-1 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500"
            :aria-label="`About ${metric.name}`"
          >
            <UIcon name="i-heroicons-question-mark-circle" class="w-4 h-4" />
          </button>
          <template #content>
            <div class="p-3.5 max-w-xs space-y-2 text-xs text-gray-600 dark:text-gray-400">
              <div class="flex items-center justify-between gap-2">
                <span class="font-semibold text-gray-900 dark:text-white">{{ metric.name }}</span>
                <span class="font-mono text-[11px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 shrink-0">
                  {{ Math.round(metric.weight * 100) }}% weight
                </span>
              </div>
              <p>{{ metric.description }}</p>
              <p class="text-[11px] text-gray-500 dark:text-gray-400">
                Good threshold: ≤{{ formatMetricValue(metric.curve.p10, metric.unit) }}
              </p>
              <NuxtLink
                v-if="guideUrl"
                :to="guideUrl"
                class="inline-block text-violet-600 dark:text-violet-400 hover:underline font-medium"
              >
                Read {{ metric.id }} guide →
              </NuxtLink>
            </div>
          </template>
        </UPopover>
      </div>
      <div class="flex items-center gap-3">
        <span class="font-mono text-sm tabular-nums">{{ displayValue }}</span>
        <UBadge
          :style="{ backgroundColor: `${ratingColor}20`, color: ratingColor }"
          variant="subtle"
          size="sm"
          class="font-mono tabular-nums min-w-[3rem] justify-center"
        >
          {{ displayScore }}
        </UBadge>
      </div>
    </div>

    <div class="relative h-6">
      <!-- Track background with threshold zones -->
      <div class="absolute inset-y-0 left-0 right-0 flex items-center">
        <div class="relative w-full h-2 rounded-full bg-[var(--ui-border)] overflow-hidden">
          <!-- Good zone -->
          <div
            class="absolute left-0 h-full bg-success/20"
            :style="{ width: `${thresholds.good}%` }"
          />
          <!-- Average zone -->
          <div
            class="absolute h-full bg-warning/20"
            :style="{ left: `${thresholds.good}%`, width: `${thresholds.average - thresholds.good}%` }"
          />
          <!-- Poor zone (rest) -->
          <div
            class="absolute right-0 h-full bg-error/10"
            :style="{ left: `${thresholds.average}%` }"
          />
        </div>
      </div>

      <!-- Filled track -->
      <ClientOnly>
        <div
          v-motion="{}"
          class="absolute inset-y-0 left-0 flex items-center pointer-events-none"
          :style="{ width: `${normalizedValue * 100}%` }"
        >
          <div
            class="w-full h-2 rounded-full transition-colors"
            :style="{
              backgroundColor: ratingColor,
              boxShadow: `0 0 12px ${ratingColor}60`,
            }"
          />
        </div>
      </ClientOnly>

      <!-- Input slider -->
      <input
        type="range"
        :min="sliderMin"
        :max="sliderMax"
        :step="sliderStep"
        :value="value"
        class="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        @input="handleInput"
      >

      <!-- Thumb -->
      <ClientOnly>
        <div
          v-motion="{}"
          class="absolute top-1/2 -translate-y-1/2 pointer-events-none"
          :style="{ left: `calc(${normalizedValue * 100}% - 8px)` }"
        >
          <div
            class="size-4 rounded-full border-2 border-white dark:border-[var(--ui-bg)] shadow-md transition-transform group-hover:scale-110"
            :style="{ backgroundColor: ratingColor }"
          />
        </div>
      </ClientOnly>
    </div>

    <div class="flex justify-between mt-1 text-xs text-muted">
      <span>{{ formatMetricValue(sliderMin, metric.unit) }}</span>
      <span>{{ formatMetricValue(sliderMax, metric.unit) }}</span>
    </div>
  </div>
</template>
