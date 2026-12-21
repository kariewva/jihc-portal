import { expect, it } from 'vitest'
import { announcements, buildLessons } from '@/mocks/data'
import { buildStudentGrades } from '@/services/mock/grades.mock'
import { studentNotices } from '@/services/mock/studentNotices'

it('targets the student group and opens the specific announcement', () => {
  const items = ['3F-1', '3F-2', 'Everyone', 'Teachers'].map(audience => ({ ...announcements[0], id: audience, audience }))
  const feed = studentNotices('3F-1', items, [], [])
  expect(feed.map(n => n.link)).toEqual(['/app/announcements?id=3F-1', '/app/announcements?id=Everyone'])
})

it('links only changed lessons to their actual dates', () => {
  const lessons = buildLessons('student', new Date(2026,11,21), 7)
  const changed = lessons.filter(l => l.substitution)
  expect(changed.length).toBeGreaterThan(0)
  expect(studentNotices(undefined, [], [], lessons).map(n => n.link))
    .toEqual(changed.map(l => '/app/schedule?date=' + l.date))
})

it('combines low and declining scores without duplicating warnings', () => {
  const s = buildStudentGrades('sem-1')[0]
  const entries = s.entries.slice(0, 2).map((e,i) => ({ ...e, value: i ? 50 : 80 }))
  const feed = studentNotices(undefined, [], [{ ...s, entries, average: 65 }], [])
  expect(feed.map(n => n.kind)).toEqual(['risk', 'grade'])
  expect(feed[1].text).toContain('50/100')
  expect(feed[0].link).toBe('/app/grades?subject=' + s.subjectId)
  expect(studentNotices(undefined, [], [{ ...s, entries: [], average: 0 }], [])).toEqual([])
})
