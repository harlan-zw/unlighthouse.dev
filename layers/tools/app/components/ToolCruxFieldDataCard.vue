<script setup lang="ts">
import type { CruxMetricResponse } from '../../server/api/crux/metric.post'
import type { MetricKey } from '../utils/crux'

interface Props {
  metric: MetricKey
  url: string
  formFactor: 'PHONE' | 'DESKTOP'
  labValue?: number
  labDisplayValue?: string
}

const props = defineProps<Props>()

const data = ref<CruxMetricResponse | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const hasAttempted = ref(false)

const metricDef = computed(() => metricDefinitions[props.metric])

const ratingStyles = {
  'good': {
    text: 'text-emerald-700 dark:text-emerald-400',
    bg: 'bg-emerald-500/8',
    border: 'border-emerald-500/30',
  },
  'needs-improvement': {
    text: 'text-amber-700 dark:text-amber-400',
    bg: 'bg-amber-500/8',
    border: 'border-amber-500/30',
  },
  'poor': {
    text: 'text-rose-700 dark:text-rose-400',
    bg: 'bg-rose-500/8',
    border: 'border-rose-500/30',
  },
}

const styles = computed(() => data.value ? ratingStyles[data.value.rating] : null)

const comparison = computed(() => {
  if (!data.value || props.labValue === undefined)
    return null

  const fieldP75 = data.value.p75
  const lab = props.labValue

  const threshold = props.metric === 'cls'
    ? 0.02
    : lab * 0.15

  if (fieldP75 > lab + threshold) {
    return {
      type: 'worse' as const,
      icon: 'i-carbon-arrow-up-right',
      text: 'Field worse than lab',
      color: 'text-amber-700 dark:text-amber-400',
    }
  }
  if (fieldP75 < lab - threshold) {
    return {
      type: 'better' as const,
      icon: 'i-carbon-arrow-down-right',
      text: 'Field better than lab',
      color: 'text-emerald-700 dark:text-emerald-400',
    }
  }
  return {
    type: 'similar' as const,
    icon: 'i-carbon-subtract',
    text: 'Field matches lab',
    color: 'text-muted',
  }
})

async function fetchData() {
  if (!props.url || loading.value)
    return

  loading.value = true
  error.value = null
  hasAttempted.value = true

  $fetch<CruxMetricResponse>('/api/crux/metric', {
    method: 'POST',
    body: {
      url: props.url,
      metric: props.metric,
      formFactor: props.formFactor,
    },
  })
    .then((response) => {
      data.value = response
    })
    .catch((e) => {
      error.value = e?.data?.message || 'No field data available'
      data.value = null
    })
    .finally(() => {
      loading.value = false
    })
}

watch(() => props.url, (newUrl) => {
  if (newUrl) {
    data.value = null
    error.value = null
    hasAttempted.value = false
    fetchData()
  }
}, { immediate: true })

watch(() => props.formFactor, () => {
  if (props.url) {
    fetchData()
  }
})
</script>

