import type { ToolId } from '../../../../shared/tool-catalog.ts'
import type { SparkRole } from './brand-spark.ts'
import type { ToolQuery } from './tool-url.ts'
import { toolGroupSparkRole } from './brand-spark.ts'
import { readToolQueryValue } from './tool-url.ts'

export type ToolUrlParamMode = 'url' | 'urls' | 'sites' | 'none'
export type ToolDeviceParam = 'strategy' | 'device' | 'none'
export type ToolDevice = 'mobile' | 'desktop'

export interface ToolSidebarItem {
  id: ToolId
  label: string
  icon: string
  to: string
  urlParamMode: ToolUrlParamMode
  deviceParam: ToolDeviceParam
}

export interface ToolSidebarGroup {
  key: 'cwv' | 'field' | 'http' | 'reports'
  label: string
  spark: SparkRole
  tools: readonly ToolSidebarItem[]
}

export interface ToolSidebarLocation {
  path: string
  query: Record<string, string>
}

export const MAX_SIDEBAR_URL_LENGTH = 2048

const MULTI_URL_SPLIT_RE = /[,\r\n]+/
const SCHEME_PREFIX_RE = /^[a-z][a-z\d+.-]*:\/\//i
const INDIVIDUAL_TOOL_PATH_RE = /^\/tools\/[^/]+$/

export const toolSidebarGroups: readonly ToolSidebarGroup[] = [
  {
    key: 'cwv',
    label: 'Core Web Vitals',
    spark: toolGroupSparkRole.cwv,
    tools: [
      {
        id: 'lcp',
        label: 'LCP Finder',
        icon: 'i-carbon-image',
        to: '/tools/lcp-finder',
        urlParamMode: 'url',
        deviceParam: 'strategy',
      },
      {
        id: 'cls',
        label: 'CLS Debugger',
        icon: 'i-carbon-maximize',
        to: '/tools/cls-debugger',
        urlParamMode: 'url',
        deviceParam: 'strategy',
      },
      {
        id: 'inp',
        label: 'INP Analyzer',
        icon: 'i-carbon-cursor-1',
        to: '/tools/inp-analyzer',
        urlParamMode: 'url',
        deviceParam: 'strategy',
      },
      {
        id: 'cwv-check',
        label: 'Core Web Vitals Checker',
        icon: 'i-carbon-checkmark-outline',
        to: '/tools/cwv-checker',
        urlParamMode: 'url',
        deviceParam: 'strategy',
      },
    ],
  },
  {
    key: 'field',
    label: 'Field and origin',
    spark: toolGroupSparkRole.field,
    tools: [
      {
        id: 'bulk-core-web-vitals',
        label: 'Bulk Core Web Vitals',
        icon: 'i-carbon-grid',
        to: '/tools/bulk-core-web-vitals',
        urlParamMode: 'urls',
        deviceParam: 'device',
      },
      {
        id: 'cwv-history',
        label: 'Core Web Vitals History',
        icon: 'i-carbon-chart-line',
        to: '/tools/cwv-history',
        urlParamMode: 'url',
        deviceParam: 'device',
      },
      {
        id: 'cwv-compare',
        label: 'Core Web Vitals Compare',
        icon: 'i-carbon-compare',
        to: '/tools/cwv-compare',
        urlParamMode: 'sites',
        deviceParam: 'device',
      },
      {
        id: 'ttfb-checker',
        label: 'TTFB Checker',
        icon: 'i-carbon-time',
        to: '/tools/ttfb-checker',
        urlParamMode: 'url',
        deviceParam: 'device',
      },
      {
        id: 'pagespeed-insights',
        label: 'PageSpeed Insights',
        icon: 'i-carbon-chart-bar',
        to: '/tools/pagespeed-insights-performance',
        urlParamMode: 'url',
        deviceParam: 'strategy',
      },
      {
        id: 'bulk-pagespeed',
        label: 'Bulk PageSpeed',
        icon: 'i-carbon-grid',
        to: '/tools/bulk-pagespeed',
        urlParamMode: 'urls',
        deviceParam: 'device',
      },
    ],
  },
  {
    key: 'http',
    label: 'HTTP and staging',
    spark: toolGroupSparkRole.http,
    tools: [
      {
        id: 'redirect-checker',
        label: 'Redirect Checker',
        icon: 'i-carbon-direction-fork',
        to: '/tools/redirect-checker',
        urlParamMode: 'url',
        deviceParam: 'none',
      },
      {
        id: 'http-status-checker',
        label: 'HTTP Status Checker',
        icon: 'i-carbon-http',
        to: '/tools/http-status-checker',
        urlParamMode: 'urls',
        deviceParam: 'none',
      },
      {
        id: 'http3-checker',
        label: 'HTTP/3 Checker',
        icon: 'i-carbon-network-4',
        to: '/tools/http3-checker',
        urlParamMode: 'url',
        deviceParam: 'none',
      },
      {
        id: 'basic-auth-generator',
        label: 'Basic Auth Generator',
        icon: 'i-carbon-password',
        to: '/tools/basic-auth-generator',
        urlParamMode: 'none',
        deviceParam: 'none',
      },
    ],
  },
  {
    key: 'reports',
    label: 'Lighthouse and payloads',
    spark: toolGroupSparkRole.reports,
    tools: [
      {
        id: 'lighthouse-score-calculator',
        label: 'Performance Score Calculator',
        icon: 'i-carbon-calculator',
        to: '/tools/lighthouse-score-calculator',
        urlParamMode: 'url',
        deviceParam: 'device',
      },
      {
        id: 'lighthouse-report-viewer',
        label: 'Lighthouse Report Viewer',
        icon: 'i-carbon-report',
        to: '/tools/lighthouse-report-viewer',
        urlParamMode: 'none',
        deviceParam: 'none',
      },
      {
        id: 'har-viewer',
        label: 'HAR Viewer',
        icon: 'i-carbon-network-3',
        to: '/tools/har-viewer',
        urlParamMode: 'none',
        deviceParam: 'none',
      },
      {
        id: 'page-size',
        label: 'Page Size Checker',
        icon: 'i-carbon-meter',
        to: '/tools/page-size',
        urlParamMode: 'url',
        deviceParam: 'strategy',
      },
      {
        id: 'json-size',
        label: 'JSON Size Calculator',
        icon: 'i-carbon-json',
        to: '/tools/json-size',
        urlParamMode: 'none',
        deviceParam: 'none',
      },
    ],
  },
] as const

