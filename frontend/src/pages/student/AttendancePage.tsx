import { isSchoolDay } from '@/utils/schoolDays'
import { useMemo, useState } from 'react'
import { CalendarCheck2, ChevronLeft, ChevronRight, History } from 'lucide-react'
import type { AttendanceRecord, AttendanceStatus } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { academicService } from '@/services/academic.service'
import { Card, CardHeader } from '@/components/ui/Card'
import { Tabs } from '@/components/ui/Tabs'
import { Badge, type Tone } from '@/components/ui/Badge'
import { IconButton } from '@/components/ui/Button'
import { EmptyState, ProgressRing, Skeleton, SkeletonRows } from '@/components/ui/Feedback'
import { useI18n } from '@/locales'
import { attendanceLabel, weekdayShort } from '@/locales/enums'
import { addDays, cn, formatDate, round1, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'

type Period = '30' | '90' | 'all'
const statusTone: Record<AttendanceStatus, Tone> = { present: 'success', absent: 'error', late: 'warning', excused: 'primary' }
const dayColor = {
  none: 'bg-transparent text-faint',
  present: 'bg-success-soft text-success',
  late: 'bg-warning-soft text-warning',
  absent: 'bg-error-soft text-error',
  excused: 'bg-ice text-deep',
}

function worst(list: AttendanceRecord[]): keyof typeof dayColor {
  if (!list.length) return 'none'
  if (list.some((r) => r.status === 'absent')) return 'absent'
  if (list.some((r) => r.status === 'late')) return 'late'
  if (list.some((r) => r.status === 'excused')) return 'excused'
  return 'present'
}

export default function AttendancePage() {
  const { t, locale } = useI18n()
  const [period, setPeriod] = useState<Period>('30')
  const [filter, setFilter] = useState<AttendanceStatus | 'all'>('all')
  const [month, setMonth] = useState(() => {
    const d = clockNow()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [selected, setSelected] = useState<string | null>(null)

  const today = clockNow()
  const from = period === 'all' ? undefined : toISODate(addDays(today, -Number(period)))
  const records = useAsync(() => academicService.getAttendance({ from, to: toISODate(today) }), [from])
  const all = useAsync(() => academicService.getAttendance({}), [])

  const list = useMemo(() => records.data ?? [], [records.data])
  const summary = useMemo(() => {
    const s = { present: 0, absent: 0, late: 0, excused: 0 }
    list.forEach((r) => s[r.status]++)
    return { ...s, total: list.length, rate: list.length ? round1(((s.present + s.late) / list.length) * 100) : 100 }
  }, [list])

  const byDate = useMemo(() => {
    const m = new Map<string, AttendanceRecord[]>()
    all.data?.forEach((r) => m.set(r.date, [...(m.get(r.date) ?? []), r]))
    return m
  }, [all.data])

  // calendar cells
  const firstWd = (month.getDay() + 6) % 7
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells = [...Array(firstWd).fill(null), ...Array.from({ length: days }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))]

  const issues = list.filter((r) => r.status !== 'present').filter((r) => filter === 'all' || r.status === filter)
  const dayRecords = selected ? byDate.get(selected) ?? [] : []
  const tone = summary.rate >= 80 ? 'primary' : summary.rate >= 70 ? 'warning' : 'error'

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[14.5px] text-muted">{t.attendance.intro}</p>
        <Tabs<Period>
          value={period}
          onChange={setPeriod}
          items={[
            { value: '30', label: t.attendance.days30 },
            { value: '90', label: t.attendance.months3 },
            { value: 'all', label: t.attendance.allTime },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        <Card className="p-6">
          <div className="flex items-center gap-5">
            {records.loading ? (
              <Skeleton className="size-[120px] rounded-full" />
            ) : (
              <ProgressRing value={summary.rate} size={120} stroke={10} tone={tone}>
                <span className="tabular text-[26px] font-semibold tracking-[-0.03em]">{Math.round(summary.rate)}%</span>
                <span className="text-[11.5px] text-muted">{t.common.attendance}</span>
              </ProgressRing>
            )}
            <div>
              <p className="tabular text-[28px] leading-none font-semibold">{summary.total}</p>
              <p className="mt-1 text-[13px] text-muted">{t.attendance.lessonsInPeriod}</p>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-2.5">
            {(['present', 'absent', 'late', 'excused'] as AttendanceStatus[]).map((s) => (
              <button
                key={s}
                onClick={() => setFilter(s === filter ? 'all' : s)}
                className={cn(
                  'rounded-[14px] border p-3 text-left transition-all',
                  filter === s ? 'border-primary bg-ice' : 'border-line-soft hover:border-[#cfdcf1]',
                )}
              >
                <Badge tone={statusTone[s]} dot>
                  {attendanceLabel[locale][s]}
                </Badge>
                <p className="tabular mt-2 text-[22px] font-semibold">{summary[s]}</p>
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            icon={<CalendarCheck2 />}
            title={formatDate(month, locale, { month: 'long', year: 'numeric' })}
            subtitle={t.attendance.calendarHint}
            action={
              <div className="flex gap-1">
                <IconButton label={t.attendance.prevMonth} onClick={() => setMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}>
                  <ChevronLeft className="size-[18px]" />
                </IconButton>
                <IconButton label={t.attendance.nextMonth} onClick={() => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}>
                  <ChevronRight className="size-[18px]" />
                </IconButton>
              </div>
            }
          />
          <div className="grid grid-cols-1 gap-5 px-5 pb-5 xl:grid-cols-[minmax(0,1fr)_260px]">
            <div>
              <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[11.5px] font-medium text-faint">
                {weekdayShort[locale].map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {cells.map((d, i) => {
                  if (!d) return <span key={i} />
                  const iso = toISODate(d)
                  const w = worst(byDate.get(iso) ?? [])
                  const unavailable = !isSchoolDay(iso) || iso > toISODate(today)
                  return (
                    <button
                      key={iso}
                      disabled={unavailable || w === 'none'}
                      onClick={() => setSelected(iso)}
                      className={cn(
                        'tabular flex aspect-square items-center justify-center rounded-[10px] text-[13px] font-medium transition-all duration-150 disabled:cursor-default',
                        unavailable ? 'text-[#c4ccd8]' : dayColor[w],
                        selected === iso && 'ring-2 ring-primary ring-offset-2',
                        iso === toISODate(today) && 'font-bold underline decoration-2 underline-offset-4',
                        !unavailable && w !== 'none' && 'hover:scale-[1.06]',
                      )}
                    >
                      {d.getDate()}
                    </button>
                  )
                })}
              </div>
              <div className="mt-4 flex flex-wrap gap-3 text-[12px] text-muted">
                {(['present', 'late', 'absent', 'excused'] as const).map((k) => (
                  <span key={k} className="flex items-center gap-1.5">
                    <span className={cn('size-3 rounded-[4px]', dayColor[k].split(' ')[0])} />
                    {attendanceLabel[locale][k]}
                  </span>
                ))}
              </div>
            </div>
            <div className="rounded-[16px] bg-bg p-4">
              {selected ? (
                <>
                  <p className="mb-3 text-[13.5px] font-semibold first-letter:uppercase">
                    {formatDate(selected, locale, { weekday: 'long', day: 'numeric', month: 'long' })}
                  </p>
                  <ul className="space-y-2">
                    {dayRecords.map((r) => (
                      <li key={r.id} className="rounded-[12px] bg-surface p-3 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] text-faint">
                            {r.pair} {t.common.pair}
                          </span>
                          <Badge tone={statusTone[r.status]}>{attendanceLabel[locale][r.status]}</Badge>
                        </div>
                        <p className="mt-1 text-[13.5px] font-medium">{r.subject}</p>
                        {r.note && <p className="text-[12px] text-muted">{r.note}</p>}
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <EmptyState title={t.attendance.pickDay} text={t.attendance.pickDayText} className="py-6" />
              )}
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          icon={<History />}
          title={t.attendance.historyTitle}
          subtitle={filter === 'all' ? t.attendance.historyAll : attendanceLabel[locale][filter]}
        />
        <div className="px-2 pb-3">
          {records.loading ? (
            <SkeletonRows rows={4} className="p-3" />
          ) : issues.length === 0 ? (
            <EmptyState title={t.attendance.noIssues} text={t.attendance.noIssuesText} />
          ) : (
            <ul>
              {issues.slice(0, 20).map((r) => (
                <li key={r.id} className="flex items-center gap-4 rounded-[12px] px-3 py-3 hover:bg-bg">
                  <div className="w-16 shrink-0 text-center">
                    <p className="tabular text-[15px] font-semibold">{formatDate(r.date, locale, { day: 'numeric', month: 'short' })}</p>
                    <p className="text-[11.5px] text-faint">
                      {r.pair} {t.common.pair}
                    </p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium">{r.subject}</p>
                    <p className="truncate text-[12.5px] text-muted">
                      {r.teacher}
                      {r.note && ` · ${r.note}`}
                    </p>
                  </div>
                  <Badge tone={statusTone[r.status]} dot>
                    {attendanceLabel[locale][r.status]}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
    </div>
  )
}
