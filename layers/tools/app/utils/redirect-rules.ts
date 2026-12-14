import type { RedirectTraceResult } from '../../server/utils/http-inspect'

export type FixSnippetTab = 'cloudflare' | 'nginx' | 'vercel' | 'nuxt'

export interface CanonicalVariantRow {
  label: string
  url: string
  result: RedirectTraceResult | null
  error: string | null
}

export interface RedirectMatrixSummary {
  canonicalUrl: string | null
  uniqueTargets: string[]
  maxHops: number
  hasErrors: boolean
  hasTemp: boolean
  clean: boolean
}

export function hasRedirectMatrixRowError(res: RedirectTraceResult): boolean {
  return Boolean(
    res.loopDetected
    || res.blockedHop
    || res.hasHttpsDowngrade
    || res.maxHopsReached
    || res.finalStatus === null
    || res.finalStatus >= 400,
  )
}

export function getRedirectMatrixRowStatusColor(res: RedirectTraceResult): 'error' | 'warning' | 'success' {
  if (hasRedirectMatrixRowError(res))
    return 'error'
  if (res.redirectCount > 1 || res.hasTemporaryRedirect)
    return 'warning'
  return 'success'
}

export function summarizeRedirectMatrix(rows: CanonicalVariantRow[]): RedirectMatrixSummary {
  const successful = rows.filter(r => r.result && !hasRedirectMatrixRowError(r.result))
  const finalUrls = [
    ...new Set(successful.map(r => r.result!.finalUrl)),
  ]
  const maxHops = successful.reduce((max, r) => Math.max(max, r.result!.redirectCount), 0)
  const hasErrors = rows.some(r => Boolean(r.error) || !r.result || hasRedirectMatrixRowError(r.result))
  const hasTemp = successful.some(r => r.result!.hasTemporaryRedirect)
  const allSingleTarget = !hasErrors && finalUrls.length === 1
  const clean = allSingleTarget && maxHops <= 1 && !hasTemp

  return {
    canonicalUrl: allSingleTarget
      ? finalUrls[0]!
      : null,
    uniqueTargets: finalUrls,
    maxHops,
    hasErrors,
    hasTemp,
    clean,
  }
}

export function shouldShowRedirectFixRules(r: RedirectTraceResult | null): boolean {
  if (
    !r
    || r.loopDetected
    || r.blockedHop
    || r.hasHttpsDowngrade
    || r.maxHopsReached
    || r.finalStatus === null
    || r.finalStatus >= 400
  ) {
    return false
  }
  return r.redirectCount > 1 || r.hasTemporaryRedirect
}

export function buildRedirectFixSnippets(r: RedirectTraceResult | null): Record<FixSnippetTab, string> | null {
  if (!r || !shouldShowRedirectFixRules(r))
    return null

  let sourceUrl: URL
  let destUrl: URL
  try {
    sourceUrl = new URL(r.requestedUrl)
    destUrl = new URL(r.finalUrl)
  }
  catch {
    return null
  }

  const sameOrigin = sourceUrl.origin === destUrl.origin
  const sameHost = sourceUrl.host === destUrl.host
  const sourcePath = sourceUrl.pathname || '/'
  const destPath = `${destUrl.pathname || '/'}${destUrl.search}`
  const finalHref = destUrl.toString()

  const destPathname = destUrl.pathname || '/'
  if (sameOrigin && sourcePath === destPathname)
    return null

  const cloudflare = sameOrigin
    ? `${sourcePath} ${destPath} 301`
    : `${sourceUrl.origin}${sourcePath} ${finalHref} 301`

  const nginx = sameOrigin
    ? [
        `location = ${sourcePath} {`,
        `  return 301 ${finalHref};`,
        '}',
      ].join('\n')
    : [
        'server {',
        `  listen ${sourceUrl.protocol === 'http:'
          ? '80'
          : '443 ssl'};`,
        `  server_name ${sourceUrl.hostname};`,
        `  return 301 ${destUrl.origin}$request_uri;`,
        '}',
      ].join('\n')

  const vercelRule = sameOrigin
    ? { source: sourcePath, destination: destPath, statusCode: 301 }
    : sameHost && sourceUrl.protocol === 'http:' && destUrl.protocol === 'https:'
      ? {
          source: '/:path*',
          has: [
            { type: 'header', key: 'x-forwarded-proto', value: 'http' },
          ],
          destination: `${destUrl.origin}/:path*`,
          statusCode: 301,
        }
      : {
          source: '/:path*',
          has: [
            { type: 'host', value: sourceUrl.hostname },
          ],
          destination: `${destUrl.origin}/:path*`,
          statusCode: 301,
        }

  const vercel = JSON.stringify({
    redirects: [vercelRule],
  }, null, 2)

  // Nuxt routeRules match paths regardless of host or scheme, so any cross-origin
  // redirect (scheme or host canonicalization) must run at the CDN, reverse proxy,
  // or Nitro server middleware to avoid infinite redirect loops.
  const nuxt = !sameOrigin
    ? [
        '// nuxt.config.ts',
        '// Handle cross-host or scheme canonicalization at your CDN, reverse proxy, or Nitro server middleware.',
        '// Nuxt routeRules match paths regardless of host or scheme, so redirecting across origins here can loop.',
      ].join('\n')
    : [
        '// nuxt.config.ts',
        'export default defineNuxtConfig({',
        '  routeRules: {',
        `    ${JSON.stringify(sourcePath)}: { redirect: { to: ${JSON.stringify(destPath)}, statusCode: 301 } },`,
        '  },',
        '})',
      ].join('\n')

  return { cloudflare, nginx, vercel, nuxt }
}
