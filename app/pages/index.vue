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
    <section class="pt-6 lg:pt-8">
      <div class="flex flex-wrap items-end justify-between gap-x-14 gap-y-7">
        <h1 class="flex-[1_1_min(100%,460px)] max-w-[600px] font-display font-bold text-highlighted text-[clamp(28px,2.7vw,38px)] leading-[1.08] tracking-[-0.03em] text-balance">
          Your home page passes. What about the other {{ SCANNED_PAGES.length - 1 }}?
        </h1>
        <div class="flex-[0_1_380px] min-w-0 flex flex-col gap-3">
          <p class="text-base leading-normal text-muted">
            Unlighthouse gives every page five Lighthouse scores: performance, accessibility, best practices, SEO and agentic browsing.
          </p>
          <button type="button" class="flex items-center gap-3 min-h-11 pl-3.5 pr-1.5 rounded-[10px] border border-default bg-muted font-mono text-sm text-highlighted text-left cursor-pointer hover:border-accented transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" @click="copy(command)">
            <span class="sr-only">Copy command: </span>
            <span class="flex-1 min-w-0">{{ command }}</span>
            <span class="rounded-lg bg-default px-3 py-1.5 font-sans font-semibold">{{ copied ? 'Copied' : 'Copy' }}</span>
          </button>
        </div>
      </div>

      <LandingScanField v-model:category="category" v-model:selected="selectedPage" />
    </section>

    <LandingScoreBar v-model:bar="bar" class="mt-12 lg:mt-16" :category="category" @select="selectedPage = $event" />
    <LandingCommands class="mt-12 lg:mt-16" :bar="bar" />
    <LandingSponsors class="my-12 lg:my-16" />
  </div>
</template>
