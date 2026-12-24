/**
 * Copies the scan figures on the home page from the public demo report.
 * Run it after a release rebuilds the demo: node --experimental-strip-types scripts/update-site-scan.ts
 */
import { writeFile } from 'node:fs/promises'

interface DemoReport {
  path: string
  executionLayer: string
  timingMs: number
  scorePerformance: number
  scoreAccessibility: number
  scoreSeo: number
  scoreBestPractices: number
  scoreAgenticBrowsing: number
}

interface DemoPayload {
  reports: DemoReport[]
  snapshot: {
    scans: { startedAt: string, completedAt: string, summary: { scoreAverage: number } }[]
  }
}

const PAYLOAD_URL = 'https://demo.unlighthouse.dev/assets/payload.js'
const OUTPUT = new URL('../app/sections/landing/site-scan.json', import.meta.url)

const response = await fetch(PAYLOAD_URL)
if (!response.ok)
  throw new Error(`${PAYLOAD_URL} returned HTTP ${response.status}`)
const source = await response.text()
const payload = JSON.parse(source.slice(source.indexOf('{')).trim().replace(/;$/, '')) as DemoPayload
const scan = payload.snapshot.scans[0]
if (!scan || !payload.reports.length)
  throw new Error('The demo report has no scan.')

const timings = payload.reports.filter(report => report.executionLayer !== 'browser').map(report => report.timingMs).sort((a, b) => a - b)

await writeFile(OUTPUT, `${JSON.stringify({
  scannedAt: scan.completedAt,
  seconds: Math.round((Date.parse(scan.completedAt) - Date.parse(scan.startedAt)) / 1000),
  overallScore: Math.round(scan.summary.scoreAverage * 100),
  chromePages: payload.reports.length - timings.length,
  staticMedianMs: Math.round(timings[Math.floor(timings.length / 2)] ?? 0),
  // Path, then agentic browsing, accessibility, performance, best practices and SEO.
  pages: payload.reports
    .map(report => [
      report.path,
      ...[
        report.scoreAgenticBrowsing,
        report.scoreAccessibility,
        report.scorePerformance,
        report.scoreBestPractices,
        report.scoreSeo,
      ].map(score => Math.round(score * 100)),
    ])
    .sort(([a], [b]) => String(a) < String(b)
      ? -1
      : 1),
}).replace('"pages":[', '"pages":[\n').replaceAll('],[', '],\n[')}\n`)
