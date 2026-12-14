import type { ToolColor } from './tool-colors'

export type SparkRole = 'anchor' | 'cyan' | 'emerald' | 'amber' | 'coral'
export type ToolGroupSparkKey = 'cwv' | 'field' | 'http' | 'reports'

export function sparkPath(cx: number, cy: number, rx: number, ry: number): string {
  const dx = Math.round(rx * 0.14)
  const dy = Math.round(ry * 0.15)
  return `M ${cx} ${cy - ry} Q ${cx + dx} ${cy - dy} ${cx + rx} ${cy} Q ${cx + dx} ${cy + dy} ${cx} ${cy + ry} Q ${cx - dx} ${cy + dy} ${cx - rx} ${cy} Q ${cx - dx} ${cy - dy} ${cx} ${cy - ry} Z`
}

export const CATEGORY_SPARK_PATH = sparkPath(128, 128, 98, 98)

export const categorySparkRole: Record<string, SparkRole> = {
  'performance': 'emerald',
  'accessibility': 'cyan',
  'best-practices': 'amber',
  'seo': 'coral',
  'agentic-browsing': 'anchor',
}

export const toolGroupSparkRole: Record<ToolGroupSparkKey, SparkRole> = {
  cwv: 'emerald',
  field: 'cyan',
  http: 'amber',
  reports: 'anchor',
}

export const sparkCssVar: Record<SparkRole, string> = {
  anchor: 'var(--ul-spark-anchor, #111316)',
  cyan: 'var(--ul-spark-cyan, #0EA5E9)',
  emerald: 'var(--ul-spark-emerald, #10B981)',
  amber: 'var(--ul-spark-amber, #F59E0B)',
  coral: 'var(--ul-spark-coral, #F43F5E)',
}

export function categoryToSparkRole(category?: string): SparkRole {
  if (!category)
    return 'anchor'
  return categorySparkRole[category.toLowerCase()] ?? 'anchor'
}

export function toolColorToSparkRole(color?: ToolColor): SparkRole {
  switch (color) {
    case 'emerald':
    case 'green':
      return 'emerald'
    case 'sky':
    case 'cyan':
    case 'blue':
      return 'cyan'
    case 'amber':
    case 'orange':
      return 'amber'
    case 'rose':
      return 'coral'
    default:
      return 'emerald'
  }
}