<template>
  <div
    class="relative rounded-xl border overflow-hidden transition-colors duration-200"
    :class="[
      styles ? [styles.bg, styles.border] : 'bg-default border-default',
    ]"
  >
    <!-- Header -->
    <div class="flex items-center justify-between gap-2 px-4 py-3 border-b border-inherit">
      <div class="text-sm font-semibold text-highlighted min-w-0 truncate">
        {{ data?.source.scope === 'origin' ? 'Origin field data' : 'URL field data' }}
      </div>
      <div v-if="data" class="text-xs font-mono text-muted shrink-0">
        {{ data.collectionEnd }}
      </div>
    </div>

    <!-- Content -->
    <div class="p-4">
      <!-- Loading state -->
      <div v-if="loading" role="status" aria-live="polite" aria-busy="true" class="flex items-center justify-center py-6">
        <div class="flex items-center gap-2 text-sm text-muted">
          <UIcon name="i-carbon-renew" class="size-4 animate-spin motion-reduce:animate-none" />
          <span>Fetching field data...</span>
        </div>
      </div>

      <!-- Error/No data state -->
      <div v-else-if="error || (!data && hasAttempted)" class="py-4 text-center">
        <UIcon name="i-carbon-chart-bar" class="size-7 text-muted mx-auto mb-2" aria-hidden="true" />
        <p class="text-sm text-muted mb-2">
          Field data unavailable
        </p>
        <NuxtLink
          :to="`/tools/cwv-history?url=${encodeURIComponent(url)}`"
          class="text-xs text-primary hover:underline inline-flex items-center gap-1"
        >
          Try origin-level data
          <UIcon name="i-carbon-arrow-right" class="size-3.5" aria-hidden="true" />
        </NuxtLink>
      </div>

      <!-- Data display -->
      <div v-else-if="data" class="space-y-4">
        <ToolFieldSource :source="data.source" />
        <!-- Main value -->
        <div class="flex items-start justify-between gap-4">
          <div>
            <div class="flex items-baseline gap-2">
              <span
                class="text-3xl font-bold font-mono tabular-nums tracking-tight"
                :class="styles?.text"
              >
                {{ data.displayValue }}
              </span>
              <span class="text-xs font-mono text-muted font-medium">P75</span>
            </div>
            <div
              class="mt-1 text-xs font-medium"
              :class="styles?.text"
            >
              {{ formatCruxRatingLabel(data.rating) }}
            </div>
          </div>

          <!-- Lab comparison -->
          <div
            v-if="comparison && labDisplayValue"
            class="flex flex-col items-end gap-1"
          >
            <div class="text-xs text-muted">
              Lab
            </div>
            <div class="text-sm font-semibold font-mono text-highlighted tabular-nums">
              {{ labDisplayValue }}
            </div>
            <div
              class="flex items-center gap-1 text-xs"
              :class="comparison.color"
            >
              <UIcon :name="comparison.icon" class="size-3.5" aria-hidden="true" />
              <span>{{ comparison.text }}</span>
            </div>
          </div>
        </div>

        <!-- Histogram bar -->
        <div class="space-y-1.5">
          <div class="h-2.5 rounded-full overflow-hidden flex bg-muted">
            <div
              class="bg-emerald-500 transition-all duration-300 motion-reduce:transition-none"
              :style="{ width: `${data.histogram.good}%` }"
            />
            <div
              class="bg-amber-500 transition-all duration-300 motion-reduce:transition-none"
              :style="{ width: `${data.histogram.needsImprovement}%` }"
            />
            <div
              class="bg-rose-500 transition-all duration-300 motion-reduce:transition-none"
              :style="{ width: `${data.histogram.poor}%` }"
            />
          </div>
          <div class="flex justify-between gap-2 text-xs text-muted tabular-nums flex-wrap">
            <span>{{ data.histogram.good }}% good</span>
            <span>{{ data.histogram.needsImprovement }}% needs improvement</span>
            <span>{{ data.histogram.poor }}% poor</span>
          </div>
        </div>

        <!-- Threshold info -->
        <div class="pt-2.5 border-t border-default">
          <div class="flex items-center justify-between gap-2 text-xs text-muted flex-wrap">
            <span class="font-mono tabular-nums">
              Good: {{ metricDef.good }}{{ metric === 'cls' ? '' : 'ms' }}
              &middot;
              Poor: {{ metricDef.poor }}{{ metric === 'cls' ? '' : 'ms' }}
            </span>
            <NuxtLink
              :to="`/tools/cwv-history?url=${encodeURIComponent(url)}`"
              class="text-primary hover:underline inline-flex items-center gap-1"
            >
              25-week history
              <UIcon name="i-carbon-arrow-right" class="size-3.5" aria-hidden="true" />
            </NuxtLink>
          </div>
        </div>
      </div>

      <!-- Initial state -->
      <div v-else class="py-6 text-center">
        <UIcon name="i-carbon-chart-bar" class="size-7 text-muted mx-auto mb-2" aria-hidden="true" />
        <p class="text-sm text-muted">
          Enter a URL to see field data
        </p>
      </div>
    </div>
  </div>
</template>
