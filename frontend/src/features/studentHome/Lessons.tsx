import { motion } from 'motion/react'
import { ArrowRightLeft, CalendarDays, Clock3, Coffee, MapPin, UserRound } from 'lucide-react'
import { Fragment } from 'react'
import type { Lesson, Locale } from '@/types'
import { SkeletonRows } from '@/components/ui/Feedback'
import { Badge, Card, CardHeader, EmptyState } from '@/features/studentHome/Card'
import { useI18n } from '@/locales'
import { lessonTypeLabel } from '@/locales/enums'
import { focusLesson, lessonProgress, lessonStatus, minutesUntil } from '@/features/schedule/lessonStatus'
import { useNow } from '@/hooks/useNow'
import { cn, fmt, formatDate, minutesOf, toISODate } from '@/utils'
import { lunchBetween } from '@/utils/bells'

/** Accent card: the lesson running now or the next one */
export function NextLessonCard({ lessons, loading }: { lessons?: Lesson[]; loading: boolean }) {
  const { t, locale } = useI18n()
  const now = useNow()
  const focus = lessons ? focusLesson(lessons, now) : null

  return (
    <section className="relative flex h-full min-h-[230px] flex-col overflow-hidden rounded-[22px] bg-accent p-6 text-white shadow-glow">
      <div className="grid-bg absolute inset-0 opacity-25 invert" aria-hidden />
      <div className="absolute -right-10 -bottom-16 size-56 rounded-full bg-white/15 blur-2xl" aria-hidden />
      <div className="relative flex items-center justify-between">
        <p className="inline-flex items-center gap-2 text-[13px] font-medium text-white/85">
          {focus?.running && <span className="size-2 rounded-full bg-white [animation:pulse-ring_1.6s_ease-out_infinite]" />}
          {focus?.lunch ? t.schedule.lunchNow : focus?.running ? t.dashboard.nowLesson : t.dashboard.nextLesson}
        </p>
        {focus && (
          <span className="tabular rounded-full bg-white/18 px-2.5 py-1 text-[12px] font-semibold ring-1 ring-white/25">
            {focus.lesson.start}–{focus.lesson.end}
          </span>
        )}
      </div>

      {loading ? (
        <div className="relative mt-6 space-y-3">
          <div className="h-6 w-3/4 rounded-lg bg-white/20" />
          <div className="h-4 w-1/2 rounded-lg bg-white/15" />
        </div>
      ) : focus ? (
        <div className="relative mt-auto pt-6">
          <p className="text-[12.5px] font-medium text-white/75">
            {lessonTypeLabel[locale][focus.lesson.type]}
            {focus.lesson.date !== toISODate(now) && ` · ${formatDate(focus.lesson.date, locale, { weekday: 'long', day: 'numeric', month: 'short' })}`}
          </p>
          <h3 className="mt-1 text-[22px] leading-tight font-semibold tracking-[-0.02em]">{focus.lesson.subject}</h3>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-white/85">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-3.5" /> {t.common.room} {focus.lesson.room}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <UserRound className="size-3.5" /> {focus.lesson.teacher}
            </span>
          </div>
          {focus.running ? (
            <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/25">
              <motion.div
                className="h-full rounded-full bg-white"
                initial={{ width: 0 }}
                animate={{ width: `${lessonProgress(focus.lesson, now)}%` }}
                transition={{ duration: 1, ease: 'easeOut' }}
              />
            </div>
          ) : focus.lunch && focus.lesson.lunch ? (
            <p className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[12.5px] font-medium">
              <Coffee className="size-3.5" />
              {fmt(t.schedule.resumesAt, { time: focus.lesson.halves?.[1]?.start ?? focus.lesson.lunch.end })}
            </p>
          ) : (
            <p className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[12.5px] font-medium">
              <Clock3 className="size-3.5" />
              {formatCountdown(minutesUntil(focus.lesson, now), locale)}
            </p>
          )}
        </div>
      ) : (
        <p className="relative mt-auto text-[15px] font-medium text-white/90">{t.dashboard.noMoreToday}</p>
      )}
    </section>
  )
}

