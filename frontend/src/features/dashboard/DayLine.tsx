import { Fragment } from 'react'
import type { Lesson, PlannedActivity } from '@/types'
import { Skeleton } from '@/components/ui/Feedback'
import { Tile } from '@/features/dashboard/Tile'
import { MoreLink } from '@/features/dashboard/LessonWidgets'
import { type DayItem, dayFocus, dayState, softBreaks } from '@/features/dashboard/studentDay'
import { useL } from '@/features/work/ui'
import { useNow } from '@/hooks/useNow'
import { useI18n } from '@/locales'
import { cn, fmt, formatDate, minutesOf, nowMinutes } from '@/utils'

const look: Record<DayItem['kind'], string> = {
  lesson: 'bg-[#c9deff]',
  lunch: 'bg-[#e3f1dc]',
  free: 'border-2 border-dashed border-[#cbd5e4]',
  etude: 'bg-[#fbe0b4]',
  evening: 'bg-[#d9d0ff]',
}
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

function useDayText(place: (p: PlannedActivity) => string) {
  const { t } = useI18n()
  const L = useL()
  const title = (i: DayItem) =>
    i.kind === 'lesson'
      ? i.lesson!.subject
      : i.kind === 'lunch'
        ? t.schedule.lunchNow
        : i.kind === 'etude'
          ? t.spaces.busyKinds.etude
          : i.kind === 'evening'
            ? t.spaces.activities[i.activity!.activity]
            : L('Свободное время', 'Бос уақыт', 'Free time')
  const detail = (i: DayItem) => {
    if (i.lesson) return i.lesson.cancelled ? L('Отменена', 'Болмайды', 'Cancelled') : /^\d/.test(i.lesson.room) ? `${t.common.room} ${i.lesson.room}` : i.lesson.room
    if (i.activity) return i.activity.pending ? t.plan.pending : place(i.activity)
    if (i.parts) return i.parts.map((p) => `${p.start}–${p.end}`).join(', ')
    return ''
  }
  return { title, detail }
}

