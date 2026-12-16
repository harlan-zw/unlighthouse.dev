<script setup lang="ts">
import { buildWorkflow } from '~/sections/github-action/buildWorkflow'
import PullRequestExample from '~/sections/github-action/PullRequestExample.vue'
import WorkflowCopy from '~/sections/github-action/WorkflowCopy.vue'
import build from '../examples/unlighthouse-build.yml?raw'
import vercel from '../examples/unlighthouse-vercel.yml?raw'

const title = 'Unlighthouse GitHub Action'
const description = 'Check up to three pages per pull request. Unlighthouse flags new HTML issues and tracks fixes in one GitHub comment.'
useSeoMeta({ title, description })
defineOgImage('DocsSatori', { title, description })

const managers: Array<'npm' | 'pnpm'> = ['npm', 'pnpm']
const manager = ref<typeof managers[number]>('npm')
const directory = ref('dist')
const options = computed(() => [
  {
    label: 'Generic',
    heading: 'Configure your build',
    icon: 'i-simple-icons-github',
    value: 'generic',
    file: 'unlighthouse.yml',
    yaml: buildWorkflow(manager.value, { type: 'static', directory: directory.value }),
  },
  {
    label: 'Vercel',
    heading: 'Connect Vercel to GitHub',
    icon: 'i-simple-icons-vercel',
    value: 'vercel',
    file: 'unlighthouse-vercel.yml',
    yaml: vercel,
  },
  {
    label: 'Cloudflare',
    heading: 'Run your Worker in GitHub Actions',
    icon: 'i-logos-cloudflare-icon',
    value: 'cloudflare',
    file: 'unlighthouse-cloudflare.yml',
    yaml: buildWorkflow(manager.value, { type: 'worker' }),
  },
])
</script>

