import { expect, it } from 'vitest'
import { filterJournal } from '../pages/teacher/filterJournal'

const roster = [
  { fullName: 'Ada Lee', average: 60 },
  { fullName: 'Eva Lee', average: 59 },
  { fullName: 'Max Kim', average: 86 },
]

it('combines name terms and the strict below-60 cutoff', () => {
  expect(filterJournal(roster, ' LEE ', true, 'none')).toEqual([roster[1]])
  expect(filterJournal(roster, 'lee   ADA', false, 'none')).toEqual([roster[0]])
  expect(filterJournal(roster, 'Kim', true, 'none')).toEqual([])
})

it('sorts in both directions without changing the original roster', () => {
  expect(filterJournal(roster, '', false, 'ascending').map(r => r.average)).toEqual([59, 60, 86])
  expect(filterJournal(roster, '', false, 'descending').map(r => r.average)).toEqual([86, 60, 59])
  expect(filterJournal(roster, '', false, 'none').map(r => r.average)).toEqual([60, 59, 86])
})
