/** Only saved marks count as presence. Approved leave is a separate, overlapping fact. */
export function eveningCounts(rows: readonly { status?: 'present' | 'absent' | null; awayUntil?: string }[]) {
  const present = rows.filter(r => r.status === 'present').length
  const absent = rows.filter(r => r.status === 'absent').length
  return { total: rows.length, present, absent, marked: present + absent, unmarked: rows.length - present - absent, away: rows.filter(r => !!r.awayUntil).length }
}
