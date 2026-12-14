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
  cyan: 'text-sky-700 dark:text-sky-400',
  blue: 'text-sky-700 dark:text-sky-400',
  orange: 'text-amber-700 dark:text-amber-400',
  green: 'text-emerald-700 dark:text-emerald-400',
}

const iconClasses: Record<ToolColor, string> = {
  emerald: 'text-emerald-700 dark:text-emerald-400',
  sky: 'text-sky-700 dark:text-sky-400',
  amber: 'text-amber-700 dark:text-amber-400',
  rose: 'text-rose-700 dark:text-rose-400',
  cyan: 'text-sky-700 dark:text-sky-400',
  blue: 'text-sky-700 dark:text-sky-400',
  orange: 'text-amber-700 dark:text-amber-400',
  green: 'text-emerald-700 dark:text-emerald-400',
}

const loadingPillClasses: Record<ToolColor, { bg: string, border: string, icon: string, text: string, progressBar: string }> = {
  emerald: {
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/25',
    icon: 'text-emerald-700 dark:text-emerald-400',
    text: 'text-emerald-800 dark:text-emerald-300',
    progressBar: 'bg-emerald-500',
  },
  sky: {
    bg: 'bg-sky-500/10',
    border: 'border-sky-500/25',
    icon: 'text-sky-700 dark:text-sky-400',
    text: 'text-sky-800 dark:text-sky-300',
    progressBar: 'bg-sky-500',
  },
  amber: {
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/25',
    icon: 'text-amber-700 dark:text-amber-400',
    text: 'text-amber-800 dark:text-amber-300',
    progressBar: 'bg-amber-500',
  },
  rose: {
    bg: 'bg-rose-500/10',
    border: 'border-rose-500/25',
    icon: 'text-rose-700 dark:text-rose-400',
    text: 'text-rose-800 dark:text-rose-300',
    progressBar: 'bg-rose-500',
  },
  cyan: {
    bg: 'bg-sky-500/10',
    border: 'border-sky-500/25',
    icon: 'text-sky-700 dark:text-sky-400',
    text: 'text-sky-800 dark:text-sky-300',
    progressBar: 'bg-sky-500',
  },
  blue: {
    bg: 'bg-sky-500/10',
    border: 'border-sky-500/25',
    icon: 'text-sky-700 dark:text-sky-400',
    text: 'text-sky-800 dark:text-sky-300',
    progressBar: 'bg-sky-500',
  },
  orange: {
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/25',
    icon: 'text-amber-700 dark:text-amber-400',
    text: 'text-amber-800 dark:text-amber-300',
    progressBar: 'bg-amber-500',
  },
  green: {
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/25',
    icon: 'text-emerald-700 dark:text-emerald-400',
    text: 'text-emerald-800 dark:text-emerald-300',
    progressBar: 'bg-emerald-500',
  },
}

const buttonClasses: Record<ToolColor, string> = {
  emerald: 'bg-emerald-700 hover:bg-emerald-600 text-white',
  sky: 'bg-sky-700 hover:bg-sky-600 text-white',
  amber: 'bg-amber-700 hover:bg-amber-600 text-white',
  rose: 'bg-rose-700 hover:bg-rose-600 text-white',
  cyan: 'bg-sky-700 hover:bg-sky-600 text-white',
  blue: 'bg-sky-700 hover:bg-sky-600 text-white',
  orange: 'bg-amber-700 hover:bg-amber-600 text-white',
  green: 'bg-emerald-700 hover:bg-emerald-600 text-white',
}

export function toolAccentClass(color: ToolColor): string {
  return accentClasses[color]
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
