import type { DocsCollection } from '~~/utils/docs-version'
import { titleCase } from 'scule'
import { modifyRelativeDocLinksWithFramework } from '~~/utils/content'
import { commitMetadataBranch, versionedDocPath } from '~~/utils/docs-version'
import { useAsyncData } from '#imports'

export async function useStats() {
  const nuxtApp = useNuxtApp()
  if (nuxtApp.static.data._nuxtSeoStats) {
    return nuxtApp.static.data._nuxtSeoStats
  }
  const asyncData = useAsyncData('stats', () => $fetch('/api/stats.json'))
  nuxtApp.static.data._nuxtSeoStats = asyncData
  return asyncData
}

function getCollectionForPath(path: string): DocsCollection {
  if (path.startsWith('/glossary'))
    return 'glossary' as const
  if (path.startsWith('/learn-lighthouse'))
    return 'learnLighthouse' as const
  if (path.startsWith('/v1/'))
    return 'beta' as const
  return 'root' as const
}

interface LastCommit {
  author: {
    name?: string
    avatar?: string
    committer?: string
  }
  date?: string
  dateHuman: string
  message: string
  url: string
}

export async function useCurrentDocPage() {
  const nuxtApp = useNuxtApp()
  const route = useRoute()

  const collection = getCollectionForPath(route.path)
  const skipCommit = import.meta.prerender && !useRuntimeConfig().githubAccessToken
  const { data, error } = await useAsyncData(`docs-current:${route.path}`, async () => {
    const pageData = await queryCollection(collection).path(route.path).first()

    if (!pageData?.body?.nodes) {
      throw createError({ statusCode: 404, statusMessage: `Page not found: ${route.path}`, fatal: true })
    }

    const surroundData = await nuxtApp.runWithContext(() =>
      queryCollectionItemSurroundings(collection, route.path, {
        fields: ['title', 'description', 'path'],
      }),
    )

    const surround = (surroundData || []).filter(Boolean).map((m: any) => {
      const path = m.path.replace(/\/index$/, '') || '/'
      return {
        ...m,
        path,
        _path: path,
      }
    })

    const branch = skipCommit
      ? null
      : commitMetadataBranch(collection)
    const lastCommitData = branch
      ? await $fetch<LastCommit>(`/api/github/last-file-commit`, {
          query: {
            file: `docs/${pageData.stem}`,
            branch,
          },
        }).catch((error) => {
          console.warn('[docs] Failed to load optional commit metadata', error)
          return null
        })
      : null

    return {
      page: pageData,
      surround,
      lastCommit: lastCommitData,
    }
  })

  if (!data.value) {
    if (error.value)
      throw error.value

    throw createError({ statusCode: 404, statusMessage: `Page not found: ${route.path}`, fatal: true })
  }

  const pageData = structuredClone(toRaw(data.value.page))
  modifyRelativeDocLinksWithFramework(pageData.body.nodes, collection === 'beta')

  if (Array.isArray(pageData.relatedPages)) {
    pageData.relatedPages = pageData.relatedPages.map((page: any) => ({
      ...page,
      path: collection === 'beta' && /^\/(?:guide|integrations|api-doc|architecture|self-host-cloudflare|integration-deprecations)(?:\/|$)/.test(page.path || '')
        ? versionedDocPath(page.path.replace(/\/index$/, ''), 'beta')
        : page.path?.replace(/\/index$/, '') || page.path,
    }))
  }

  return {
    page: shallowRef(pageData),
    surround: ref(data.value.surround),
    lastCommit: ref(data.value.lastCommit),
  }
}

export function movingAverage(data: number[], windowSize: number) {
  const result = []
  for (let i = 0; i < data.length; i++) {
    const start = Math.max(0, i - windowSize + 1) // Determine the start of the window
    const windowData = data.slice(start, i + 1) // Get the data for the window
    const sum = windowData.reduce((sum, point) => sum + point, 0) // Sum the downloads in the window
    const avg = sum / windowData.length // Calculate the average
    result.push(avg) // Add the moving average to the result
  }
  return result
}

export function mapPath(data: any, node = 0) {
  return data.map((item: any) => {
    if (item.children?.length && !item.page) {
      item.title = titleCase(item.title)
      item.children = mapPath(item.children, node + 1)
    }
    return {
      ...item,
      _path: item.path,
    }
  })
}
export function useIsHydrating() {
  const nuxtApp = useNuxtApp()
  const isHydrating = ref(true)
  nuxtApp.hooks.hook('page:finish', () => {
    isHydrating.value = false
  })
  return isHydrating
}
