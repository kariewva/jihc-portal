import type { PlannedActivity } from '@/types'
import { addDays, startOfWeek, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'

/** Evenings in the etude classroom for the current week; bookings in spaces come from mocks/spaces */
export function seedPlan(now = clockNow()): PlannedActivity[] {
  const day = (n: number) => toISODate(addDays(startOfWeek(now), n))
  const p = (
    id: string,
    groupId: string,
    groupName: string,
    d: number,
    activity: PlannedActivity['activity'],
    plannedBy: string,
    plannedById: string,
    note?: string,
  ): PlannedActivity => ({
    id,
    groupId,
    groupName,
    date: day(d),
    start: '21:00',
    end: '22:00',
    activity,
    place: 'classroom',
    note,
    plannedById,
    plannedBy,
  })
  const list = [
    p('pa-1', 'g-p221', '3F-1', 0, 'tea', 'Ахметова А.', 'u-other', 'Каждый приносит что-то к чаю'),
    p('pa-2', 'g-p221', '3F-1', 2, 'free', 'Ахметова А.', 'u-other'),
    p('pa-3', 'g-p221', '3F-1', 3, 'drawing', 'Ахметова А.', 'u-other'),
    p('pa-4', 'g-p222', '3F-2', 0, 'study', 'Алиев Р.', 'u-tu-ali', 'Подготовка к контрольной по алгоритмам'),
    p('pa-5', 'g-p222', '3F-2', 3, 'cinema', 'Алиев Р.', 'u-tu-ali'),
    p('pa-6', 'g-vt241', '1F-2', 1, 'tea', 'Алиев Р.', 'u-tu-ali'),
    p('pa-7', 'g-is231', '2D-1', 3, 'free', 'Нурланова Г.', 'u-other'),
  ]
  // so the student's home always shows an evening: movie time tonight for 3F-1,
  // unless 3F-1 already has something (seeded above, or bookings on Tuesday and Friday)
  const wd = (now.getDay() + 6) % 7
  if (![0, 1, 2, 3, 4].includes(wd)) {
    list.push(p('pa-8', 'g-p221', '3F-1', wd, 'cinema', 'Ахметова А.', 'u-other', 'Снэки берём с собой'))
  }
  return list
}
