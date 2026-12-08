import type { ErrorReport, ReportPolicy } from '@harlan-zw/nuxt-sentry/server'
import assert from 'node:assert/strict'
import test from 'node:test'
import { decideReport } from '@harlan-zw/nuxt-sentry/server'
import { describeCruxFailure } from '../shared/crux-request.ts'
import { describePsiFailure } from '../shared/psi-request.ts'
import {
  CARBONADS_SCRIPT_ELEMENT_RE,
  CARBONADS_VENDOR_ORIGIN_RE,
  EXPECTED_UPSTREAM_FAILURE_MESSAGE_RE,
  OG_IMAGE_404_MESSAGE_RE,
  STACKLESS_FETCH_FAILURE_MESSAGE_RE,
  STACKLESS_NETWORK_ERROR_MESSAGE_RE,
  STACKLESS_NON_ERROR_REJECTION_DROP_RULE,
  SUFFIXED_FETCH_FAILURE_MESSAGE_RE,
  VENDOR_FRAME_FETCH_FAILURE_DENY_RE,
} from '../shared/sentry.ts'

const upstreamErrors = [
  Object.assign(new Error('rate limited'), {
    response: { status: 429 },
  }),
  Object.assign(new Error('bad request'), {
    response: { status: 400 },
  }),
  Object.assign(new Error('fetch failed'), {
    response: { status: 500 },
  }),
  new Error('fetch failed'),
]

test('drops every PageSpeed Insights failure this site raises', () => {
  for (const error of upstreamErrors)
    assert.match(describePsiFailure(error).message, EXPECTED_UPSTREAM_FAILURE_MESSAGE_RE)
})

test('drops every Chrome UX Report failure this site raises', () => {
  for (const error of upstreamErrors)
    assert.match(describeCruxFailure(error).message, EXPECTED_UPSTREAM_FAILURE_MESSAGE_RE)
})

test('keeps a defect in this site', () => {
  assert.doesNotMatch('Cannot read properties of undefined', EXPECTED_UPSTREAM_FAILURE_MESSAGE_RE)
})

/** The client Report Policy this site configures, resolved the way the module resolves it. */
const clientPolicy: ReportPolicy = {
  scope: 'client',
  dataCollection: 'scrubbed',
  dropStatus: [],
  dropTransient: false,
  ignoreErrors: [
    {
      _tag: 'pattern',
      source: CARBONADS_SCRIPT_ELEMENT_RE.source,
      flags: CARBONADS_SCRIPT_ELEMENT_RE.flags,
    },
    {
      _tag: 'pattern',
      source: SUFFIXED_FETCH_FAILURE_MESSAGE_RE.source,
      flags: SUFFIXED_FETCH_FAILURE_MESSAGE_RE.flags,
    },
    {
      _tag: 'pattern',
      source: OG_IMAGE_404_MESSAGE_RE.source,
      flags: OG_IMAGE_404_MESSAGE_RE.flags,
    },
  ],
  dropStacklessErrors: [
    {
      _tag: 'pattern',
      source: STACKLESS_FETCH_FAILURE_MESSAGE_RE.source,
      flags: STACKLESS_FETCH_FAILURE_MESSAGE_RE.flags,
    },
    {
      _tag: 'pattern',
      source: STACKLESS_NETWORK_ERROR_MESSAGE_RE.source,
      flags: STACKLESS_NETWORK_ERROR_MESSAGE_RE.flags,
    },
    {
      _tag: 'pattern',
      source: STACKLESS_NON_ERROR_REJECTION_DROP_RULE.source,
      flags: STACKLESS_NON_ERROR_REJECTION_DROP_RULE.flags,
    },
  ],
  dropBreadcrumbMessages: [],
  denyUrls: [
    {
      _tag: 'pattern',
      source: CARBONADS_VENDOR_ORIGIN_RE.source,
      flags: CARBONADS_VENDOR_ORIGIN_RE.flags,
    },
    {
      _tag: 'pattern',
      source: VENDOR_FRAME_FETCH_FAILURE_DENY_RE.source,
      flags: VENDOR_FRAME_FETCH_FAILURE_DENY_RE.flags,
    },
  ],
  secretKeys: [],
}

