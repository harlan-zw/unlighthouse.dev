<script setup lang="ts">
import type { CategoryScoreDisplay, LighthouseCategory } from '../types/lighthouse'
import { categorySparkRole } from '../utils/brand-spark'

interface CategoryDisplay {
  id: string
  label: string
  icon: string
  category: LighthouseCategory | null
  display: CategoryScoreDisplay
}

defineProps<{
  categories: CategoryDisplay[]
}>()

const categoryIcons: Record<string, string> = {
  pwa: 'i-carbon-mobile',
}

function hasCategorySpark(id: string): boolean {
  return id in categorySparkRole
}

function getRatingLabel(score: number | null): string {
  const rating = getScoreRating(score)
  switch (rating) {
    case 'pass':
      return 'Good'
    case 'average':
      return 'Needs improvement'
    case 'fail':
      return 'Poor'
    default:
      return 'N/A'
  }
}
</script>

<template>
  <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-4">
    <div
      v-for="cat in categories"
      :key="cat.id"
      class="relative p-3 sm:p-4 rounded-xl bg-default border border-default flex flex-col items-center text-center"
    >
      <!-- Score Circle -->
      <div
        class="w-12 h-12 sm:w-16 sm:h-16 rounded-full flex items-center justify-center text-[#07080A] font-mono tabular-nums text-base sm:text-xl font-bold mb-2"
        :class="getScoreBgClass(cat.display.score)"
      >
        {{ cat.display._tag === 'Fraction' ? `${cat.display.numPassed}/${cat.display.numPassableAudits}` : cat.display.score !== null ? Math.round(cat.display.score * 100) : '-' }}
      </div>

      <!-- Category Name -->
      <div class="flex items-center gap-1.5 mb-1">
        <CategorySpark v-if="hasCategorySpark(cat.id)" :category="cat.id" :size="14" />
        <UIcon v-else :name="categoryIcons[cat.id] || 'i-carbon-document'" class="w-3.5 h-3.5 text-muted" />
        <span class="text-xs font-medium text-highlighted">{{ cat.label }}</span>
      </div>

      <!-- Rating Label -->
      <span
        class="text-xs font-medium"
        :class="{
          'text-emerald-700 dark:text-emerald-400': getScoreRating(cat.display.score) === 'pass',
          'text-amber-700 dark:text-amber-400': getScoreRating(cat.display.score) === 'average',
          'text-rose-700 dark:text-rose-400': getScoreRating(cat.display.score) === 'fail',
          'text-muted': getScoreRating(cat.display.score) === 'unknown',
        }"
      >
        {{ getRatingLabel(cat.display.score) }}
      </span>
    </div>
  </div>
</template>
