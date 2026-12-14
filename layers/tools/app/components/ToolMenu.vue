<script setup lang="ts">
interface Tool {
  label: string
  icon: string
  to: string
}

interface ToolCategory {
  label: string
  tools: Tool[]
}

const toolCategories: ToolCategory[] = [
  {
    label: 'Core Web Vitals',
    tools: [
      { label: 'LCP Finder', icon: 'i-heroicons-photo', to: '/tools/lcp-finder' },
      { label: 'CLS Debugger', icon: 'i-heroicons-arrows-pointing-out', to: '/tools/cls-debugger' },
      { label: 'INP Analyzer', icon: 'i-heroicons-cursor-arrow-rays', to: '/tools/inp-analyzer' },
    ],
  },
  {
    label: 'Site Analysis',
    tools: [
      { label: 'CWV Checker', icon: 'i-heroicons-check-badge', to: '/tools/cwv-checker' },
      { label: 'CWV History', icon: 'i-heroicons-chart-bar', to: '/tools/cwv-history' },
      { label: 'CWV Compare', icon: 'i-heroicons-scale', to: '/tools/cwv-compare' },
      { label: 'TTFB Checker', icon: 'i-heroicons-clock', to: '/tools/ttfb-checker' },
      { label: 'Page Size', icon: 'i-heroicons-scale', to: '/tools/page-size' },
    ],
  },
  {
    label: 'Lighthouse',
    tools: [
      { label: 'Performance Score Calculator', icon: 'i-heroicons-calculator', to: '/tools/lighthouse-score-calculator' },
      { label: 'Report Viewer', icon: 'i-heroicons-document-chart-bar', to: '/tools/lighthouse-report-viewer' },
      { label: 'Bulk PageSpeed', icon: 'i-heroicons-squares-2x2', to: '/tools/bulk-pagespeed' },
      { label: 'PSI Performance', icon: 'i-heroicons-chart-bar', to: '/tools/pagespeed-insights-performance' },
      { label: 'HAR Viewer', icon: 'i-heroicons-document-magnifying-glass', to: '/tools/har-viewer' },
      { label: 'JSON Size', icon: 'i-heroicons-code-bracket-square', to: '/tools/json-size' },
    ],
  },
]
</script>

<template>
  <div class="grid grid-cols-3 gap-0 p-0 min-w-[680px]">
    <div
      v-for="(category, catIdx) in toolCategories"
      :key="category.label"
      class="relative"
      :class="[
        catIdx < toolCategories.length - 1 ? 'border-r border-default' : '',
      ]"
    >
      <!-- Category header -->
      <div class="px-4 pt-3.5 pb-1.5">
        <span class="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
          {{ category.label }}
        </span>
      </div>

      <!-- Tools list -->
      <div class="px-2 pb-3 space-y-0.5">
        <NuxtLink
          v-for="tool in category.tools"
          :key="tool.to"
          :to="tool.to"
          class="group flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-default/60 transition-colors duration-150"
        >
          <!-- Icon -->
          <div class="shrink-0 w-8 h-8 rounded-lg bg-default text-muted group-hover:bg-primary/10 group-hover:text-primary flex items-center justify-center transition-colors duration-150">
            <UIcon
              :name="tool.icon"
              class="w-4 h-4"
            />
          </div>

          <!-- Label -->
          <span class="text-sm font-medium text-default group-hover:text-highlighted transition-colors whitespace-nowrap">
            {{ tool.label }}
          </span>

          <!-- Arrow on hover -->
          <UIcon
            name="i-heroicons-chevron-right-20-solid"
            class="w-3.5 h-3.5 text-dimmed opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200"
          />
        </NuxtLink>
      </div>
    </div>

    <!-- Footer: View all link -->
    <div class="col-span-3 border-t border-default bg-default/60">
      <NuxtLink
        to="/tools"
        class="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-muted hover:text-primary transition-colors group"
      >
        <UIcon name="i-heroicons-squares-2x2" class="w-4 h-4" />
        <span>View all tools</span>
        <UIcon
          name="i-heroicons-arrow-right"
          class="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform"
        />
      </NuxtLink>
    </div>
  </div>
</template>
