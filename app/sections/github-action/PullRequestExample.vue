<script setup lang="ts">
const playground = 'https://github.com/harlan-zw/nuxt-og-image-playground'
const pullRequest = `${playground}/pull/17`
const comment = `${pullRequest}#issuecomment-7755127546`
const firstRun = '49687730659'
const revisions = [
  {
    label: 'Before',
    count: '3 new issues',
    value: 'new',
    sha: 'b6d36d788694ee8b22f31a8af81fa1f8197ad87d',
    run: firstRun,
    status: 'Regression',
  },
  {
    label: 'After',
    count: '3 fixed',
    value: 'fixed',
    sha: '457e057e2cc5e3a2fe7e2bb8ea05baa766a350c1',
    run: '49688060793',
    status: 'Fixed',
  },
]
const findings = [
  { category: 'SEO', issue: 'Page title missing', label: 'Page title' },
  { category: 'Accessibility', issue: 'Main landmark missing', label: 'Main landmark' },
  { category: 'Performance', issue: 'Mobile viewport missing or invalid', label: 'Mobile viewport' },
]
</script>

<template>
  <aside aria-label="Playground pull request" class="relative">
    <div class="sm:absolute sm:top-1 sm:left-0 mb-2">
      <NuxtLink :to="pullRequest" class="inline-flex items-center gap-2 min-h-11 font-semibold hover:underline underline-offset-4">
        <UIcon name="i-simple-icons-github" class="size-6" aria-hidden="true" />
        Playground PR #17
        <UIcon name="i-carbon-launch" aria-hidden="true" />
      </NuxtLink>
    </div>
    <UTabs
      :items="revisions" default-value="new" color="neutral" size="lg"
      :ui="{ root: 'gap-4', list: 'w-full sm:w-48 sm:ms-auto', trigger: 'min-h-11 px-4 text-base font-semibold flex-1', content: 'min-w-0' }"
    >
      <template #content="{ item }">
        <div class="flex items-start gap-3">
          <span class="avatar scheme-light dark:scheme-dark hidden sm:flex shrink-0 items-center justify-center size-10 rounded-full" aria-hidden="true">
            <UIcon name="i-logos-github-actions" class="size-6" />
          </span>
          <article class="comment scheme-light dark:scheme-dark grow min-w-0 rounded-md overflow-hidden text-sm">
            <header class="flex items-center flex-wrap gap-x-1.5 min-h-11 px-4">
              <UIcon name="i-logos-github-actions" class="sm:hidden size-5 mr-0.5 shrink-0" aria-hidden="true" />
              <strong class="name">github-actions</strong>
              <span class="pill rounded-full px-1.5 text-xs leading-5">Bot</span>
              <NuxtLink :to="comment" class="inline-flex min-h-11 items-center hover:underline">
                commented<span class="hidden sm:inline">&nbsp;on Dec 16, 2026</span>
              </NuxtLink>
              <UIcon name="i-carbon-overflow-menu-horizontal" class="ms-auto size-4" aria-hidden="true" />
            </header>
            <div class="p-4 sm:p-5">
              <NuxtLink :to="comment" class="inline-flex items-center min-h-11 max-w-full">
                <img :src="`/github-action/tag-${item.value}-light.png`" :alt="`Unlighthouse · ${item.status}`" width="242" height="32" class="dark:hidden">
                <img :src="`/github-action/tag-${item.value}-dark.png`" :alt="`Unlighthouse · ${item.status}`" width="242" height="32" class="hidden dark:block">
              </NuxtLink>
              <h2 class="my-3 text-base font-semibold">
                {{ item.count }}
              </h2>
              <ul class="space-y-2 leading-6">
                <li v-for="finding in findings" :key="finding.category">
                  <CategorySpark :category="finding.category" :size="16" class="inline-block align-middle mr-1" />
                  <strong class="mr-1">{{ finding.category }}</strong>
                  {{ item.value === 'new' ? finding.issue : `${finding.label} · Fixed` }} on <code class="rounded-md px-1 py-0.5">/satori/default</code>
                </li>
              </ul>
              <div class="flex flex-wrap items-center gap-x-3 mt-3 text-toned">
                <NuxtLink :to="`${playground}/commit/${item.sha}`">
                  <code>{{ item.sha.slice(0, 7) }}</code>
                </NuxtLink>
                <NuxtLink :to="`${playground}/actions/runs/${item.run}/attempts/1`">
                  View run
                </NuxtLink>
                <NuxtLink v-if="item.value === 'fixed'" :to="`${playground}/actions/runs/${firstRun}/attempts/1`">
                  First regression
                </NuxtLink>
                <span>2 of 2 pages compared</span>
              </div>
              <div class="rule flex flex-wrap items-center gap-x-4 mt-2 border-t">
                <NuxtLink :to="`${pullRequest}/artifacts/1`" class="font-semibold">
                  View report
                </NuxtLink>
                <NuxtLink to="https://docs.github.com/en/pull-requests/reference/pull-request-artifacts">
                  Enable PR artifacts
                </NuxtLink>
              </div>
            </div>
          </article>
        </div>
      </template>
    </UTabs>
  </aside>
</template>

<style scoped>
/* GitHub Primer colors, so the example reads as a real PR comment. */
.comment {
  --gh-fg: light-dark(#1f2328, #f0f6fc);
  --gh-muted: light-dark(#59636e, #9198a1);
  --gh-border: light-dark(#d1d9e0, #3d444d);
  --gh-subtle: light-dark(#f6f8fa, #151b23);
  --gh-code: light-dark(#818b981f, #656c7633);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif;
  color: var(--gh-fg);
  background: light-dark(#ffffff, #0d1117);
  border: 1px solid var(--gh-border);
}
.comment header {
  color: var(--gh-muted);
  background: var(--gh-subtle);
  border-bottom: 1px solid var(--gh-border);
}
.comment .name {
  color: var(--gh-fg);
}
.comment .pill {
  border: 1px solid var(--gh-border);
}
.comment code {
  background: var(--gh-code);
}
.comment .rule {
  border-color: var(--gh-border);
}
.comment div > div > span {
  color: var(--gh-muted);
}
.avatar {
  background: light-dark(#ffffff, #0d1117);
  border: 1px solid light-dark(#d1d9e0, #3d444d);
}
.comment div a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: light-dark(var(--color-blue-700), var(--color-blue-300));
  text-decoration: underline;
  text-underline-offset: 2px;
}
</style>
