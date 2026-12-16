<script setup lang="ts">
const playground = 'https://github.com/harlan-zw/nuxt-og-image-playground'
const revisions = [
  {
    label: '3 new issues',
    value: 'new',
    sha: 'b6d36d7',
    run: '49687730659',
  },
  {
    label: '3 fixed',
    value: 'fixed',
    sha: '457e057',
    run: '49688060793',
  },
]
const findings = [
  { category: 'SEO', issue: 'Missing page title', fixed: 'Page title restored' },
  { category: 'Accessibility', issue: 'Missing main landmark', fixed: 'Main landmark restored' },
  { category: 'Performance', issue: 'Invalid mobile viewport', fixed: 'Mobile viewport restored' },
]
</script>

<template>
  <aside aria-label="Example pull request" class="rounded-2xl border border-default bg-elevated px-5 sm:px-7">
    <header class="flex flex-wrap items-center justify-between gap-x-2 py-3 border-b border-default">
      <Logo :to="false" :size="30" />
      <NuxtLink
        :to="`${playground}/pull/17#issuecomment-7755127546`"
        class="inline-flex items-center gap-1.5 min-h-11 text-toned font-semibold hover:text-highlighted hover:underline underline-offset-4"
      >
        PR #17
        <UIcon name="i-carbon-launch" aria-hidden="true" />
      </NuxtLink>
    </header>
    <UTabs
      :items="revisions" default-value="new" color="neutral" size="xl"
      :ui="{ root: 'mt-5 gap-0', trigger: 'min-h-11 font-semibold text-base', list: 'rounded-xl', indicator: 'rounded-lg', content: 'min-w-0' }"
    >
      <template #content="{ item }">
        <h2 class="mt-6 mb-2 font-mono text-lg font-semibold text-highlighted">
          /satori/default
        </h2>
        <ul class="divide-y divide-default">
          <li v-for="finding in findings" :key="finding.category" class="py-3 flex items-center gap-3">
            <CategorySpark :category="finding.category" :size="22" />
            <div class="grow">
              <p class="font-semibold text-highlighted">
                {{ finding.category }}
              </p>
              <p class="text-toned">
                {{ item.value === 'new' ? finding.issue : finding.fixed }}
              </p>
            </div>
            <UIcon
              :name="item.value === 'new' ? 'i-carbon-warning-alt' : 'i-carbon-checkmark-filled'"
              class="size-5 shrink-0" :class="item.value === 'new' ? 'text-error' : 'text-success'"
              aria-hidden="true"
            />
          </li>
        </ul>
        <div class="flex flex-wrap justify-between items-center gap-x-3 border-t border-default mt-2 py-2">
          <code class="text-sm text-muted">{{ item.sha }}</code>
          <NuxtLink
            :to="`${playground}/actions/runs/${item.run}`"
            class="inline-flex gap-1.5 items-center min-h-11 underline underline-offset-4 text-toned font-semibold hover:text-highlighted"
          >
            View run
            <UIcon name="i-carbon-launch" aria-hidden="true" />
          </NuxtLink>
        </div>
      </template>
    </UTabs>
  </aside>
</template>
