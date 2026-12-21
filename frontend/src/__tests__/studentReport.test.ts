import { expect, it } from 'vitest'
import { studentReport } from '../pages/teacher/studentReport'
import { changeGrade } from '../pages/teacher/journalChanges'

const data = {
  groupId: 'g', subjectId: 's', dates: ['2026-12-22', '2026-12-21', '2026-12-23'],
  rows: [{ studentId: 'a', fullName: 'A', grades: [80, 60, null], average: 70 }],
}

it('combines weighted corrections, ordered scores and student-specific attendance', () => {
  const cell = { studentId: 'a', name: 'A', date: data.dates[0], grade: 80 }
  const changes = changeGrade({}, cell, '0', 'review')!
  const r = studentReport('a', data, changes, { [cell.date]: { kind: 'exam', weight: 3 } }, [
    { a: 'late', b: 'present' }, { a: 'absent' }, { b: 'present' },
  ])
  expect(r.average).toBe(15)
  expect(r.below).toBe(true)
  expect(r.scores.map(x => x.score)).toEqual([60, 0])
  expect(r.attendance.rate).toBe(50)
})

it('does not flag 70 or missing results', () => {
  expect(studentReport('a', data, {}, {}, []).below).toBe(false)
  const r = studentReport('b', data, {}, {}, [])
  expect(r.average).toBeNull()
  expect(r.below).toBe(false)
  expect(r.attendance.rate).toBeNull()
})
