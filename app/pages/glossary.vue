<script setup lang="ts">
definePageMeta({
  layout: 'default',
})

const { data: terms } = await useAsyncData('glossary-terms', () =>
  queryCollection('glossary')
    .order('title', 'ASC')
    .all())

useSeoMeta({
  title: 'Web Performance Glossary',
  description: 'Definitions and explanations of Core Web Vitals, Lighthouse metrics, and web performance terminology.',
})

defineOgImage('DocsSatori', {
  title: 'Web Performance Glossary',
  description: 'Core Web Vitals & Lighthouse Metrics',
  headline: 'Glossary',
})

const coreWebVitals = computed(() =>
  terms.value?.filter(t => ['lcp', 'cls', 'inp'].includes(t.path?.split('/').pop() || '')) || [],
)

const lighthouseMetrics = computed(() =>
  terms.value?.filter(t => ['fcp', 'tbt', 'speed-index'].includes(t.path?.split('/').pop() || '')) || [],
)

const diagnosticMetrics = computed(() =>
  terms.value?.filter(t => t.path?.split('/').pop() === 'ttfb') || [],
)

const otherTerms = computed(() =>
  terms.value?.filter(t => ['tti'].includes(t.path?.split('/').pop() || '')) || [],
)
</script>

<template>
  <div class="container max-w-5xl mx-auto px-6 py-12 lg:py-16">
    <header class="mb-12">
      <p class="font-mono text-xs font-semibold uppercase tracking-wider text-primary mb-2">
        Reference
      </p>
      <h1 class="text-4xl lg:text-5xl font-extrabold tracking-tight text-highlighted mb-4">
        Web Performance Glossary
      </h1>
      <p class="text-lg text-muted max-w-2xl">
        Definitions and explanations of Core Web Vitals, Lighthouse metrics, and web performance terminology.
      </p>
    </header>

    <!-- Core Web Vitals -->
    <section class="mb-12">
      <h2 class="text-base font-semibold text-primary mb-2">
        Core Web Vitals
      </h2>
      <p class="text-muted mb-6">
        LCP, INP, and CLS measure loading, responsiveness, and visual stability in field data.
      </p>
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <NuxtLink
          v-for="term in coreWebVitals"
          :key="term.path"
          :to="term.path"
          class="group p-5 rounded-xl border border-default bg-elevated hover:border-primary/50 transition-colors"
        >
          <h3 class="font-semibold text-lg text-highlighted mb-2 group-hover:text-primary transition-colors">
            {{ (term.navigation && typeof term.navigation === 'object' && 'title' in term.navigation) ? term.navigation.title : term.title }}
          </h3>
          <p class="text-sm text-muted line-clamp-2">
            {{ term.description }}
          </p>
        </NuxtLink>
      </div>
    </section>

    <!-- Lighthouse Metrics -->
    <section class="mb-12">
      <h2 class="text-base font-semibold text-primary mb-2">
        Lighthouse Performance Metrics
      </h2>
      <p class="text-muted mb-6">
        Additional metrics reported by Lighthouse that contribute to your performance score.
      </p>
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <NuxtLink
          v-for="term in lighthouseMetrics"
          :key="term.path"
          :to="term.path"
          class="group p-5 rounded-xl border border-default bg-elevated hover:border-primary/50 transition-colors"
        >
          <h3 class="font-semibold text-lg text-highlighted mb-2 group-hover:text-primary transition-colors">
            {{ (term.navigation && typeof term.navigation === 'object' && 'title' in term.navigation) ? term.navigation.title : term.title }}
          </h3>
          <p class="text-sm text-muted line-clamp-2">
            {{ term.description }}
          </p>
        </NuxtLink>
      </div>
    </section>

    <!-- TTFB -->
    <section v-if="diagnosticMetrics.length" class="mb-12">
      <h2 class="text-base font-semibold text-primary mb-2">
        TTFB
      </h2>
      <p class="text-muted mb-6">
        TTFB helps explain loading delays. It does not directly contribute to the Lighthouse Performance score.
      </p>
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <NuxtLink
          v-for="term in diagnosticMetrics"
          :key="term.path"
          :to="term.path"
          class="group p-5 rounded-xl border border-default bg-elevated hover:border-primary/50 transition-colors"
        >
          <h3 class="font-semibold text-lg text-highlighted mb-2 group-hover:text-primary transition-colors">
            {{ (term.navigation && typeof term.navigation === 'object' && 'title' in term.navigation) ? term.navigation.title : term.title }}
          </h3>
          <p class="text-sm text-muted line-clamp-2">
            {{ term.description }}
          </p>
        </NuxtLink>
      </div>
    </section>

    <!-- Deprecated -->
    <section v-if="otherTerms?.length" class="mb-12">
      <h2 class="text-base font-semibold text-muted mb-2">
        Deprecated Metrics
      </h2>
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <NuxtLink
          v-for="term in otherTerms"
          :key="term.path"
          :to="term.path"
          class="group p-5 rounded-xl border border-default bg-elevated hover:border-accented transition-colors opacity-75"
        >
          <h3 class="font-semibold text-lg text-highlighted mb-2 group-hover:text-toned transition-colors">
            {{ (term.navigation && typeof term.navigation === 'object' && 'title' in term.navigation) ? term.navigation.title : term.title }}
          </h3>
          <p class="text-sm text-muted line-clamp-2">
            {{ term.description }}
          </p>
        </NuxtLink>
      </div>
    </section>

    <!-- CTA -->
    <section class="p-8 rounded-2xl bg-elevated border border-default">
      <h2 class="text-2xl font-bold text-highlighted mb-3">
        Measure Your Site
      </h2>
      <p class="text-muted mb-6 max-w-xl">
        Use Unlighthouse to audit all these metrics across your entire website in a single scan.
      </p>
      <div class="flex flex-wrap items-center gap-4">
        <div class="inline-flex items-center gap-2 bg-[#111316] dark:bg-[#07080A] rounded-full px-4 py-2.5 font-mono text-sm border border-default">
          <span class="text-emerald-400 font-bold">$</span>
          <span class="text-[#F2EFE8]">npx unlighthouse@beta</span>
          <span class="text-amber-400">--site</span>
          <span class="text-[#A3A8B2]">example.com</span>
        </div>
        <UButton color="neutral" to="/v1/guide/getting-started/installation">
          Try v1 beta
        </UButton>
      </div>
    </section>
  </div>
</template>
