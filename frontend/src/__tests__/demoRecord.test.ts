import { expect, it } from 'vitest'
import { DEMO_STUDENT } from '@/core/seed'
import { demoSeed } from '@/services/core.service'
import { buildStudentGrades } from '@/services/mock/grades.mock'
import { clockNow } from '@/utils/clock'

it('shows the parent the same average as the student sees', () => {
  const own = buildStudentGrades('sem-1')
  const mean = own.reduce((sum, g) => sum + g.average, 0) / own.length
  expect(demoSeed(clockNow()).students.find((s) => s.id === DEMO_STUDENT)!.average).toBe(Math.round(mean))
})
