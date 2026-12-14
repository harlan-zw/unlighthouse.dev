import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildToolSidebarLocation,
  extractActiveToolHost,
  findToolSidebarMatch,
  isIndividualToolPath,
  MAX_SIDEBAR_URL_LENGTH,
  toolSidebarGroups,
} from '../layers/tools/app/utils/tool-sidebar.ts'
import { toolCatalog } from '../shared/tool-catalog.ts'

const allSidebarTools = toolSidebarGroups.flatMap(group => group.tools)
const sidebarToolById = new Map(allSidebarTools.map(tool => [tool.id, tool]))

test('includes all 19 catalog tools exactly once with matching paths', () => {
  assert.equal(toolSidebarGroups.length, 4)
  assert.deepEqual(
    toolSidebarGroups.map(group => group.spark),
    ['emerald', 'cyan', 'amber', 'anchor'],
  )

  const seenIds = new Set<string>()
  for (const tool of allSidebarTools) {
    assert.equal(seenIds.has(tool.id), false, `Duplicate sidebar tool id: ${tool.id}`)
    seenIds.add(tool.id)
  }

  assert.equal(allSidebarTools.length, toolCatalog.length)
  assert.equal(allSidebarTools.length, 19)

  for (const catalogTool of toolCatalog) {
    const sidebarTool = sidebarToolById.get(catalogTool.id)
    assert.ok(sidebarTool, `Missing sidebar tool for catalog id: ${catalogTool.id}`)
    assert.equal(sidebarTool.to, catalogTool.to)
  }
})

test('detects individual tool paths and excludes the tools index route', () => {
  assert.equal(isIndividualToolPath('/tools'), false)
  assert.equal(isIndividualToolPath('/tools/'), false)
  assert.equal(isIndividualToolPath('/'), false)
  assert.equal(isIndividualToolPath('/learn-lighthouse/lcp'), false)
  assert.equal(isIndividualToolPath('/tools/lcp-finder/nested'), false)

  assert.equal(isIndividualToolPath('/tools/lcp-finder'), true)
  assert.equal(isIndividualToolPath('/tools/pagespeed-insights-performance/'), true)
  assert.equal(isIndividualToolPath('/tools/cwv-checker?url=https://nuxt.com'), true)
})

test('carries url and device or strategy across compatible tools and omits default mobile', () => {
  const lcp = sidebarToolById.get('lcp')!
  const ttfb = sidebarToolById.get('ttfb-checker')!
  const redirect = sidebarToolById.get('redirect-checker')!
  const bulkCwv = sidebarToolById.get('bulk-core-web-vitals')!
  const compare = sidebarToolById.get('cwv-compare')!

  assert.deepEqual(
    buildToolSidebarLocation(lcp, { url: '  https://nuxt.com/docs  ', strategy: 'desktop' }),
    {
      path: '/tools/lcp-finder',
      query: { url: 'https://nuxt.com/docs', strategy: 'desktop' },
    },
  )

  assert.deepEqual(
    buildToolSidebarLocation(ttfb, { url: 'https://nuxt.com', strategy: 'desktop' }),
    {
      path: '/tools/ttfb-checker',
      query: { url: 'https://nuxt.com', device: 'desktop' },
    },
  )

  assert.deepEqual(
    buildToolSidebarLocation(lcp, { url: 'https://nuxt.com', device: 'desktop' }),
    {
      path: '/tools/lcp-finder',
      query: { url: 'https://nuxt.com', strategy: 'desktop' },
    },
  )

  assert.deepEqual(
    buildToolSidebarLocation(lcp, { url: 'https://nuxt.com', strategy: 'mobile' }),
    {
      path: '/tools/lcp-finder',
      query: { url: 'https://nuxt.com' },
    },
  )

  assert.deepEqual(
    buildToolSidebarLocation(redirect, { url: 'https://nuxt.com', strategy: 'desktop' }),
    {
      path: '/tools/redirect-checker',
      query: { url: 'https://nuxt.com' },
    },
  )

  assert.deepEqual(
    buildToolSidebarLocation(bulkCwv, { url: 'https://nuxt.com', strategy: 'desktop' }),
    {
      path: '/tools/bulk-core-web-vitals',
      query: { urls: 'https://nuxt.com', device: 'desktop' },
    },
  )

  assert.deepEqual(
    buildToolSidebarLocation(compare, { url: 'https://nuxt.com', strategy: 'desktop' }),
    {
      path: '/tools/cwv-compare',
      query: { sites: 'https://nuxt.com', device: 'desktop' },
    },
  )
})

test('extracts the first url from bulk urls or compare sites params and caps length', () => {
  const cwv = sidebarToolById.get('cwv-check')!

  assert.deepEqual(
    buildToolSidebarLocation(cwv, { urls: 'https://unlighthouse.dev/\nhttps://nuxt.com/' }),
    {
      path: '/tools/cwv-checker',
      query: { url: 'https://unlighthouse.dev/' },
    },
  )

  assert.deepEqual(
    buildToolSidebarLocation(cwv, { sites: ' , https://web.dev , https://nuxt.com ', device: 'desktop' }),
    {
      path: '/tools/cwv-checker',
      query: { url: 'https://web.dev', strategy: 'desktop' },
    },
  )

  const oversized = `https://example.com/${'a'.repeat(MAX_SIDEBAR_URL_LENGTH + 500)}`
  const capped = buildToolSidebarLocation(cwv, { url: oversized })
  assert.equal(capped.query.url?.length, MAX_SIDEBAR_URL_LENGTH)
})

test('strips query params when navigating to client-only tools', () => {
  const clientOnlyIds = [
    'har-viewer',
    'json-size',
    'basic-auth-generator',
    'lighthouse-report-viewer',
  ] as const

  for (const id of clientOnlyIds) {
    const tool = sidebarToolById.get(id)!
    assert.equal(tool.urlParamMode, 'none')
    assert.deepEqual(
      buildToolSidebarLocation(tool, {
        url: 'https://nuxt.com',
        strategy: 'desktop',
        device: 'desktop',
      }),
      { path: tool.to, query: {} },
    )
  }
})

test('extracts active host and finds sidebar tool matches', () => {
  assert.equal(extractActiveToolHost({ url: 'https://Nuxt.com/docs/intro' }), 'nuxt.com')
  assert.equal(extractActiveToolHost({ sites: 'unlighthouse.dev/tools, web.dev' }), 'unlighthouse.dev')
  assert.equal(extractActiveToolHost({ url: '   ' }), undefined)
  assert.equal(extractActiveToolHost({ url: 'http://[invalid' }), undefined)

  const match = findToolSidebarMatch('/tools/pagespeed-insights-performance/')
  assert.equal(match?.group.key, 'field')
  assert.equal(match?.tool.id, 'pagespeed-insights')
  assert.equal(findToolSidebarMatch('/tools'), undefined)
})
