import { isSchoolDay } from '@/utils/schoolDays'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { AttendanceRecord, AttendanceStatus } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { academicService } from '@/services/academic.service'
import { Section } from '@/features/work/ui'
import { Tabs } from '@/components/ui/Tabs'
import { Badge, type Tone } from '@/components/ui/Badge'
import { IconButton } from '@/components/ui/Button'
import { EmptyState, SkeletonRows } from '@/components/ui/Feedback'
import { useI18n } from '@/locales'
import { attendanceLabel, weekdayShort } from '@/locales/enums'
import { addDays, cn, formatDate, fromISODate, round1, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'

type Period = '30' | '90' | 'all'
const statusTone: Record<AttendanceStatus, Tone> = { present: 'success', absent: 'error', late: 'warning', excused: 'primary' }
const dayColor = {
  none: 'bg-transparent text-muted',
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
  const [params] = useSearchParams()
  const initialDate = params.get('date') ?? ''
  const [period, setPeriod] = useState<Period>('30')
  const [filter, setFilter] = useState<AttendanceStatus | 'all'>('all')
  const [month, setMonth] = useState(() => {
    const d = isSchoolDay(initialDate) ? fromISODate(initialDate) : clockNow()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [selected, setSelected] = useState<string | null>(isSchoolDay(initialDate) ? initialDate : null)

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
  const dayRecords = selected ? (byDate.get(selected) ?? []) : []
  const rateColor = summary.rate >= 80 ? '' : summary.rate >= 70 ? 'text-warning' : 'text-error'

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[15px] text-muted">{t.attendance.intro}</p>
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

      <div className="flex flex-wrap items-end gap-x-14 gap-y-6">
        <div>
          <p className="text-[14px] text-muted">{t.common.attendance}</p>
          <p className={cn('tabular mt-1 text-[36px] leading-none font-semibold tracking-[-0.03em]', rateColor)}>{records.loading ? '…' : `${Math.round(summary.rate)}%`}</p>
          <p className="mt-2 text-[14px] text-muted">
            {summary.total} {t.attendance.lessonsInPeriod}
          </p>
        </div>
        <div className="-mx-3 flex flex-wrap gap-1 sm:mx-0">
          {(['present', 'absent', 'late', 'excused'] as AttendanceStatus[]).map((s) => (
            <button
              key={s}
              aria-pressed={filter === s}
              onClick={() => setFilter(s === filter ? 'all' : s)}
              className="rounded-[8px] px-4 py-2 text-left max-sm:px-3 hover:bg-line-soft aria-pressed:bg-light"
            >
              <span className="block text-[14px] text-muted">{attendanceLabel[locale][s]}</span>
              <span className={cn('tabular text-[24px] font-semibold', s === 'absent' && summary[s] > 0 && 'text-error')}>{summary[s]}</span>
            </button>
          ))}
        </div>
      </div>

      <Section
        title={formatDate(month, locale, { month: 'long', year: 'numeric' })}
        hint={t.attendance.calendarHint}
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
      >
        <div className="grid grid-cols-1 gap-x-14 gap-y-6 pt-4 lg:grid-cols-[minmax(0,480px)_1fr]">
          <div>
            <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[14px] font-medium text-muted">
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
                      'tabular flex h-11 items-center justify-center rounded-[8px] text-[15px] font-medium transition-all duration-150 disabled:cursor-default',
                      unavailable ? 'text-[#c4ccd8]' : dayColor[w],
                      selected === iso && 'ring-2 ring-primary ring-offset-2',
                      iso === toISODate(today) && 'font-bold underline decoration-2 underline-offset-4',
                      !unavailable && w !== 'none' && 'hover:brightness-95',
                    )}
                  >
                    {d.getDate()}
                  </button>
                )
              })}
            </div>
            <div className="mt-4 flex flex-wrap gap-3 text-[14px] text-muted">
              {(['present', 'late', 'absent', 'excused'] as const).map((k) => (
                <span key={k} className="flex items-center gap-1.5">
                  <span className={cn('size-3 rounded-[4px]', 'bg-current', dayColor[k].split(' ')[1])} />
                  {attendanceLabel[locale][k]}
                </span>
              ))}
            </div>
          </div>
          <div>
            {selected ? (
              <>
                <p className="mb-3 text-[15px] font-semibold first-letter:uppercase">{formatDate(selected, locale, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
                <ul className="space-y-2">
                  {dayRecords.map((r) => (
                    <li key={r.id} className="border-b border-line-soft pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[14px] text-muted">
                          {r.pair} {t.common.pair}
                        </span>
                        <Badge tone={statusTone[r.status]}>{attendanceLabel[locale][r.status]}</Badge>
                      </div>
                      <p className="mt-1 text-[15px] font-medium">{r.subject}</p>
                      {r.note && <p className="text-[14px] text-muted">{r.note}</p>}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <EmptyState title={t.attendance.pickDay} text={t.attendance.pickDayText} className="py-6" />
            )}
          </div>
        </div>
      </Section>

      <Section title={t.attendance.historyTitle} hint={filter === 'all' ? t.attendance.historyAll : attendanceLabel[locale][filter]}>
        <div>
          {records.loading ? (
            <SkeletonRows rows={4} className="p-3" />
          ) : issues.length === 0 ? (
            <EmptyState title={t.attendance.noIssues} text={t.attendance.noIssuesText} />
          ) : (
            <ul>
              {issues.slice(0, 20).map((r) => (
                <li key={r.id} className="flex items-center gap-4 border-b border-line-soft py-3">
                  <div className="w-20 shrink-0">
                    <p className="tabular text-[15px] font-semibold">{formatDate(r.date, locale, { day: 'numeric', month: 'short' })}</p>
                    <p className="text-[14px] text-muted">
                      {r.pair} {t.common.pair}
                    </p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium">{r.subject}</p>
                    <p className="truncate text-[14px] text-muted">
                      {r.teacher}
                      {r.note && `, ${r.note}`}
                    </p>
                  </div>
                  <Badge tone={statusTone[r.status]}>{attendanceLabel[locale][r.status]}</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Section>
    </div>
  )
}
