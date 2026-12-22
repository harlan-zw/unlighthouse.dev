<script setup lang="ts">
import type { ScoreCategoryId } from '~/sections/landing/siteScan'
import { useClipboard } from '@vueuse/core'
import LandingCommands from '~/sections/landing/LandingCommands.vue'
import LandingScanField from '~/sections/landing/LandingScanField.vue'
import LandingScoreBar from '~/sections/landing/LandingScoreBar.vue'
import LandingSponsors from '~/sections/landing/LandingSponsors.vue'
import { lowestPages, PASSING_SCORE, SCANNED_PAGES } from '~/sections/landing/siteScan'

definePageMeta({
  breadcrumb: {
    icon: 'i-heroicons-solid-home',
    ariaLabel: 'Home',
  },
})

const seoDescription = 'Scan every page of your site with Google Lighthouse audits. Review scores, CI score budgets, and regressions in one dashboard.'

useSeoMeta({
  // The title already names the brand, so skip the site name suffix.
  titleTemplate: '%s',
  title: 'Unlighthouse: Site-Wide Google Lighthouse Audits',
  description: seoDescription,
})

defineOgImage('NuxtSeoSatori', {
  title: 'Unlighthouse',
  description: seoDescription,
  theme: '#10b981',
})

const category = ref<ScoreCategoryId>('seo')
const selectedPage = ref(lowestPages('seo', 1)[0]!)
const bar = ref(PASSING_SCORE)

const command = 'npx unlighthouse@beta'
const { copy, copied } = useClipboard({ legacy: true })
</script>

<template>
  <div class="mx-auto max-w-(--ui-container) px-4 sm:px-6 text-[15px]">
    <section class="pt-10 lg:pt-14">
      <h1 class="font-display font-bold text-highlighted text-[clamp(2.5rem,6vw,5.25rem)] leading-[0.98] tracking-[-0.045em]">
        <span class="block text-dimmed">Your home page passes.</span>
        <span class="block">What about the other {{ SCANNED_PAGES.length - 1 }}?</span>
      </h1>
      <div class="mt-6 lg:mt-8 flex flex-wrap items-center justify-between gap-x-14 gap-y-5">
        <p class="max-w-[52ch] text-base sm:text-lg leading-normal text-muted">
          Unlighthouse gives every page five Lighthouse scores: performance, accessibility, best practices, SEO and agentic browsing.
        </p>
        <button type="button" class="group flex items-center gap-5 min-h-13 pl-5 pr-1.5 rounded-full border border-accented bg-default font-mono text-sm sm:text-[15px] text-highlighted text-left cursor-pointer hover:border-inverted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" @click="copy(command)">
          <span class="sr-only">Copy command: </span>
          <span class="min-w-0">{{ command }}</span>
          <span class="min-w-20 rounded-full bg-inverted text-inverted px-4 py-2.5 text-center font-sans text-sm font-semibold leading-none">{{ copied ? 'Copied' : 'Copy' }}</span>
        </button>
      </div>

      <LandingScanField v-model:category="category" v-model:selected="selectedPage" />
    </section>

    <LandingScoreBar v-model:bar="bar" class="mt-20 lg:mt-32" :category="category" @select="selectedPage = $event" />
    <LandingCommands class="mt-20 lg:mt-32" :bar="bar" />
    <LandingSponsors class="my-20 lg:my-32" />
  </div>
</template>