/** The greeting, and in one line what is going on now and what comes next; `upcoming` is the next lesson when today has none left */
export function DayHeading({
  name,
  items,
  upcoming,
  loading,
  place,
}: {
  name?: string
  items: DayItem[]
  upcoming?: Lesson
  loading: boolean
  place: (p: PlannedActivity) => string
}) {
  const { t, locale } = useI18n()
  const L = useL()
  const now = useNow()
  const { title } = useDayText(place)
  const h = now.getHours()
  const focus = dayFocus(items, nowMinutes(now))
  const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
  // a subject keeps its capital letter; lunch, study hours and evenings are ordinary words
  const after = (i: DayItem) => (i.kind === 'lesson' ? title(i) : low(title(i)))

  const line = () => {
    if (focus.now) {
      const base = L(`${title(focus.now)} до ${focus.now.end}`, `${title(focus.now)}, ${focus.now.end} дейін`, `${title(focus.now)} until ${focus.now.end}`)
      return focus.next ? `${base}, ${L('потом', 'содан кейін', 'then')} ${after(focus.next)}` : base
    }
    if (focus.next) return L(`${title(focus.next)} в ${focus.next.start}`, `${title(focus.next)}, ${focus.next.start}`, `${title(focus.next)} at ${focus.next.start}`)
    return items.length ? L('На сегодня всё', 'Бүгінге бәрі осы', 'That is all for today') : t.dashboard.noLessons
  }

  return (
    <div>
      <p className="text-[15px] text-muted">
        {t.dashboard[h < 12 ? 'morning' : h < 18 ? 'day' : 'evening']}, {name}.{' '}
        <span className="inline-block first-letter:uppercase">{formatDate(now, locale, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
      </p>
      {loading ? <Skeleton className="mt-2 h-10 w-96 max-w-full" /> : <h2 className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.03em] sm:text-[34px]">{line()}</h2>}
      {!loading && upcoming && (
        <p className="mt-1.5 text-[15px] text-muted">
          {t.dashboard.nextLesson}: {upcoming.subject}, {formatDate(upcoming.date, locale, { weekday: 'long', day: 'numeric', month: 'long' })},{' '}
          <span className="tabular">{upcoming.start}</span>
        </p>
      )}
    </div>
  )
}

/** The day as one line of blocks, as long as they last; on a narrow screen a list */
export function DayLine({ items, loading, place }: { items: DayItem[]; loading: boolean; place: (p: PlannedActivity) => string }) {
  const { t } = useI18n()
  const L = useL()
  const now = useNow()
  const { title, detail } = useDayText(place)
  const minute = nowMinutes(now)

  return (
    <Tile className="@container bg-surface" title={L('Мой день', 'Менің күнім', 'My day')} action={<MoreLink to="/app/schedule">{t.plan.openWeek}</MoreLink>}>
      {loading ? (
        <Skeleton className="h-36" />
      ) : items.length === 0 ? (
        <p className="text-[15px] text-muted">{t.dashboard.noLessons}</p>
      ) : (
        <ol className="flex flex-col gap-2 @4xl:flex-row @4xl:gap-0">
          {items.map((i, at) => {
            const state = i.lesson?.cancelled ? 'done' : dayState(i, minute)
            const prev = items[at - 1]
            const gap = prev ? Math.max(0, minutesOf(i.start) - minutesOf(prev.end)) : 0
            const between = prev && gap > 0 && minute >= minutesOf(prev.end) && minute < minutesOf(i.start)
            const running = state === 'now'
            const length = minutesOf(i.end) - minutesOf(i.start)
            const note = detail(i)
            const note2 = i.lesson?.substitution?.note
            return (
              <Fragment key={i.id}>
                {prev && (
                  <li aria-hidden className="relative hidden min-w-1.5 @4xl:block" style={{ flex: `${gap} 0 6px` }}>
                    {between && <span className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-error" />}
                  </li>
                )}
                <li
                  className={cn('min-w-0 @4xl:min-w-[94px]', items.length < 3 && '@4xl:max-w-80')}
                  style={{ flex: `${length} 1 0px` }}
                  aria-current={running ? 'time' : undefined}
                >
                  <div className="tabular relative hidden h-7 text-[13px] text-muted @4xl:block">
                    {running ? (
                      <span
                        className="absolute top-0 -translate-x-1/2 rounded-[6px] bg-error px-1.5 font-semibold text-white after:absolute after:top-full after:left-1/2 after:h-2 after:w-0.5 after:bg-error"
                        style={{ left: `clamp(22px, ${((minute - minutesOf(i.start)) / length) * 100}%, calc(100% - 22px))` }}
                      >
                        {clock(minute)}
                      </span>
                    ) : (
                      i.start
                    )}
                  </div>
                  <div
                    className={cn(
                      'grid grid-cols-[48px_1fr] gap-x-3 rounded-[12px] px-3.5 py-2.5 @4xl:block @4xl:h-[124px] @4xl:overflow-hidden @4xl:px-3 @4xl:py-3',
                      running && i.kind !== 'free' ? 'bg-primary text-white' : state === 'done' ? 'bg-[#e3e8f0] text-muted' : look[i.kind],
                    )}
                  >
                    <span className="tabular text-[14px] leading-[22px] @4xl:hidden">{i.start}</span>
                    <div className="min-w-0">
                      <p className={cn('text-[15px] leading-[1.3] font-semibold hyphens-auto', i.lesson?.cancelled && 'line-through')}>{softBreaks(title(i))}</p>
                      {running && i.kind !== 'free' && <span className="sr-only">{t.dashboard.nowLesson}</span>}
                      {note && <p className="mt-0.5 text-[14px] leading-[1.3]">{note}</p>}
                      {i.lesson?.lunch && <p className="mt-0.5 text-[14px] leading-[1.3]">{fmt(t.schedule.lunchInside, { from: i.lesson.lunch.start, to: i.lesson.lunch.end })}</p>}
                      {note2 && <p className="mt-0.5 text-[14px] leading-[1.3]">{note2}</p>}
                    </div>
                  </div>
                </li>
              </Fragment>
            )
          })}
        </ol>
      )}
    </Tile>
  )
}
