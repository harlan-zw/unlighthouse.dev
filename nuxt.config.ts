import { fileURLToPath } from 'node:url'
import { defineNuxtConfig } from 'nuxt/config'
import { resolve } from 'pathe'
import { prepareAgentSkillResources } from './build/agent-skill-resources.ts'
import { gray, logger } from './logger.ts'
import { CLOUDFLARE_REQUIRED_SECRETS } from './shared/cloudflare.ts'
import { disableEntryDynamicPrefetch } from './shared/deferred-prefetch.ts'
import { optimizeCloudflareRoutes } from './shared/routes-exclude.ts'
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
} from './shared/sentry.ts'
import { docsPageRoutes, isDocsPageCollection, uncoveredDocsPaths } from './utils/docs-sections.ts'
import { BETA_DUPLICATE_SITEMAP_EXCLUDES } from './utils/docs-version.ts'

// workerd installs its Node-compatible `console` as soon as anything in the
// bundle imports `node:console` (undici, via node-fetch-native, does). That
// console declares `createTask` but throws ERR_METHOD_NOT_IMPLEMENTED when it
// is called. `hookable` feature-detects the property once at module scope and
// then calls it on every hook, so every non-prerendered route returned a 500.
//
// The swap happens at link time, so no import ordering avoids it and a Nitro
// plugin runs far too late. This banner is the only code that runs before
// hookable's module body. It probes the method and, when the probe throws,
// removes it so hookable's detection fails and it uses its own no-op runner.
// Wrapped in an IIFE: a bare `var` at chunk scope collides with Terser's own
// minified bindings and fails the build.
const workerdConsoleTaskFix = `;(function(){try{var c=globalThis.console;if(c&&typeof c.createTask==="function"&&!c.__ctProbed){c.__ctProbed=1;try{c.createTask("probe")}catch(e){c.createTask=void 0}}}catch(e){}})();`

// nuxt-ai-ready registers its own route rules for the agent skill artifact
// routes. Its default Cache-Control carries `s-maxage`, and Cloudflare
// disables stale serving while `s-maxage` is present. The host entries below
// reuse the module's exact header key, so defu precedence in
// `extendRouteRules` keeps this value over the module's.
const AGENT_SKILL_CACHE_CONTROL = 'public, max-age=3600, stale-while-revalidate=86400'
const AGENT_SKILL_CACHE_ROUTES = [
  '/SKILL.md',
  '/skills/unlighthouse/SKILL.md',
  '/.well-known/agent-skills/unlighthouse/SKILL.md',
  '/.well-known/agent-skills/index.json',
] as const

