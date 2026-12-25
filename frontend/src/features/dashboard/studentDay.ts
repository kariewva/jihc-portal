import type { GroupBusy, Lesson, PlannedActivity } from '@/types'
import { lunchBetween } from '@/utils/bells'
import { minutesOf } from '@/utils'

export type DayKind = 'lesson' | 'lunch' | 'free' | 'etude' | 'evening'

export interface DayItem {
  id: string
  kind: DayKind
  start: string
  end: string
  lesson?: Lesson
  activity?: PlannedActivity
  /** the study hours joined into this item */
  parts?: { start: string; end: string }[]
}

export type DayState = 'done' | 'now' | 'ahead'

/** a pause this long between classes and the evening is shown as free time */
const FREE_FROM = 60
/** study hours with a short rest between them are one item */
const ETUDE_REST = 30

/** The whole day of a student in order: lessons, lunch, free time, study hours, the group's evening */
export function buildDay(lessons: Lesson[], busy: GroupBusy[] = [], plan: PlannedActivity[] = []): DayItem[] {
  const items: DayItem[] = []
  const sorted = [...lessons].sort((a, b) => a.start.localeCompare(b.start))
  sorted.forEach((l, i) => {
    const prev = sorted[i - 1]
    const lunch = prev && lunchBetween(l.course, prev.end, l.start)
    if (lunch) items.push({ id: `lunch-${lunch.start}`, kind: 'lunch', start: lunch.start, end: lunch.end })
    items.push({ id: l.id, kind: 'lesson', start: l.start, end: l.end, lesson: l })
  })

  const evening: DayItem[] = []
  for (const e of busy.filter((b) => b.kind === 'etude').sort((a, b) => a.start.localeCompare(b.start))) {
    const last = evening.at(-1)
    const part = { start: e.start, end: e.end }
    if (last?.parts && minutesOf(e.start) - minutesOf(last.end) <= ETUDE_REST) {
      last.parts.push(part)
      last.end = e.end
    } else evening.push({ id: `etude-${e.start}`, kind: 'etude', ...part, parts: [part] })
  }
  for (const p of plan) evening.push({ id: p.id, kind: 'evening', start: p.start, end: p.end, activity: p })
  evening.sort((a, b) => a.start.localeCompare(b.start))

  const last = items.at(-1)
  const first = evening[0]
  if (last && first && minutesOf(first.start) - minutesOf(last.end) >= FREE_FROM) {
    items.push({ id: 'free', kind: 'free', start: last.end, end: first.start })
  }
  return [...items, ...evening].sort((a, b) => a.start.localeCompare(b.start))
}

export function dayState(item: { start: string; end: string }, minute: number): DayState {
  return minute >= minutesOf(item.end) ? 'done' : minute >= minutesOf(item.start) ? 'now' : 'ahead'
}

/** What is going on and what comes after it; cancelled lessons do not count */
export function dayFocus(items: DayItem[], minute: number): { now?: DayItem; next?: DayItem } {
  const real = items.filter((i) => !i.lesson?.cancelled)
  return {
    now: real.find((i) => i.kind !== 'free' && dayState(i, minute) === 'now'),
    next: real.find((i) => i.kind !== 'free' && dayState(i, minute) === 'ahead'),
  }
}

/** Long Cyrillic words may break by syllables inside a narrow block */
export const softBreaks = (text: string) =>
  text.replace(/[а-яёәғқңөұүһі]{9,}/gi, (word) =>
    word.replace(/([аеёиоуыэюяәөұүі])(?=[^аеёиоуыэюяәөұүіьъй][аеёиоуыэюяәөұүі][а-яёәғқңөұүһі])/gi, (v, _g, at: number) => (at > 1 ? `${v}\u00AD` : v)),
  )