<template>
  <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-14 lg:py-16">
    <div class="grid items-start gap-y-7 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-x-12">
      <header>
        <h1 class="flex items-center gap-3 sm:gap-4 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-highlighted">
          <UIcon name="i-logos-github-actions" class="size-[1.1em] shrink-0" aria-hidden="true" />
          <span><span class="sr-only">Unlighthouse </span>GitHub Action</span>
        </h1>
        <p class="mt-4 text-lg sm:text-xl text-toned text-pretty max-w-2xl">
          Catch missing page titles, landmarks and viewport tags before you merge. Unlighthouse checks up to three pages per PR.
        </p>
        <a href="#setup" class="inline-flex lg:hidden items-center gap-1.5 min-h-11 mt-2 font-semibold hover:text-primary">
          Set up the Action
          <UIcon name="i-carbon-arrow-down" aria-hidden="true" />
        </a>
      </header>

      <PullRequestExample class="lg:col-start-2 lg:row-span-2 lg:sticky lg:top-28 min-w-0" />

      <section id="setup" class="min-w-0 scroll-mt-24 lg:col-start-1" aria-label="Installation">
        <UTabs
          :items="options" default-value="generic" color="neutral" variant="link" size="xl"
          :ui="{ list: 'w-full', trigger: 'min-h-11 flex-1 gap-1.5 px-1 sm:px-3 text-sm sm:text-base font-semibold max-[370px]:flex-col', leadingIcon: 'size-5', content: 'min-w-0 pt-4' }"
        >
          <template #content="{ item }">
            <ol class="space-y-6 text-default leading-relaxed wrap-anywhere">
              <li>
                <h2 class="font-bold text-lg text-highlighted">
                  1. {{ item.heading }}
                </h2>
                <p v-if="item.value === 'vercel'" class="mt-1">
                  In your Vercel project, open <strong>Settings → Git</strong>. Enable <code>repository_dispatch</code> and <code>deployment_status</code> events.
                  Both the preview and production URLs must be public. No baseline file is needed.
                  <NuxtLink to="https://vercel.com/docs/git/vercel-for-github#repository-dispatch-events" class="flex items-center gap-1 min-h-11 w-fit font-semibold underline underline-offset-4 hover:text-primary">
                    Vercel Git settings
                    <UIcon name="i-carbon-launch" aria-hidden="true" />
                  </NuxtLink>
                </p>
                <template v-else>
                  <p v-if="item.value === 'generic'" class="mt-1">
                    Choose the folder that contains <code>index.html</code> after your build.
                    For prerendered Nuxt sites, use <code>.output/public</code>.
                  </p>
                  <p v-else class="mt-1">
                    Install Wrangler in your project. Check that <code>wrangler dev --local</code> serves your homepage after a build.
                    For static Cloudflare Pages sites, choose Generic instead.
                  </p>
                  <div class="mt-4 flex flex-wrap gap-3">
                    <UFormField label="Package manager" class="grow min-w-36">
                      <USelect v-model="manager" :items="managers" size="xl" class="w-full min-h-11" />
                    </UFormField>
                    <UFormField
                      v-if="item.value === 'generic'" label="HTML folder" class="grow basis-44 min-w-0"
                      :error="!item.yaml && 'Enter a relative folder path without spaces, such as apps/web/dist.'"
                    >
                      <UInput v-model="directory" size="xl" class="w-full" :ui="{ base: 'min-h-11' }" :spellcheck="false" autocomplete="off" />
                    </UFormField>
                  </div>
                  <p class="mt-2 text-sm text-toned">
                    <code>{{ manager === 'npm' ? 'npm ci' : 'pnpm install --frozen-lockfile' }}</code> → <code>{{ manager }} run build</code>
                    <span v-if="manager === 'pnpm'" class="block">Set the pnpm version in <code>package.json</code> under <code>packageManager</code>.</span>
                  </p>
                </template>
              </li>
              <li>
                <h2 class="font-bold text-lg text-highlighted">
                  2. Add the workflow to GitHub
                </h2>
                <p class="mt-1 mb-3">
                  Download the file to <code>.github/workflows/</code> and merge it into your default branch.
                </p>
                <WorkflowCopy v-if="item.yaml" :key="item.value" :file="item.file" :yaml="item.yaml" />
              </li>
              <li v-if="item.value !== 'vercel'">
                <h2 class="font-bold text-lg text-highlighted">
                  3. Save your baseline
                </h2>
                <p class="mt-1">
                  In GitHub, select <strong>Actions → Unlighthouse → Run workflow</strong> on your default branch.
                </p>
                <p class="mt-2">
                  Open the completed run. Under <strong>Artifacts</strong>, download and unzip <code>unlighthouse-baseline</code>.
                  Review <code>baseline.json</code> and commit it as <code>.github/unlighthouse.json</code> on your default branch.
                </p>
              </li>
              <li>
                <h2 class="font-bold text-lg text-highlighted">
                  {{ item.value === 'vercel' ? 3 : 4 }}. Open a pull request
                </h2>
                <p v-if="item.value === 'vercel'" class="mt-1">
                  Wait for Vercel to deploy the default branch to production. Unlighthouse compares the PR preview with that deployment automatically.
                </p>
                <p class="mt-1">
                  Select <strong>Checks → Unlighthouse</strong> on a PR from the same repository. New issues appear in one comment that updates as you fix them.
                </p>
              </li>
            </ol>
            <details v-if="item.value === 'generic' && item.yaml" class="border-t border-default mt-5">
              <summary class="py-3 font-semibold cursor-pointer hover:text-primary">
                Already have a build job?
              </summary>
              <p class="mb-3">
                To save your first baseline, add these steps after your build on the default branch.
              </p>
              <WorkflowCopy :yaml="build.replace('.output/public', directory.trim())" />
              <NuxtLink
                to="https://github.com/harlan-zw/unlighthouse/tree/main/packages/github-action#show-changes-on-a-pull-request"
                class="inline-flex items-center min-h-11 font-semibold underline underline-offset-4 hover:text-primary"
              >
                Add the PR comparison and comment job
              </NuxtLink>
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
            Vercel compares deployments directly. You can also skip the file for a standalone scan.
          </p>
          <p class="mb-4 text-toned">
            Generic and Cloudflare need the file to compare each PR with your approved build.
            The pages stay the same until you run the workflow again and replace the file.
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
