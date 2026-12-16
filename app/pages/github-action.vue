<script setup lang="ts">
import PullRequestExample from '~/sections/github-action/PullRequestExample.vue'
import WorkflowCopy from '~/sections/github-action/WorkflowCopy.vue'
import build from '../examples/unlighthouse-build.yml?raw'
import nuxt from '../examples/unlighthouse-nuxt.yml?raw'
import vercel from '../examples/unlighthouse-vercel.yml?raw'

const title = 'Unlighthouse GitHub Action'
const description = 'Check pull requests for new HTML issues on Vercel previews or prerendered pages. Unlighthouse checks up to three pages by default.'
useSeoMeta({ title, description })
defineOgImage('DocsSatori', { title, description })

const options = [
  {
    label: 'Vercel preview',
    value: 'preview',
    file: 'unlighthouse-vercel.yml',
    yaml: vercel,
  },
  {
    label: 'Prerendered build',
    value: 'build',
    file: 'unlighthouse-nuxt.yml',
    yaml: nuxt,
  },
]
</script>

<template>
  <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-14 lg:py-20">
    <div class="grid items-start gap-y-7 lg:grid-cols-2 lg:gap-x-16">
      <header>
        <h1 class="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-highlighted text-balance">
          {{ title }}
        </h1>
        <p class="mt-4 text-lg sm:text-xl text-toned text-pretty max-w-2xl">
          Catch HTML issues before you merge. Unlighthouse checks up to three pages by default and tracks fixes in one PR comment.
        </p>
        <a href="#setup" class="inline-flex lg:hidden items-center gap-1.5 min-h-11 mt-2 font-semibold hover:text-primary">
          Set up the Action
          <UIcon name="i-carbon-arrow-down" aria-hidden="true" />
        </a>
      </header>

      <PullRequestExample class="lg:col-start-2 lg:row-span-2 min-w-0" />

      <section id="setup" class="min-w-0 scroll-mt-24 lg:col-start-1" aria-label="Installation">
        <UTabs
          :items="options" default-value="preview" color="neutral" variant="link" size="xl"
          :ui="{ trigger: 'min-h-11 px-2 sm:px-4 text-sm sm:text-base font-semibold', content: 'min-w-0 pt-4' }"
        >
          <template #content="{ item }">
            <ol class="list-decimal ps-5 space-y-3 marker:font-semibold text-toned leading-relaxed wrap-anywhere">
              <li v-if="item.value === 'preview'" class="ps-1">
                Use public Vercel deployments. In the Vercel Git integration, enable repository dispatch and deployment status events.
              </li>
              <li v-else class="ps-1">
                Prerender the Nuxt homepage in <code>.output/public</code>. Pin pnpm in <code>package.json</code> under <code>packageManager</code>.
              </li>
              <li class="ps-1">
                Save the workflow on your default branch.
                <code class="block text-sm text-highlighted">.github/workflows/<wbr>{{ item.file }}</code>
                <WorkflowCopy :key="item.value" :yaml="item.yaml" class="mt-4 -ms-6" />
              </li>
              <li v-if="item.value === 'build'" class="ps-1">
                In GitHub, open <strong>Actions → Unlighthouse → Run workflow</strong>. Run it on the default branch.
              </li>
              <li v-if="item.value === 'build'" class="ps-1">
                Download and unzip <code>unlighthouse-baseline</code>. Review the JSON, then commit it as
                <code class="block text-sm text-highlighted">.github/unlighthouse.json</code>
              </li>
              <li class="ps-1">
                Open a PR in the same repository. Look for <strong>Unlighthouse</strong> under <strong>Checks</strong>.
              </li>
            </ol>
            <details v-if="item.value === 'build'" class="border-t border-default mt-5">
              <summary class="py-3 font-semibold cursor-pointer hover:text-primary">
                Already have a build job?
              </summary>
              <p class="mb-3 text-toned">
                To capture your first baseline, add these steps after your build on the default branch.
                Set <code>build-dir</code> to your HTML folder.
              </p>
              <WorkflowCopy :yaml="build" snippet>
                <NuxtLink
                  to="https://github.com/harlan-zw/unlighthouse/tree/main/packages/github-action#show-changes-on-a-pull-request"
                  class="inline-flex items-center min-h-11 font-semibold underline underline-offset-4 hover:text-primary"
                >
                  See the PR setup
                </NuxtLink>
              </WorkflowCopy>
            </details>
          </template>
        </UTabs>
        <details class="mt-5 border-y border-default">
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
          <summary class="py-3 font-semibold cursor-pointer hover:text-primary wrap-anywhere">
            Do I need <code>.github/unlighthouse.json</code>?
          </summary>
          <p class="mb-4 text-toned">
            Vercel compares deployments without a file. A standalone build can also run without one.
          </p>
          <p class="mb-4 text-toned">
            The build workflow uses this file as a saved baseline to flag new issues and confirm fixes.
            It checks the same pages until you refresh the baseline.
          </p>
        </details>
        <details class="border-b border-default">
          <summary class="py-3 font-semibold cursor-pointer hover:text-primary">
            Can I check server-rendered pages?
          </summary>
          <p class="text-toned">
            Yes. If CI starts a local server or Worker, pass its origin to <code>preview-url</code> once it accepts requests.
          </p>
          <NuxtLink
            to="https://github.com/harlan-zw/unlighthouse/tree/main/packages/github-action#check-a-preview"
            class="inline-flex items-center min-h-11 mb-2 font-semibold underline underline-offset-4 hover:text-primary"
          >
            See the preview setup
          </NuxtLink>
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
    </div>
  </div>
</template>