function errorReport(type: string, value: string, frames: Array<{ filename: string }>): ErrorReport {
  return {
    exception: {
      values: [
        {
          type,
          value,
          stacktrace: { frames },
        },
      ],
    },
  }
}

test('drops the controlled npm rate limit and keeps unrelated failures', () => {
  const policy: ReportPolicy = {
    ...clientPolicy,
    scope: 'server',
    ignoreErrors: [
      {
        _tag: 'pattern',
        source: EXPECTED_UPSTREAM_FAILURE_MESSAGE_RE.source,
        flags: EXPECTED_UPSTREAM_FAILURE_MESSAGE_RE.flags,
      },
    ],
  }
  const report = errorReport('Error', 'npm downloads are rate limited right now. Try again later.', [])

  assert.deepEqual(decideReport(report, undefined, policy), { _tag: 'drop', rule: 'ignore-message' })

  for (const message of [
    'npm request failed',
    'npm downloads returned invalid data',
    'Cannot read properties of undefined',
    '[GET] https://another-provider.example: 429 Too Many Requests',
  ]) {
    assert.deepEqual(decideReport(errorReport('Error', message, []), undefined, policy), { _tag: 'send' })
  }
})

test('drops the app manifest fetch failure that carries no stack', () => {
  const decision = decideReport(errorReport('TypeError', 'Failed to fetch', []), undefined, clientPolicy)

  assert.deepEqual(decision, { _tag: 'drop', rule: 'stackless-message' })
})

test('keeps the same failure when a stack names site code', () => {
  const report = errorReport('TypeError', 'Failed to fetch', [
    { filename: 'https://unlighthouse.dev/_nuxt/entry.js' },
  ])

  assert.deepEqual(decideReport(report, undefined, clientPolicy), { _tag: 'send' })
})

// UNLIGHTHOUSE-R is the same manifest poll fetch failure, sighted with frames present. After
// symbolication every frame is vendored module code: Sentry's own wrappers, Nuxt's
// check-outdated-build plugin, and its manifest composables. No frame names site code, so
// the report cannot be acted on, and the stackless gate never fires because frames exist.
const manifestPollVendorFrames = [
  '../../../node_modules/.pnpm/@sentry+browser@10.73.0/node_modules/@sentry/browser/build/npm/esm/prod/helpers.js',
  '../../../node_modules/.pnpm/nuxt@4.7.0_44a703530e2d50518712f09f06b351f9/node_modules/nuxt/dist/app/plugins/check-outdated-build.client.js',
  '../../../node_modules/.pnpm/nuxt@4.7.0_44a703530e2d50518712f09f06b351f9/node_modules/nuxt/dist/app/composables/manifest.js',
  '../../../node_modules/.pnpm/@sentry+core@10.73.0/node_modules/@sentry/core/build/esm/instrument/fetch.js',
]

test('drops the manifest poll fetch failure whose every frame is vendored module code', () => {
  const report = errorReport('TypeError', 'Failed to fetch', manifestPollVendorFrames.map(filename => ({ filename })))

  assert.deepEqual(decideReport(report, undefined, clientPolicy), { _tag: 'drop', rule: 'deny-url' })
})

test('keeps a vendored fetch failure that names one site chunk frame', () => {
  const report = errorReport('TypeError', 'Failed to fetch', [
    ...manifestPollVendorFrames.map(filename => ({ filename })),
    { filename: 'https://unlighthouse.dev/_nuxt/entry.js' },
  ])

  assert.deepEqual(decideReport(report, undefined, clientPolicy), { _tag: 'send' })
})