export default defineNuxtConfig({
  extends: ['./layers/tools', './layers/admin'],

  image: {
    providers: {
      none: { provider: 'none' },
    },
  },

  nuxtDx: {
    report: true,
  },

  nuxtSentry: {
    dsn: 'https://51433a56963f6765e73969dbca31337e@o4510507748163584.ingest.us.sentry.io/4511887362555904',
    project: 'unlighthouse',
    policy: {
      // Every failure upstream of this site that it raises on purpose: a PageSpeed
      // Insights or Chrome UX Report outage, and either page weight answer for a
      // measured site that is the condition itself, one that did not load and one
      // too large to read. None is a defect here, and they used to fill the
      // issue feed. The module reads no marker from `data`, so the Drop Rule
      // matches the message instead.
      ignoreErrors: [
        EXPECTED_UPSTREAM_FAILURE_MESSAGE_RE,
        // The Carbon Ads vendor script reads its own tag after an ad blocker
        // removed the node. The failure happens inside the vendor script and no
        // site code can fix it, so the report is noise here.
        CARBONADS_SCRIPT_ELEMENT_RE,
        // A vendor fetch failure can name its host in the message, e.g.
        // `TypeError: Failed to fetch (selnor.fun)`, and its frames arrive
        // anonymous. The stackless rule needs an empty frame list, so this
        // sighting drops on the message alone.
        SUFFIXED_FETCH_FAILURE_MESSAGE_RE,
        // A visitor probe of a path that does not exist makes the og-image
        // resolve route fetch it, then raise Nitro's 404 as its own message.
        // The report describes the probe, so no site code can act on it.
        OG_IMAGE_404_MESSAGE_RE,
      ],
      // Browser failures that arrive with no stack: the app manifest poll when the
      // network drops, a plain-http page load the browser rejects as a network error,
      // and the non-Error rejections Safari raises when the Carbon Ads script's fetch
      // fails. Matching the message alone would also drop the same failures raised
      // from site code, so these rules need the empty frame list as well.
      dropStacklessErrors: [
        STACKLESS_FETCH_FAILURE_MESSAGE_RE,
        STACKLESS_NETWORK_ERROR_MESSAGE_RE,
        STACKLESS_NON_ERROR_REJECTION_DROP_RULE,
      ],
      // The vendor origin that serves the Carbon Ads script. Message wording differs per
      // engine and V8 omits the evaluated expression, so the origin is the stable marker.
      // A report drops only when every frame matches, so site defects still report.
      denyUrls: [CARBONADS_VENDOR_ORIGIN_RE, VENDOR_FRAME_FETCH_FAILURE_DENY_RE],
    },
  },

  checkin: {
    external: {
      required: [
        'repository.git',
        'repository.ci',
        'site.deployment',
        'site.report',
        'site.activity',
        'cloudflare.workers',
        'sentry.site',
        'site.home',
        'site.tools',
        'site.docs',
        'site.glossary',
      ],
      prompts: [
        {
          id: 'site.feedback',
          prompt: `## Report fields

The shared report stores entries in \`results\`, each with \`id\` and \`result\`.
Read evidence only when the result contains it. Keep unavailable results visible.

| Name used above | Shared evidence |
| --- | --- |
| \`git\` | \`repository.git\` result evidence |
| \`deploy\` | \`site.deployment\` result evidence |
| \`ci\` | \`repository.ci\` result evidence |
| \`d1\` | \`site.activity\` result evidence |
| \`workers\` | \`cloudflare.workers\` result evidence |
| \`health.report\` | \`site.report\` result evidence \`report\` |
| Sentry | \`sentry.site\` result evidence |

Public-page checks are \`site.home\`, \`site.tools\`, \`site.docs\`, and \`site.glossary\`.
Exit 0 means complete passing checks. Exit 1 means warnings or failures. Exit 2 means incomplete coverage.

Feedback comes first. Use the mappings below. For every row in \`d1.feedbackSinceLastRun\`:
   - Quote the comment, name its \`path\`, and state what the user was trying to do.
   - Say whether it is a bug, a docs gap, a missing feature, or praise.
   - Propose one action. A comment with no proposed action is an unanswered user.
   - Check \`d1.feedbackOpenComments\` for older comments that never got an action, and carry them forward.
   - A thumbs-down with no comment is still a signal: name the path and check whether that page also appears in \`d1.toolErrorFingerprints\` or Sentry.
Include User feedback and Pulse sections with lookups, sessions, error rate, feedback totals, and new users. Keep quotes in private reports only; use anonymous summaries in published issues.`,
        },
        {
          id: 'site.health-analysis',
          prompt: `Verify these gates:
   - A failed public-page check is RED. A recovered request is a note.
   - Read the \`site.report\` result first. Unavailable means identity, freshness, coverage, or collection failed; it cannot support GREEN.
   - Read the \`site.health\` result in \`health.report.results\`. Its evidence holds the original status, reasons, warnings, and aggregate metrics.
   - Preserve Fail as RED and Warn as AMBER. Incomplete coverage remains visible alongside either verdict.
   - Read every \`ci.workflows\` state. \`failure\` means the gate is broken. \`pending\` after a prior failure must be followed until complete. \`missing\` is an observability gap.
   - \`workers.nonOk\` counts Worker exceptions. Compare them with unresolved IDs in the \`sentry.site\` result evidence.
   - \`deploy.latest.approxDeployedSha\` against \`origin/main\` shows unshipped work. Days of drift is a finding.`,
        },
        {
          id: 'site.anomalies',
          prompt: `Detect anomalies as steps, not levels:
   - Tool error rate: \`d1.tools24h\` against \`d1.toolsPrior6d\`. A rate that held all week is a known fault; the same rate appearing overnight is the lead.
   - Traffic: \`d1.tools24h.lookups\` and \`d1.sessions24h\` against the six-day baseline. A collapse means the tools broke silently.
   - Flag any tool with errors on a quarter or more of its recorded runs in \`d1.toolsByTool24h\`.
   - \`d1.toolErrorFingerprints[].error_queries\` counts distinct recorded queries per tool and error code over seven days. Most queries store hostnames. Check the window before relating this count to today's errors. A missing count leaves the spread unknown.
   - \`status\` is null for lookups written by a page load, so every rate is taken over \`statused\`, never over \`lookups\`.
   - \`d1.topQueries24h\` shows what people came to do. A query repeated by many sessions with errors is the highest-value fix on the page.`,
        },
      ],
      credentials: {
        sentry: {
          env: 'SENTRY_AUTH_TOKEN',
          files: [
            { path: '~/.sentryclirc', key: 'token' },
            { path: '.env.sentry-build-plugin', key: 'SENTRY_AUTH_TOKEN' },
          ],
        },
      },
      timeoutMs: 120_000,
      totalTimeoutMs: 180_000,
      save: {
        dir: 'docs/ops/checkins',
        baseline: 'daily',
        stateFile: 'state.json',
        timestampKey: 'lastRunAt',
      },
    },
  },

  modules: [
    '@harlan-zw/nuxt-checkin',
    '@harlan-zw/nuxt-cloudflare',
    '@harlan-zw/nuxt-dx',
    '@harlan-zw/nuxt-github-sponsors',
    '@nuxtjs/seo',
    '@comark/nuxt',
    '@nuxt/ui',
    [
      'motion-v/nuxt',
      { directives: true },
    ],
    '@harlan-zw/comark-content',
    '@vueuse/nuxt',
    '@nuxt/scripts',
    '@nuxt/image',
    '@sentry/nuxt/module',
    '@harlan-zw/nuxt-sentry',
    // '@nuxtjs/mcp-toolkit',
    'nuxt-auth-utils',
    async (_, nuxt) => {
      const resources = await prepareAgentSkillResources({
        sourceDir: resolve(nuxt.options.rootDir, 'skills/unlighthouse'),
        // Nuxt clears buildDir before Nitro copies public assets.
        outputDir: resolve(nuxt.options.rootDir, 'node_modules/.cache/unlighthouse/agent-skill-resources'),
      })
      nuxt.options.nitro.publicAssets ||= []
      nuxt.options.nitro.publicAssets.push(...resources.publicAssets)
      nuxt.options.routeRules ||= {}
      for (const route of resources.routes) {
        const existing = nuxt.options.routeRules[route]
        nuxt.options.routeRules[route] = {
          ...existing,
          headers: {
            ...existing?.headers,
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': AGENT_SKILL_CACHE_CONTROL,
          },
        }
      }
    },
    async (_, nuxt) => {
      nuxt.hooks.hook('nitro:init', (nitro) => {
        nitro.hooks.hook('compiled', async (_nitro) => {
          const sizes = await optimizeCloudflareRoutes(nitro.options.output.publicDir)
          if (sizes && sizes.before !== sizes.after) {
            logger.info(`Optimizing CloudFlare \`_routes.json\` ${gray(`(${100 - Math.round(sizes.after / sizes.before * 100)}% smaller)`)}`)
          }
        })
      })
    },
    // Docs render through scoped catch-all routes, one per docs section, so no
    // page matches every URL and `experimental.early404` can reject unknown paths.
    (_, nuxt) => {
      const docsPaths = new Set<string>()
      nuxt.hook('content:file:afterParse', ({ collection, content }) => {
        if (isDocsPageCollection(collection.name))
          docsPaths.add(content.path)
      })
      nuxt.hook('pages:extend', (pages) => {
        // `nuxt prepare` skips content ingestion, so it has no paths to check.
        if (!nuxt.options._prepare) {
          if (!docsPaths.size)
            throw new Error('No docs content was loaded. The docs route check needs the docs collections.')
          const uncovered = uncoveredDocsPaths(docsPaths)
          if (uncovered.length)
            throw new Error(`These docs paths have no route: ${uncovered.join(', ')}. Add their sections to DOCS_PAGE_SECTIONS in utils/docs-sections.ts.`)
        }
        pages.push(...docsPageRoutes(resolve(nuxt.options.srcDir, 'docs/DocsPage.vue')))
      })
    },
  ],

  nuxtCloudflare: {
    kvCache: { binding: 'CACHE' },
    requiredSecrets: CLOUDFLARE_REQUIRED_SECRETS,
  },

  // Every page that calls defineOgImage is prerendered, so the worker never
  // needs the runtime renderer. Shipping it anyway kept satori, resvg and the
  // yoga wasm bootstrap in the bundle, and /_og/d threw there for a crawler
  // that no page on this site ever links to.
  ogImage: {
    zeroRuntime: true,
    buildCache: { base: '.cache/og-image' },
    // Both docs versions can exceed the default render deadline during prerender.
    security: { renderTimeout: 60_000 },
  },

  robots: {
    disallow: ['/auth', '/admin'],
  },

  sitemap: {
    zeroRuntime: true,
    exclude: [
      '**/.navigation',
      '/api-doc',
      '/api-doc/config',
      '/api-doc/glossary',
      '/admin',
      '/admin/**',
      '/auth',
      '/auth/**',
      ...BETA_DUPLICATE_SITEMAP_EXCLUDES,
    ],
    xslColumns: [
      { label: 'URL', width: '100%' },
    ],
  },

  ui: {
    experimental: {
      componentDetection: true,
    },
    content: true,
  },

  experimental: {
    // Server-render `/404.html` at build time instead of emitting an empty SPA shell.
    prerenderErrorPages: true,
    // Return a 404 before rendering when no page route matches the path.
    early404: true,
  },

  aiReady: {
    database: {
      type: 'd1',
      bindingName: 'DB',
    },
    cron: true,
    runtimeSync: {
      ttl: 60 * 60,
    },
    contentSignal: { search: true, aiInput: true, aiTrain: true },
    llmsTxt: {
      directive: { html: true },
    },
    // Publishes `skills/unlighthouse/SKILL.md`: the discovery index with a
    // digest, `/skills/unlighthouse/SKILL.md`, `/SKILL.md`, and an llms.txt
    // section. Vendored from the unlighthouse package; see its source.json.
    agentSkills: {
      dir: 'skills',
    },
  },

  // Only the private `/admin` page reads `useUserSession()`, so skip the
  // per-request SSR `/api/_auth/session` fetch on dynamic SSR and 404 renders.
  auth: {
    loadStrategy: 'client-only',
  },

  skewProtection: {
    updateStrategy: 'ws',
    reloadStrategy: 'idle',
    connectionTracking: true,
    routeTracking: true,
    ipTracking: true,
  },

  runtimeConfig: {
    githubSponsors: {
      // Empty on purpose. The Worker secret binding NUXT_GITHUB_SPONSORS_TOKEN
      // supplies it at runtime. A token read at build time is baked into the
      // deployed bundle, and `@harlan-zw/nuxt-cloudflare` fails the build for it.
      token: '',
    },
    oauth: {
      github: {
        redirectURL: '', // NUXT_OAUTH_GITHUB_REDIRECT_URL
        clientId: '', // NUXT_OAUTH_GITHUB_CLIENT_ID
        clientSecret: '', // NUXT_OAUTH_GITHUB_CLIENT_SECRET
      },
    },
    session: {
      maxAge: 60 * 60 * 24 * 7, // 7 days
      cookie: {
        sameSite: 'lax',
        secure: true,
      },
    },
    emailOctopusToken: '', // NUXT_EMAIL_OCTOPUS_TOKEN
    githubAccessToken: '', // NUXT_GITHUB_ACCESS_TOKEN
    githubAuthToken: '', // NUXT_GITHUB_AUTH_TOKEN
    githubAuthClientId: '', // NUXT_GITHUB_AUTH_CLIENT_ID
    githubAuthClientSecret: '', // NUXT_GITHUB_AUTH_CLIENT_SECRET
    googleApiToken: '', // NUXT_GOOGLE_API_TOKEN (PageSpeed Insights)
    cloudflareAccountId: '', // NUXT_CLOUDFLARE_ACCOUNT_ID
    cloudflareAnalyticsApiToken: '', // NUXT_CLOUDFLARE_ANALYTICS_API_TOKEN
    feedbackNotifyTo: 'harlan@harlanzw.com',
    feedbackNotifyFrom: 'feedback@inbox.harlanzw.com',
    public: {
      // moduleDeps: pkgJson.dependencies,
      // version: pkgJson.version,
    },
  },

  githubSponsors: {
    login: 'harlan-zw',
    route: '/api/github/sponsors.json',
    overrides: {
      'Massive Monster': { websiteUrl: 'https://massivemonster.co' },
    },
  },

  fonts: {
    defaults: {
      styles: ['normal'],
    },
    processCSSVariables: true,
    families: [
      { name: 'Anton', global: true },
      { name: 'Bricolage Grotesque', global: true },
      {
        name: 'Funnel Display',
        weights: [600, 700],
        global: true,
      },
      {
        name: 'Funnel Sans',
        weights: [400, 500, 600, 700],
        global: true,
      },
      {
        name: 'Geist Mono',
        weights: [400, 500, 600],
        global: true,
      },
    ],
  },

  nitro: {
    $development: {
      // Use Wrangler for local bindings and Node to run the dev bundle.
      devServer: { runner: 'node-worker' },
      plugins: [
        fileURLToPath(new URL('./server/runtime/cloudflare-dev-platform.ts', import.meta.url)),
      ],
    },
    rollupConfig: {
      output: {
        banner: workerdConsoleTaskFix,
      },
    },
    plugins: [
      resolve('./server/plugins/escape-inline-payload.ts'),
    ],
    // Rate limit cleanup and feedback operator alert retries ride the same
    // 5 minute cron the ai-ready runtime sync uses; nuxt-ai-ready appends its
    // task to this array.
    scheduledTasks: {
      '*/5 * * * *': ['rate-limits:cleanup', 'feedback:operator-alerts'],
    },
    preset: 'cloudflare-module',
    cloudflare: {
      deployConfig: true,
      nodeCompat: true,
      wrangler: {
        version_metadata: { binding: 'CF_VERSION_METADATA' },
        name: 'unlighthouse-dev',
        account_id: '5904138d55ca25d5670dca6adf99894e',
        // Scheduled tasks need an explicit trigger; Nitro does not derive
        // crons from `scheduledTasks`. nuxt-ai-ready appends the same entry
        // when its own cron is on, and skips duplicates.
        triggers: {
          crons: ['*/5 * * * *'],
        },
        // Keep the date within the 90-day policy.
        // Review the new module registry before advancing past 2026-11-16.
        compatibility_date: '2026-11-16',
        compatibility_flags: ['global_fetch_strictly_public'],
        limits: {
          cpu_ms: 120_000, // 2 min for slow PSI calls
        },
        routes: [
          {
            pattern: 'unlighthouse.dev',
            zone_name: 'unlighthouse.dev',
            custom_domain: true,
          },
          // {
          //   pattern: 'www.unlighthouse.dev',
          //   zone_name: 'unlighthouse.dev',
          //   custom_domain: true,
          // },
        ],
        kv_namespaces: [
          { binding: 'KV', id: '29fb5bd433c44a989ac1fbd72940f1e4' },
          { binding: 'CACHE', id: '8f765d0c531c41edb94790f2d31d8dba' },
        ],
        d1_databases: [
          { binding: 'DB', database_name: 'unlighthouse', database_id: '5274d98a-9e23-4a78-b9af-46444ec20b2a' },
        ],
        send_email: [
          { name: 'EMAIL' },
        ],
        analytics_engine_datasets: [
          { binding: 'TOOL_ANALYTICS', dataset: 'unlighthouse_tool_usage' },
        ],
        durable_objects: {
          bindings: [
            {
              name: '$DurableObject',
              class_name: '$DurableObject',
            },
          ],
        },
        migrations: [
          {
            tag: 'v1',
            new_classes: ['$DurableObject'],
          },
        ],
        ai: {
          binding: 'AI',
          remote: true,
        },
        observability: {
          // Full log volume. The module default is 0.01.
          logs: { head_sampling_rate: 1 },
        },
        vars: {
          NUXT_OAUTH_GITHUB_CLIENT_ID: process.env.NUXT_OAUTH_GITHUB_CLIENT_ID || '',
          NUXT_OAUTH_GITHUB_REDIRECT_URL: process.env.NUXT_OAUTH_GITHUB_REDIRECT_URL || '',
          NUXT_CLOUDFLARE_ACCOUNT_ID: process.env.NUXT_CLOUDFLARE_ACCOUNT_ID || '',
        },
      },
    },
    prerender: {
      // Bound queued OG renders independently of the build host's CPU count.
      concurrency: 4,
      autoSubfolderIndex: false,
      crawlLinks: true,
      routes: ['/', '/404.html', '/chrome-extension/privacy'],
      ignore: [
        '/llms.txt',
        '/auth/github',
        '/auth',
        '/releases',
        '/api/admin/*',
        '/admin/*',
        '/api/debug',
      ],
    },
    experimental: {
      openAPI: true,
      websocket: true,
      asyncContext: true,
      tasks: true,
    },
    kv: {
      kv: {
        driver: 'cloudflare-kv-binding',
        binding: 'KV',
      },
    },
  },

  linkChecker: {
    excludeLinks: ['/llms.txt', '/llms-full.txt'],
    report: {
      html: true,
      markdown: true,
      json: true,
      publish: true,
    },
  },

  site: {
    url: 'https://unlighthouse.dev',
    name: 'Unlighthouse',
    description: 'Google Lighthouse for your entire site.',
    titleSeparator: '·',
  },

  components: [
    {
      path: '~/components',
      pathPrefix: false,
    },
  ],

  hooks: {
    'build:manifest': (manifest) => {
      disableEntryDynamicPrefetch(manifest)
    },
    'nitro:init': (nitro) => {
      nitro.hooks.hook('prerender:config', (config) => {
        // The Node prerender process has no Cloudflare CACHE binding.
        config.kv = {
          ...config.kv,
          cache: { driver: 'memory' },
          fs: { driver: 'fs', base: '.data/kv' },
        }
      })
    },
    'components:extend': function (components) {
      for (const component of components) {
        if (component.pascalName === 'UAlert') {
          component.global = true
        }
      }
    },
  },

  schemaOrg: {
    identity: {
      type: 'Organization',
      name: 'Unlighthouse',
      logo: '/logo.png',
    },
  },

  $production: {
    routeRules: {
      '/api/stats.json': { prerender: true },
      '/api/stats/summary.json': { prerender: true },
      '/api/search.json': { prerender: true },
      '/api/_nuxt_icon': {
        cache: { group: 'icon', name: 'icon', maxAge: 60 * 60 * 24 * 7 },
      },
    },
    scripts: {
      registry: {
        fathomAnalytics: {
          site: 'WPEZVIVE',
        },
      },
    },
  },

  routeRules: {
    '/guide/config.html': {
      redirect: { to: '/guide/guides/config', status: 301 },
    },
    '/api/config': {
      redirect: { to: '/api-doc/config', status: 301 },
    },
    '/api/glossary': {
      redirect: { to: '/api-doc/glossary', status: 301 },
    },
    '/guide/getting-started/unlighthouse-cli': {
      redirect: { to: '/guide/getting-started/installation', status: 301 },
    },
    '/api': {
      redirect: { to: '/api-doc', status: 301 },
    },
    '/cloud': {
      redirect: { to: '/', status: 301 },
    },
    '/guide': {
      redirect: { to: '/guide/getting-started/installation', status: 301 },
    },
    '/guide/getting-started': {
      redirect: { to: '/guide/getting-started/installation', status: 301 },
    },
    '/learn-lighthouse/tbt': {
      redirect: { to: '/glossary/tbt', status: 301 },
    },
    '/glossary/cls': {
      redirect: { to: '/learn-lighthouse/cls', status: 301 },
    },
    '/glossary/index': {
      redirect: { to: '/glossary', status: 301 },
    },
    '/api-doc/.md': {
      redirect: { to: '/api-doc', status: 301 },
    },
    '/api-doc/index.md': {
      redirect: { to: '/api-doc', status: 301 },
    },
    '/learn-lighthouse/accessibility/fix': {
      redirect: { to: '/learn-lighthouse/accessibility#common-accessibility-issues', status: 301 },
    },
    '/learn-lighthouse/best-practices/fix': {
      redirect: { to: '/learn-lighthouse/best-practices#all-best-practices-issues', status: 301 },
    },
    '/learn-lighthouse/lcp/fix': {
      redirect: { to: '/learn-lighthouse/lcp#common-lcp-issues', status: 301 },
    },
    '/learn-lighthouse/cls/fix': {
      redirect: { to: '/learn-lighthouse/cls#common-cls-issues', status: 301 },
    },
    '/learn-lighthouse/inp/fix': {
      redirect: { to: '/learn-lighthouse/inp#common-inp-issues', status: 301 },
    },
    '/learn-lighthouse/seo/fix': {
      redirect: { to: '/learn-lighthouse/seo#all-seo-audits', status: 301 },
    },

    '/': { prerender: true },
    '/guide/**': { prerender: true },
    '/v1/**': { prerender: true },
    '/v1': {
      redirect: { to: '/v1/guide/getting-started/installation', status: 302 },
    },
    '/v1/guide/getting-started/unlighthouse-cli': {
      redirect: { to: '/v1/guide/getting-started/installation', status: 301 },
    },
    '/v1/guide': {
      redirect: { to: '/v1/guide/getting-started/installation', status: 302 },
    },
    '/integrations/**': { prerender: true },
    '/api-doc': { prerender: true },
    '/api-doc/**': { prerender: true },
    '/glossary': { prerender: true },
    '/github-action': { prerender: true },
    '/glossary/**': { prerender: true },
    '/learn-lighthouse': { prerender: true },
    '/learn-lighthouse/**': { prerender: true },
    '/tools': { prerender: true },
    '/tools/**': { prerender: true },
    // Live SSR feed backed by cached /api/github/releases; static OG image lives at /images/og-releases.png.
    '/releases': { prerender: false },

    // auth endpoints must not be cached, indexed, or prerendered
    '/auth/**': {
      prerender: false,
      cache: false,
      robots: false,
      headers: { 'cache-control': 'no-store' },
    },
    // Nuxt Robots owns the robots rule. A raw `x-robots-tag` header here is
    // overwritten by its middleware, so the header said `index, follow` while
    // the page meta said noindex. `robots: false` sets both to noindex, nofollow.
    '/admin': {
      prerender: false,
      cache: false,
      robots: false,
      headers: { 'cache-control': 'no-store' },
    },
    '/admin/**': {
      prerender: false,
      cache: false,
      robots: false,
      headers: { 'cache-control': 'no-store' },
    },
    '/api/debug/**': { prerender: false },
    ...Object.fromEntries(AGENT_SKILL_CACHE_ROUTES.map(
      route => [
        route,
        {
          headers: { 'Cache-Control': AGENT_SKILL_CACHE_CONTROL },
        },
      ],
    )),
  },

  css: [
    '~/css/global.css',
  ],

  icon: {
    customCollections: [
      {
        prefix: 'custom',
        dir: resolve('./app/assets/icons'),
      },
    ],
    clientBundle: {
      scan: {
        globInclude: ['**/*.{vue,jsx,tsx,md,mdc,mdx,yml,yaml}', '**/app.config.{ts,js}'],
      },
      icons: [
        'vscode-icons:file-type-arduino',
        'vscode-icons:file-type-assembly',
        'vscode-icons:file-type-bicep',
        'vscode-icons:file-type-cppheader',
        'vscode-icons:file-type-csharp',
        'vscode-icons:file-type-dartlang',
        'vscode-icons:file-type-dotenv',
        'vscode-icons:file-type-editorconfig',
        'vscode-icons:file-type-elixir',
        'vscode-icons:file-type-erlang',
        'vscode-icons:file-type-eslint',
        'vscode-icons:file-type-favicon',
        'vscode-icons:file-type-fortran',
        'vscode-icons:file-type-fsharp',
        'vscode-icons:file-type-git',
        'vscode-icons:file-type-gleam',
        'vscode-icons:file-type-go',
        'vscode-icons:file-type-haskell',
        'vscode-icons:file-type-js',
        'vscode-icons:file-type-julia',
        'vscode-icons:file-type-kotlin',
        'vscode-icons:file-type-lisp',
        'vscode-icons:file-type-markdown',
        'vscode-icons:file-type-node',
        'vscode-icons:file-type-npm',
        'vscode-icons:file-type-nuxt',
        'vscode-icons:file-type-perl',
        'vscode-icons:file-type-pnpm',
        'vscode-icons:file-type-powershell',
        'vscode-icons:file-type-python',
        'vscode-icons:file-type-ruby',
        'vscode-icons:file-type-rust',
        'vscode-icons:file-type-scala',
        'vscode-icons:file-type-tailwind',
        'vscode-icons:file-type-tsconfig',
        'vscode-icons:file-type-typescript',
        'vscode-icons:file-type-vscode',
        'vscode-icons:file-type-vue',
        'vscode-icons:file-type-yaml',
        'vscode-icons:file-type-yarn',
      ],
      includeCustomCollections: true,
    },
    provider: 'iconify',
  },

  seo: {
    meta: {
      themeColor: [
        { content: '#18181b', media: '(prefers-color-scheme: dark)' },
        { content: 'white', media: '(prefers-color-scheme: light)' },
      ],
    },
  },

  app: {
    pageTransition: {
      name: 'page',
      mode: 'out-in',
    },
    head: {
      templateParams: {
        separator: '·',
      },
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        {
          rel: 'icon',
          type: 'image/png',
          sizes: '32x32',
          href: '/favicon-32x32.png',
        },
        {
          rel: 'icon',
          type: 'image/png',
          sizes: '16x16',
          href: '/favicon-16x16.png',
        },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/site.webmanifest' },
      ],
      bodyAttrs: {
        class: 'antialiased font-sans text-default bg-default',
      },
    },
  },

  compatibilityDate: '2025-07-23',
  // `@harlan-zw/nuxt-sentry` sets `sourcemap.client` when a Sentry auth token is
  // present, and deliberately leaves the server alone, where Nuxt defaults to true.
  // Without this the server bundle ships its own source maps.
  sourcemap: {
    server: false,
  },

})
