import { GradeScalePicker } from '@/components/shared/GradeScalePicker'
import { displayGrade, formats, type Format } from '@/pages/teacher/gradeScale'
import { useState } from 'react'
import { GradePlanner } from './GradePlanner'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Award, BookOpenCheck, CalendarDays, MessageSquareText, TrendingUp, UserRound } from 'lucide-react'
import type { GradeEntry, SubjectGrades } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { academicService } from '@/services/academic.service'
import { Card, CardHeader } from '@/components/ui/Card'
import { Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Bar, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { ScorePill } from '@/features/dashboard/StudentWidgets'
import { useI18n } from '@/locales'
import { workTypeLabel } from '@/locales/enums'
import { fmt, formatDate, round1, scoreTone, toFivePoint } from '@/utils'

function Stat({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: React.ReactNode; sub?: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 text-[13px] font-medium text-muted [&_svg]:size-4 [&_svg]:text-primary">
        {icon}
        {label}
      </div>
      <div className="tabular mt-3 text-[30px] leading-none font-semibold tracking-[-0.035em]">{value}</div>
      {sub && <p className="mt-1.5 text-[12.5px] text-muted">{sub}</p>}
    </Card>
  )
}

export default function GradesPage() {
  const { t, locale } = useI18n()
  const [format, setFormat] = useState<Format>('raw')
  const semesters = useAsync(() => academicService.getSemesters(), [])
  const [sem, setSem] = useState('sem-1')
  const grades = useAsync(() => academicService.getGrades(sem), [sem])
  const trend = useAsync(() => academicService.getGradeTrend(sem), [sem])
  const [detail, setDetail] = useState<{ g: GradeEntry; s: SubjectGrades } | null>(null)

  const list = grades.data ?? []
  const avg = list.length ? round1(list.reduce((a, g) => a + g.average, 0) / list.length) : 0
  const count = list.reduce((a, g) => a + g.entries.length, 0)
  const best = [...list].sort((a, b) => b.average - a.average)[0]
  const latest = list
    .flatMap((s) => s.entries.map((e) => ({ ...e, subject: s.subject })))
    .sort((a, b) => b.date.localeCompare(a.date))[0]

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[14.5px] text-muted">{t.grades.intro}</p>
        <div className="w-full sm:w-64">
          <Select value={sem} onChange={(e) => setSem(e.target.value)} aria-label={t.grades.semester}>
            {semesters.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <Card className="p-4 text-sm"><GradeScalePicker format={format} setFormat={setFormat} /></Card>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={<TrendingUp />} label={t.common.average} value={grades.loading ? <Skeleton className="h-8 w-20" /> : avg} sub={list.length ? fmt(t.ui.fivePoint, { n: toFivePoint(avg) }) : undefined} />
        <Stat icon={<BookOpenCheck />} label={t.grades.count} value={grades.loading ? <Skeleton className="h-8 w-14" /> : count} sub={fmt(t.grades.subjectsCount, { n: list.length })} />
        <Stat icon={<Award />} label={t.grades.best} value={best ? best.average : '–'} sub={best?.subject} />
        <Stat icon={<CalendarDays />} label={t.grades.latest} value={latest ? latest.value : '–'} sub={latest ? `${latest.subject} · ${formatDate(latest.date, locale, { day: 'numeric', month: 'short' })}` : undefined} />
      </div>

      {!grades.loading && !grades.error && <GradePlanner key={sem} list={list} />}
      <Card>
        <CardHeader icon={<TrendingUp />} title={t.grades.trendTitle} subtitle={t.grades.trendSub} />
        <div className="h-[260px] px-2 pb-4">
          {trend.data && (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend.data} margin={{ top: 10, right: 20, bottom: 0, left: -10 }}>
                <CartesianGrid stroke="#EDF1F7" vertical={false} />
                <XAxis dataKey="label" tickFormatter={(_, i) => fmt(t.grades.week, { n: i + 1 })} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#7B8494' }} />
                <YAxis domain={[60, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#7B8494' }} />
                <Tooltip labelFormatter={(l) => fmt(t.grades.week, { n: (trend.data?.findIndex((p) => p.label === l) ?? 0) + 1 })} contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 13 }} formatter={(v) => [v as number, t.common.average]} />
                <Line
                  type="monotone"
                  dataKey="average"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#fff', stroke: '#2563EB', strokeWidth: 2 }}
                  activeDot={{ r: 5 }}
                  animationDuration={1000}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader icon={<BookOpenCheck />} title={t.grades.journalTitle} subtitle={t.grades.journalSub} />
        {grades.error ? (
          <ErrorState message={t.common.error} onRetry={grades.reload} />
        ) : grades.loading ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : (
          <div className="divide-y divide-line-soft border-t border-line-soft">
            {list.map((s) => (
              <div key={s.subjectId} className="grid gap-3 px-5 py-4 lg:grid-cols-[260px_minmax(0,1fr)_120px] lg:items-center">
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-semibold text-ink">{s.subject}</p>
                  <p className="truncate text-[12.5px] text-muted">{s.teacher}</p>
                </div>
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                  {s.entries.map((e) => (
                    <button
                      key={e.id}
                      onClick={() => setDetail({ g: e, s })}
                      title={`${formatDate(e.date, locale, { day: 'numeric', month: 'short' })} · ${e.title}`}
                      className="group flex shrink-0 flex-col items-center gap-1 rounded-[12px] p-1 transition-colors hover:bg-ice"
                    >
                      {format !== 'raw' && <strong className="text-sm text-deep">{displayGrade(e.value * 100 / e.maxValue, format)}</strong>}
                      <ScorePill value={e.value} max={e.maxValue} className="transition-transform group-hover:scale-105" />
                      <span className="tabular text-[10.5px] text-faint">{formatDate(e.date, locale, { day: '2-digit', month: '2-digit' })}</span>
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3 lg:flex-col lg:items-end lg:gap-1.5">
                  <span className="tabular text-[18px] font-semibold">{displayGrade(s.entries.length ? s.average : null, format)}</span>
                  {format !== 'raw' && !!s.entries.length && <span className="text-xs text-muted">{s.average}/100</span>}
                  <Bar value={s.average} tone={scoreTone(s.average)} className="w-full max-w-[120px]" />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.g.title} description={detail?.s.subject} size="sm">
        {detail && (
          <div className="space-y-4">
            <div className="flex items-center gap-4 rounded-[16px] bg-bg p-4">
              <ScorePill value={detail.g.value} max={detail.g.maxValue} className="h-14 min-w-16 rounded-[14px] text-[24px]" />
              <div>
                <p className="text-[13px] text-muted">{fmt(t.grades.outOf, { n: detail.g.maxValue })}</p>
                <p className="flex flex-wrap gap-3 text-sm font-semibold">
                  {(['letter', 'points', 'five'] as const).map(key => <span key={key}>{formats[key]} {displayGrade(detail.g.value * 100 / detail.g.maxValue, key)}</span>)}
                </p>
              </div>
            </div>
            <dl className="space-y-2.5 text-[14px]">
              {[
                [<CalendarDays key="i" className="size-4" />, t.ui.date, formatDate(detail.g.date, locale, { day: 'numeric', month: 'long', year: 'numeric' })],
                [<BookOpenCheck key="i" className="size-4" />, t.ui.workType, workTypeLabel[locale][detail.g.workType]],
                [<UserRound key="i" className="size-4" />, t.ui.teacher, detail.g.teacher],
              ].map(([icon, k, v]) => (
                <div key={k as string} className="flex items-center justify-between gap-4">
                  <dt className="flex items-center gap-2 text-muted">
                    {icon}
                    {k}
                  </dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            {detail.g.comment && (
              <div className="flex gap-2.5 rounded-[14px] border border-line-soft p-3.5 text-[13.5px] text-ink">
                <MessageSquareText className="mt-0.5 size-4 shrink-0 text-primary" />
                {detail.g.comment}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
