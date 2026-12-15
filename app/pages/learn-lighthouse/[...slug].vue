<script setup lang="ts">
import { titleCase } from 'scule'
import { shareHighlightAttributes } from '~~/utils/content'
import { buildSurroundLinks } from '~~/utils/surround-links'
import { getLastPathSegment, getPathSegments } from '~~/utils/urls'

definePageMeta({
  layout: 'learn',
})

const route = useRoute()

const { data: page } = await useAsyncData(`learn-${route.path}`, () => queryCollection('learnLighthouse').path(route.path).first(), {
  transform(document) {
    if (document?.body?.nodes)
      shareHighlightAttributes(document.body.nodes)
    return document
  },
})

if (!page.value)
  throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })

const { data: surround } = await useAsyncData(`learn-${route.path}-surround`, () => queryCollectionItemSurroundings('learnLighthouse', route.path, {
  fields: ['title', 'description', 'path'],
}), {
  transform(items) {
    return items.map(m => m
      ? {
          ...m,
          _path: m.path,
        }
      : null)
  },
})

useSeoMeta({
  title: () => page.value?.title || '',
  description: () => page.value?.description,
})

const surroundLinks = buildSurroundLinks(surround.value || [], 'https://unlighthouse.dev')
const previousLink = surroundLinks.find(link => link.rel === 'prev')
const nextLink = surroundLinks.find(link => link.rel === 'next')

if (previousLink) {
  useHead({
    link: [
      { rel: 'prev', href: previousLink.href },
    ],
  })
}

if (nextLink) {
  useHead({
    link: [
      { rel: 'next', href: nextLink.href },
    ],
  })
}

const headline = computed(() => titleCase(getLastPathSegment(getPathSegments(route.path, route.path.split('/').length - 2))))

defineOgImage('DocsSatori', {
  title: page.value?.title,
  description: page.value?.description,
  headline: headline.value,
})

const articlePublishedTime = computed(() => page.value?.publishedAt
  ? `${page.value.publishedAt}T12:00:00Z`
  : undefined)
const articleModifiedTime = computed(() => page.value?.updatedAt
  ? `${page.value.updatedAt}T12:00:00Z`
  : undefined)

useSeoMeta({
  ogType: 'article',
  author: 'Harlan Wilton',
  articleAuthor: ['Harlan Wilton'],
  articleSection: 'Lighthouse Tutorials',
  articleTag: page.value?.keywords,
  articlePublishedTime,
  articleModifiedTime,
  twitterData1: 'Harlan Wilton',
  twitterLabel1: 'Author',
  twitterData2: page.value?.readTime === undefined
    ? undefined
    : String(page.value.readTime),
  twitterLabel2: 'Read Time',
})

useSchemaOrg([
  definePerson({
    '@id': '#author',
    'name': 'Harlan Wilton',
    'description': 'An open-source developer from Sydney, Australia. Core team member of Nuxt, VueUse and UnJS. Author of Unlighthouse, Unhead and Nuxt SEO.',
    'sameAs': [
      'https://twitter.com/harlan_zw',
      'https://github.com/harlan-zw',
    ],
    'url': 'https://harlanzw.com',
  }),
  defineArticle({
    author: { '@id': '#author' },
    keywords: page.value?.keywords,
    datePublished: articlePublishedTime.value,
    dateModified: articleModifiedTime.value,
    articleSection: ['Lighthouse Tutorials'],
  }),
])

const humanPublishedDate = computed(() => page.value?.publishedAt
  ? humanDate(page.value.publishedAt)
  : '')

const humanUpdatedDate = computed(() => page.value?.updatedAt
  ? humanDate(page.value.updatedAt)
  : '')
</script>

<template>
  <div class="flex gap-12 w-full">
    <div class="min-w-0 flex-1">
      <UPageHeader v-bind="page" :ui="{ title: 'text-balance leading-tight min-w-full' }">
        <div class="flex items-center gap-3 mt-5 text-sm text-dimmed flex-wrap">
          <NuxtLink to="https://harlanzw.com" external target="_blank" class="inline-flex items-center gap-1.5">
            <img
              alt=""
              src="/images/harlan-avatar.jpg"
              width="16"
              height="16"
              decoding="async"
              fetchpriority="low"
              class="w-4 h-4 rounded-full"
            >
            <span class="hover:text-default text-muted transition">Harlan Wilton</span>
          </NuxtLink>
          <span v-if="page?.readTime">{{ page.readTime }} read</span>
          <span v-if="page?.publishedAt">
            Published <time :datetime="page.publishedAt">{{ humanPublishedDate }}</time>
          </span>
          <span v-if="page?.updatedAt && page.updatedAt !== page.publishedAt">
            Updated <time :datetime="page.updatedAt">{{ humanUpdatedDate }}</time>
          </span>
        </div>
      </UPageHeader>
      <UPageBody class="pb-0">
        <ContentRenderer v-if="page?.body" :value="page" />
        <USeparator v-if="surround?.length || page?.relatedPages?.length" class="my-8" />
        <ContentNext :surround="surround" :related-pages="page?.relatedPages" />
      </UPageBody>
    </div>

    <div class="hidden xl:block w-56 shrink-0">
      <div class="pt-7 gap-6 flex flex-col">
        <div v-if="page?.body?.toc?.links?.length && page.body.toc.links.length > 1">
          <div class="mb-3 text-sm font-medium text-highlighted">
            On this page
          </div>
          <TableOfContents :links="page.body.toc.links" />
        </div>
        <LazyAds hydrate-on-visible />
      </div>
    </div>
  </div>
</template>

<style scoped>
:deep(figure) {
  margin-inline: auto;
  max-width: 680px;
}

:deep(figure > img) {
  display: block;
  width: 100%;
  height: auto;
  margin-inline: auto;
}

:deep(figure > figcaption) {
  margin-top: 0.75rem;
  color: var(--ui-text-muted);
  font-size: 0.875rem;
  line-height: 1.5;
  text-align: center;
}

:deep(figure > figcaption a) {
  color: inherit;
  font-weight: 400;
  text-decoration: underline;
}
</style>
