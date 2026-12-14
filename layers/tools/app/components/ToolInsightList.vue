<script setup lang="ts">
defineProps<{
  insights: ToolInsight[]
}>()
</script>

<template>
  <div v-if="insights.length" class="mb-6">
    <div class="flex items-center gap-2 mb-3">
      <UIcon name="i-heroicons-light-bulb" class="w-4 h-4 text-primary" />
      <span class="text-sm font-semibold text-highlighted">Insights</span>
    </div>
    <div class="space-y-2">
      <div
        v-for="(insight, idx) in insights"
        :key="idx"
        class="p-3 rounded-xl border"
        :class="{
          'bg-emerald-500/10 border-emerald-500/25': insight.type === 'positive',
          'bg-sky-500/10 border-sky-500/25': insight.type === 'info',
          'bg-amber-500/10 border-amber-500/25': insight.type === 'warning',
        }"
      >
        <div class="flex items-start gap-3">
          <UIcon
            :name="insight.icon"
            class="w-5 h-5 shrink-0 mt-0.5"
            :class="{
              'text-emerald-600 dark:text-emerald-400': insight.type === 'positive',
              'text-sky-600 dark:text-sky-400': insight.type === 'info',
              'text-amber-600 dark:text-amber-400': insight.type === 'warning',
            }"
          />
          <div>
            <p
              class="text-sm font-medium"
              :class="{
                'text-emerald-800 dark:text-emerald-200': insight.type === 'positive',
                'text-sky-800 dark:text-sky-200': insight.type === 'info',
                'text-amber-800 dark:text-amber-200': insight.type === 'warning',
              }"
            >
              {{ insight.title }}
            </p>
            <p class="text-xs text-muted mt-0.5">
              {{ insight.description }}
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
