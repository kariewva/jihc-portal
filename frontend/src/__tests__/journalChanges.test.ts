import { expect, it } from 'vitest'
import { changeGrade, applyChanges, cellKey } from '../pages/teacher/journalChanges'
import { filterJournal } from '../pages/teacher/filterJournal'

const cell = { studentId: 'a', date: '2026-12-01', name: 'A', grade: null }

it('weights corrected scores, ignores blanks and includes zero in the denominator', () => {
  const works = { [cell.date]: { kind: 'exam' as const, weight: 3 },
    '2026-12-03': { kind: 'quiz' as const, weight: 10 } }
  const first = changeGrade({}, cell, '0', '')!
  const rows = applyChanges(data, first, works)
  expect(rows.map(r => r.average)).toEqual([20, 80])
  expect(filterJournal(rows, '', true, 'none')).toHaveLength(1)
  const fixed = changeGrade(first, { ...cell, grade: 0 }, '100', 'review')!
  const updated = applyChanges(data, fixed, works)
  expect(updated[0].average).toBe(95)
  expect(filterJournal(updated, '', true, 'none')).toHaveLength(0)
  expect(filterJournal(updated, '', false, 'ascending')[0].studentId).toBe('b')
  expect(applyChanges(data, fixed)[0].average).toBe(90)
})

it('rounds the weighted result once to one decimal place', () => {
  const rows = applyChanges(data, changeGrade({}, cell, '60', '')!, {
    [cell.date]: { kind: 'homework', weight: 2 },
  })
  expect(rows[0].average).toBe(66.7)
})
const data = { groupId: 'g', subjectId: 's', dates: [cell.date, '2026-12-02', '2026-12-03'],
  rows: ['a', 'b'].map(studentId => ({ studentId, fullName: studentId, grades: [null, 80, null], average: 80 })) }

it('counts zero, skips empty dates and updates risk and order without mutating other rows', () => {
  const rows = applyChanges(data, changeGrade({}, cell, '0', '')!)
  expect(rows[0].average).toBe(40)
  expect(rows[1]).toBe(data.rows[1])
  expect(data.rows[0].grades[0]).toBeNull()
  expect(filterJournal(rows, '', true, 'none')).toEqual([rows[0]])
  expect(filterJournal(rows, '', false, 'descending')[0]).toBe(rows[1])
})

it('requires a reason and keeps newest corrections first', () => {
  const first = changeGrade({}, cell, '0', '')!
  const existing = { ...cell, grade: 0 }
  expect(changeGrade(first, existing, '100', '  ')).toBeNull()
  expect(changeGrade(first, existing, '0', 'same')).toBeNull()
  const next = changeGrade(first, existing, '100', ' corrected ')!
  expect(next[cellKey('a', cell.date)].map(e => [e.before, e.score, e.reason])).toEqual([[0,100,'corrected'],[null,0,'']])
  expect(applyChanges(data, next)[0].average).toBe(90)
})

it.each(['', ' ', '-1', '101', '2.5', 'abc'])('rejects invalid score %s', value => {
  expect(changeGrade({}, cell, value, '')).toBeNull()
})
