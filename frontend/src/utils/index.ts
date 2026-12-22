import { demoScale } from '@/pages/teacher/gradeScale'
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { Locale } from '@/types'
import { formatKzDate, formatKzRelative } from './kzDate'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/* ---------------- Dates ---------------- */

const pad = (n: number) => String(n).padStart(2, '0')

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fromISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

/** Monday of the week containing d */
export function startOfWeek(d: Date): Date {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const day = (r.getDay() + 6) % 7
  r.setDate(r.getDate() - day)
  return r
}

export function isSameDay(a: Date, b: Date) {
  return toISODate(a) === toISODate(b)
}

export function minutesOf(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export function nowMinutes(d = new Date()) {
  return d.getHours() * 60 + d.getMinutes()
}

const intlLocale: Record<Locale, string> = { kz: 'kk-KZ', ru: 'ru-RU', en: 'en-GB' }

export function formatDate(
  date: string | Date,
  locale: Locale,
  opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' },
) {
  const d = typeof date === 'string' ? (date.length === 10 ? fromISODate(date) : new Date(date)) : date
  return locale === 'kz' ? formatKzDate(d, opts) : new Intl.DateTimeFormat(intlLocale[locale], opts).format(d)
}

export function formatTime(date: string | Date, locale: Locale) {
  const d = typeof date === 'string' ? new Date(date) : date
  return new Intl.DateTimeFormat(intlLocale[locale], { hour: '2-digit', minute: '2-digit' }).format(d)
}

export function relativeTime(iso: string, locale: Locale) {
  const diff = (new Date(iso).getTime() - Date.now()) / 1000
  const rtf = locale === 'kz' ? { format: formatKzRelative } : new Intl.RelativeTimeFormat(intlLocale[locale], { numeric: 'auto' })
  const abs = Math.abs(diff)
  if (abs < 60) return rtf.format(Math.round(diff), 'second')
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  if (abs < 86400 * 7) return rtf.format(Math.round(diff / 86400), 'day')
  return formatDate(iso, locale, { day: 'numeric', month: 'short' })
}

/* ---------------- Grades ---------------- */

/** Convert a 0..100 score to the Kazakhstan 5-point scale */
export function toFivePoint(percent: number): 2 | 3 | 4 | 5 {
  return demoScale.find(row => percent >= row.min)?.five ?? 2
}

export function scoreTone(percent: number): 'success' | 'primary' | 'warning' | 'error' {
  if (percent >= 90) return 'success'
  if (percent >= 75) return 'primary'
  if (percent >= 50) return 'warning'
  return 'error'
}

export function initials(first: string, last: string) {
  return `${last.charAt(0)}${first.charAt(0)}`.toUpperCase()
}

export function round1(n: number) {
  return Math.round(n * 10) / 10
}

/** Fills {placeholders} in a dictionary string: fmt('Шаг {n} из {total}', { n: 1, total: 5 }) */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))
}
