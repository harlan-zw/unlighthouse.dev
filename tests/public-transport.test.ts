import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.endsWith('/public-transport'))
      return next(`${specifier}.ts`, context)
    return next(specifier, context)
  },
})

const { createHostnameResolver } = await import('../server/utils/public-transport.ts')
const { publicFetch } = await import('../server/utils/public-fetch.ts')

test('deduplicates concurrent DNS lookups and reuses cached answers within TTL', async () => {
  let lookups = 0
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })

  const resolveHostname = createHostnameResolver(async () => {
    lookups++
    await gate
    return ['93.184.216.34']
  }, {
    ttlMs: 60_000,
    now: () => 1_000,
  })

  const pending = Promise.all([
    resolveHostname('example.com'),
    resolveHostname('EXAMPLE.COM.'),
    resolveHostname('example.com'),
  ])
  release()
  const results = await pending

  assert.equal(lookups, 1)
  assert.deepEqual(results, [
    ['93.184.216.34'],
    ['93.184.216.34'],
    ['93.184.216.34'],
  ])

  // Mutating a returned array must not corrupt subsequent cached reads.
  results[0]!.push('127.0.0.1')
  assert.deepEqual(await resolveHostname('example.com'), ['93.184.216.34'])
  assert.equal(lookups, 1)
})

test('re-resolves after TTL expires and evicts least-recently-used entries', async () => {
  let now = 1_000
  const calls: string[] = []
  const resolveHostname = createHostnameResolver(async (host) => {
    calls.push(host)
    return ['93.184.216.34']
  }, {
    ttlMs: 5_000,
    maxEntries: 2,
    now: () => now,
  })

  await resolveHostname('a.example')
  await resolveHostname('b.example')
  // Touch a.example so b.example becomes the oldest entry.
  await resolveHostname('a.example')
  await resolveHostname('c.example')
  await resolveHostname('a.example')
  await resolveHostname('b.example')

  assert.deepEqual(calls, [
    'a.example',
    'b.example',
    'c.example',
    'b.example',
  ])

  now += 5_000
  await resolveHostname('a.example')
  assert.deepEqual(calls, [
    'a.example',
    'b.example',
    'c.example',
    'b.example',
    'a.example',
  ])
})

test('does not cache lookup errors or empty answers', async () => {
  let attempts = 0
  const resolveHostname = createHostnameResolver(async () => {
    attempts++
    if (attempts === 1)
      throw new Error('temporary dns failure')
    if (attempts === 2)
      return []
    return ['93.184.216.34']
  }, {
    ttlMs: 60_000,
    now: () => 1_000,
  })

  await assert.rejects(resolveHostname('flaky.example'), /temporary dns failure/)
  assert.deepEqual(await resolveHostname('flaky.example'), [])
  assert.deepEqual(await resolveHostname('flaky.example'), ['93.184.216.34'])
  assert.equal(attempts, 3)
})

test('publicFetch still blocks private IPs when served from the hostname cache', async () => {
  let lookups = 0
  const resolveHostname = createHostnameResolver(async () => {
    lookups++
    return ['93.184.216.34', '127.0.0.1']
  }, {
    ttlMs: 60_000,
    now: () => 1_000,
  })

  for (let i = 0; i < 2; i++) {
    let contacted = false
    await assert.rejects(publicFetch('https://dummy.example', {}, {
      resolveHostname,
      fetchDestination: async () => {
        contacted = true
        return new Response()
      },
    }), /Blocked/)
    assert.equal(contacted, false)
  }
  assert.equal(lookups, 1)
})

test('caps cache expiry at the shortest returned DNS record TTL', async () => {
  let now = 1_000
  let lookups = 0
  const resolveHostname = createHostnameResolver(async () => {
    lookups++
    if (lookups === 1) {
      return [
        { address: '93.184.216.34', ttl: 5 },
        { address: '2001:db8::1', ttl: 30 },
      ]
    }
    return [
      { address: '198.51.100.7', ttl: 300 },
    ]
  }, {
    ttlMs: 60_000,
    now: () => now,
  })

  assert.deepEqual(await resolveHostname('short-ttl.example'), ['93.184.216.34', '2001:db8::1'])
  now += 4_999
  assert.deepEqual(await resolveHostname('short-ttl.example'), ['93.184.216.34', '2001:db8::1'])
  assert.equal(lookups, 1)

  now += 1
  assert.deepEqual(await resolveHostname('short-ttl.example'), ['198.51.100.7'])
  assert.equal(lookups, 2)

  // A record TTL longer than ttlMs stays capped at ttlMs.
  now += 59_999
  assert.deepEqual(await resolveHostname('short-ttl.example'), ['198.51.100.7'])
  assert.equal(lookups, 2)

  now += 1
  assert.deepEqual(await resolveHostname('short-ttl.example'), ['198.51.100.7'])
  assert.equal(lookups, 3)
})

test('does not cache records with zero, negative, or non-finite TTL while deduplicating in-flight lookups', async () => {
  let lookups = 0
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })

  const resolveHostname = createHostnameResolver(async () => {
    lookups++
    if (lookups === 1) {
      await gate
      return [
        { address: '93.184.216.34', ttl: 0 },
        { address: '2001:db8::1', ttl: 30 },
      ]
    }
    if (lookups === 2) {
      return [
        { address: '198.51.100.7', ttl: -5 },
      ]
    }
    if (lookups === 3) {
      return [
        { address: '198.51.100.8', ttl: Number.NaN },
      ]
    }
    return [
      { address: '198.51.100.9', ttl: 10 },
    ]
  }, {
    ttlMs: 60_000,
    now: () => 1_000,
  })

  const pending = Promise.all([
    resolveHostname('zero-ttl.example'),
    resolveHostname('zero-ttl.example'),
  ])
  release()
  assert.deepEqual(await pending, [
    ['93.184.216.34', '2001:db8::1'],
    ['93.184.216.34', '2001:db8::1'],
  ])
  assert.equal(lookups, 1)

  assert.deepEqual(await resolveHostname('zero-ttl.example'), ['198.51.100.7'])
  assert.deepEqual(await resolveHostname('zero-ttl.example'), ['198.51.100.8'])
  assert.deepEqual(await resolveHostname('zero-ttl.example'), ['198.51.100.9'])
  assert.deepEqual(await resolveHostname('zero-ttl.example'), ['198.51.100.9'])
  assert.equal(lookups, 4)
})

test('measures record TTL from lookup start so slow lookups do not extend expiry', async () => {
  let now = 1_000
  let lookups = 0
  const resolveHostname = createHostnameResolver(async () => {
    lookups++
    if (lookups === 1) {
      now += 3_000
      return [
        { address: '93.184.216.34', ttl: 5 },
      ]
    }
    now += 6_000
    return [
      { address: '198.51.100.7', ttl: 5 },
    ]
  }, {
    ttlMs: 60_000,
    now: () => now,
  })

  assert.deepEqual(await resolveHostname('slow.example'), ['93.184.216.34'])
  // Lookup started at 1_000 and finished at 4_000; a 5s TTL expires at 6_000.
  now = 5_999
  assert.deepEqual(await resolveHostname('slow.example'), ['93.184.216.34'])
  assert.equal(lookups, 1)

  now = 6_000
  assert.deepEqual(await resolveHostname('slow.example'), ['198.51.100.7'])
  assert.equal(lookups, 2)

  // The second lookup took 6s for a 5s TTL, so it is already expired and must not be cached.
  assert.deepEqual(await resolveHostname('slow.example'), ['198.51.100.7'])
  assert.equal(lookups, 3)
})
