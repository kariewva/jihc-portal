import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Announcement, AttendanceSummary, CollegeEvent, GradeTrendPoint, PlannedActivity, SubjectGrades } from '@/types'
import { ProgressRing, Skeleton, SkeletonRows } from '@/components/ui/Feedback'
import { activityLook } from '@/features/activities/activityLook'
import { MoreLink } from '@/features/dashboard/LessonWidgets'
import { Tile } from '@/features/dashboard/Tile'
import { useL } from '@/features/work/ui'
import { useI18n } from '@/locales'
import { categoryLabel, workTypeLabel } from '@/locales/enums'
import { belowThreshold } from '@/utils/gradePlan'
import { cn, formatDate, fromISODate, relativeTime, round1, scoreTone } from '@/utils'

export function AverageTile({ grades, trend, loading }: { grades?: SubjectGrades[]; trend?: GradeTrendPoint[]; loading: boolean }) {
  const { t } = useI18n()
  const L = useL()
  const avg = grades?.length ? round1(grades.reduce((a, g) => a + g.average, 0) / grades.length) : undefined
  const points = (trend ?? []).filter((p) => Number.isFinite(p.average))
  const delta = points.length > 1 ? round1(points[points.length - 1].average - points[0].average) : 0
  const low = belowThreshold(grades ?? [])
  // the bars start a little under the weakest week, so the change can be seen
  const floor = Math.max(0, Math.min(...points.map((p) => p.average)) - 8)
  return (
    <Tile className="flex flex-col bg-[#dff3e6]" title={t.common.average} action={<MoreLink to="/app/grades">{t.nav.grades}</MoreLink>}>
      {loading ? (
        <Skeleton className="h-28" />
      ) : (
        <>
          <p className="flex flex-wrap items-baseline gap-x-3">
            <span className="tabular text-[44px] leading-none font-semibold tracking-[-0.04em]">{avg ?? '—'}</span>
            {delta !== 0 && (
              <span className={cn('tabular text-[15px] font-semibold', delta > 0 ? 'text-success' : 'text-error')}>
                {delta > 0 ? '+' : '−'}
                {Math.abs(delta)} {L('за семестр', 'семестр ішінде', 'this semester')}
              </span>
            )}
          </p>
          {low.length > 0 && (
            <Link to="/app/grades" className="mt-2 text-[14px] font-medium text-error hover:underline">
              {t.journal.below70}: {low.map((s) => `${s.subject} ${s.average}`).join(', ')}
            </Link>
          )}
          {points.length > 1 && (
            <div className="mt-auto flex h-[104px] items-end gap-1.5 pt-4" aria-hidden>
              {points.map((p, i) => (
                <span
                  key={p.label}
                  title={`${p.label} ${p.average}`}
                  className={cn('flex-1 rounded-t-[5px]', i === points.length - 1 ? 'bg-success' : 'bg-[#7cc796]')}
                  style={{ height: `${((p.average - floor) / (100 - floor)) * 100}%` }}
                />
              ))}
            </div>
          )}
        </>
      )}
    </Tile>
  )
}

