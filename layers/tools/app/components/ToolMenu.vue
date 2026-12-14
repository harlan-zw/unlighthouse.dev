<script setup lang="ts">
import { toolCatalog } from '~~/shared/tool-catalog'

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
    label: 'Core Web Vitals and Field',
    tools: [
      { label: 'LCP Finder', icon: 'i-carbon-image', to: '/tools/lcp-finder' },
      { label: 'CLS Debugger', icon: 'i-carbon-maximize', to: '/tools/cls-debugger' },
      { label: 'INP Analyzer', icon: 'i-carbon-cursor-1', to: '/tools/inp-analyzer' },
      { label: 'Core Web Vitals Checker', icon: 'i-carbon-checkmark-outline', to: '/tools/cwv-checker' },
      { label: 'Bulk Core Web Vitals', icon: 'i-carbon-grid', to: '/tools/bulk-core-web-vitals' },
      { label: 'Core Web Vitals History', icon: 'i-carbon-chart-line', to: '/tools/cwv-history' },
      { label: 'Core Web Vitals Compare', icon: 'i-carbon-compare', to: '/tools/cwv-compare' },
    ],
  },
  {
    label: 'HTTP and Network',
    tools: [
      { label: 'Redirect Checker', icon: 'i-carbon-direction-fork', to: '/tools/redirect-checker' },
      { label: 'HTTP Status Checker', icon: 'i-carbon-http', to: '/tools/http-status-checker' },
      { label: 'HTTP/3 Checker', icon: 'i-carbon-network-4', to: '/tools/http3-checker' },
      { label: 'TTFB Checker', icon: 'i-carbon-time', to: '/tools/ttfb-checker' },
      { label: 'HAR Viewer', icon: 'i-carbon-network-3', to: '/tools/har-viewer' },
      { label: 'Basic Auth Generator', icon: 'i-carbon-password', to: '/tools/basic-auth-generator' },
    ],
  },
  {
    label: 'Lighthouse and Payloads',
    tools: [
      { label: 'Performance Score Calculator', icon: 'i-carbon-calculator', to: '/tools/lighthouse-score-calculator' },
      { label: 'Report Viewer', icon: 'i-carbon-report', to: '/tools/lighthouse-report-viewer' },
      { label: 'Bulk PageSpeed', icon: 'i-carbon-grid', to: '/tools/bulk-pagespeed' },
      { label: 'PageSpeed Insights Performance', icon: 'i-carbon-chart-bar', to: '/tools/pagespeed-insights-performance' },
      { label: 'Page Size', icon: 'i-carbon-meter', to: '/tools/page-size' },
      { label: 'JSON Size', icon: 'i-carbon-json', to: '/tools/json-size' },
    ],
  },
]
</script>

<template>
  <div class="grid w-max grid-cols-[repeat(3,max-content)] gap-0 p-0 max-w-[calc(100vw-2rem)]">
    <div
      v-for="(category, catIdx) in toolCategories"
      :key="category.label"
      class="relative"
      :class="catIdx < toolCategories.length - 1 ? 'border-r border-default' : ''"
    >
      <div class="px-4 pt-3.5 pb-1.5">
        <span class="text-xs font-semibold text-muted">
          {{ category.label }}
        </span>
      </div>

      <div class="px-2 pb-3 space-y-0.5">
        <NuxtLink
          v-for="tool in category.tools"
          :key="tool.to"
          :to="tool.to"
          class="group flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-muted/70 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary"
        >
          <UIcon
            :name="tool.icon"
            class="size-4 shrink-0 text-muted group-hover:text-highlighted transition-colors"
            aria-hidden="true"
          />
          <span class="text-sm font-medium text-default group-hover:text-highlighted transition-colors whitespace-nowrap">
            {{ tool.label }}
          </span>
        </NuxtLink>
      </div>
    </div>

    <div class="col-span-3 border-t border-default bg-muted/40">
      <NuxtLink
        to="/tools"
        class="flex items-center justify-center gap-2 min-h-11 px-4 text-sm font-medium text-muted hover:text-highlighted transition-colors group focus-visible:outline-2 focus-visible:outline-primary"
      >
        <span>View all {{ toolCatalog.length }} tools</span>
        <UIcon
          name="i-carbon-arrow-right"
          class="size-3.5 group-hover:translate-x-0.5 transition-transform"
          aria-hidden="true"
        />
      </NuxtLink>
    </div>
  </div>
</template>
