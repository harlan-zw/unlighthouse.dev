/** Outline of one four-point spark of the logo, centred at `cx` in a 256px high box. */
export function sparkPath(cx: number, rx: number, ry: number): string {
  const dx = Math.round(rx * 0.14)
  const dy = Math.round(ry * 0.15)
  return `M ${cx} ${128 - ry} Q ${cx + dx} ${128 - dy} ${cx + rx} 128 Q ${cx + dx} ${128 + dy} ${cx} ${128 + ry} Q ${cx - dx} ${128 + dy} ${cx - rx} 128 Q ${cx - dx} ${128 - dy} ${cx} ${128 - ry} Z`
}

export const SPARK_ROLES = [
  'anchor',
  'cyan',
  'emerald',
  'amber',
  'coral',
] as const
