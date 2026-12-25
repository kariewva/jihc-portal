import { Link } from 'react-router-dom'
import { Area, AreaChart, ResponsiveContainer, Tooltip } from 'recharts'
import { ArrowUpRight, BookOpenCheck, CalendarCheck2, CalendarHeart, Megaphone, Pin, TrendingUp } from 'lucide-react'
import type { AttendanceSummary, Announcement, CollegeEvent, GradeEntry, GradeTrendPoint, SubjectGrades } from '@/types'
import { ProgressRing, Skeleton, SkeletonRows } from '@/components/ui/Feedback'
import { Badge, Card, CardHeader, EmptyState } from '@/features/studentHome/Card'
import { useI18n } from '@/locales'
import { categoryLabel, workTypeLabel } from '@/locales/enums'
import { cn, fmt, formatDate, fromISODate, relativeTime, round1, scoreTone, toFivePoint } from '@/utils'

function ScorePill({ value, max = 100, className }: { value: number; max?: number; className?: string }) {
  const pct = (value / max) * 100
  const tone = scoreTone(pct)
  const cls = {
    success: 'bg-success-soft text-success',
    primary: 'bg-ice text-deep',
    warning: 'bg-warning-soft text-warning',
    error: 'bg-error-soft text-error',
  }[tone]
  return <span className={cn('tabular inline-flex h-8 min-w-11 items-center justify-center rounded-[10px] px-2 text-[14px] font-semibold', cls, className)}>{value}</span>
}

