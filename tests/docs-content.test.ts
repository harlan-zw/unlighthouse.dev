import type { Node } from '@harlan-zw/comark-content'
import assert from 'node:assert/strict'
import test from 'node:test'
import { separateRepeatedDocTitle } from '../utils/content.ts'

test('uses the page header for a repeated title and preserves its anchor', () => {
  const nodes: Node[] = [
    [
      'h1',
      { id: 'lighthouse-configuration' },
      'Lighthouse Configuration',
    ],
    ['p', {}, 'Configure Lighthouse.'],
    [
      'h2',
      { id: 'categories' },
      'Categories',
    ],
  ]

  assert.deepEqual(separateRepeatedDocTitle(nodes, 'Lighthouse Configuration'), {
    nodes: nodes.slice(1),
    headingId: 'lighthouse-configuration',
  })
  assert.equal(nodes.length, 3)
})

test('keeps a heading with a different title or a heading below the introduction', () => {
  const nodes: Node[] = [
    [
      'h1',
      { id: 'categories' },
      'Categories',
    ],
    ['p', {}, 'Configure Lighthouse.'],
  ]
  const intro: Node[] = [nodes[1]!, nodes[0]!]

  assert.equal(separateRepeatedDocTitle(nodes, 'Lighthouse Configuration').nodes, nodes)
  assert.equal(separateRepeatedDocTitle(intro, 'Categories').nodes, intro)
})