export function AttendanceTile({ summary, loading }: { summary?: AttendanceSummary; loading: boolean }) {
  const { t } = useI18n()
  const L = useL()
  return (
    <Tile className="flex flex-col bg-light" title={t.common.attendance} action={<MoreLink to="/app/attendance">{L('Подробнее', 'Толығырақ', 'Details')}</MoreLink>}>
      {loading || !summary ? (
        <Skeleton className="h-28" />
      ) : (
        <>
          <div className="flex flex-1 flex-wrap items-center gap-x-5 gap-y-4">
            <ProgressRing value={summary.rate} size={104} stroke={11} track="#ffffff" tone={summary.rate >= 80 ? 'primary' : summary.rate >= 70 ? 'warning' : 'error'}>
              <span className="tabular text-[22px] font-semibold tracking-[-0.03em]">{Math.round(summary.rate)}%</span>
            </ProgressRing>
            <dl className="grid min-w-[150px] flex-1 grid-cols-2 gap-x-3 gap-y-2.5">
              {(
                [
                  [t.attendance.absent, summary.absent],
                  [t.attendance.late, summary.late],
                  [t.attendance.excusedShort, summary.excused],
                  [t.attendance.lessons, summary.total],
                ] as const
              ).map(([label, value], i) => (
                <div key={label}>
                  <dt className="text-[14px] text-muted">{label}</dt>
                  <dd className={cn('tabular text-[18px] font-semibold', i === 0 && value > 0 && 'text-error')}>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="mt-3 text-[14px] text-muted">{L('За последние 30 дней', 'Соңғы 30 күнде', 'Last 30 days')}</p>
        </>
      )}
    </Tile>
  )
}

/** The student's group evening: tonight's activity, and tomorrow's as a hint */
export function TonightTile({
  tonight,
  tomorrow,
  loading,
  place,
}: {
  tonight: PlannedActivity[]
  tomorrow: PlannedActivity[]
  loading: boolean
  place: (p: PlannedActivity) => string
}) {
  const { t } = useI18n()
  const name = (p: PlannedActivity) => t.spaces.activities[p.activity]
  const Icon = tonight[0] && activityLook[tonight[0].activity].icon
  return (
    <Tile
      className="flex flex-col bg-[#ece8ff] text-[#3f3189] [&_h2]:text-ink"
      title={t.plan.tonight}
      action={
        <Link to="/app/activities" className="text-[14px] font-medium text-[#5b45c9] hover:underline">
          {t.plan.openWeek}
        </Link>
      }
    >
      {loading ? (
        <Skeleton className="h-28" />
      ) : (
        <>
          {Icon && <Icon className="mb-4 size-8 text-[#5b45c9]" strokeWidth={1.75} aria-hidden />}
          <div className="mt-auto space-y-3 text-[15px]">
            {tonight.length === 0 && <p className="text-[22px] leading-tight font-semibold tracking-[-0.02em] text-ink">{t.plan.noneTonight}</p>}
            {tonight.map((p) => (
              <div key={p.id}>
                <p className={cn('leading-tight font-semibold tracking-[-0.025em] text-ink', tonight.length > 1 ? 'text-[20px]' : 'text-[28px]')}>{name(p)}</p>
                <p className="mt-1">
                  <span className="tabular">
                    {p.start}–{p.end}
                  </span>
                  , {p.place === 'classroom' ? place(p).toLowerCase() : place(p)}
                </p>
                {p.note && <p className="text-[14px]">{p.note}</p>}
              </div>
            ))}
            <p className="text-[14px]">
              {t.plan.lightsOut}
              {tomorrow.length > 0 && `. ${t.plan.tomorrow}: ${tomorrow.map((p) => `${name(p)} ${p.start}`).join(', ')}`}
            </p>
          </div>
        </>
      )}
    </Tile>
  )
}

const pill = { success: 'bg-[#dff3e6] text-success', primary: 'bg-light text-deep', warning: 'bg-warning-soft text-warning', error: 'bg-error-soft text-error' }

function Line({ mark, title, note }: { mark: ReactNode; title: string; note: string }) {
  return (
    <li className="flex items-center gap-3.5">
      {mark}
      <div className="min-w-0 text-[15px]">
        <p className="leading-snug font-medium">{title}</p>
        <p className="text-[14px] text-muted">{note}</p>
      </div>
    </li>
  )
}

export function GradesTile({ grades, loading, className }: { grades?: SubjectGrades[]; loading: boolean; className?: string }) {
  const { t, locale } = useI18n()
  const recent = (grades ?? [])
    .flatMap((g) => g.entries.map((e) => ({ ...e, subject: g.subject })))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5)
  return (
    <Tile className={cn('bg-surface', className)} title={t.dashboard.recentGrades} action={<MoreLink to="/app/grades">{t.common.viewAll}</MoreLink>}>
      {loading ? (
        <SkeletonRows rows={4} />
      ) : recent.length === 0 ? (
        <p className="text-[15px] text-muted">{t.common.empty}</p>
      ) : (
        <ul className="space-y-3.5">
          {recent.map((g) => {
            const type = workTypeLabel[locale][g.workType]
            return (
              <Line
                key={g.id}
                mark={
                  <span
                    className={cn(
                      'tabular grid h-10 min-w-12 shrink-0 place-items-center rounded-[10px] px-2 text-[16px] font-semibold',
                      pill[scoreTone((g.value / g.maxValue) * 100)],
                    )}
                  >
                    {g.value}
                  </span>
                }
                title={g.subject}
                note={`${g.title && g.title !== type ? `${type}, ${g.title}` : type}, ${formatDate(g.date, locale, { day: 'numeric', month: 'short' })}`}
              />
            )
          })}
        </ul>
      )}
    </Tile>
  )
}

export function EventsTile({ items, loading, className }: { items?: CollegeEvent[]; loading: boolean; className?: string }) {
  const { t, locale } = useI18n()
  return (
    <Tile className={cn('bg-surface', className)} title={t.dashboard.events}>
      {loading ? (
        <SkeletonRows rows={4} />
      ) : !items?.length ? (
        <p className="text-[15px] text-muted">{t.common.empty}</p>
      ) : (
        <ul className="space-y-3.5">
          {items.map((e) => (
            <Line
              key={e.id}
              mark={
                <span className="grid h-13 w-13 shrink-0 place-content-center rounded-[12px] bg-light text-center text-deep">
                  <span className="tabular text-[19px] leading-none font-semibold">{fromISODate(e.date).getDate()}</span>
                  <span className="mt-0.5 text-[12px] leading-none font-medium">{formatDate(e.date, locale, { month: 'short' }).replace('.', '')}</span>
                </span>
              }
              title={e.title}
              note={`${e.time}, ${e.place}`}
            />
          ))}
        </ul>
      )}
    </Tile>
  )
}

export function NewsTile({ items, loading, className }: { items?: Announcement[]; loading: boolean; className?: string }) {
  const { t, locale } = useI18n()
  return (
    <Tile className={cn('bg-[#fdf0dc]', className)} title={t.dashboard.collegeNews} action={<MoreLink to="/app/announcements">{t.common.viewAll}</MoreLink>}>
      {loading ? (
        <SkeletonRows rows={2} />
      ) : !items?.length ? (
        <p className="text-[15px] text-muted">{t.common.empty}</p>
      ) : (
        <ul className="grid gap-x-8 gap-y-4 md:grid-cols-3">
          {items.slice(0, 3).map((a) => (
            <li key={a.id}>
              <Link to={`/app/announcements?id=${a.id}`} className="block text-[15px] hover:text-primary">
                <p className="leading-snug font-semibold">{a.title}</p>
                <p className="mt-1 text-[14px] text-[#5c5546]">
                  <span className={cn((a.pinned || a.category === 'important') && 'text-[#b91c1c]')}>{categoryLabel[locale][a.category]}</span>,{' '}
                  {relativeTime(a.publishedAt, locale)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Tile>
  )
}
