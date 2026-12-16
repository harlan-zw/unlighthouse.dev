<script setup lang="ts">
import { useTimeoutFn } from '@vueuse/core'
import build from '../examples/unlighthouse-build.yml?raw'
import vercel from '../examples/unlighthouse-vercel.yml?raw'

const title = 'Unlighthouse GitHub Action'
const description = 'Check pull requests for new HTML issues on Vercel previews or prerendered pages. Unlighthouse chooses up to three pages automatically.'
useSeoMeta({ title, description })
defineOgImage('DocsSatori', { title, description })

const playground = 'https://github.com/harlan-zw/nuxt-og-image-playground'
// Verify coverage against the new baseline without changing the rendered HTML.
const findings = [
  { category: 'SEO', issue: 'Missing page title' },
  { category: 'Accessibility', issue: 'Missing main landmark' },
  { category: 'Performance', issue: 'Invalid mobile viewport' },
]
const options = [
  {
    label: 'Vercel preview',
    value: 'preview',
    yaml: vercel,
    action: 'Copy workflow',
  },
  {
    label: 'Prerendered build',
    value: 'build',
    yaml: build,
    action: 'Copy steps',
  },
]
type CopyState = 'idle' | 'copying' | 'copied' | 'failed'
const state = ref<CopyState>('idle')
let request = 0
const { start, stop } = useTimeoutFn(() => {
  state.value = 'idle'
}, 2000, { immediate: false })

function resetCopy() {
  request++
  stop()
  state.value = 'idle'
}

async function copyYaml(yaml: string) {
  const id = ++request
  stop()
  state.value = 'copying'
  try {
    // A clipboard fallback can report success even when the browser blocks the write.
    await navigator.clipboard.writeText(yaml)
    if (id !== request)
      return
    state.value = 'copied'
    start()
  }
  catch {
    if (id === request)
      state.value = 'failed'
  }
}
</script>

