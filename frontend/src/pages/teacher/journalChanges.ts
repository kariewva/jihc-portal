import type { JournalData } from '@/types'
import { round1 } from '@/utils'
import type { Works } from './work'

export type Cell = { studentId: string; date: string; name: string; grade: number | null }
export type Changes = Record<string, { before: number | null; score: number; reason: string; at: string }[]>

export function cellKey(studentId: string, date: string) {
  return JSON.stringify([studentId, date])
}

export function changeGrade(changes: Changes, cell: Cell, value: string, reason: string): Changes | null {
  const score = Number(value)
  if (!value.trim() || !Number.isInteger(score) || score < 0 || score > 100 || score === cell.grade) return null
  if (cell.grade !== null && !reason.trim()) return null
  const key = cellKey(cell.studentId, cell.date)
  const entry = { before: cell.grade, score, reason: reason.trim(), at: new Date().toISOString() }
  return { ...changes, [key]: [entry, ...(changes[key] ?? [])] }
}

export function applyChanges(data: JournalData, changes: Changes, works: Works = {}) {
  const weights = data.dates.map(date => works[date]?.weight ?? 1)
  const weighted = weights.some(w => w !== 1)
  return data.rows.map(row => {
    const grades = row.grades.map((g, i) => changes[cellKey(row.studentId, data.dates[i])]?.[0]?.score ?? g)
    if (!weighted && grades.every((g, i) => g === row.grades[i])) return row
    let sum = 0
    let total = 0
    grades.forEach((g, i) => {
      if (g === null) return
      sum += g * weights[i]
      total += weights[i]
    })
    return { ...row, grades, average: total ? round1(sum / total) : row.average }
  })
}

export function readChanges(key: string): Changes {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? '{}') ?? {}
  } catch {
    return {}
  }
}
