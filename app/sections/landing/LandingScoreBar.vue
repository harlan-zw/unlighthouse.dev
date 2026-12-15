<script setup lang="ts">
import type { ScoreCategoryId } from './siteScan'
import { lowestPages, pagesBelow, SCANNED_PAGES, SCORE_CATEGORIES } from './siteScan'

const { category } = defineProps<{
  category: ScoreCategoryId
}>()
const emit = defineEmits<{
  select: [page: number]
}>()
const bar = defineModel<number>('bar', { required: true })

const LISTED = 5
const categoryName = computed(() => SCORE_CATEGORIES.find(item => item.id === category)!.inText)
const blocked = computed(() => pagesBelow(category, bar.value))
const verdict = computed(() => blocked.value
  ? `Merge blocked: ${blocked.value} ${blocked.value === 1
    ? 'page is'
    : 'pages are'} below ${bar.value}`
  : `Merge allowed: every page clears ${bar.value}`)
const listed = computed(() => lowestPages(category, LISTED).map((index) => {
  const page = SCANNED_PAGES[index]!
  const score = page.scores[category]
  return {
    index,
    path: page.path,
    score,
    blocked: score < bar.value,
  }
}))
const rest = computed(() => {
  if (blocked.value > LISTED)
    return `And ${blocked.value - LISTED} more below ${bar.value}`
  return blocked.value
    ? `No other page is below ${bar.value}`
    : 'These are the five lowest pages'
})
</script>

<template>
  <section class="flex flex-wrap gap-x-16 gap-y-8">
    <div class="flex-[1_1_360px] min-w-0 flex flex-col items-start gap-3">
      <h2 class="ul-landing-heading">
        Set a bar. Every page has to clear it.
      </h2>
      <p class="max-w-[44ch] text-muted">
        Give CI a minimum score. One page below it stops the merge, and you see which page it was.
      </p>
      <label for="score-bar" class="mt-2 font-semibold text-highlighted">
        Minimum {{ categoryName }} score: <span class="tabular-nums">{{ bar }}</span>
      </label>
      <input id="score-bar" v-model.number="bar" type="range" min="60" max="100" class="w-full max-w-[420px] h-11 -my-2 accent-(--ui-primary) cursor-pointer">
      <p
        role="status"
        class="rounded-[10px] px-3.5 py-2 font-semibold tabular-nums"
        :class="blocked ? 'bg-(--ul-low-soft) text-(--ul-low)' : 'bg-muted text-primary'"
      >
        {{ verdict }}
      </p>
    </div>

    <div class="flex-[1.4_1_min(100%,520px)] min-w-0">
      <ul>
        <li v-for="page in listed" :key="page.index" class="border-b border-default">
          <button
            type="button"
            class="w-full min-h-12 px-3 py-1.5 flex items-center gap-4 text-left cursor-pointer hover:bg-muted transition-colors focus-visible:outline-2 focus-visible:outline-primary"
            :aria-label="`Show ${page.path} on the map, score ${page.score}`"
            @click="emit('select', page.index)"
          >
            <span class="w-9 font-display text-xl font-semibold tabular-nums" :class="page.blocked ? 'text-(--ul-low)' : 'text-highlighted'">{{ page.score }}</span>
            <span class="flex-1 min-w-0 font-mono text-[13px] text-highlighted [overflow-wrap:anywhere]">{{ page.path }}</span>
            <span class="font-semibold" :class="page.blocked ? 'text-(--ul-low)' : 'text-muted'">{{ page.blocked ? 'Blocked' : 'Clears' }}</span>
          </button>
        </li>
      </ul>
      <p class="px-3 pt-3 text-muted">
        {{ rest }}
      </p>
    </div>
  </section>
</template>
