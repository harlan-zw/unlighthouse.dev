<script setup lang="ts">
const metrics = [
  { label: 'First Contentful Paint', value: '1.2 s', status: 'good' as const },
  { label: 'Largest Contentful Paint', value: '2.1 s', status: 'good' as const },
  { label: 'Total Blocking Time', value: '120 ms', status: 'good' as const },
  { label: 'Cumulative Layout Shift', value: '0.05', status: 'good' as const },
  { label: 'Speed Index', value: '2.8 s', status: 'good' as const },
]

const score = 92
const tabs = [
  'Elements',
  'Console',
  'Sources',
  'Network',
  'Performance',
  'Lighthouse',
  'Application',
]
</script>

<template>
  <div class="my-6 not-prose">
    <div class="rounded-xl border border-default overflow-hidden bg-[#07080A] text-[#FAFAFA]">
      <!-- Header bar -->
      <div class="flex items-center justify-between gap-3 px-4 py-2.5 bg-[#0D1016] border-b border-white/10">
        <div class="flex items-center gap-2 min-w-0 font-mono text-xs text-white/75">
          <UIcon name="i-carbon-globe" class="size-3.5 text-white/45 shrink-0" aria-hidden="true" />
          <span class="truncate">https://example.com</span>
        </div>
        <span class="font-mono text-xs text-white/55 shrink-0">
          Illustrative Lighthouse report
        </span>
      </div>

      <!-- DevTools tabs -->
      <div class="flex items-center gap-0 px-3 h-9 bg-[#0D1016] border-b border-white/10 overflow-x-auto">
        <div
          v-for="tab in tabs"
          :key="tab"
          class="px-3.5 py-2 text-xs whitespace-nowrap relative shrink-0"
          :class="tab === 'Lighthouse' ? 'text-[#34D399] font-medium' : 'text-white/50'"
        >
          {{ tab }}
          <div
            v-if="tab === 'Lighthouse'"
            class="absolute bottom-0 left-0 right-0 h-0.5 bg-[#10B981]"
          />
        </div>
      </div>

      <!-- Score + Metrics -->
      <div class="flex flex-col items-center py-6">
        <div class="relative w-28 h-28 mb-2">
          <svg viewBox="0 0 120 120" class="w-full h-full" aria-hidden="true">
            <circle cx="60" cy="60" r="48" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="6" />
            <circle
              cx="60" cy="60" r="48"
              fill="none"
              stroke="#10B981"
              stroke-width="6"
              stroke-linecap="round"
              :stroke-dasharray="2 * Math.PI * 48"
              :stroke-dashoffset="2 * Math.PI * 48 * (1 - score / 100)"
              transform="rotate(-90 60 60)"
            />
          </svg>
          <div class="absolute inset-0 flex items-center justify-center">
            <span class="text-4xl font-bold text-[#34D399] font-mono tabular-nums">{{ score }}</span>
          </div>
        </div>
        <span class="text-sm text-white/65">Performance (illustrative)</span>

        <!-- Metrics grid -->
        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 w-full px-5 mt-6">
          <div
            v-for="m in metrics"
            :key="m.label"
            class="rounded-lg border border-white/10 bg-[#0D1016] p-3"
          >
            <div class="flex items-center gap-1.5 mb-1">
              <span
                class="size-2 rounded-full shrink-0"
                :class="m.status === 'good' ? 'bg-[#10B981]' : 'bg-[#F59E0B]'"
              />
              <span class="text-xs text-white/65 truncate">{{ m.label }}</span>
            </div>
            <div class="text-lg font-bold font-mono text-[#FAFAFA] tabular-nums">
              {{ m.value }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
