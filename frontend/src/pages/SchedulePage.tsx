import { useSearchParams } from 'react-router-dom'
import { schoolDay, isSchoolDay } from '@/utils/schoolDays'
import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRightLeft, ChevronLeft, ChevronRight, Coffee, MapPin, UserRound, Users } from 'lucide-react'
import type { Lesson } from '@/types'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { useNow } from '@/hooks/useNow'
import { academicService } from '@/services/academic.service'
import { lessonStatus } from '@/features/schedule/lessonStatus'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button, IconButton } from '@/components/ui/Button'
import { Tabs } from '@/components/ui/Tabs'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { useI18n } from '@/locales'
import { lessonTypeLabel, weekdayShort } from '@/locales/enums'
import { addDays, cn, fmt, formatDate, fromISODate, minutesOf, startOfWeek, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'
import { lunchBetween, pairTime } from '@/utils/bells'

type View = 'day' | 'week'

function LessonCard({ l, all, compact, showGroup }: { l: Lesson; all: Lesson[]; compact?: boolean; showGroup?: boolean }) {
  const { t, locale } = useI18n()
  const now = useNow()
  const st = lessonStatus(l, all, now)
  return (
    <div
      className={cn(
        '@container relative rounded-[14px] border p-3.5 transition-all duration-200',
        st === 'now'
          ? 'border-[#b9d0f6] bg-ice shadow-[inset_3px_0_0_#2563EB,0_10px_24px_-16px_rgba(23,71,209,0.5)]'
          : st === 'done'
            ? 'border-line-soft bg-bg'
            : 'border-line-soft bg-surface hover:border-[#cfdcf1] hover:shadow-card',
      )}
    >
      {/* in a narrow card the status badge goes above the title instead of squeezing it */}
      <div className="flex flex-col-reverse items-start gap-1.5 @[17rem]:flex-row @[17rem]:justify-between @[17rem]:gap-2">
        <div className="min-w-0">
          <p className="tabular text-[12px] font-medium text-muted">
            {l.pair} {t.common.pair} · {pairTime(l)}
          </p>
          <p className={cn('mt-1 text-[14.5px] leading-snug font-semibold', st === 'done' ? 'text-muted' : 'text-ink')}>{l.subject}</p>
        </div>
        {st === 'now' && (
          <Badge tone="primary" dot>
            {t.dashboard.nowLesson}
          </Badge>
        )}
        {st === 'lunch' && <Badge tone="warning">{t.schedule.lunchNow}</Badge>}
      </div>
      <div className={cn('mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-muted', compact && 'flex-col gap-y-0.5')}>
        <span>{lessonTypeLabel[locale][l.type]}</span>
        <span className="inline-flex items-center gap-1">
          <MapPin className="size-3" /> {t.common.room} {l.room}
        </span>
        <span className="inline-flex items-center gap-1">
          {showGroup ? <Users className="size-3" /> : <UserRound className="size-3" />}
          {showGroup ? l.groupName : l.teacher}
        </span>
      </div>
      {l.lunch && (
        <p className="mt-2 flex items-center gap-1.5 text-[12px] text-muted">
          <Coffee className="size-3" /> {fmt(t.schedule.lunchInside, { from: l.lunch.start, to: l.lunch.end })}
        </p>
      )}
      {l.substitution && (
        <p className="mt-2.5 inline-flex items-start gap-1.5 rounded-md bg-warning-soft px-2 py-1 text-[11.5px] leading-snug font-medium text-warning">
          <ArrowRightLeft className="mt-px size-3 shrink-0" />
          <span>
            {l.substitution.note}
            {l.substitution.originalTeacher && <span className="font-normal"> · {t.schedule.instead} {l.substitution.originalTeacher}</span>}
          </span>
        </p>
      )}
    </div>
  )
}

/** Day view: vertical timeline with breaks */
function DayTimeline({ lessons, showGroup }: { lessons: Lesson[]; showGroup?: boolean }) {
  const { t } = useI18n()
  const now = useNow()
  if (!lessons.length) return <EmptyState title={t.dashboard.noLessons} text={t.schedule.freeDay} />
  return (
    <ol className="relative mx-auto max-w-3xl">
      <span className="absolute top-3 bottom-3 left-[67px] w-px bg-line md:left-[83px]" aria-hidden />
      {lessons.map((l, i) => {
        const prev = lessons[i - 1]
        const gap = prev ? minutesOf(l.start) - minutesOf(prev.end) : 0
        const lunch = prev ? lunchBetween(l.course, prev.end, l.start) : undefined
        const st = lessonStatus(l, lessons, now)
        return (
          <li key={l.id}>
            {gap > 0 && (
              <div className="flex items-center gap-4 py-2 pl-[84px] text-[12.5px] text-faint md:pl-[100px]">
                <Coffee className="size-3.5" />{' '}
                {lunch
                  ? fmt(t.schedule.lunch, { from: lunch.start, to: lunch.end })
                  : fmt(gap >= 20 ? t.schedule.bigBreak : t.schedule.break, { n: gap })}
              </div>
            )}
            <div className="relative flex gap-4 py-1.5">
              <div className="tabular w-[52px] shrink-0 pt-3 text-right md:w-[68px]">
                <p className={cn('text-[15px] font-semibold', st === 'done' ? 'text-faint' : 'text-ink')}>{l.start}</p>
                <p className="text-[12px] text-faint">{l.end}</p>
              </div>
              <span
                className={cn(
                  'relative z-10 mt-4 size-[11px] shrink-0 rounded-full border-2',
                  st === 'now' ? 'border-primary bg-primary ring-4 ring-primary/15' : st === 'done' ? 'border-[#b8c6dc] bg-[#b8c6dc]' : 'border-[#b8c6dc] bg-surface',
                )}
              />
              <div className="min-w-0 flex-1">
                <LessonCard l={l} all={lessons} showGroup={showGroup} />
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export default function SchedulePage() {
  const { t, locale } = useI18n()
  const { user } = useAuth()
  const showGroup = user?.role === 'teacher'
  const [view, setView] = useState<View>('day')
  const [params] = useSearchParams()
  const date = params.get('date') ?? ''
  const [anchor, setAnchor] = useState(() => isSchoolDay(date) ? fromISODate(date) : schoolDay(clockNow()))
  const today = clockNow()

  const weekStart = startOfWeek(anchor)
  const range = view === 'day' ? { from: toISODate(anchor), to: toISODate(anchor) } : { from: toISODate(weekStart), to: toISODate(addDays(weekStart, 4)) }
  const { data, loading, error, reload } = useAsync(() => academicService.getSchedule(range), [range.from, range.to])

  const byDay = useMemo(() => {
    const m = new Map<string, Lesson[]>()
    for (let i = 0; i < 5; i++) m.set(toISODate(addDays(weekStart, i)), [])
    data?.forEach((l) => m.get(l.date)?.push(l))
    return m
  }, [data, weekStart])

  const shift = (dir: 1 | -1) => setAnchor((a) => schoolDay(addDays(a, view === 'day' ? dir : dir * 7), dir))
  const isToday = toISODate(anchor) === toISODate(today)
  const substitutions = data?.filter((l) => l.substitution).length ?? 0

  const title =
    view === 'day'
      ? formatDate(anchor, locale, { weekday: 'long', day: 'numeric', month: 'long' })
      : `${formatDate(weekStart, locale, { day: 'numeric', month: 'short' })} — ${formatDate(addDays(weekStart, 4), locale, { day: 'numeric', month: 'short', year: 'numeric' })}`

  return (
    <div className="space-y-5">
      {/* controls */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2">
          <IconButton label={t.ui.prev} onClick={() => shift(-1)} className="border border-line bg-surface">
            <ChevronLeft className="size-[18px]" />
          </IconButton>
          <IconButton label={t.ui.forward} onClick={() => shift(1)} className="border border-line bg-surface">
            <ChevronRight className="size-[18px]" />
          </IconButton>
          <Button variant={isToday && view === 'day' ? 'secondary' : 'outline'} size="sm" className="h-10" disabled={schoolDay(today) !== today} onClick={() => setAnchor(schoolDay(clockNow()))}>
            {t.common.today}
          </Button>
          <h2 className="ml-2 text-[17px] font-semibold tracking-[-0.015em] first-letter:uppercase md:text-[20px]">{title}</h2>
        </div>
        <div className="flex items-center gap-3">
          {substitutions > 0 && (
            <Badge tone="warning">
              <ArrowRightLeft className="size-3" /> {fmt(t.schedule.substitutions, { n: substitutions })}
            </Badge>
          )}
          <Tabs<View>
            value={view}
            onChange={setView}
            items={[
              { value: 'day', label: t.schedule.day },
              { value: 'week', label: t.schedule.week },
            ]}
          />
        </div>
      </div>

      {/* day strip for quick switching */}
      {view === 'day' && (
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {Array.from({ length: 5 }, (_, i) => addDays(weekStart, i)).map((d) => {
            const active = toISODate(d) === toISODate(anchor)
            const isT = toISODate(d) === toISODate(today)
            return (
              <button
                key={d.toISOString()}
                onClick={() => setAnchor(d)}
                className={cn(
                  'flex min-w-[64px] flex-1 flex-col items-center rounded-[14px] border py-2.5 transition-all duration-200',
                  active ? 'border-transparent bg-accent text-white shadow-glow' : 'border-line bg-surface text-ink hover:border-[#c9d9f2]',
                )}
              >
                <span className={cn('text-[12px] font-medium', active ? 'text-white/80' : 'text-muted')}>{weekdayShort[locale][i(d)]}</span>
                <span className="tabular text-[18px] font-semibold">{d.getDate()}</span>
                <span className={cn('mt-0.5 size-1 rounded-full', isT ? (active ? 'bg-white' : 'bg-primary') : 'bg-transparent')} />
              </button>
            )
          })}
        </div>
      )}

      <Card className="p-4 md:p-6">
        {error ? (
          <ErrorState message={t.common.error} onRetry={reload} retryLabel={t.common.retry} />
        ) : loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={view + range.from}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
            >
              {view === 'day' ? (
                <DayTimeline lessons={data ?? []} showGroup={showGroup} />
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5 xl:gap-3">
                  {[...byDay.entries()].map(([date, list]) => {
                    const d = fromISODate(date)
                    const isT = date === toISODate(today)
                    return (
                      <div key={date} className="min-w-0">
                        <button
                          onClick={() => {
                            setAnchor(d)
                            setView('day')
                          }}
                          className={cn(
                            'mb-2.5 flex w-full items-baseline gap-2 rounded-[10px] px-2 py-1.5 text-left transition-colors hover:bg-ice',
                            isT && 'bg-ice',
                          )}
                        >
                          <span className={cn('text-[13px] font-semibold', isT ? 'text-primary' : 'text-ink')}>{weekdayShort[locale][i(d)]}</span>
                          <span className="tabular text-[13px] text-muted">{formatDate(d, locale, { day: 'numeric', month: 'short' })}</span>
                        </button>
                        <div className="space-y-2">
                          {list.length === 0 ? (
                            <p className="rounded-[12px] border border-dashed border-line px-3 py-4 text-center text-[12.5px] text-faint">{t.dashboard.noLessons}</p>
                          ) : (
                            list.map((l) => <LessonCard key={l.id} l={l} all={list} compact showGroup={showGroup} />)
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </Card>
    </div>
  )
}

function i(d: Date) {
  return (d.getDay() + 6) % 7
}