function trimUrlCandidate(raw: string | undefined): string | undefined {
  if (!raw)
    return undefined
  const trimmed = raw.trim()
  if (!trimmed)
    return undefined
  return trimmed.length > MAX_SIDEBAR_URL_LENGTH
    ? trimmed.slice(0, MAX_SIDEBAR_URL_LENGTH).trim() || undefined
    : trimmed
}

function firstUrlEntry(raw: string | undefined): string | undefined {
  if (!raw)
    return undefined
  for (const part of raw.split(MULTI_URL_SPLIT_RE)) {
    const candidate = trimUrlCandidate(part)
    if (candidate)
      return candidate
  }
  return undefined
}

export function extractActiveToolUrl(currentQuery: Readonly<ToolQuery>): string | undefined {
  return trimUrlCandidate(readToolQueryValue(currentQuery.url))
    ?? firstUrlEntry(readToolQueryValue(currentQuery.urls))
    ?? firstUrlEntry(readToolQueryValue(currentQuery.sites))
}

export function extractActiveToolDevice(currentQuery: Readonly<ToolQuery>): ToolDevice | undefined {
  const raw = readToolQueryValue(currentQuery.strategy) ?? readToolQueryValue(currentQuery.device)
  if (!raw)
    return undefined
  const normalized = raw.trim().toLowerCase()
  if (normalized === 'desktop')
    return 'desktop'
  if (normalized === 'mobile' || normalized === 'phone')
    return 'mobile'
  return undefined
}

export function extractActiveToolHost(currentQuery: Readonly<ToolQuery>): string | undefined {
  const activeUrl = extractActiveToolUrl(currentQuery)
  if (!activeUrl)
    return undefined
  const candidate = SCHEME_PREFIX_RE.test(activeUrl)
    ? activeUrl
    : `https://${activeUrl}`
  try {
    const parsed = new URL(candidate)
    return parsed.hostname
      ? parsed.hostname.toLowerCase()
      : undefined
  }
  catch {
    return undefined
  }
}

export function buildToolSidebarLocation(
  tool: Pick<ToolSidebarItem, 'to' | 'urlParamMode' | 'deviceParam'>,
  currentQuery: Readonly<ToolQuery>,
): ToolSidebarLocation {
  if (tool.urlParamMode === 'none') {
    return { path: tool.to, query: {} }
  }

  const query: Record<string, string> = {}
  const activeUrl = extractActiveToolUrl(currentQuery)
  if (activeUrl) {
    query[tool.urlParamMode] = activeUrl
  }

  const activeDevice = extractActiveToolDevice(currentQuery)
  if (activeDevice === 'desktop' && tool.deviceParam !== 'none') {
    query[tool.deviceParam] = 'desktop'
  }

  return { path: tool.to, query }
}

export function isIndividualToolPath(path: string): boolean {
  const pathname = path.split(/[?#]/, 1)[0] ?? ''
  const normalized = pathname.replace(/\/+$/, '')
  return INDIVIDUAL_TOOL_PATH_RE.test(normalized)
}

export function findToolSidebarMatch(path: string): { group: ToolSidebarGroup, tool: ToolSidebarItem } | undefined {
  const pathname = (path.split(/[?#]/, 1)[0] ?? '').replace(/\/+$/, '')
  for (const group of toolSidebarGroups) {
    for (const tool of group.tools) {
      if (tool.to === pathname) {
        return { group, tool }
      }
    }
  }
  return undefined
}
