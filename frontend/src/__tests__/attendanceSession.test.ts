import { expect, it, vi } from 'vitest'
import { lessonKey, readMarks } from '../pages/teacher/attendanceSession'

it('restores marks only for the same teacher and lesson', () => {
  const key = lessonKey('t','g','s','2026-12-22',2)
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => k === key ? '{"a":"late"}' : null })
  try {
    expect(readMarks(key)).toEqual({ a: 'late' })
    for (const other of [
      lessonKey('u','g','s','2026-12-22',2),
      lessonKey('t','h','s','2026-12-22',2),
      lessonKey('t','g','x','2026-12-22',2),
      lessonKey('t','g','s','2026-12-23',2),
      lessonKey('t','g','s','2026-12-22',3),
    ]) expect(readMarks(other)).toEqual({})
  } finally {
    vi.unstubAllGlobals()
  }
})
