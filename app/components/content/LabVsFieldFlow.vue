<script setup lang="ts">
const labSteps = [
  { title: 'Your machine', desc: 'Chrome DevTools or CLI', icon: 'i-carbon-laptop' },
  { title: 'Lighthouse', desc: 'Simulated or applied throttling', icon: 'i-carbon-meter' },
  {
    title: 'Lab report',
    desc: 'Single controlled page load',
    tag: '1 run',
    icon: 'i-carbon-report',
  },
]

const fieldSteps = [
  { title: 'Chrome visitors', desc: 'Real devices and networks', icon: 'i-carbon-group' },
  { title: 'CrUX dataset', desc: '28-day rolling window, p75', icon: 'i-carbon-data-base' },
  {
    title: 'PageSpeed Insights',
    desc: 'Field metrics from real sessions',
    tag: '28-day p75',
    icon: 'i-carbon-earth',
  },
]
</script>

<template>
  <div class="my-6 not-prose">
    <div class="rounded-xl border border-default overflow-hidden bg-elevated divide-y divide-[var(--ui-border)]">
      <!-- Lab row -->
      <div class="p-4 sm:p-5">
        <div class="flex items-baseline justify-between gap-2 mb-3">
          <span class="text-sm font-semibold text-highlighted">Lab data</span>
          <span class="text-xs font-mono text-muted">Lighthouse</span>
        </div>
        <div class="flex flex-col sm:flex-row sm:items-stretch gap-2 sm:gap-2.5">
          <template v-for="(step, i) in labSteps" :key="step.title">
            <div class="flex-1 rounded-lg border border-default bg-default p-3 sm:p-3.5 min-w-0">
              <div class="flex items-center justify-between gap-2 mb-1">
                <div class="flex items-center gap-2 min-w-0">
                  <UIcon :name="step.icon" class="text-muted shrink-0 size-4" aria-hidden="true" />
                  <span class="font-semibold text-sm text-highlighted truncate">{{ step.title }}</span>
                </div>
                <span v-if="step.tag" class="text-xs font-mono text-muted px-1.5 py-0.5 rounded bg-elevated border border-default shrink-0">
                  {{ step.tag }}
                </span>
              </div>
              <p class="text-xs text-muted m-0">
                {{ step.desc }}
              </p>
            </div>
            <div v-if="i < labSteps.length - 1" class="flex items-center justify-center shrink-0 text-dimmed" aria-hidden="true">
              <UIcon name="i-carbon-arrow-down" class="size-4 sm:hidden" />
              <UIcon name="i-carbon-arrow-right" class="size-4 hidden sm:block" />
            </div>
          </template>
        </div>
      </div>

      <!-- Field row -->
      <div class="p-4 sm:p-5">
        <div class="flex items-baseline justify-between gap-2 mb-3">
          <span class="text-sm font-semibold text-highlighted">Field data</span>
          <span class="text-xs font-mono text-muted">Chrome User Experience Report (CrUX)</span>
        </div>
        <div class="flex flex-col sm:flex-row sm:items-stretch gap-2 sm:gap-2.5">
          <template v-for="(step, i) in fieldSteps" :key="step.title">
            <div class="flex-1 rounded-lg border border-default bg-default p-3 sm:p-3.5 min-w-0">
              <div class="flex items-center justify-between gap-2 mb-1">
                <div class="flex items-center gap-2 min-w-0">
                  <UIcon :name="step.icon" class="text-muted shrink-0 size-4" aria-hidden="true" />
                  <span class="font-semibold text-sm text-highlighted truncate">{{ step.title }}</span>
                </div>
                <span v-if="step.tag" class="text-xs font-mono text-highlighted px-1.5 py-0.5 rounded border border-default bg-elevated shrink-0">
                  {{ step.tag }}
                </span>
              </div>
              <p class="text-xs text-muted m-0">
                {{ step.desc }}
              </p>
            </div>
            <div v-if="i < fieldSteps.length - 1" class="flex items-center justify-center shrink-0 text-dimmed" aria-hidden="true">
              <UIcon name="i-carbon-arrow-down" class="size-4 sm:hidden" />
              <UIcon name="i-carbon-arrow-right" class="size-4 hidden sm:block" />
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
