<script setup lang="ts">
import type { NuxtError } from '#app'
import Fuse from 'fuse.js'
import { queryCollectionNavigation, useAsyncData } from '#imports'

const props = defineProps<{
  error: NuxtError
}>()

const appConfig = useAppConfig()

useSeoMeta({
  title: props.error.statusCode === 404
    ? 'Page not found'
    : props.error.statusMessage || 'Error',
  description: 'This page could not be found on unlighthouse.dev.',
})

interface SuggestionItem {
  title: string
  path: string
  lastPathSegment: string
  hierarchy: string[]
}

const recommendedLinks = ref<{ item: SuggestionItem }[]>([])

const { data: navigation, status: navStatus } = useAsyncData('navigation-error', () => queryCollectionNavigation('root'), {
  server: false,
  lazy: true,
  default: () => [],
  transform(res: any) {
    const nav = mapPath(res)
    return (nav || []).map((m: any) => {
      if (m.path.includes('/releases'))
        m.title = 'Releases'
      else if (m.path.includes('/migration-guide'))
        m.title = 'Migration Guides'
      else if (m.path.includes('/guide'))
        m.title = 'Core Concepts'
      return m
    })
  },
})
provide('navigation', navigation)

if (import.meta.client && props.error.statusCode === 404) {
  const route = useRoute()
  watch(navigation, async (nav) => {
    if (!nav?.length)
      return

    const walkChildren = (children: any[], parents: string[] = []): SuggestionItem[] => {
      return (children || []).flatMap((item) => {
        if (item.children?.length) {
          return walkChildren(item.children, [...parents, item.title])
        }
        return [
          {
            title: String(item.title || ''),
            path: String(item.path || '/'),
            lastPathSegment: String(item.path || '').split('/').slice(-1)[0] || '',
            hierarchy: parents,
          },
        ]
      })
    }

    const pages = walkChildren(nav as any[])
    const path = route.path
    const lastSegment = path.split('/').slice(-1)[0]
    const explicitMatch = pages.filter(i => i.lastPathSegment === lastSegment)
    if (explicitMatch.length === 1 && explicitMatch[0]) {
      await navigateTo(explicitMatch[0].path, { redirectCode: 301 })
      return
    }

    const fuse = new Fuse(pages, {
      keys: [
        { name: 'path', weight: 0.9 },
        { name: 'lastPathSegment', weight: 2 },
      ],
      ignoreLocation: true,
      isCaseSensitive: false,
      includeScore: true,
    })

    const res = fuse.search(path, { limit: 3 })
    if (res.length > 0 && res[0]) {
      const { item, score } = res[0]
      const tied = res[1]?.score === score || res[2]?.score === score
      if (score !== undefined && score < 0.01 && !tied) {
        await navigateTo(item.path, { redirectCode: 301 })
      }
      else {
        recommendedLinks.value = res
      }
    }
  }, { immediate: true })
}
</script>

<template>
  <UApp :toaster="appConfig?.toaster">
    <NuxtLoadingIndicator color="#10B981" />
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-md focus:bg-default focus:px-4 focus:py-3 focus:text-highlighted focus:ring-2 focus:ring-primary"
    >
      Skip to main content
    </a>
    <Header class="z-100" />

    <main id="main-content" tabindex="-1">
      <NuxtLayout name="default">
        <div class="max-w-3xl mx-auto px-6 py-16 lg:py-24">
          <div class="font-mono text-sm font-semibold text-muted mb-2 tabular-nums">
            {{ error.statusCode || 500 }}
          </div>
          <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight text-highlighted break-words mb-3">
            {{ error.statusCode === 404 ? 'Page not found' : 'Something went wrong' }}
          </h1>
          <p class="text-base text-muted mb-10 break-words">
            {{ error.statusCode === 404 ? `No route matches ${error.message.replace(/^Page not found:\s*/i, '') || 'this path'}.` : 'The request failed before the page could render.' }}
          </p>

          <div v-if="error.statusCode === 404" class="space-y-6">
            <div v-if="navStatus === 'pending'" class="p-4 rounded-xl bg-elevated border border-default font-mono text-xs text-muted">
              Searching documentation routes...
            </div>

            <div v-else-if="recommendedLinks.length > 0">
              <h2 class="text-base font-semibold text-highlighted mb-3">
                Suggested pages
              </h2>
              <div class="bg-elevated border-default rounded-xl border overflow-hidden">
                <nav aria-label="Suggested pages">
                  <ul class="divide-y divide-default">
                    <li v-for="link in recommendedLinks" :key="link.item.path">
                      <NuxtLink
                        :to="link.item.path"
                        class="flex items-center justify-between gap-4 p-4 min-h-11 text-default hover:bg-muted/60 hover:text-highlighted transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
                      >
                        <div class="min-w-0">
                          <div v-if="link.item.hierarchy.length" class="font-mono text-xs text-muted mb-0.5 truncate">
                            {{ link.item.hierarchy.slice(-3).join(' / ') }}
                          </div>
                          <div class="font-medium text-highlighted truncate">
                            {{ link.item.title }}
                          </div>
                        </div>
                        <UIcon name="i-carbon-arrow-right" class="size-4 shrink-0 text-muted" aria-hidden="true" />
                      </NuxtLink>
                    </li>
                  </ul>
                </nav>
              </div>
            </div>

            <div class="flex flex-wrap gap-3 pt-2">
              <NuxtLink
                to="/"
                class="inline-flex items-center justify-center min-h-11 px-5 py-2.5 rounded-full bg-inverted text-inverted text-sm font-semibold hover:opacity-90 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Back to home
              </NuxtLink>
              <NuxtLink
                to="/v1/guide/getting-started/installation"
                class="inline-flex items-center justify-center min-h-11 px-5 py-2.5 rounded-full bg-elevated text-highlighted border border-default text-sm font-semibold hover:border-accented transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Read v1 docs
              </NuxtLink>
            </div>
          </div>

          <div v-else class="p-4 rounded-xl bg-error/10 border border-error/30 text-error text-sm break-words">
            {{ error.message }}
          </div>
        </div>
      </NuxtLayout>
    </main>

    <LazyFooter hydrate-on-visible />
  </UApp>
</template>
