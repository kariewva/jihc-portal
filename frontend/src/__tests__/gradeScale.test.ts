import { expect, it } from 'vitest'
import { displayGrade } from '../pages/teacher/gradeScale'

it.each([
  [100, 'A', '4.00', '5'],
  [90, 'A-', '3.67', '5'],
  [89.9, 'B+', '3.33', '4'],
  [70, 'C+', '2.33', '4'],
  [69.9, 'C', '2.00', '3'],
  [50, 'D', '1.00', '3'],
  [49.9, 'F', '0.00', '2'],
  [0, 'F', '0.00', '2'],
] as const)('formats %s without rounding or changing the original', (score, letter, points, five) => {
  expect(displayGrade(score, 'letter')).toBe(letter)
  expect(displayGrade(score, 'points')).toBe(points)
  expect(displayGrade(score, 'five')).toBe(five)
  expect(displayGrade(score, 'raw')).toBe(String(score))
})

it.each([null, NaN, -1, 101])('leaves missing or invalid score %s ungraded', score => {
  expect(displayGrade(score, 'letter')).toBe('—')
})
