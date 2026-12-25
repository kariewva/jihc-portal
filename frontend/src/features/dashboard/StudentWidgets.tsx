import { Link } from 'react-router-dom'
import type { AttendanceSummary, Announcement, CollegeEvent, GradeEntry, GradeTrendPoint, SubjectGrades } from '@/types'
import { SkeletonRows } from '@/components/ui/Feedback'
import { Section, Stats } from '@/features/work/ui'
import { MoreLink } from '@/features/dashboard/LessonWidgets'
import { useI18n } from '@/locales'
import { categoryLabel, workTypeLabel } from '@/locales/enums'
import { cn, fmt, formatDate, relativeTime, round1, scoreTone, toFivePoint } from '@/utils'

const scoreColor = { success: 'text-ink', primary: 'text-ink', warning: 'text-warning', error: 'text-error' }

/** A score as a number; only low ones are coloured */
export function ScorePill({ value, max = 100, className }: { value: number; max?: number; className?: string }) {
  return <span className={cn('tabular text-[17px] font-semibold', scoreColor[scoreTone((value / max) * 100)], className)}>{value}</span>
}

/** How the student is doing, in one line of figures */
export function StudentFigures({ grades, trend, summary }: { grades?: SubjectGrades[]; trend?: GradeTrendPoint[]; summary?: AttendanceSummary }) {
  const { t } = useI18n()
  const avg = grades?.length ? round1(grades.reduce((a, g) => a + g.average, 0) / grades.length) : undefined
  const delta = trend && trend.length > 1 ? round1(trend[trend.length - 1].average - trend[0].average) : 0
  const link = (to: string, value: React.ReactNode) => (
    <Link to={to} className="hover:text-primary">
      {value}
    </Link>
  )
  return (
    <Stats
      items={[
        [
          t.common.average,
          link('/app/grades', avg ?? '…'),
          avg === undefined ? undefined : `${fmt(t.ui.fivePoint, { n: toFivePoint(avg) })}${delta ? `, ${delta > 0 ? '+' : ''}${delta}` : ''}`,
        ],
        [
          t.common.attendance,
          link('/app/attendance', summary ? `${Math.round(summary.rate)}%` : '…'),
          t.attendance.days30,
          summary && summary.rate < 70 ? 'error' : summary && summary.rate < 80 ? 'warning' : undefined,
        ],
        [t.attendance.absent, summary?.absent ?? '…', undefined, summary?.absent ? 'error' : undefined],
        [t.attendance.late, summary?.late ?? '…'],
      ]}
    />
  )
}

export function RecentGrades({ grades, loading }: { grades?: SubjectGrades[]; loading: boolean }) {
  const { t, locale } = useI18n()
  const recent: (GradeEntry & { subject: string })[] = (grades ?? [])
    .flatMap((g) => g.entries.map((e) => ({ ...e, subject: g.subject })))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6)

  return (
    <Section title={t.dashboard.recentGrades} action={<MoreLink to="/app/grades">{t.common.viewAll}</MoreLink>}>
      {loading ? (
        <SkeletonRows rows={4} className="pt-3" />
      ) : (
        <ul className="divide-y divide-line-soft">
          {recent.map((g) => (
            <li key={g.id} className="grid grid-cols-[44px_1fr_auto] items-baseline gap-x-4 py-3 text-[15px]">
              <ScorePill value={g.value} max={g.maxValue} />
              <div className="min-w-0">
                <p className="font-medium">{g.subject}</p>
                <p className="text-[14px] text-muted">
                  {workTypeLabel[locale][g.workType]}
                  {g.title !== workTypeLabel[locale][g.workType] && `, ${g.title}`}
                </p>
              </div>
              <span className="text-[14px] text-muted">{formatDate(g.date, locale, { day: 'numeric', month: 'short' })}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

export function AnnouncementsWidget({ items, loading }: { items?: Announcement[]; loading: boolean }) {
  const { t, locale } = useI18n()
  return (
    <Section title={t.dashboard.collegeNews} action={<MoreLink to="/app/announcements">{t.common.viewAll}</MoreLink>}>
      {loading ? (
        <SkeletonRows rows={3} className="pt-3" />
      ) : !items?.length ? (
        <p className="py-3.5 text-[15px] text-muted">{t.common.empty}</p>
      ) : (
        <ul className="divide-y divide-line-soft">
          {items.slice(0, 3).map((a) => (
            <li key={a.id}>
              <Link to={`/app/announcements?id=${a.id}`} className="block py-3.5 hover:text-primary">
                <p className="text-[15px] leading-snug font-medium">{a.title}</p>
                <p className="mt-1 text-[14px] text-muted">
                  <span className={cn((a.pinned || a.category === 'important') && 'text-error')}>{categoryLabel[locale][a.category]}</span>, {relativeTime(a.publishedAt, locale)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

export function EventsWidget({ items, loading }: { items?: CollegeEvent[]; loading: boolean }) {
  const { t, locale } = useI18n()
  return (
    <Section title={t.dashboard.events}>
      {loading ? (
        <SkeletonRows rows={3} className="pt-3" />
      ) : (
        <ul className="divide-y divide-line-soft">
          {items?.map((e) => (
            <li key={e.id} className="grid grid-cols-[72px_1fr] gap-x-4 py-3 text-[15px]">
              <span className="text-muted">{formatDate(e.date, locale, { day: 'numeric', month: 'short' })}</span>
              <div className="min-w-0">
                <p className="font-medium">{e.title}</p>
                <p className="text-[14px] text-muted">
                  {e.time}, {e.place}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