export function AverageCard({ grades, trend, loading }: { grades?: SubjectGrades[]; trend?: GradeTrendPoint[]; loading: boolean }) {
  const { t } = useI18n()
  const avg = grades?.length ? round1(grades.reduce((a, g) => a + g.average, 0) / grades.length) : 0
  const delta = trend && trend.length > 1 ? round1(trend[trend.length - 1].average - trend[0].average) : 0
  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader icon={<TrendingUp />} title={t.common.average} to="/app/grades" toLabel="" />
      <div className="px-5">
        {loading ? (
          <Skeleton className="h-10 w-28" />
        ) : (
          <div className="flex items-end gap-3">
            <p className="tabular text-[40px] leading-none font-semibold tracking-[-0.04em]">{avg}</p>
            <div className="pb-1">
              <Badge tone={delta >= 0 ? 'success' : 'error'}>
                {delta >= 0 ? '+' : ''}
                {delta}
              </Badge>
            </div>
          </div>
        )}
        <p className="mt-1.5 text-[12.5px] text-muted">{grades ? `≈ ${toFivePoint(avg)} / 5 · ${fmt(t.grades.subjectsCount, { n: grades.length })}` : '\u00a0'}</p>
      </div>
      <div className="mt-auto h-[84px] pt-2">
        {trend && (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend} margin={{ top: 6, right: 0, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="avgFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#3478FF" stopOpacity={0.28} />
                  <stop offset="1" stopColor="#3478FF" stopOpacity={0} />
                </linearGradient>
              </defs>
              <Tooltip
                cursor={false}
                contentStyle={{ borderRadius: 10, border: '1px solid #E2E8F0', fontSize: 12, padding: '4px 8px' }}
                formatter={(v) => [v as number, t.common.average]}
              />
              <Area type="monotone" dataKey="average" stroke="#2563EB" strokeWidth={2} fill="url(#avgFill)" animationDuration={900} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  )
}

export function AttendanceCard({ summary, loading }: { summary?: AttendanceSummary; loading: boolean }) {
  const { t } = useI18n()
  const rate = summary?.rate ?? 0
  const tone = rate >= 80 ? 'primary' : rate >= 70 ? 'warning' : 'error'
  return (
    <Card className="flex h-full flex-col">
      <CardHeader icon={<CalendarCheck2 />} title={t.common.attendance} subtitle={t.attendance.days30} to="/app/attendance" toLabel="" />
      <div className="flex flex-1 items-center gap-5 px-5 pb-5">
        {loading || !summary ? (
          <Skeleton className="size-[92px] rounded-full" />
        ) : (
          <ProgressRing value={rate} size={92} tone={tone}>
            <span className="tabular text-[20px] font-semibold tracking-[-0.03em]">{Math.round(rate)}%</span>
          </ProgressRing>
        )}
        <dl className="grid flex-1 grid-cols-2 gap-x-3 gap-y-2.5 text-[12.5px]">
          {[
            [t.attendance.absent, summary?.absent, 'bg-error'],
            [t.attendance.late, summary?.late, 'bg-warning'],
            [t.attendance.excusedShort, summary?.excused, 'bg-[#7aa7f5]'],
            [t.attendance.lessons, summary?.total, 'bg-line'],
          ].map(([label, val, dot]) => (
            <div key={label as string}>
              <dt className="flex items-center gap-1.5 text-muted">
                <span className={cn('size-1.5 rounded-full', dot as string)} />
                {label}
              </dt>
              <dd className="tabular mt-0.5 text-[16px] font-semibold text-ink">{val ?? '–'}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  )
}

export function RecentGrades({ grades, loading }: { grades?: SubjectGrades[]; loading: boolean }) {
  const { t, locale } = useI18n()
  const recent: (GradeEntry & { subject: string })[] = (grades ?? [])
    .flatMap((g) => g.entries.map((e) => ({ ...e, subject: g.subject })))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6)

  return (
    <Card className="h-full">
      <CardHeader icon={<BookOpenCheck />} title={t.dashboard.recentGrades} to="/app/grades" toLabel={t.common.viewAll} />
      <div className="px-2 pb-3">
        {loading ? (
          <SkeletonRows rows={4} className="px-3 py-2" />
        ) : (
          <ul>
            {recent.map((g) => (
              <li key={g.id}>
                <Link to="/app/grades" className="group flex items-center gap-3.5 rounded-[12px] px-3 py-2.5 transition-colors hover:bg-bg">
                  <ScorePill value={g.value} max={g.maxValue} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-ink">{g.subject}</p>
                    <p className="truncate text-[12.5px] text-muted">
                      {workTypeLabel[locale][g.workType]}
                      {g.title !== workTypeLabel[locale][g.workType] && ` · ${g.title}`}
                    </p>
                  </div>
                  <span className="hidden shrink-0 text-[12.5px] text-faint sm:block">{formatDate(g.date, locale, { day: 'numeric', month: 'short' })}</span>
                  <ArrowUpRight className="size-4 shrink-0 text-faint opacity-0 transition-opacity group-hover:opacity-100" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}

const catTone = { important: 'error', news: 'primary', group: 'warning', academic: 'neutral', event: 'success' } as const

export function AnnouncementsWidget({ items, loading }: { items?: Announcement[]; loading: boolean }) {
  const { t, locale } = useI18n()
  return (
    <Card className="h-full">
      <CardHeader icon={<Megaphone />} title={t.dashboard.collegeNews} to="/app/announcements" toLabel={t.common.viewAll} />
      <div className="px-2 pb-3">
        {loading ? (
          <SkeletonRows rows={3} className="px-3 py-2" />
        ) : !items?.length ? (
          <EmptyState title={t.common.empty} />
        ) : (
          <ul>
            {items.slice(0, 3).map((a) => (
              <li key={a.id}>
                <Link to={`/app/announcements?id=${a.id}`} className="block rounded-[12px] px-3 py-3 transition-colors hover:bg-bg">
                  <div className="mb-1.5 flex items-center gap-2">
                    {a.pinned && <Pin className="size-3.5 text-error" />}
                    <Badge tone={catTone[a.category]}>{categoryLabel[locale][a.category]}</Badge>
                    <span className="text-[12px] text-faint">{relativeTime(a.publishedAt, locale)}</span>
                  </div>
                  <p className="text-[14px] leading-snug font-semibold text-ink">{a.title}</p>
                  <p className="mt-1 line-clamp-1 text-[13px] text-muted">{a.excerpt}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}

export function EventsWidget({ items, loading }: { items?: CollegeEvent[]; loading: boolean }) {
  const { t, locale } = useI18n()
  return (
    <Card className="h-full">
      <CardHeader icon={<CalendarHeart />} title={t.dashboard.events} />
      <div className="space-y-2 px-5 pb-5">
        {loading ? (
          <SkeletonRows rows={3} />
        ) : (
          items?.map((e) => {
            const d = fromISODate(e.date)
            return (
              <div key={e.id} className="flex items-center gap-3.5 rounded-[14px] border border-line-soft p-3 transition-colors hover:border-[#cfdcf1]">
                <div className="flex w-12 shrink-0 flex-col items-center rounded-[11px] bg-ice py-1.5 text-deep">
                  <span className="tabular text-[18px] leading-none font-semibold">{d.getDate()}</span>
                  <span className="mt-0.5 text-[10.5px] font-medium uppercase">{formatDate(e.date, locale, { month: 'short' }).replace('.', '')}</span>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-ink">{e.title}</p>
                  <p className="truncate text-[12.5px] text-muted">
                    {e.time} · {e.place}
                  </p>
                </div>
              </div>
            )
          })
        )}
      </div>
    </Card>
  )
}