// UNLIGHTHOUSE-M is a vendor fetch failure whose message carries the host it tried, and
// whose frames arrive anonymous. The frame is present but names no file, so the stackless
// rule's empty frame list never fires.
test('drops the host suffixed fetch failure whose frames are anonymous', () => {
  const report: ErrorReport = {
    exception: {
      values: [
        {
          type: 'TypeError',
          value: 'Failed to fetch (selnor.fun)',
          stacktrace: {
            frames: [{}],
          },
        },
      ],
    },
  }

  assert.deepEqual(decideReport(report, undefined, clientPolicy), { _tag: 'drop', rule: 'ignore-message' })
})

// Firefox words a same-origin fetch failure with the full site URL in the message,
// e.g. `TypeError: Failed to fetch (https://unlighthouse.dev/_api/measure)`. A real
// site fetch error can carry anonymous frames too, and it is a defect here, so it
// must still report.
test('keeps a site origin fetch failure whose frames are anonymous', () => {
  const report: ErrorReport = {
    exception: {
      values: [
        {
          type: 'TypeError',
          value: 'Failed to fetch (https://unlighthouse.dev/_api/measure)',
          stacktrace: {
            frames: [{}],
          },
        },
      ],
    },
  }

  assert.deepEqual(decideReport(report, undefined, clientPolicy), { _tag: 'send' })
})

// UNLIGHTHOUSE-N is the og-image resolve route answering a visitor's probe of the
// `/test` path. The route fetched the path, Nitro answered 404, and the route raised
// that answer as its own message. A stack is present, so the message rule alone drops
// it. The tail words the reason differently per fetch path, so both wordings must drop.
test('drops the og-image fetch failure a visitor probe raises', () => {
  const probes = [
    '[Nuxt OG Image] Failed to fetch /test: unknown error',
    '[Nuxt OG Image] Failed to fetch /guide/social.png: Cannot find any path matching "/guide/social.png".',
  ]

  for (const value of probes) {
    const report: ErrorReport = {
      exception: {
        values: [
          {
            type: 'Error',
            value,
            stacktrace: {
              frames: [
                { filename: 'https://unlighthouse.dev/_nuxt/server/chunks/resolve.js' },
              ],
            },
          },
        ],
      },
    }

    assert.deepEqual(decideReport(report, undefined, clientPolicy), { _tag: 'drop', rule: 'ignore-message' })
  }
})

// The resolve route words a page that loaded without the og:image meta as its own 404
// too. That failure names missing site metadata, so this pattern must not drop it.
test('keeps the og-image meta miss a real page raises', () => {
  const report: ErrorReport = {
    exception: {
      values: [
        {
          type: 'Error',
          value: '[Nuxt OG Image] No <meta property="og:image"> found on /guide.',
          stacktrace: {
            frames: [
              { filename: 'https://unlighthouse.dev/_nuxt/server/chunks/resolve.js' },
            ],
          },
        },
      ],
    },
  }

  assert.deepEqual(decideReport(report, undefined, clientPolicy), { _tag: 'send' })
})

test('drops the plain-http network error that carries no stack', () => {
  const decision = decideReport(errorReport('NetworkError', 'A network error occurred.', []), undefined, clientPolicy)

  assert.deepEqual(decision, { _tag: 'drop', rule: 'stackless-message' })
})

test('keeps the same network error when a stack names site code', () => {
  const report = errorReport('NetworkError', 'A network error occurred.', [
    { filename: 'https://unlighthouse.dev/_nuxt/entry.js' },
  ])

  assert.deepEqual(decideReport(report, undefined, clientPolicy), { _tag: 'send' })
})

// UNLIGHTHOUSE-D is a DOMException with code 19, which Sentry labels `Error`, so the
// message it matches carries an extra `Error: ` prefix over the sighting above.
test('drops the DOMException network error that carries no stack', () => {
  const decision = decideReport(errorReport('Error', 'NetworkError: A network error occurred.', []), undefined, clientPolicy)

  assert.deepEqual(decision, { _tag: 'drop', rule: 'stackless-message' })
})

