import type {
  FeedbackAlertDatabase,
  FeedbackEmailBinding,
  FeedbackEmailMessage,
} from '../server/utils/feedback-operator-alert.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  attemptFeedbackOperatorAlert,
  countUnreadableFeedbackRows,
  deliverFeedbackAlertInline,
  isQualityComment,
  owedFeedbackOperatorAlert,
  renderFeedbackAlertEmail,
  selectDueFeedbackAlerts,
  sweepDueFeedbackAlerts,
} from '../server/utils/feedback-operator-alert.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const OPERATOR = 'harlan@harlanzw.com'
const SENDER = 'feedback@inbox.harlanzw.com'

const migrations = ['0001_initial.sql', '0002_add_session_id.sql', '0005_feedback_resolved_at.sql'].map(file => readFileSync(
  fileURLToPath(new URL(`../server/database/migrations/${file}`, import.meta.url)),
  'utf8',
))

interface TestDatabase extends FeedbackAlertDatabase {
  raw: DatabaseSync
  insertRow: (row: {
    id: string
    path: string
    comment: string | null
    metadata: string | null
    createdAt?: number
  }) => void
  readMetadata: (id: string) => unknown
  close: () => void
}

function sqliteDatabase(): TestDatabase {
  const db = new DatabaseSync(':memory:')
  for (const migration of migrations)
    db.exec(migration)

  return {
    raw: db,
    prepare: sql => ({
      bind: (...values) => ({
        first: async <T>(column?: string) => {
          await Promise.resolve()
          const row = db.prepare(sql).get(...values as never[]) as Record<string, unknown> | undefined
          if (!row)
            return null
          if (column !== undefined)
            return (row[column] as T) ?? null
          return row as T
        },
        all: async <T>() => {
          await Promise.resolve()
          const results = db.prepare(sql).all(...values as never[]) as T[]
          return { results }
        },
        run: async () => {
          await Promise.resolve()
          const { changes } = db.prepare(sql).run(...values as never[]) as { changes: number }
          return {
            meta: { changes },
          }
        },
      }),
    }),
    insertRow: ({ id, path, comment, metadata, createdAt = 1_700_000_000 }) => {
      db.prepare('INSERT INTO feedback (id, path, comment, metadata, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(id, path, comment, metadata, createdAt)
    },
    readMetadata: (id) => {
      const row = db.prepare('SELECT metadata FROM feedback WHERE id = ?').get(id) as { metadata: string | null } | undefined
      return row?.metadata
        ? JSON.parse(row.metadata)
        : null
    },
    close: () => db.close(),
  }
}

interface FakeMailbox {
  sent: FeedbackEmailMessage[]
  mode: 'deliver' | 'fail'
  binding: FeedbackEmailBinding
}

function createMailbox(mode: 'deliver' | 'fail' = 'deliver'): FakeMailbox {
  const mailbox: FakeMailbox = {
    sent: [],
    mode,
    binding: {
      send: async (message) => {
        await Promise.resolve()
        if (mailbox.mode === 'fail')
          throw new Error('Cloudflare Email Service unavailable')
        mailbox.sent.push(message)
        return { messageId: `msg-${mailbox.sent.length}` }
      },
    },
  }
  return mailbox
}

test('isQualityComment filters obvious noise and accepts meaningful comments', () => {
  for (const rejected of [
    null,
    undefined,
    '',
    '   ',
    'yo',
    'terst',
    'too short',
    'ssssssssss',
    '!!!!!!!!!!!!',
    'abcdefghij',
    'a b c d e f',
  ]) {
    assert.equal(isQualityComment(rejected), false, `expected reject for ${JSON.stringify(rejected)}`)
  }

  for (const accepted of [
    'links are broken',
    'I believe the puppeteer:before-goto doc is incomplete.',
    'The PageSpeed tool timed out on my staging URL.',
    'https://example.com/very-long-single-token',
  ]) {
    assert.equal(isQualityComment(accepted), true, `expected accept for ${JSON.stringify(accepted)}`)
  }
})

test('renderFeedbackAlertEmail sanitizes headers and escapes HTML while preserving plain text', () => {
  const email = renderFeedbackAlertEmail({
    feedbackId: 'fb-escape',
    source: 'tool',
    path: '/tools/cwv-checker\r\nBcc: evil@example.com\u0007',
    toolId: 'cwv-check',
    comment: 'Result shows <script>alert("xss")</script> & bad quotes.',
    context: { url: 'https://example.com/?a=1&b=2', strategy: 'mobile' },
  })

  // eslint-disable-next-line no-control-regex
  assert.equal(/[\u0000-\u001F\u007F]/.test(email.subject), false)
  assert.equal(email.subject.includes('cwv-checker'), true)
  assert.equal(email.html.includes('<script>'), false)
  assert.equal(email.html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'), true)
  assert.equal(email.html.includes('fb-escape'), true)
  assert.equal(email.text.includes('Result shows <script>alert("xss")</script> & bad quotes.'), true)
  assert.equal(email.text.includes('cwv-check'), true)
  assert.equal(email.text.includes('fb-escape'), true)
})

test('renderFeedbackAlertEmail includes mapped Reason label once when metadata carries a reason', () => {
  const email = renderFeedbackAlertEmail({
    feedbackId: 'fb-reason',
    source: 'tool',
    path: 'cwv-check',
    toolId: 'cwv-check',
    reason: 'wrong-result',
    comment: 'LCP value does not match PageSpeed Insights.',
    context: { reason: 'wrong-result', strategy: 'mobile' },
  })

  assert.equal(email.html.includes('Reason'), true)
  assert.equal(email.html.includes('Wrong result'), true)
  assert.equal(email.text.includes('Reason: Wrong result'), true)
  // Does not duplicate the raw reason slug in generic context facts.
  assert.equal(email.text.includes('reason: wrong-result'), false)
})

test('renderFeedbackAlertEmail handles Object.prototype keys in reason safely without crashing', () => {
  for (const protoKey of [
    'constructor',
    'toString',
    'valueOf',
    '__proto__',
  ]) {
    const email = renderFeedbackAlertEmail({
      feedbackId: 'fb-proto',
      source: 'site',
      path: '/api-doc',
      reason: protoKey,
      comment: 'Prototype key in stored metadata should never throw.',
      context: { reason: protoKey },
    })
    assert.equal(email.text.includes(`Reason: ${protoKey}`), true, protoKey)
    assert.equal(email.html.includes(protoKey), true, protoKey)
  }
})

test('attemptFeedbackOperatorAlert reads stored metadata.reason and includes its label in the delivered email', async () => {
  const db = sqliteDatabase()
  const mailbox = createMailbox()
  const t0 = new Date('2026-12-14T00:00:00.000Z')
  try {
    db.insertRow({
      id: 'fb-stored-reason',
      path: '/guide/getting-started/installation',
      comment: 'Installation steps fail on Node 22 without pnpm.',
      metadata: JSON.stringify({
        reason: 'hard-to-install',
        operatorAlert: owedFeedbackOperatorAlert('site', t0),
      }),
    })

    const res = await attemptFeedbackOperatorAlert(db, {
      feedbackId: 'fb-stored-reason',
      mailer: mailbox.binding,
      notifyTo: OPERATOR,
      notifyFrom: SENDER,
      now: t0,
    })

    assert.equal(res._tag, 'Delivered')
    assert.equal(mailbox.sent.length, 1)
    assert.equal(mailbox.sent[0]!.text.includes('Reason: Hard to install'), true)
    assert.equal(mailbox.sent[0]!.html.includes('Hard to install'), true)
  }
  finally {
    db.close()
  }
})

test('transitions Owed -> Delivered via CAS and never sends the same feedback twice', async () => {
  const db = sqliteDatabase()
  const mailbox = createMailbox()
  const t0 = new Date('2026-12-14T00:00:00.000Z')
  try {
    db.insertRow({
      id: 'fb-1',
      path: '/api-doc',
      comment: 'The hook documentation misses the page parameter.',
      metadata: JSON.stringify({
        operatorAlert: owedFeedbackOperatorAlert('site', t0),
      }),
    })

    const first = await attemptFeedbackOperatorAlert(db, {
      feedbackId: 'fb-1',
      mailer: mailbox.binding,
      notifyTo: OPERATOR,
      notifyFrom: SENDER,
      now: t0,
    })

    assert.deepEqual(first, { _tag: 'Delivered', messageId: 'msg-1' })
    assert.equal(mailbox.sent.length, 1)
    assert.equal(mailbox.sent[0]!.to, OPERATOR)
    assert.deepEqual(mailbox.sent[0]!.from, { email: SENDER, name: 'Unlighthouse Feedback' })
    assert.deepEqual(db.readMetadata('fb-1'), {
      operatorAlert: {
        _tag: 'Delivered',
        source: 'site',
        attempts: 1,
        messageId: 'msg-1',
      },
    })

    const second = await attemptFeedbackOperatorAlert(db, {
      feedbackId: 'fb-1',
      mailer: mailbox.binding,
      notifyTo: OPERATOR,
      notifyFrom: SENDER,
      now: new Date(t0.getTime() + 60 * MINUTE),
    })
    assert.deepEqual(second, { _tag: 'NotOwed' })
    assert.equal(mailbox.sent.length, 1)
  }
  finally {
    db.close()
  }
})

test('concurrent CAS claims on one row allow only one email send', async () => {
  const db = sqliteDatabase()
  const mailbox = createMailbox()
  const t0 = new Date('2026-12-14T00:00:00.000Z')
  try {
    db.insertRow({
      id: 'fb-race',
      path: '/tools/page-size',
      comment: 'Page weight calculation missed web fonts.',
      metadata: JSON.stringify({
        toolId: 'page-size',
        operatorAlert: owedFeedbackOperatorAlert('tool', t0),
      }),
    })

    const results = await Promise.all([
      attemptFeedbackOperatorAlert(db, {
        feedbackId: 'fb-race',
        mailer: mailbox.binding,
        notifyTo: OPERATOR,
        notifyFrom: SENDER,
        now: t0,
      }),
      attemptFeedbackOperatorAlert(db, {
        feedbackId: 'fb-race',
        mailer: mailbox.binding,
        notifyTo: OPERATOR,
        notifyFrom: SENDER,
        now: t0,
      }),
    ])

    assert.equal(mailbox.sent.length, 1)
    assert.deepEqual(
      results.map(r => r._tag).sort(),
      ['Delivered', 'NotOwed'],
    )
  }
  finally {
    db.close()
  }
})

test('backs off exponentially up to 24 hours, logs overdue attempts, and delivers on recovery', async (t) => {
  const db = sqliteDatabase()
  const mailbox = createMailbox('fail')
  const warnings: unknown[][] = []
  const errors: unknown[][] = []
  t.mock.method(console, 'warn', (...args: unknown[]) => warnings.push(args))
  t.mock.method(console, 'error', (...args: unknown[]) => errors.push(args))

  let clock = new Date('2026-12-14T00:00:00.000Z').getTime()
  try {
    db.insertRow({
      id: 'fb-backoff',
      path: '/guide/guides/config',
      comment: 'Config example uses an outdated option name.',
      metadata: JSON.stringify({
        operatorAlert: owedFeedbackOperatorAlert('site', new Date(clock)),
      }),
    })

    // Attempt 1 (inline): fails -> nextAttemptAt = t + 10m
    const first = await attemptFeedbackOperatorAlert(db, {
      feedbackId: 'fb-backoff',
      mailer: mailbox.binding,
      notifyTo: OPERATOR,
      notifyFrom: SENDER,
      now: new Date(clock),
    })
    assert.equal(first._tag, 'Retrying')
    assert.equal(first.attempts, 1)

    // Before 10m: NotDue
    const tooEarly = await attemptFeedbackOperatorAlert(db, {
      feedbackId: 'fb-backoff',
      mailer: mailbox.binding,
      notifyTo: OPERATOR,
      notifyFrom: SENDER,
      now: new Date(clock + 9 * MINUTE),
    })
    assert.deepEqual(tooEarly, { _tag: 'NotDue' })

    // Expected delays after attempts 1..9: 10m, 20m, 40m, 80m, 160m, 320m, 640m, 1280m, 1440m (24h cap)
    const expectedDelays = [
      10,
      20,
      40,
      80,
      160,
      320,
      640,
      1280,
      1440,
    ].map(m => m * MINUTE)
    for (let i = 0; i < expectedDelays.length; i++) {
      const meta = db.readMetadata('fb-backoff') as { operatorAlert: { nextAttemptAt: number, attempts: number } }
      assert.equal(meta.operatorAlert.nextAttemptAt - clock, expectedDelays[i], `delay after attempt ${i + 1}`)
      clock = meta.operatorAlert.nextAttemptAt
      const res = await attemptFeedbackOperatorAlert(db, {
        feedbackId: 'fb-backoff',
        mailer: mailbox.binding,
        notifyTo: OPERATOR,
        notifyFrom: SENDER,
        now: new Date(clock),
      })
      assert.equal(res._tag, 'Retrying')
      assert.equal(res.attempts, i + 2)
    }

    // Attempt 9 and 10 had owed.attempts >= 8 so overdue error was logged.
    assert.ok(errors.length >= 2, `expected overdue error logs, got ${errors.length}`)
    assert.ok(warnings.length >= 10)

    // Cap stays at 24h after attempt 10.
    const cappedMeta = db.readMetadata('fb-backoff') as { operatorAlert: { nextAttemptAt: number } }
    assert.equal(cappedMeta.operatorAlert.nextAttemptAt - clock, 24 * HOUR)

    // Recover and deliver via sweep.
    mailbox.mode = 'deliver'
    clock = cappedMeta.operatorAlert.nextAttemptAt
    const sweep = await sweepDueFeedbackAlerts(db, {
      mailer: mailbox.binding,
      notifyTo: OPERATOR,
      notifyFrom: SENDER,
      now: new Date(clock),
    })
    assert.deepEqual(sweep, {
      selected: 1,
      delivered: 1,
      retrying: 0,
      unreadable: 0,
    })
    assert.equal(mailbox.sent.length, 1)
  }
  finally {
    db.close()
  }
})

test('malformed metadata JSON is skipped safely while valid due rows still deliver', async (t) => {
  const db = sqliteDatabase()
  const mailbox = createMailbox()
  const warnings: unknown[][] = []
  t.mock.method(console, 'warn', (...args: unknown[]) => warnings.push(args))

  const t0 = new Date('2026-12-14T00:00:00.000Z')
  try {
    // Malformed JSON row
    db.insertRow({
      id: 'fb-bad-json',
      path: '/docs',
      comment: 'Old broken metadata row.',
      metadata: '{not valid json',
    })
    // Legacy row without operatorAlert marker
    db.insertRow({
      id: 'fb-legacy',
      path: '/guide',
      comment: 'Legacy feedback before alerts existed.',
      metadata: JSON.stringify({ toolId: 'legacy' }),
    })
    // Valid owed row due now
    db.insertRow({
      id: 'fb-valid',
      path: '/api-doc',
      comment: 'Please clarify the hook return type.',
      metadata: JSON.stringify({
        operatorAlert: owedFeedbackOperatorAlert('site', t0),
      }),
    })

    assert.equal(await countUnreadableFeedbackRows(db), 1)
    assert.deepEqual(
      await selectDueFeedbackAlerts(db, new Date(t0.getTime() + 15 * MINUTE)),
      ['fb-valid'],
    )

    // Direct attempt on malformed row returns NotOwed cleanly
    const badAttempt = await attemptFeedbackOperatorAlert(db, {
      feedbackId: 'fb-bad-json',
      mailer: mailbox.binding,
      notifyTo: OPERATOR,
      notifyFrom: SENDER,
      now: new Date(t0.getTime() + 15 * MINUTE),
    })
    assert.deepEqual(badAttempt, { _tag: 'NotOwed' })

    const sweep = await sweepDueFeedbackAlerts(db, {
      mailer: mailbox.binding,
      notifyTo: OPERATOR,
      notifyFrom: SENDER,
      now: new Date(t0.getTime() + 15 * MINUTE),
    })
    assert.deepEqual(sweep, {
      selected: 1,
      delivered: 1,
      retrying: 0,
      unreadable: 1,
    })
    assert.equal(mailbox.sent.length, 1)
    assert.equal(warnings.length, 1)
  }
  finally {
    db.close()
  }
})

test('inline delivery failure never throws and leaves the feedback row queued for retry', async (t) => {
  const db = sqliteDatabase()
  const mailbox = createMailbox('fail')
  t.mock.method(console, 'warn', () => {})

  const t0 = new Date('2026-12-14T00:00:00.000Z')
  try {
    db.insertRow({
      id: 'fb-inline-fail',
      path: '/tools/cwv-checker',
      comment: 'The chart overlaps on narrow mobile screens.',
      metadata: JSON.stringify({
        toolId: 'cwv-check',
        operatorAlert: owedFeedbackOperatorAlert('tool', t0),
      }),
    })

    // Mailer throws
    await assert.doesNotReject(() => deliverFeedbackAlertInline(db, {
      feedbackId: 'fb-inline-fail',
      mailer: mailbox.binding,
      notifyTo: OPERATOR,
      notifyFrom: SENDER,
      now: t0,
    }))

    // Row remains stored and Owed with lastError recorded
    const stored = db.readMetadata('fb-inline-fail') as { operatorAlert: { _tag: string, attempts: number, lastError?: string } }
    assert.equal(stored.operatorAlert._tag, 'Owed')
    assert.equal(stored.operatorAlert.attempts, 1)
    assert.match(stored.operatorAlert.lastError ?? '', /unavailable/)

    // Even if the DB throws during inline delivery, inline helper still does not throw
    const brokenDb: FeedbackAlertDatabase = {
      prepare: () => ({
        bind: () => ({
          first: () => Promise.reject(new Error('D1 reset')),
          all: () => Promise.reject(new Error('D1 reset')),
          run: () => Promise.reject(new Error('D1 reset')),
        }),
      }),
    }
    await assert.doesNotReject(() => deliverFeedbackAlertInline(brokenDb, {
      feedbackId: 'fb-inline-fail',
      mailer: mailbox.binding,
      notifyTo: OPERATOR,
      notifyFrom: SENDER,
      now: t0,
    }))

    // Scheduled sweep later succeeds once mailer recovers
    mailbox.mode = 'deliver'
    const sweep = await sweepDueFeedbackAlerts(db, {
      mailer: mailbox.binding,
      notifyTo: OPERATOR,
      notifyFrom: SENDER,
      now: new Date(t0.getTime() + 15 * MINUTE),
    })
    assert.equal(sweep.delivered, 1)
    assert.equal(mailbox.sent.length, 1)
  }
  finally {
    db.close()
  }
})

test('missing EMAIL binding or recipient stays Owed and records the reason', async (t) => {
  const db = sqliteDatabase()
  t.mock.method(console, 'warn', () => {})

  const t0 = new Date('2026-12-14T00:00:00.000Z')
  try {
    db.insertRow({
      id: 'fb-no-mailer',
      path: '/api-doc',
      comment: 'Missing binding should record a retryable error.',
      metadata: JSON.stringify({
        operatorAlert: owedFeedbackOperatorAlert('site', t0),
      }),
    })

    const res = await attemptFeedbackOperatorAlert(db, {
      feedbackId: 'fb-no-mailer',
      mailer: undefined,
      notifyTo: OPERATOR,
      notifyFrom: SENDER,
      now: t0,
    })

    assert.equal(res._tag, 'Retrying')
    assert.match(res.error, /EMAIL binding/)
    const stored = db.readMetadata('fb-no-mailer') as { operatorAlert: { _tag: string, attempts: number, lastError?: string } }
    assert.equal(stored.operatorAlert._tag, 'Owed')
    assert.equal(stored.operatorAlert.attempts, 1)
  }
  finally {
    db.close()
  }
})
