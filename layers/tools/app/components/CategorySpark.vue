<script setup lang="ts">
import type { SparkRole } from '../utils/brand-spark'
import { CATEGORY_SPARK_PATH, categoryToSparkRole, sparkCssVar } from '../utils/brand-spark'

const {
  category,
  role,
  size = 14,
  mono = true,
} = defineProps<{
  category?: string
  role?: SparkRole
  size?: number
  mono?: boolean
}>()

const resolvedRole = computed<SparkRole>(() => {
  if (role)
    return role
  if (category)
    return categoryToSparkRole(category)
  return 'anchor'
})

const fillColor = computed(() => mono ? 'currentColor' : sparkCssVar[resolvedRole.value])
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 256 256"
    fill="none"
    aria-hidden="true"
    class="inline-block shrink-0"
    :class="{ 'text-dimmed': mono }"
  >
    <path
      :d="CATEGORY_SPARK_PATH"
      :fill="fillColor"
      fill-opacity="0.88"
      :stroke="fillColor"
      stroke-width="14"
      stroke-linejoin="round"
    />
  </svg>
</template>