function formatCountdown(mins: number, locale: Locale) {
  const rtf = new Intl.RelativeTimeFormat(locale === 'kz' ? 'kk' : locale, { numeric: 'auto' })
  if (mins >= 1440) return rtf.format(Math.round(mins / 1440), 'day')
  if (mins >= 90) return rtf.format(Math.round(mins / 60), 'hour')
  return rtf.format(Math.max(1, mins), 'minute')
}

/** Vertical timeline of today's lessons with breaks */
export function TodaySchedule({ lessons, loading, to }: { lessons?: Lesson[]; loading: boolean; to: string }) {
  const { t, locale } = useI18n()
  const now = useNow()
  const today = lessons ?? []
  const left = today.filter((l) => lessonStatus(l, today, now) !== 'done').length

  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        icon={<CalendarDays />}
        title={t.dashboard.todaySchedule}
        subtitle={lessons ? `${today.length} ${t.dashboard.ofLessons} · ${t.dashboard.lessonsLeft} ${left}` : undefined}
        to={to}
        toLabel={t.common.viewAll}
      />
      <div className="flex-1 px-5 pb-5">
        {loading ? (
          <SkeletonRows rows={4} className="pt-2" />
        ) : today.length === 0 ? (
          <EmptyState title={t.dashboard.noLessons} />
        ) : (
          <ol className="relative">
            {today.map((l, i) => {
              const st = lessonStatus(l, today, now)
              const prev = today[i - 1]
              const gap = prev ? minutesOf(l.start) - minutesOf(prev.end) : 0
              const lunch = prev ? lunchBetween(l.course, prev.end, l.start) : undefined
              return (
                <Fragment key={l.id}>
                  {(gap >= 15 || lunch) && (
                    <li className="flex items-center gap-3 py-1.5 pl-[54px] text-[12px] text-faint">
                      <Coffee className="size-3.5" /> {lunch ? fmt(t.schedule.lunch, { from: lunch.start, to: lunch.end }) : `${gap} ${t.dashboard.min}`}
                    </li>
                  )}
                  <li className="relative flex gap-3 py-1.5">
                    <div className="tabular w-[42px] shrink-0 pt-2.5 text-right text-[12.5px] leading-tight">
                      <span className={cn('font-semibold', st === 'done' ? 'text-faint' : 'text-ink')}>{l.start}</span>
                      <br />
                      <span className="text-faint">{l.end}</span>
                    </div>
                    <div
                      className={cn(
                        'relative flex-1 rounded-[14px] border px-3.5 py-3 transition-colors',
                        st === 'now' ? 'border-[#bcd3f7] bg-ice shadow-[inset_3px_0_0_#2563EB]' : st === 'done' ? 'border-transparent bg-bg' : 'border-line-soft bg-surface',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className={cn('text-[14px] leading-snug font-semibold', st === 'done' ? 'text-muted' : 'text-ink')}>{l.subject}</p>
                        {st === 'now' && (
                          <Badge tone="primary" dot>
                            {t.dashboard.nowLesson}
                          </Badge>
                        )}
                        {st === 'lunch' && <Badge tone="warning">{t.schedule.lunchNow}</Badge>}
                        {st === 'next' && <Badge tone="neutral">{t.dashboard.nextLesson}</Badge>}
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted">
                        <span>{lessonTypeLabel[locale][l.type]}</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3" />
                          {l.room}
                        </span>
                        <span>{l.teacher}</span>
                      </p>
                      {l.lunch && (
                        <p className="mt-1 flex items-center gap-1.5 text-[12px] text-muted">
                          <Coffee className="size-3" /> {fmt(t.schedule.lunchInside, { from: l.lunch.start, to: l.lunch.end })}
                        </p>
                      )}
                      {l.substitution && (
                        <p className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-warning-soft px-2 py-1 text-[11.5px] font-medium text-warning">
                          <ArrowRightLeft className="size-3" /> {l.substitution.note}
                        </p>
                      )}
                    </div>
                  </li>
                </Fragment>
              )
            })}
          </ol>
        )}
      </div>
    </Card>
  )
}
