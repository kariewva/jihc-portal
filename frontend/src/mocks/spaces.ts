import type { Booking, Space } from '@/types'
import { addDays, startOfWeek, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'

/**
 * Spaces of the college for the demo.
 * Girls' dorm rooms carry their real names. The boys' room names are placeholders
 * until the college gives them (marked placeholderName). Photos come from the backend.
 */
export const spaces: Space[] = [
  // girls' dormitory
  { id: 'sp-activity', name: 'Activity room', zone: 'dorm', kind: 'room', gender: 'female', capacity: 30 },
  { id: 'sp-kazakh', name: 'Kazakh room', zone: 'dorm', kind: 'room', gender: 'female', capacity: 25 },
  { id: 'sp-mezun', name: 'Mezun room', zone: 'dorm', kind: 'room', gender: 'female', capacity: 20 },
  { id: 'sp-reading', name: 'Reading room', zone: 'dorm', kind: 'room', gender: 'female', capacity: 18 },
  { id: 'sp-locman', name: 'Locman room', zone: 'dorm', kind: 'room', gender: 'female', capacity: 20 },
  // boys' dormitory (placeholder names)
  { id: 'sp-b-game', name: 'Game room', zone: 'dorm', kind: 'room', gender: 'male', capacity: 30, placeholderName: true },
  { id: 'sp-b-study', name: 'Study room', zone: 'dorm', kind: 'room', gender: 'male', capacity: 25, placeholderName: true },
  { id: 'sp-b-field', name: 'Футбольное поле', zone: 'dorm', kind: 'field', gender: 'male', capacity: 40, placeholderName: true },
  // outdoor, shared by everyone
  { id: 'sp-tapchan-back', name: 'Тапчан за колледжем', zone: 'outdoor', kind: 'tapchan', capacity: 15 },
  { id: 'sp-tapchan-front', name: 'Тапчан перед колледжем', zone: 'outdoor', kind: 'tapchan', capacity: 15 },
  { id: 'sp-mangal', name: 'Мангальная', zone: 'outdoor', kind: 'mangal', capacity: 25 },
  { id: 'sp-coffee', name: 'Кофе-зона', zone: 'outdoor', kind: 'coffee', capacity: 20 },
]

/** A few bookings around the current week so the calendar is not empty */
export function seedBookings(): Booking[] {
  // n = day of the current week, 0 = Monday
  const day = (n: number) => toISODate(addDays(startOfWeek(clockNow()), n))
  const at = new Date(clockNow().getTime() - 86400000).toISOString()
  const b = (
    id: string,
    spaceId: string,
    d: number,
    start: string,
    end: string,
    groups: [string, string][],
    activity: Booking['activity'],
    bookedBy: string,
    bookedById = 'u-other',
  ): Booking => ({
    id,
    spaceId,
    date: day(d),
    start,
    end,
    groupIds: groups.map((g) => g[0]),
    groupNames: groups.map((g) => g[1]),
    activity,
    bookedBy,
    bookedById,
    createdAt: at,
  })
  // the next school day, for a demo booking that runs into the evening etude
  let next = addDays(clockNow(), 1)
  while ((next.getDay() + 6) % 7 > 4) next = addDays(next, 1)
  const clash: Booking = {
    ...b('bk-13', 'sp-b-study', 0, '18:00', '19:30', [['g-vt241', '1F-2']], 'study', 'Алиев Р.', 'u-tu-ali'),
    date: toISODate(next),
  }
  // a joint event 2D-1 invites 1F-2 to (the demo teacher answers), and one he sent to 3F-1
  const soon = (n: number) => toISODate(addDays(clockNow(), n))
  const invite: Booking = {
    ...b(
      'bk-14',
      'sp-tapchan-front',
      0,
      '17:30',
      '18:30',
      [
        ['g-is231', '2D-1'],
        ['g-vt241', '1F-2'],
      ],
      'tea',
      'Нурланова Г.',
      'u-tu-nur',
    ),
    date: soon(1),
    note: 'Знакомство первокурсников со вторым курсом',
    guest: { groupId: 'g-vt241', groupName: '1F-2', tutor: 'Алиев Р.', status: 'pending' },
  }
  const sent: Booking = {
    ...b(
      'bk-15',
      'sp-coffee',
      0,
      '17:30',
      '18:30',
      [
        ['g-p222', '3F-2'],
        ['g-p221', '3F-1'],
      ],
      'tea',
      'Алиев Р.',
      'u-tu-ali',
    ),
    date: soon(2),
    guest: { groupId: 'g-p221', groupName: '3F-1', tutor: 'Ахметова А.', status: 'pending' },
  }
  return [
    invite,
    sent,
    clash,
    b('bk-1', 'sp-kazakh', 4, '21:00', '22:15', [['g-p221', '3F-1']], 'cinema', 'Ахметова А.'),
    b('bk-2', 'sp-activity', 2, '21:00', '22:00', [['g-is231', '2D-1']], 'crafts', 'Нурланова Г.'),
    b('bk-3', 'sp-reading', 1, '21:00', '22:00', [['g-p221', '3F-1']], 'study', 'Ахметова А.'),
    b('bk-4', 'sp-mezun', 5, '21:00', '22:30', [['g-is231', '2D-1']], 'tea', 'Нурланова Г.'),
    b(
      'bk-5',
      'sp-b-field',
      5,
      '21:00',
      '22:00',
      [
        ['g-p222', '3F-2'],
        ['g-vt241', '1F-2'],
      ],
      'football',
      'Алиев Р.',
      'u-tu-ali',
    ),
    b('bk-6', 'sp-b-field', 2, '21:00', '22:00', [['g-p222', '3F-2']], 'football', 'Беков Р.'),
    b(
      'bk-7',
      'sp-mangal',
      6,
      '17:00',
      '19:00',
      [
        ['g-p221', '3F-1'],
        ['g-p222', '3F-2'],
      ],
      'bbq',
      'Омаров Н.',
    ),
    b('bk-8', 'sp-tapchan-back', 3, '16:30', '17:30', [['g-vt241', '1F-2']], 'free', 'Сатыбалдиев К.'),
    b('bk-9', 'sp-coffee', 0, '16:15', '17:00', [['g-is231', '2D-1']], 'other', 'Ли Е.'),
    b('bk-10', 'sp-kazakh', 6, '21:00', '22:30', [['g-is231', '2D-1']], 'drawing', 'Нурланова Г.'),
    b('bk-11', 'sp-b-game', 4, '21:00', '22:00', [['g-p222', '3F-2']], 'free', 'Беков Р.'),
    b('bk-12', 'sp-tapchan-front', 6, '15:00', '16:30', [['g-p221', '3F-1']], 'tea', 'Ахметова А.'),
  ]
}
