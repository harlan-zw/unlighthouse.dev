/**
 * Prefix spreadsheet formula trigger characters (including after leading whitespace
 * or tab/CR control characters) with a single quote so spreadsheet apps treat
 * untrusted exported cells as literal text instead of executable formulas.
 */
const FORMULA_PREFIX_RE = /^[\t\r\n ]*[=+\-@]|^[\t\r]/

export function sanitizeCsvCell(value: string): string {
  const safe = FORMULA_PREFIX_RE.test(value)
    ? `'${value}`
    : value
  return `"${safe.replace(/"/g, '""')}"`
}

export function serializeCsv(headers: string[], rows: string[][]): string {
  return [headers, ...rows]
    .map(cols => cols.map(cell => sanitizeCsvCell(cell)).join(','))
    .join('\n')
}
