import { expect, it } from 'vitest'
import { filterJournal } from '../pages/teacher/filterJournal'

const roster = [
  { fullName: 'Ada Lee', average: 70 },
  { fullName: 'Eva Lee', average: 69.9 },
  { fullName: 'Max Kim', average: 86 },
]

it('combines name terms and the strict below-70 cutoff', () => {
  expect(filterJournal(roster, ' LEE ', true, 'none')).toEqual([roster[1]])
  expect(filterJournal(roster, 'lee   ADA', false, 'none')).toEqual([roster[0]])
  expect(filterJournal(roster, 'Kim', true, 'none')).toEqual([])
})

it('sorts in both directions without changing the original roster', () => {
  expect(filterJournal(roster, '', false, 'ascending').map(r => r.average)).toEqual([69.9, 70, 86])
  expect(filterJournal(roster, '', false, 'descending').map(r => r.average)).toEqual([86, 70, 69.9])
  expect(filterJournal(roster, '', false, 'none').map(r => r.average)).toEqual([70, 69.9, 86])
})
