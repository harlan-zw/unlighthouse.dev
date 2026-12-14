export type ToolColor = 'emerald' | 'sky' | 'amber' | 'rose' | 'cyan' | 'blue' | 'orange' | 'green'

export interface ToolInsight {
  type: 'positive' | 'info' | 'warning'
  icon: string
  title: string
  description: string
}

const accentClasses: Record<ToolColor, string> = {
  emerald: 'text-emerald-700 dark:text-emerald-400',
  sky: 'text-sky-700 dark:text-sky-400',
  amber: 'text-amber-700 dark:text-amber-400',
  rose: 'text-rose-700 dark:text-rose-400',
  cyan: 'text-cyan-700 dark:text-cyan-400',
  blue: 'text-sky-700 dark:text-sky-400',
  orange: 'text-amber-700 dark:text-amber-400',
  green: 'text-emerald-700 dark:text-emerald-400',
}

const glowClasses: Record<ToolColor, string> = {
  emerald: 'from-emerald-500/10 via-emerald-500/5 to-transparent',
  sky: 'from-sky-500/10 via-cyan-500/5 to-transparent',
  amber: 'from-amber-500/10 via-amber-500/5 to-transparent',
  rose: 'from-rose-500/10 via-rose-500/5 to-transparent',
  cyan: 'from-cyan-500/10 via-cyan-500/5 to-transparent',
  blue: 'from-sky-500/10 via-sky-500/5 to-transparent',
  orange: 'from-amber-500/10 via-amber-500/5 to-transparent',
  green: 'from-emerald-500/10 via-emerald-500/5 to-transparent',
}

const iconClasses: Record<ToolColor, string> = {
  emerald: 'text-emerald-600 dark:text-emerald-400',
  sky: 'text-sky-600 dark:text-sky-400',
  amber: 'text-amber-600 dark:text-amber-400',
  rose: 'text-rose-600 dark:text-rose-400',
  cyan: 'text-cyan-600 dark:text-cyan-400',
  blue: 'text-sky-600 dark:text-sky-400',
  orange: 'text-amber-600 dark:text-amber-400',
  green: 'text-emerald-600 dark:text-emerald-400',
}

const loadingPillClasses: Record<ToolColor, { bg: string, border: string, icon: string, text: string, progressBar: string }> = {
  emerald: {
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/25',
    icon: 'text-emerald-600 dark:text-emerald-400',
    text: 'text-emerald-800 dark:text-emerald-300',
    progressBar: 'bg-emerald-500',
  },
  sky: {
    bg: 'bg-sky-500/10',
    border: 'border-sky-500/25',
    icon: 'text-sky-600 dark:text-sky-400',
    text: 'text-sky-800 dark:text-sky-300',
    progressBar: 'bg-sky-500',
  },
  amber: {
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/25',
    icon: 'text-amber-600 dark:text-amber-400',
    text: 'text-amber-800 dark:text-amber-300',
    progressBar: 'bg-amber-500',
  },
  rose: {
    bg: 'bg-rose-500/10',
    border: 'border-rose-500/25',
    icon: 'text-rose-600 dark:text-rose-400',
    text: 'text-rose-800 dark:text-rose-300',
    progressBar: 'bg-rose-500',
  },
  cyan: {
    bg: 'bg-cyan-500/10',
    border: 'border-cyan-500/25',
    icon: 'text-cyan-600 dark:text-cyan-400',
    text: 'text-cyan-800 dark:text-cyan-300',
    progressBar: 'bg-cyan-500',
  },
  blue: {
    bg: 'bg-sky-500/10',
    border: 'border-sky-500/25',
    icon: 'text-sky-600 dark:text-sky-400',
    text: 'text-sky-800 dark:text-sky-300',
    progressBar: 'bg-sky-500',
  },
  orange: {
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/25',
    icon: 'text-amber-600 dark:text-amber-400',
    text: 'text-amber-800 dark:text-amber-300',
    progressBar: 'bg-amber-500',
  },
  green: {
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/25',
    icon: 'text-emerald-600 dark:text-emerald-400',
    text: 'text-emerald-800 dark:text-emerald-300',
    progressBar: 'bg-emerald-500',
  },
}

const buttonClasses: Record<ToolColor, string> = {
  emerald: 'bg-emerald-700 hover:bg-emerald-600 text-white',
  sky: 'bg-sky-700 hover:bg-sky-600 text-white',
  amber: 'bg-amber-700 hover:bg-amber-600 text-white',
  rose: 'bg-rose-700 hover:bg-rose-600 text-white',
  cyan: 'bg-cyan-700 hover:bg-cyan-600 text-white',
  blue: 'bg-sky-700 hover:bg-sky-600 text-white',
  orange: 'bg-amber-700 hover:bg-amber-600 text-white',
  green: 'bg-emerald-700 hover:bg-emerald-600 text-white',
}

export function toolAccentClass(color: ToolColor): string {
  return accentClasses[color]
}

export function toolGlowClass(color: ToolColor): string {
  return glowClasses[color]
}

export function toolIconClass(color: ToolColor): string {
  return iconClasses[color]
}

export function toolLoadingPillClasses(color: ToolColor) {
  return loadingPillClasses[color]
}

export function toolButtonClass(color: ToolColor): string {
  return buttonClasses[color]
}