test('keeps the DOMException network error when a stack names site code', () => {
  const report = errorReport('Error', 'NetworkError: A network error occurred.', [
    { filename: 'https://unlighthouse.dev/_nuxt/entry.js' },
  ])

  assert.deepEqual(decideReport(report, undefined, clientPolicy), { _tag: 'send' })
})

/** A rejection whose captured value is not an `Error`, the way Sentry serializes it. */
function nonErrorRejectionReport(type: string, value: string, frames: Array<{ filename: string }> = []): ErrorReport {
  return {
    exception: {
      values: [
        {
          type,
          value,
          stacktrace: { frames },
        },
      ],
    },
  }
}

/** The client report the Carbon Ads vendor script raises when an ad blocker removed its tag. */
function carbonAdsFailureReport(): ErrorReport {
  return {
    exception: {
      values: [
        {
          type: 'TypeError',
          value: 'null is not an object (evaluating \'document.getElementById("_carbonads_js").src\')',
          stacktrace: { frames: [] },
        },
      ],
    },
  }
}

test('drops the Carbon Ads non-Error rejections that carry no stack', () => {
  const customEvent = nonErrorRejectionReport(
    'CustomEvent',
    'Event `CustomEvent` (type=unhandledrejection) captured as promise rejection',
  )
  const plainObject = nonErrorRejectionReport(
    'UnhandledRejection',
    'Object captured as promise rejection with keys: [object has no keys]',
  )

  for (const report of [customEvent, plainObject])
    assert.deepEqual(decideReport(report, undefined, clientPolicy), { _tag: 'drop', rule: 'stackless-message' })
})

test('keeps the same rejection when a stack names site code', () => {
  const report = nonErrorRejectionReport(
    'UnhandledRejection',
    'Object captured as promise rejection with keys: [object has no keys]',
    [
      { filename: 'https://unlighthouse.dev/_nuxt/entry.js' },
    ],
  )

  assert.deepEqual(decideReport(report, undefined, clientPolicy), { _tag: 'send' })
})

test('drops the carbon ads element failure an ad blocker raises', () => {
  const decision = decideReport(carbonAdsFailureReport(), undefined, clientPolicy)

  assert.deepEqual(decision, { _tag: 'drop', rule: 'ignore-message' })
})

test('keeps a site defect whose null element read never names the carbon ad', () => {
  const report: ErrorReport = {
    exception: {
      values: [
        {
          type: 'TypeError',
          value: 'Cannot read properties of null (reading \'src\')',
          stacktrace: {
            frames: [
              { filename: 'https://unlighthouse.dev/_nuxt/entry.js' },
            ],
          },
        },
      ],
    },
  }

  assert.deepEqual(decideReport(report, undefined, clientPolicy), { _tag: 'send' })
})

/**
 * The same vendor failure as the Safari report above, worded the way Chrome's V8 words it.
 * V8 omits the evaluated expression from the message, so the message never names the
 * element id and only the stack frame names the vendor origin.
 */
function carbonAdsChromeFailureReport(): ErrorReport {
  return {
    exception: {
      values: [
        {
          type: 'TypeError',
          value: 'Cannot read properties of null (reading \'src\')',
          stacktrace: {
            frames: [
              {
                filename: 'https://cdn.carbonads.com/carbon.js?serve=CW7DTKJL&placement=unlighthousedev',
              },
            ],
          },
        },
      ],
    },
  }
}

test('drops the chrome worded carbon ads failure whose every frame is vendor side', () => {
  const decision = decideReport(carbonAdsChromeFailureReport(), undefined, clientPolicy)

  assert.deepEqual(decision, { _tag: 'drop', rule: 'deny-url' })
})
