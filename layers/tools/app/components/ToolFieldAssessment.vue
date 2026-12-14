<script setup lang="ts">
import type { FieldAssessment, FieldSource } from '~~/shared/field-assessment'

const { assessment, source } = defineProps<{ assessment: FieldAssessment, source?: FieldSource | null }>()
const state = computed(() => assessment._tag === 'Passed'
  ? 'good'
  : assessment._tag === 'Failed'
    ? 'poor'
    : 'unavailable')
</script>

<template>
  <div class="rounded-xl border p-4 sm:p-6 text-center space-y-3" :class="state === 'good' ? 'border-emerald-500/30 bg-emerald-500/10' : state === 'poor' ? 'border-rose-500/30 bg-rose-500/10' : 'border-default bg-default'">
    <h3 class="text-lg font-semibold" :class="state === 'good' ? 'text-emerald-700 dark:text-emerald-400' : state === 'poor' ? 'text-rose-700 dark:text-rose-400' : 'text-highlighted'">
      {{ assessment._tag === 'Unavailable' ? 'Core Web Vitals assessment unavailable' : 'Core Web Vitals assessment' }}
    </h3>
    <p v-if="assessment._tag !== 'Unavailable'" class="font-semibold text-highlighted">
      {{ assessment._tag === 'Passed' ? 'Passed' : 'Failed' }}
    </p>
    <p v-else class="text-sm text-muted">
      {{ assessment.reason === 'unknown-rating' ? 'A field metric rating is unavailable.' : 'LCP and CLS field measurements are required.' }}
      Lab results do not establish a field assessment.
    </p>
    <p class="text-sm text-muted">
      Good Core Web Vitals metrics: {{ assessment.goodMetricCount }} of {{ assessment.measuredMetricCount }} measured.
    </p>
    <p v-if="assessment.missingMetrics.length" class="text-xs text-dimmed">
      Missing field measurements: {{ assessment.missingMetrics.map(metric => metric.toUpperCase()).join(', ') }}.
    </p>
    <ToolFieldSource v-if="source" :source="source" />
  </div>
</template>
