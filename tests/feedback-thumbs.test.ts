import type { FeedbackThumbsDatabase } from '../server/utils/feedback-thumbs.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { resolveFeedbackPath, sanitizeFeedbackContext, updateFeedbackThumbReason } from '../server/utils/feedback-thumbs.ts'

const migrations = ['0001_initial.sql', '0002_add_session_id.sql', '0005_feedback_resolved_at.sql'].map(file => readFileSync(
  fileURLToPath(new URL(`../server/database/migrations/${file}`, import.meta.url)),
  'utf8',
))

interface TestDatabase extends FeedbackThumbsDatabase {
  insertRow: (row: {
    id: string
    path: string
    thumb: 'up' | 'down' | null
    metadata: string | null
    createdAt: number
  }) => void
  readMetadata: (id: string) => unknown
  rowCount: () => number
  close: () => void
}

function sqliteDatabase(): TestDatabase {
  const db = new DatabaseSync(':memory:')
  for (const migration of migrations)
    db.exec(migration)

  return {
    prepare: sql => ({
      bind: (...values) => ({
        run: async () => {
          await Promise.resolve()
          const { changes } = db.prepare(sql).run(...values as never[]) as { changes: number }
          return {
            meta: { changes },
          }
        },
      }),
    }),
    insertRow: ({ id, path, thumb, metadata, createdAt }) => {
      db.prepare('INSERT INTO feedback (id, path, thumb, metadata, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(id, path, thumb, metadata, createdAt)
    },
    readMetadata: (id) => {
      const row = db.prepare('SELECT metadata FROM feedback WHERE id = ?').get(id) as { metadata: string | null } | undefined
      return row?.metadata
        ? JSON.parse(row.metadata)
        : null
    },
    rowCount: () => (db.prepare('SELECT COUNT(*) AS n FROM feedback').get() as { n: number }).n,
    close: () => db.close(),
  }
}

test('resolveFeedbackPath preserves bare toolId and normalizes doc paths', () => {
  assert.equal(resolveFeedbackPath({ toolId: 'cwv-check', path: '/tools/cwv-checker/' }), 'cwv-check')
  assert.equal(resolveFeedbackPath({ toolId: '  lcp  ' }), 'lcp')

  assert.equal(resolveFeedbackPath({ path: '/api-doc/' }), '/api-doc')
  assert.equal(resolveFeedbackPath({ path: 'api-doc/' }), '/api-doc')
  assert.equal(resolveFeedbackPath({ path: '///guide/getting-started/installation///' }), '/guide/getting-started/installation')
  assert.equal(resolveFeedbackPath({ path: '/' }), '/')
  assert.equal(resolveFeedbackPath({ path: '///' }), '/')
  assert.equal(resolveFeedbackPath({ path: '' }), '/')
  assert.equal(resolveFeedbackPath({ path: '/api-doc/?tab=hooks#before-goto' }), '/api-doc')
  assert.equal(resolveFeedbackPath({ referer: 'https://unlighthouse.dev/learn-lighthouse/lcp/?x=1' }), '/learn-lighthouse/lcp')
  assert.equal(resolveFeedbackPath({}), '/')
})

test('sanitizeFeedbackContext strips reserved server metadata keys including reason and operatorAlert', () => {
  assert.deepEqual(sanitizeFeedbackContext(undefined), {})
  assert.deepEqual(
    sanitizeFeedbackContext({
      url: 'https://example.com',
      strategy: 'mobile',
      reason: 'constructor',
      operatorAlert: { _tag: 'Owed' },
      toolId: 'spoofed',
      thumbFeedbackId: 'spoofed-id',
    }),
    {
      url: 'https://example.com',
      strategy: 'mobile',
    },
  )
})

test('updateFeedbackThumbReason updates metadata.reason on a recent matching thumbs-down row without creating a duplicate', async () => {
  const db = sqliteDatabase()
  const nowSec = 1_700_001_000
  try {
    db.insertRow({
      id: 'fb-down-1',
      path: 'cwv-check',
      thumb: 'down',
      metadata: JSON.stringify({ toolId: 'cwv-check', url: 'https://example.com', strategy: 'mobile' }),
      createdAt: nowSec - 60,
    })

    const first = await updateFeedbackThumbReason(db, {
      feedbackId: 'fb-down-1',
      path: 'cwv-check',
      reason: 'wrong-result',
      now: new Date(nowSec * 1000),
    })

    assert.deepEqual(first, { _tag: 'Ok', feedbackId: 'fb-down-1', reason: 'wrong-result' })
    assert.equal(db.rowCount(), 1)
    assert.deepEqual(db.readMetadata('fb-down-1'), {
      toolId: 'cwv-check',
      url: 'https://example.com',
      strategy: 'mobile',
      reason: 'wrong-result',
    })

    // Switching reason overwrites metadata.reason in place.
    const second = await updateFeedbackThumbReason(db, {
      feedbackId: 'fb-down-1',
      path: 'cwv-check',
      reason: 'too-slow',
      now: new Date((nowSec + 10) * 1000),
    })
    assert.deepEqual(second, { _tag: 'Ok', feedbackId: 'fb-down-1', reason: 'too-slow' })
    assert.equal(db.rowCount(), 1)
    assert.equal((db.readMetadata('fb-down-1') as { reason: string }).reason, 'too-slow')
  }
  finally {
    db.close()
  }
})

test('updateFeedbackThumbReason rejects stale, wrong-path, or non-thumbs-down rows', async () => {
  const db = sqliteDatabase()
  const nowSec = 1_700_005_000
  try {
    db.insertRow({
      id: 'fb-stale',
      path: '/api-doc',
      thumb: 'down',
      metadata: JSON.stringify({}),
      createdAt: nowSec - 1801,
    })
    db.insertRow({
      id: 'fb-wrong-path',
      path: '/guide/config',
      thumb: 'down',
      metadata: JSON.stringify({}),
      createdAt: nowSec - 30,
    })
    db.insertRow({
      id: 'fb-up',
      path: '/api-doc',
      thumb: 'up',
      metadata: JSON.stringify({}),
      createdAt: nowSec - 30,
    })
    db.insertRow({
      id: 'fb-comment-only',
      path: '/api-doc',
      thumb: null,
      metadata: JSON.stringify({}),
      createdAt: nowSec - 30,
    })

    assert.deepEqual(
      await updateFeedbackThumbReason(db, {
        feedbackId: 'fb-stale',
        path: '/api-doc',
        reason: 'outdated',
        now: new Date(nowSec * 1000),
      }),
      { _tag: 'Err', reason: 'not-found' },
    )
    assert.deepEqual(
      await updateFeedbackThumbReason(db, {
        feedbackId: 'fb-wrong-path',
        path: '/api-doc',
        reason: 'outdated',
        now: new Date(nowSec * 1000),
      }),
      { _tag: 'Err', reason: 'not-found' },
    )
    assert.deepEqual(
      await updateFeedbackThumbReason(db, {
        feedbackId: 'fb-up',
        path: '/api-doc',
        reason: 'outdated',
        now: new Date(nowSec * 1000),
      }),
      { _tag: 'Err', reason: 'not-found' },
    )
    assert.deepEqual(
      await updateFeedbackThumbReason(db, {
        feedbackId: 'fb-comment-only',
        path: '/api-doc',
        reason: 'outdated',
        now: new Date(nowSec * 1000),
      }),
      { _tag: 'Err', reason: 'not-found' },
    )
    assert.equal(db.rowCount(), 4)
  }
  finally {
    db.close()
  }
})

test('updateFeedbackThumbReason safely replaces malformed JSON metadata on a matching row', async () => {
  const db = sqliteDatabase()
  const nowSec = 1_700_005_000
  try {
    db.insertRow({
      id: 'fb-corrupt',
      path: '/api-doc',
      thumb: 'down',
      metadata: '{bad json',
      createdAt: nowSec - 20,
    })

    const res = await updateFeedbackThumbReason(db, {
      feedbackId: 'fb-corrupt',
      path: '/api-doc',
      reason: 'unclear',
      now: new Date(nowSec * 1000),
    })

    assert.deepEqual(res, { _tag: 'Ok', feedbackId: 'fb-corrupt', reason: 'unclear' })
    assert.deepEqual(db.readMetadata('fb-corrupt'), { reason: 'unclear' })
  }
  finally {
    db.close()
  }
})
