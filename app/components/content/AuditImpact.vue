<script setup lang="ts">
const props = defineProps<{
  metric: 'lcp' | 'cls' | 'tbt' | 'fcp' | 'si' | 'inp'
}>()

const metrics = {
  lcp: {
    name: 'Largest Contentful Paint',
    abbr: 'LCP',
    weight: 25,
    thresholds: { good: 2.5, poor: 4.0 },
    format: (v: number) => `${v.toFixed(1)}s`,
    isCWV: true,
    description: 'Time until the largest content element becomes visible',
  },
  cls: {
    name: 'Cumulative Layout Shift',
    abbr: 'CLS',
    weight: 25,
    thresholds: { good: 0.1, poor: 0.25 },
    format: (v: number) => v.toFixed(2),
    isCWV: true,
    description: 'Unexpected movement of visible elements during load',
  },
  tbt: {
    name: 'Total Blocking Time',
    abbr: 'TBT',
    weight: 30,
    thresholds: { good: 200, poor: 600 },
    format: (v: number) => `${Math.round(v)}ms`,
    isCWV: false,
    description: 'Sum of blocking time for long main-thread tasks',
  },
  fcp: {
    name: 'First Contentful Paint',
    abbr: 'FCP',
    weight: 10,
    thresholds: { good: 1.8, poor: 3.0 },
    format: (v: number) => `${v.toFixed(1)}s`,
    isCWV: false,
    description: 'Time until the first text or image paints',
  },
  si: {
    name: 'Speed Index',
    abbr: 'SI',
    weight: 10,
    thresholds: { good: 3.4, poor: 5.8 },
    format: (v: number) => `${v.toFixed(1)}s`,
    isCWV: false,
    description: 'How quickly visible content populates during load',
  },
  inp: {
    name: 'Interaction to Next Paint',
    abbr: 'INP',
    weight: 0,
    thresholds: { good: 200, poor: 500 },
    format: (v: number) => `${Math.round(v)}ms`,
    isCWV: true,
    description: 'Responsiveness to user interactions in real visitor sessions',
  },
}

const config = computed(() => metrics[props.metric])

const thresholdScale = computed(() => {
  const { good, poor } = config.value.thresholds
  const max = poor * 1.5
  return {
    goodPercent: (good / max) * 100,
    poorPercent: (poor / max) * 100,
  }
})
</script>

<template>
  <div class="not-prose my-6">
    <div class="rounded-lg border border-default bg-elevated overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div class="flex flex-wrap items-center gap-2">
          <span class="font-mono text-sm font-semibold text-highlighted">{{ config.abbr }}</span>
          <span class="text-sm text-muted">{{ config.name }}</span>
          <UTooltip v-if="config.isCWV" text="Core Web Vital measured from real visitor sessions">
            <span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-inverted text-inverted cursor-help">
              Core Web Vital
            </span>
          </UTooltip>
        </div>
        <UTooltip
          :text="config.weight > 0
            ? `${config.weight}% of the Lighthouse Performance lab score`
            : 'Measured from real visitor sessions, not the Lighthouse lab score'"
        >
          <span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono tabular-nums bg-default border border-default text-muted cursor-help">
            {{ config.weight > 0 ? `${config.weight}% lab weight` : 'Field metric' }}
          </span>
        </UTooltip>
      </div>
      <div class="px-4 pb-3.5">
        <div class="h-1.5 rounded-full overflow-hidden flex">
          <div class="h-full bg-success" :style="{ width: `${thresholdScale.goodPercent}%` }" />
          <div class="h-full bg-warning" :style="{ width: `${thresholdScale.poorPercent - thresholdScale.goodPercent}%` }" />
          <div class="h-full bg-error flex-1" />
        </div>
        <div class="flex justify-between mt-1.5 text-xs font-mono tabular-nums text-muted">
          <span><span class="text-success font-medium">Good</span> ≤ {{ config.format(config.thresholds.good) }}</span>
          <span><span class="text-error font-medium">Poor</span> &gt; {{ config.format(config.thresholds.poor) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>
