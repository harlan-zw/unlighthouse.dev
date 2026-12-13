import assert from 'node:assert/strict'
import test from 'node:test'
import { disableEntryDynamicPrefetch } from '../shared/deferred-prefetch.ts'

test('stops entry dynamic imports, their static imports, css, and assets from prefetching while keeping preloads', () => {
  const manifest = {
    'entry': {
      file: 'entry.js',
      isEntry: true,
      preload: true,
      prefetch: false,
      imports: ['runtime'],
      dynamicImports: ['entry', 'admin-layout', 'toaster'],
    },
    'runtime': { file: 'runtime.js', preload: true, prefetch: true },
    'admin-layout': {
      file: 'admin-layout.js',
      preload: true,
      prefetch: true,
      imports: ['admin-sdk'],
      css: ['admin-layout.css'],
      assets: ['admin-logo.svg'],
    },
    'admin-sdk': {
      file: 'admin-sdk.js',
      imports: ['admin-layout'],
      preload: true,
      prefetch: true,
    },
    'admin-layout.css': { file: 'admin-layout.css', preload: true, prefetch: true },
    'admin-logo.svg': { file: 'admin-logo.svg', preload: true, prefetch: true },
    'toaster': { file: 'toaster.js', preload: true, prefetch: true },
    'unrelated': { file: 'unrelated.js', preload: true, prefetch: true },
  }

  disableEntryDynamicPrefetch(manifest)

  assert.deepEqual(
    Object.entries(manifest).filter(([, c]) => c.prefetch).map(([k]) => k),
    ['runtime', 'unrelated'],
  )
  assert.deepEqual(
    Object.entries(manifest).filter(([, c]) => c.preload).map(([k]) => k),
    [
      'entry',
      'runtime',
      'admin-layout',
      'admin-sdk',
      'admin-layout.css',
      'admin-logo.svg',
      'toaster',
      'unrelated',
    ],
  )
})

test('rejects a manifest without an entry chunk', () => {
  assert.throws(() => disableEntryDynamicPrefetch({}), /Entry chunk is missing/)
})
