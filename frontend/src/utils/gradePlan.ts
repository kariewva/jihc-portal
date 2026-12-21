import type { SubjectGrades } from '@/types'
import { round1 } from '@/utils'

export const journalThreshold = 70

export function belowThreshold(list: SubjectGrades[]) {
  return list.filter(s => s.entries.length && s.average < journalThreshold)
    .sort((a, b) => a.average - b.average)
}

export function gradePlan(scores: number[], target: number, remaining: number) {
  if (!Number.isInteger(target) || target < 1 || target > 100 ||
      !Number.isInteger(remaining) || remaining < 1 || remaining > 30) return null
  const sum = scores.reduce((a, b) => a + b, 0)
  const total = scores.length + remaining
  const needed = Math.max(0, Math.ceil(target * total - sum))
  const maximum = round1((sum + 100 * remaining) / total)
  const minimum = Math.ceil(needed / remaining)
  return { needed, minimum, maximum, possible: minimum <= 100 }
}

export function recentChange(scores: number[]) {
  const size = Math.min(3, Math.floor(scores.length / 2))
  if (!size) return null
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / size
  return { size, delta: round1(mean(scores.slice(-size)) - mean(scores.slice(-2 * size, -size))) }
}
