<script setup lang="ts">
import { toolCatalog } from '~~/shared/tool-catalog'

definePageMeta({
  breadcrumb: {
    icon: 'i-heroicons-wrench-screwdriver',
    ariaLabel: 'Tools',
  },
})

useSeoMeta({
  title: 'Free Lighthouse & Core Web Vitals Tools',
  description: 'Free bulk Core Web Vitals checker, Lighthouse score calculator, CLS debugger, LCP finder, and more. Test multiple pages at once with no signup.',
})

defineOgImage('NuxtSeoSatori', {
  title: 'Free Lighthouse & CWV Tools',
  description: 'Bulk testing, score calculators, and CWV analyzers',
  theme: '#10B981',
})
</script>

<template>
  <div class="min-h-screen">
    <!-- Hero -->
    <section class="relative pt-12 pb-8 lg:pt-16 lg:pb-12">
      <div class="max-w-4xl mx-auto px-6 text-center">
        <h1 class="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.1] text-highlighted mb-4">
          Performance
          <span class="text-primary">Tools</span>
        </h1>
        <p class="text-lg text-muted max-w-2xl mx-auto">
          Free interactive tools to understand and improve your Lighthouse scores.
        </p>
      </div>
    </section>

    <!-- Tools Grid -->
    <section class="px-4 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-4xl mx-auto">
        <div class="grid gap-4 sm:gap-5">
          <NuxtLink
            v-for="tool in toolCatalog"
            :key="tool.to"
            :to="tool.to"
            class="group relative p-6 rounded-2xl bg-elevated border border-default transition-all hover:shadow-md hover:border-primary/50"
          >
            <div class="flex items-start gap-4">
              <div class="p-3 rounded-xl bg-default text-muted group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                <UIcon :name="tool.icon" class="w-6 h-6" />
              </div>
              <div class="flex-1">
                <h2 class="text-xl font-semibold mb-2 text-highlighted group-hover:text-primary transition-colors">
                  {{ tool.title }}
                </h2>
                <p class="text-muted mb-3">
                  {{ tool.description }}
                </p>
                <div class="flex flex-wrap gap-2">
                  <span
                    v-for="metric in tool.metrics"
                    :key="metric"
                    class="px-2.5 py-0.5 text-xs font-medium rounded-full bg-default text-muted border border-default"
                  >
                    {{ metric }}
                  </span>
                </div>
              </div>
              <UIcon
                name="i-heroicons-arrow-right"
                class="w-5 h-5 text-dimmed group-hover:text-primary group-hover:translate-x-1 transition-all"
              />
            </div>
          </NuxtLink>
        </div>
      </div>
    </section>
  </div>
</template>
