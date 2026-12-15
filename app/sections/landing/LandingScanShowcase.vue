<script setup lang="ts">
import { hasWebGL } from './heroCapability'

const props = defineProps<{
  eager?: boolean
}>()

const DEMO_URL = 'https://demo.unlighthouse.dev/'
const TOTAL_ROUTES = 182
const DURATION_SEC = '32.6s'
const PERFORMANCE_AVG = 97
const CHROME_COUNT = 4
const RIPLH_COUNT = 178

useHead({
  link: [
    { rel: 'preconnect', href: 'https://demo.unlighthouse.dev' },
    { rel: 'dns-prefetch', href: 'https://demo.unlighthouse.dev' },
  ],
})

const sectionRef = ref<HTMLElement | null>(null)
const embedActive = ref(false)
const iframeLoaded = ref(false)
// Without GPU compositing, the embed drops frames while it scrolls into view, so it waits for a click.
const embedOnClick = ref(false)
let observer: IntersectionObserver | undefined

function activateEmbed() {
  if (embedActive.value)
    return
  embedActive.value = true
  observer?.disconnect()
  observer = undefined
}

watch(() => props.eager, (isEager) => {
  if (isEager)
    activateEmbed()
})

onMounted(() => {
  if (props.eager || window.location.hash === '#demo') {
    activateEmbed()
    return
  }

  if (!hasWebGL()) {
    embedOnClick.value = true
    return
  }

  if (typeof IntersectionObserver === 'undefined' || !sectionRef.value) {
    activateEmbed()
    return
  }

  observer = new IntersectionObserver((entries) => {
    if (entries.some(entry => entry.isIntersecting))
      activateEmbed()
  }, { rootMargin: '0px' })

  observer.observe(sectionRef.value)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = undefined
})
</script>

<template>
  <section
    id="demo"
    ref="sectionRef"
    class="bg-[var(--ul-band-bg)] text-[var(--ul-band-fg)] border-y border-[var(--ul-band-border)] px-4 sm:px-6 lg:px-8 py-14 lg:py-20"
  >
    <div class="max-w-7xl mx-auto">
      <!-- Single factual header row -->
      <div class="flex flex-wrap items-baseline justify-between gap-4 mb-6">
        <h2 class="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ul-band-fg)]">
          Live scan of unlighthouse.dev
        </h2>

        <div class="flex flex-wrap items-center gap-5 font-mono text-xs text-[var(--ul-band-muted)]">
          <span class="tabular-nums text-[var(--ul-band-fg)]">{{ TOTAL_ROUTES }} routes</span>
          <span class="tabular-nums text-[var(--ul-band-fg)]">{{ DURATION_SEC }}</span>
          <span class="tabular-nums text-emerald-700 dark:text-[#34D399]">Avg {{ PERFORMANCE_AVG }}</span>
          <NuxtLink
            :to="DEMO_URL"
            external
            target="_blank"
            class="inline-flex items-center gap-1 min-h-11 sm:min-h-9 text-[var(--ul-band-fg)] hover:text-emerald-700 dark:hover:text-[#34D399] transition-colors focus-visible:outline-2 focus-visible:outline-emerald-400 rounded"
          >
            <span>demo.unlighthouse.dev</span>
            <UIcon name="i-carbon-launch" class="size-3.5" aria-hidden="true" />
          </NuxtLink>
        </div>
      </div>

      <!-- Full-width live v1 report bezel -->
      <div class="rounded-2xl bg-[#0D1016] border border-white/12 overflow-hidden shadow-[0_24px_56px_-18px_var(--ul-band-shadow)]">
        <div class="relative w-full h-[560px] sm:h-[660px] min-h-[520px] bg-[#0D1016]">
          <!-- Matching dark report skeleton while iframe loads -->
          <div
            v-if="!iframeLoaded"
            class="absolute inset-0 flex flex-col bg-[#0D1016] pointer-events-none select-none"
            aria-hidden="true"
          >
            <!-- Top toolbar chrome -->
            <div class="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/8 bg-[#0A0C11]">
              <div class="flex items-center gap-3">
                <div class="size-5 rounded-md bg-white/10" />
                <div class="h-3.5 w-32 rounded bg-white/10" />
              </div>
              <div class="hidden sm:flex items-center gap-2">
                <div class="h-7 w-44 rounded-lg bg-white/[0.06] border border-white/8" />
                <div class="h-7 w-20 rounded-lg bg-white/[0.06] border border-white/8" />
              </div>
            </div>

            <!-- Score gauges strip -->
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-3 px-5 py-4 border-b border-white/8 bg-[#0B0E14]">
              <div
                v-for="idx in 5"
                :key="idx"
                class="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]"
              >
                <div class="size-9 rounded-full border-2 border-emerald-500/35 bg-emerald-500/[0.06] shrink-0" />
                <div class="space-y-1.5 flex-1 min-w-0">
                  <div class="h-2.5 w-16 rounded bg-white/10" />
                  <div class="h-2 w-10 rounded bg-white/[0.06]" />
                </div>
              </div>
            </div>

            <!-- Route table rows -->
            <div class="flex-1 overflow-hidden divide-y divide-white/[0.06] px-5">
              <div
                v-for="row in 8"
                :key="row"
                class="flex items-center justify-between gap-4 py-4"
              >
                <div class="flex items-center gap-3 flex-1 min-w-0">
                  <div class="h-3 rounded bg-white/[0.09]" :style="{ width: `${120 + (row * 37) % 160}px` }" />
                </div>
                <div class="hidden sm:flex items-center gap-5 shrink-0">
                  <div class="size-7 rounded-full bg-white/[0.06]" />
                  <div class="size-7 rounded-full bg-white/[0.06]" />
                  <div class="size-7 rounded-full bg-white/[0.06]" />
                  <div class="size-7 rounded-full bg-white/[0.06]" />
                  <div class="h-3 w-12 rounded bg-white/[0.06]" />
                </div>
              </div>
            </div>
          </div>

          <div
            v-if="embedOnClick && !embedActive"
            class="absolute inset-0 flex items-center justify-center"
          >
            <button
              type="button"
              class="inline-flex items-center gap-2 min-h-11 px-5 rounded-full bg-[#F2EFE8] text-[#111316] text-sm font-semibold hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
              @click="activateEmbed"
            >
              <UIcon name="i-carbon-play" class="size-4" aria-hidden="true" />
              <span>Load live report</span>
            </button>
          </div>

          <iframe
            v-if="embedActive"
            :src="DEMO_URL"
            class="block w-full h-full bg-[#0D1016] border-0 transition-opacity duration-300"
            :class="iframeLoaded ? 'opacity-100' : 'opacity-0'"
            title="Unlighthouse v1 live static report for unlighthouse.dev"
            @load="iframeLoaded = true"
          />
        </div>

        <!-- Proportional Chrome vs riplh execution split bar -->
        <div class="px-5 py-3.5 bg-[#090B10] border-t border-white/10 space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
            <span class="text-[#38BDF8] tabular-nums">{{ CHROME_COUNT }} Chrome full audits</span>
            <span class="text-[#34D399] tabular-nums">{{ RIPLH_COUNT }} riplh static routes (median 21ms)</span>
          </div>
          <div class="h-1.5 rounded-full bg-white/8 overflow-hidden flex gap-0.5">
            <div class="h-full bg-[#0EA5E9] rounded-l-full" style="width: 3%" />
            <div class="h-full bg-[#10B981] rounded-r-full flex-1" />
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
