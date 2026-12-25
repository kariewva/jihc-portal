import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import type { Lesson, Locale } from '@/types'
import { Bar, Skeleton, SkeletonRows } from '@/components/ui/Feedback'
import { Section } from '@/features/work/ui'
import { useI18n } from '@/locales'
import { lessonTypeLabel } from '@/locales/enums'
import { focusLesson, lessonProgress, lessonStatus, minutesUntil } from '@/features/schedule/lessonStatus'
import { useNow } from '@/hooks/useNow'
import { cn, fmt, formatDate, minutesOf, toISODate } from '@/utils'
import { lunchBetween } from '@/utils/bells'

/** The top of a home page: the lesson running now or the next one, and what can be done about it */
export function NextLessonCard({
  lessons,
  loading,
  showGroup,
  name,
  children,
}: {
  lessons?: Lesson[]
  loading: boolean
  showGroup?: boolean
  name?: string
  children?: ReactNode
}) {
  const { t, locale } = useI18n()
  const now = useNow()
  const focus = lessons ? focusLesson(lessons, now) : null
  const l = focus?.lesson
  const h = now.getHours()
  const hello = t.dashboard[h < 12 ? 'morning' : h < 18 ? 'day' : 'evening']

  return (
    <section className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6 border-b border-line pb-8">
      <div className="min-w-0 max-w-3xl">
        {name && (
          <p className="mb-6 text-[15px] text-muted">
            {hello}, {name}. <span className="inline-block first-letter:uppercase">{formatDate(now, locale, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          </p>
        )}
        {loading ? (
          <Skeleton className="h-24 w-80 max-w-full" />
        ) : !focus || !l ? (
          <h2 className="text-[28px] leading-tight font-semibold tracking-[-0.025em] sm:text-[36px]">{t.dashboard.noMoreToday}</h2>
        ) : (
          <>
            <p className="text-[15px]">
              <span className={cn('font-medium', focus.running && 'text-primary')}>
                {focus.lunch ? t.schedule.lunchNow : focus.running ? t.dashboard.nowLesson : t.dashboard.nextLesson}
              </span>
              <span className="tabular text-muted">
                , {l.date !== toISODate(now) && `${formatDate(l.date, locale, { weekday: 'long', day: 'numeric', month: 'short' })}, `}
                {l.start}–{l.end}
              </span>
            </p>
            <h2 className="mt-1.5 text-[28px] leading-tight font-semibold tracking-[-0.025em] sm:text-[36px]">{l.subject}</h2>
            <p className="mt-2 text-[15px] text-muted">
              {showGroup ? l.groupName : l.teacher}, {t.common.room} {l.room}, {lessonTypeLabel[locale][l.type].toLowerCase()}
              {!focus.running && ', '}
              {!focus.running &&
                (focus.lunch && l.lunch ? fmt(t.schedule.resumesAt, { time: l.halves?.[1]?.start ?? l.lunch.end }) : formatCountdown(minutesUntil(l, now), locale))}
            </p>
            {focus.running && <Bar value={lessonProgress(l, now)} className="mt-4 max-w-md" />}
          </>
        )}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </section>
  )
}

function formatCountdown(mins: number, locale: Locale) {
  const rtf = new Intl.RelativeTimeFormat(locale === 'kz' ? 'kk' : locale, { numeric: 'auto' })
  if (mins >= 1440) return rtf.format(Math.round(mins / 1440), 'day')
  if (mins >= 90) return rtf.format(Math.round(mins / 60), 'hour')
  return rtf.format(Math.max(1, mins), 'minute')
}

/** Today's lessons line by line, with the lunch between them */
export function TodaySchedule({ lessons, loading, to, showGroup }: { lessons?: Lesson[]; loading: boolean; to: string; showGroup?: boolean }) {
  const { t } = useI18n()
  const now = useNow()
  const today = lessons ?? []

  return (
    <Section title={t.dashboard.todaySchedule} action={<MoreLink to={to}>{t.common.viewAll}</MoreLink>}>
      {loading ? (
        <SkeletonRows rows={4} className="pt-3" />
      ) : today.length === 0 ? (
        <p className="py-3.5 text-[15px] text-muted">{t.dashboard.noLessons}</p>
      ) : (
        <ol className="divide-y divide-line-soft">
          {today.map((l, i) => {
            const st = lessonStatus(l, today, now)
            const prev = today[i - 1]
            const lunch = prev ? lunchBetween(l.course, prev.end, l.start) : undefined
            const gap = prev ? minutesOf(l.start) - minutesOf(prev.end) : 0
            const pause = lunch ? fmt(t.schedule.lunch, { from: lunch.start, to: lunch.end }) : gap >= 15 ? `${gap} ${t.dashboard.min}` : ''
            return (
              <li key={l.id} className="py-3">
                {pause && <p className="mb-3 border-b border-line-soft pb-3 pl-[120px] text-[14px] text-muted max-sm:pl-[72px]">{pause}</p>}
                <div className={cn('grid grid-cols-[56px_1fr] gap-x-4 text-[15px] sm:grid-cols-[104px_1fr]', st === 'done' && 'text-muted')}>
                  <span className="tabular">
                    {l.start}
                    <span className="max-sm:hidden">–{l.end}</span>
                  </span>
                  <div className="min-w-0">
                    <p className={cn(st !== 'done' && 'font-medium', l.cancelled && 'line-through')}>
                      {l.subject}
                      {st === 'now' && <span className="ml-3 text-primary">{t.dashboard.nowLesson}</span>}
                      {st === 'lunch' && <span className="ml-3 text-warning">{t.schedule.lunchNow}</span>}
                    </p>
                    <p className="text-[14px] text-muted">
                      {showGroup ? l.groupName : l.teacher}, {t.common.room} {l.room}
                      {l.lunch && `, ${fmt(t.schedule.lunchInside, { from: l.lunch.start, to: l.lunch.end })}`}
                    </p>
                    {l.substitution && <p className="text-[14px] text-warning">{l.substitution.note}</p>}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </Section>
  )
}

export function MoreLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="text-[14px] font-medium text-primary hover:text-deep">
      {children}
    </Link>
  )
}