<template>
  <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
    <header class="mb-9 sm:mb-12">
      <h1 class="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-highlighted text-balance">
        {{ title }}
      </h1>
      <p class="mt-4 max-w-2xl text-lg sm:text-xl text-toned text-pretty">
        Catch missing titles and other HTML issues before you merge.
        Unlighthouse checks up to three pages automatically. One PR comment tracks new issues as you fix them.
      </p>
    </header>

    <div class="grid gap-10 lg:grid-cols-12 lg:gap-16 items-start">
      <section class="min-w-0 lg:col-span-7" aria-label="Installation">
        <UTabs
          :items="options" default-value="preview" color="neutral" variant="link" size="xl"
          :ui="{ trigger: 'min-h-11 px-2 sm:px-4 text-sm sm:text-base font-semibold', content: 'min-w-0 pt-5' }"
          @update:model-value="resetCopy"
        >
          <template #content="{ item }">
            <ol v-if="item.value === 'preview'" class="list-decimal ps-5 space-y-4 marker:font-semibold text-toned leading-relaxed wrap-anywhere">
              <li class="ps-1">
                Use a project with public preview and production deployments. Enable repository dispatch and deployment events in the Vercel Git integration.
              </li>
              <li class="ps-1">
                Save this file on the default branch.
                <code class="block text-sm text-highlighted">.github/workflows/<wbr>unlighthouse-vercel.yml</code>
              </li>
              <li class="ps-1">
                Open a PR from the same repository. After the preview deploys, look for Unlighthouse in the PR checks.
              </li>
            </ol>
            <ol v-else class="list-decimal ps-5 space-y-4 marker:font-semibold text-toned leading-relaxed wrap-anywhere">
              <li class="ps-1">
                In GitHub Actions, add these steps after your build and before deploying to Cloudflare or another host. Set <code>build-dir</code> to your HTML folder.
                Nuxt uses <code>.output/public</code>.
              </li>
              <li class="ps-1">
                Run the build on a trusted commit. Download <code>unlighthouse-baseline</code> from the workflow run.
                Review the JSON and commit it as <code class="text-sm">.github/unlighthouse.json</code>.
              </li>
              <li class="ps-1">
                For PRs, set <code>fetch-depth: 2</code> on checkout.
                Remove the upload step. Under <code>build-dir</code>, add <code class="text-sm">baseline: .github/unlighthouse.json</code>.
              </li>
            </ol>
            <div class="mt-6 flex flex-wrap gap-x-4 items-center">
              <UButton
                color="neutral" size="xl" class="min-h-11"
                :loading="state === 'copying'" :icon="state === 'copied' ? 'i-carbon-checkmark' : 'i-carbon-copy'"
                @click="copyYaml(item.yaml)"
              >
                <span aria-live="polite">{{ state === 'copied' ? 'Copied' : item.action }}</span>
              </UButton>
              <NuxtLink
                v-if="item.value === 'build'" to="https://github.com/harlan-zw/unlighthouse.dev/blob/main/.github/workflows/ci.yml"
                class="inline-flex items-center min-h-11 font-semibold underline underline-offset-4 hover:text-primary"
              >
                See the PR comment job
              </NuxtLink>
            </div>
            <p v-if="state === 'failed'" role="alert" class="mt-3 text-error">
              Clipboard unavailable. Select and copy the YAML below.
            </p>
            <details :open="state === 'failed'" class="mt-3 border-b border-default">
              <summary class="py-3 font-semibold cursor-pointer hover:text-primary">
                Review YAML
              </summary>
              <pre tabindex="0" class="mb-4 max-h-96 overflow-auto rounded-lg bg-muted p-4 text-sm leading-relaxed"><code>{{ item.yaml }}</code></pre>
            </details>
          </template>
        </UTabs>
        <details class="border-b border-default">
          <summary class="py-3 font-semibold cursor-pointer hover:text-primary">
            Which pages get checked?
          </summary>
          <p class="mb-4 text-toned">
            The homepage comes first. Vercel comparisons prioritize modified page files and pages with prior findings.
            Homepage links fill the remaining slots. A saved baseline keeps its original pages.
          </p>
          <p class="mb-4 text-toned">
            The 11 checks read the initial mobile HTML. They cannot measure load time or see content added by JavaScript.
          </p>
        </details>
        <details class="border-b border-default">
          <summary class="py-3 font-semibold cursor-pointer hover:text-primary">
            Why is there no comment?
          </summary>
          <p class="mb-4 text-toned">
            Only new issues start a comment. Check the workflow summary for the pages compared and any missing results.
            Vercel needs a production deployment for the exact base commit in the same project.
          </p>
          <p class="mb-4 text-toned">
            For a build, check that the base branch contains the snapshot and the workflow includes a separate comment job.
          </p>
        </details>
      </section>

      <aside aria-label="Example pull request" class="lg:col-span-5 bg-elevated rounded-2xl border border-default p-5 sm:p-7">
        <NuxtLink
          :to="`${playground}/pull/17#issuecomment-7755127546`"
          class="inline-flex items-center gap-2 min-h-11 underline underline-offset-4 hover:text-primary font-semibold"
        >
          Playground PR #17
          <UIcon name="i-carbon-launch" aria-hidden="true" />
        </NuxtLink>
        <h2 class="mt-2 text-3xl text-highlighted font-bold tracking-tight">
          <code class="text-xl sm:text-2xl">/satori/default</code>
        </h2>
        <ul class="mt-6 border-y border-default divide-y divide-default">
          <li v-for="finding in findings" :key="finding.category" class="flex items-start gap-3 py-3">
            <CategorySpark :category="finding.category" :size="22" />
            <div>
              <p class="font-semibold text-highlighted">
                {{ finding.category }}
              </p>
              <p class="text-toned">
                {{ finding.issue }}
              </p>
            </div>
          </li>
        </ul>
        <div class="flex items-center justify-between gap-2 pt-3">
          <NuxtLink :to="`${playground}/actions/runs/49687730659`" class="py-2 font-semibold underline underline-offset-4 hover:text-primary">
            3 new issues
            <code class="block text-sm text-muted font-normal">b6d36d7</code>
          </NuxtLink>
          <UIcon name="i-carbon-arrow-right" class="size-5" aria-hidden="true" />
          <NuxtLink :to="`${playground}/actions/runs/49688060793`" class="py-2 font-semibold underline underline-offset-4 text-success hover:text-highlighted">
            3 fixed
            <code class="block text-sm text-muted font-normal">457e057</code>
          </NuxtLink>
        </div>
      </aside>
    </div>
  </div>
</template>
