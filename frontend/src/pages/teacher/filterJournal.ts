import { journalThreshold } from '@/utils/gradePlan'
export { journalThreshold }

export function filterJournal<T extends { fullName: string; average: number }>(
  roster: readonly T[],
  query: string,
  belowOnly: boolean,
  sort: 'none' | 'ascending' | 'descending',
): T[] {
  const terms = query.trim().toLowerCase().split(/\s+/)
  const rows = roster.filter((student) => {
    if (belowOnly && student.average >= journalThreshold) return false
    const name = student.fullName.toLowerCase()
    return terms.every((term) => name.includes(term))
  })
  if (sort === 'none') return rows
  const direction = sort === 'ascending' ? 1 : -1
  return rows.sort((a, b) => direction * (a.average - b.average))
}
