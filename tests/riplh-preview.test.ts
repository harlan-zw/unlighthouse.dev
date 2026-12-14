import type { FullAuditOutput } from 'riplh'
import assert from 'node:assert/strict'
import test from 'node:test'
import { audit } from 'riplh'
import { extractRiplhPreview, extractSrcFromSnippet } from '../shared/riplh-preview.ts'

test('extractSrcFromSnippet reads img src while ignoring data-src', () => {
  assert.equal(
    extractSrcFromSnippet('<img data-src="https://wrong.example/a.jpg" src="https://cdn.example/hero.webp" alt="Hero">'),
    'https://cdn.example/hero.webp',
  )
  assert.equal(
    extractSrcFromSnippet('<img src=\'/images/banner.png\' width="800">'),
    '/images/banner.png',
  )
  assert.equal(extractSrcFromSnippet('<h1>Headline</h1>'), undefined)
})

test('extractRiplhPreview maps live riplh audit output into RiplhPreviewResponse', () => {
  const longText = 'Performance testing without a full headless browser gives immediate feedback. '.repeat(20)
  const html = `<!doctype html>
<html lang="en">
<head>
  <title>Fast SSR Page</title>
  <link rel="stylesheet" href="/_nuxt/entry.css">
  <script src="/_nuxt/entry.js"></script>
  <style>@font-face { font-family: 'DisplaySans'; src: url('/fonts/display.woff2'); }</style>
</head>
<body>
  <header><nav><a href="/">Home</a><a href="/docs">Docs</a></nav></header>
  <main>
    <h1>Hero Title</h1>
    <img src="https://example.com/hero.jpg" width="1200" height="800" alt="Hero">
    <img src="https://example.com/unsized.png" alt="Unsized">
    <p>${longText}</p>
    <p>${longText}</p>
    <p>${longText}</p>
    <p>${longText}</p>
  </main>
</body>
</html>`

  const css = `${Array.from({ length: 250 }, (_, i) => `.unused-class-${i} { color: #333333; padding: 10px 20px; margin: 5px; }`).join('\n')}\nh1 { font-size: 40px; }`
  const js = `/* banner comment */\n${Array.from({ length: 150 }, (_, i) => `function helper${i}(firstArg, secondArg) {\n  return firstArg + secondArg + ${i};\n}`).join('\n')}`

  const output = audit({
    url: 'https://example.com/',
    html,
    ttfbMs: 220,
    stylesheets: [
      { href: 'https://example.com/_nuxt/entry.css', content: css, transferBytes: css.length },
    ],
    scripts: [
      {
        url: 'https://example.com/_nuxt/entry.js',
        content: js,
        transferBytes: js.length,
        decodedBytes: js.length,
        renderBlocking: true,
      },
    ],
    resources: [
      {
        url: 'https://example.com/_nuxt/entry.css',
        resourceType: 'stylesheet',
        transferBytes: css.length,
        renderBlocking: true,
      },
      {
        url: 'https://example.com/_nuxt/entry.js',
        resourceType: 'script',
        transferBytes: js.length,
        renderBlocking: true,
      },
      {
        url: 'https://example.com/hero.jpg',
        resourceType: 'image',
        transferBytes: 185000,
        isHeroCandidate: true,
        contentType: 'image/jpeg',
      },
      { url: 'https://www.googletagmanager.com/gtag/js', resourceType: 'script', transferBytes: 62000 },
    ],
    options: {
      formFactor: 'mobile',
      includeAgentic: false,
      includeAxe: false,
      includeSemantic: false,
      onlyCategories: ['performance'],
    },
  })

  const preview = extractRiplhPreview(output, 'https://example.com/', 'mobile', html)

  assert.equal(preview.source, 'riplh')
  assert.equal(preview.url, 'https://example.com/')
  assert.equal(preview.strategy, 'mobile')
  assert.equal(preview.framework, 'nuxt')
  assert.ok(preview.performanceScore !== null && preview.performanceScore >= 0 && preview.performanceScore <= 100)

  assert.ok(preview.metrics.fcp && preview.metrics.fcp.value > 0)
  assert.ok(preview.metrics.lcp && preview.metrics.lcp.value > 0)
  assert.ok(preview.metrics.ttfb && preview.metrics.ttfb.value > 0)

  // Flat lcp-breakdown-insight table rows map cleanly to phases
  assert.ok(preview.lcp.phases.length >= 2)
  assert.equal(preview.lcp.phases[0]?.id, 'timeToFirstByte')

  // Resource summary excludes total row from resources list and populates totals
  assert.ok(preview.totalSize > 200000)
  assert.ok(preview.totalRequests >= 4)
  assert.ok(preview.resources.every(r => r.type !== 'total'))

  // Third parties
  assert.ok(preview.thirdParties.some(tp => tp.entity === 'Google Tag Manager' && tp.size === 62000 && tp.requests === 1))

  // Unused CSS bytes, unsized images, font-display, CLS floor
  assert.ok(preview.unusedCssBytes > 1000)
  assert.ok(preview.unsizedImages.some(img => img.url === 'https://example.com/unsized.png'))
  assert.ok(preview.fontDisplayIssues.some(f => f.fontFamily === 'DisplaySans'))
  assert.equal(typeof preview.clsFloor, 'number')

  // Actionable opportunities include items
  const renderBlocking = preview.opportunities.find(o => o.id === 'render-blocking-insight')
  assert.ok(renderBlocking)
  assert.ok(renderBlocking.items && renderBlocking.items.length > 0)

  // Largest resources sorted descending
  assert.ok(preview.largestResources.length > 0)
  for (let i = 1; i < preview.largestResources.length; i++)
    assert.ok(preview.largestResources[i - 1]!.size >= preview.largestResources[i]!.size)

  assert.equal(typeof preview.needsBrowser.emptySpaShell, 'boolean')
  assert.equal(typeof preview.needsBrowser.heavyJsTbtRisk, 'boolean')
  assert.equal(typeof preview.needsBrowser.predictedTbtMs, 'number')
})

test('extractRiplhPreview extracts hero image LCP element and src from lcp-discovery-insight', () => {
  const synthetic = {
    lhr: {
      finalUrl: 'https://shop.example/product',
      finalDisplayedUrl: 'https://shop.example/product',
      categories: {
        performance: {
          id: 'performance',
          title: 'Performance',
          description: '',
          score: 0.72,
          auditRefs: [],
        },
      },
      audits: {
        'first-contentful-paint': {
          id: 'first-contentful-paint',
          title: 'FCP',
          description: '',
          score: 0.92,
          scoreDisplayMode: 'numeric',
          numericValue: 1400,
          displayValue: '1.4 s',
        },
        'largest-contentful-paint': {
          id: 'largest-contentful-paint',
          title: 'LCP',
          description: '',
          score: 0.68,
          scoreDisplayMode: 'numeric',
          numericValue: 3100,
          displayValue: '3.1 s',
        },
        'server-response-time': {
          id: 'server-response-time',
          title: 'TTFB',
          description: '',
          score: 1,
          scoreDisplayMode: 'binary',
          numericValue: 180,
          displayValue: 'Root document took 180 ms (wall 250 ms)',
        },
        'lcp-breakdown-insight': {
          id: 'lcp-breakdown-insight',
          title: 'LCP breakdown',
          description: '',
          score: null,
          scoreDisplayMode: 'informative',
          details: {
            type: 'table',
            items: [
              { subpart: 'Time to first byte', duration: 420.4 },
              { subpart: 'Resource load delay', duration: 180.2 },
              { subpart: 'Resource load duration', duration: 1900.7 },
              { subpart: 'Element render delay', duration: 598.6 },
            ],
          },
        },
        'lcp-discovery-insight': {
          id: 'lcp-discovery-insight',
          title: 'LCP discovery',
          description: '',
          score: 0,
          scoreDisplayMode: 'binary',
          details: {
            type: 'table',
            items: [
              {
                node: {
                  nodeLabel: 'img',
                  selector: 'main > img.hero',
                  snippet: '<img class="hero" src="https://cdn.shop.example/hero.jpg" loading="lazy">',
                },
              },
            ],
          },
        },
        'resource-summary': {
          id: 'resource-summary',
          title: 'Resources',
          description: '',
          score: null,
          scoreDisplayMode: 'informative',
          details: {
            type: 'table',
            items: [
              {
                resourceType: 'total',
                label: 'Total',
                requestCount: 12,
                transferSize: 512000,
              },
              {
                resourceType: 'image',
                label: 'Image',
                requestCount: 4,
                transferSize: 320000,
              },
            ],
          },
        },
        'cls-culprits-insight': {
          id: 'cls-culprits-insight',
          title: 'CLS culprits',
          description: '',
          score: 0,
          scoreDisplayMode: 'binary',
          numericValue: 0.1426,
        },
      },
    },
    stats: {
      htmlBytes: 12000,
      elementCount: 120,
      maxDomDepth: 8,
      stylesheetsParsed: 2,
      agenticPassed: 0,
      agenticApplicable: 0,
      ssrImageCls: 0.1426,
      lcpCandidate: 'image',
    },
    needsBrowser: {
      emptySpaShell: false,
      usesImperativeWebmcp: false,
      heavyJsTbtRisk: true,
      predictedTbtMs: 640.4,
      tbtRiskTier: 'high',
      prepaintMutationsApplied: 0,
    },
  } as unknown as FullAuditOutput

  const preview = extractRiplhPreview(synthetic, 'https://shop.example/product', 'desktop')

  assert.equal(preview.performanceScore, 72)
  assert.equal(preview.metrics.ttfb?.displayValue, '180 ms')
  assert.equal(preview.metrics.ttfb?.rating, 'good')
  assert.equal(preview.metrics.lcp?.rating, 'needs-improvement')
  assert.deepEqual(preview.lcp.phases, [
    { id: 'timeToFirstByte', label: 'Time to first byte', duration: 420 },
    { id: 'resourceLoadDelay', label: 'Resource load delay', duration: 180 },
    { id: 'resourceLoadDuration', label: 'Resource load duration', duration: 1901 },
    { id: 'elementRenderDelay', label: 'Element render delay', duration: 599 },
  ])
  assert.deepEqual(preview.lcp.element, {
    tagName: 'img',
    snippet: '<img class="hero" src="https://cdn.shop.example/hero.jpg" loading="lazy">',
    selector: 'main > img.hero',
    type: 'image',
    src: 'https://cdn.shop.example/hero.jpg',
  })
  assert.equal(preview.clsFloor, 0.143)
  assert.equal(preview.needsBrowser.heavyJsTbtRisk, true)
  assert.equal(preview.needsBrowser.predictedTbtMs, 640)
})
