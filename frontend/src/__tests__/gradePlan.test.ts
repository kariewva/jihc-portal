import { expect, it } from 'vitest'
import { gradePlan, recentChange, belowThreshold } from '@/utils/gradePlan'
import { buildStudentGrades } from '@/services/mock/grades.mock'

it('filters graded subjects strictly below 70', () => {
  const s = buildStudentGrades('sem-1')[0]
  const low = { ...s, average: 69.9 }
  expect(belowThreshold([low, { ...s, average: 70 }, { ...s, average: 0, entries: [] }])).toEqual([low])
})

it('counts zeros and rounds up the equal score', () => {
  expect(gradePlan([0, 99], 70, 2)).toMatchObject({ needed: 181, minimum: 91, possible: true })
  expect(gradePlan([100], 40, 1)?.minimum).toBe(0)
  expect(gradePlan([], 70, 2)?.minimum).toBe(70)
})

it('distinguishes a reachable perfect score from an impossible one', () => {
  expect(gradePlan([40], 70, 1)?.possible).toBe(true)
  expect(gradePlan([39], 70, 1)).toMatchObject({ possible: false, maximum: 69.5 })
  expect(gradePlan([90], 70, 0)).toBeNull()
  expect(gradePlan([90], 101, 1)).toBeNull()
})

it('compares equal windows only', () => {
  expect(recentChange([80])).toBeNull()
  expect(recentChange([0, 60, 70, 80, 90])).toEqual({ size: 2, delta: 20 })
})
