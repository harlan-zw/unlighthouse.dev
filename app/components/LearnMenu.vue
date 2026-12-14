<script setup lang="ts">
const learnCategories = [
  {
    label: 'Core Web Vitals',
    items: [
      { label: 'Overview', icon: 'i-heroicons-chart-pie', to: '/learn-lighthouse/core-web-vitals' },
      { label: 'LCP', icon: 'i-heroicons-photo', to: '/learn-lighthouse/lcp' },
      { label: 'CLS', icon: 'i-heroicons-arrows-pointing-out', to: '/learn-lighthouse/cls' },
      { label: 'INP', icon: 'i-heroicons-cursor-arrow-rays', to: '/learn-lighthouse/inp' },
    ],
  },
  {
    label: 'Lighthouse Audits',
    items: [
      { label: 'Accessibility', icon: 'i-heroicons-eye', to: '/learn-lighthouse/accessibility' },
      { label: 'SEO', icon: 'i-heroicons-magnifying-glass', to: '/learn-lighthouse/seo' },
      { label: 'Best Practices', icon: 'i-heroicons-shield-check', to: '/learn-lighthouse/best-practices' },
    ],
  },
  {
    label: 'Automation',
    items: [
      { label: 'Lighthouse CLI', icon: 'i-heroicons-command-line', to: '/learn-lighthouse/lighthouse-cli' },
      { label: 'Lighthouse CI', icon: 'i-heroicons-play-circle', to: '/learn-lighthouse/lighthouse-ci' },
      { label: 'Playwright', icon: 'i-simple-icons-playwright', to: '/learn-lighthouse/playwright' },
      { label: 'PSI API', icon: 'i-heroicons-code-bracket', to: '/learn-lighthouse/pagespeed-insights-api' },
      { label: 'PSI vs Lighthouse', icon: 'i-heroicons-scale', to: '/learn-lighthouse/pagespeed-insights-vs-lighthouse' },
      { label: 'Bulk Testing', icon: 'i-heroicons-squares-2x2', to: '/learn-lighthouse/bulk-lighthouse-testing' },
    ],
  },
]
</script>

<template>
  <div class="grid grid-cols-3 gap-0 p-0 min-w-[580px]">
    <div
      v-for="(category, catIdx) in learnCategories"
      :key="category.label"
      class="relative"
      :class="[
        catIdx < learnCategories.length - 1 ? 'border-r border-default' : '',
      ]"
    >
      <!-- Category header -->
      <div class="px-4 pt-3.5 pb-1.5">
        <span class="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
          {{ category.label }}
        </span>
      </div>

      <!-- Items list -->
      <div class="px-2 pb-3 space-y-0.5">
        <NuxtLink
          v-for="item in category.items"
          :key="item.to"
          :to="item.to"
          class="group flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-default/60 transition-colors duration-150"
        >
          <!-- Icon -->
          <div class="shrink-0 w-8 h-8 rounded-lg bg-default text-muted group-hover:bg-primary/10 group-hover:text-primary flex items-center justify-center transition-colors duration-150">
            <UIcon
              :name="item.icon"
              class="w-4 h-4"
            />
          </div>

          <!-- Label -->
          <span class="text-sm font-medium text-default group-hover:text-highlighted transition-colors whitespace-nowrap">
            {{ item.label }}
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
        to="/learn-lighthouse"
        class="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-muted hover:text-primary transition-colors group"
      >
        <UIcon name="i-heroicons-academic-cap" class="w-4 h-4" />
        <span>Browse all guides</span>
        <UIcon
          name="i-heroicons-arrow-right"
          class="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform"
        />
      </NuxtLink>
    </div>
  </div>
</template>
