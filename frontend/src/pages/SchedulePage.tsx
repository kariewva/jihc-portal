import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRightLeft, ChevronLeft, ChevronRight, MapPin, UserRound, Users } from 'lucide-react'
import type { Lesson } from '@/types'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { useNow } from '@/hooks/useNow'
import { call } from '@/services/core.service'
import { academicService } from '@/services/academic.service'
import { USE_MOCKS } from '@/services/config'
import { lessonStatus } from '@/features/schedule/lessonStatus'
import { ScheduleGrid, type ScheduleRow } from '@/features/schedule/ScheduleGrid'
import { SCHEDULE_GROUPS } from '@/features/schedule/catalog'
import { gridBlocks, lunchWindow, type GridBlock } from '@/features/schedule/grid'
import { Badge } from '@/components/ui/Badge'
import { Button, ButtonLink, IconButton } from '@/components/ui/Button'
import { Tabs } from '@/components/ui/Tabs'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { useI18n } from '@/locales'
import { lessonTypeLabel, weekdayShort } from '@/locales/enums'
import { addDays, cn, fmt, formatDate, fromISODate, minutesOf, startOfWeek, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'
import { pairTime } from '@/utils/bells'
import { schoolDay, isSchoolDay } from '@/utils/schoolDays'

type View = 'day' | 'week'
const words = {
  ru: { mine: 'Моё расписание', all: 'Все группы', group: 'Группа', current: 'Текущее', regular: 'Регулярное', demo: 'Демонстрационные занятия', select: 'Выбрать расписание', detail: 'Занятие', dayList: 'Занятия на день', min: 'мин', cancelled: 'Отменено' },
  kz: { mine: 'Менің кестем', all: 'Барлық топтар', group: 'Топ', current: 'Ағымдағы', regular: 'Тұрақты', demo: 'Демо сабақтар', select: 'Кестені таңдау', detail: 'Сабақ', dayList: 'Күндік сабақтар', min: 'мин', cancelled: 'Болдырылмады' },
  en: { mine: 'My timetable', all: 'All groups', group: 'Group', current: 'Current', regular: 'Regular', demo: 'Demo lessons', select: 'Choose timetable', detail: 'Lesson', dayList: 'Lessons for the day', min: 'min', cancelled: 'Cancelled' },
}

function DayList({ lessons, course, showGroup, onLesson }: { lessons: Lesson[]; course?: number; showGroup: boolean; onLesson: (b: GridBlock) => void }) {
  const { t, locale } = useI18n()
  const now = useNow()
  if (!lessons.length) return <EmptyState title={t.dashboard.noLessons} text={t.schedule.freeDay} />
  const blocks = gridBlocks(lessons)
  const lunch = course ? lunchWindow(course) : undefined
  const entries = [...blocks.map(b => ({ start: b.start, block: b })), ...(lunch ? [{ start: lunch.start, block: null }] : [])].sort((a, b) => a.start.localeCompare(b.start))
  return (
    <div className="divide-y divide-line-soft">
      {entries.map(({ start, block }) => {
        if (!block && lunch) return (
          <div key="lunch" className="flex items-center gap-3 py-3 text-[14px] text-muted">
            <div className="tabular w-28 shrink-0">{lunch.start}–{lunch.end}</div>            <span>{t.schedule.lunchNow},</span><span>{minutesOf(lunch.end) - minutesOf(lunch.start)} {words[locale].min}</span>
          </div>
        )
        if (!block) return null
        const l = block.lessons[0]
        const active = lessonStatus(l, lessons, now) === 'now' && block.start <= now.toTimeString().slice(0, 5) && block.end > now.toTimeString().slice(0, 5)
        return (
          <button key={l.id + start} onClick={() => onLesson(block)} className={cn('flex w-full items-center gap-3 py-3.5 text-left hover:bg-line-soft', active && 'bg-light px-3 hover:bg-light')}>
            <span className="tabular w-28 shrink-0 text-[15px]">{block.start}–{block.end}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-semibold text-ink">{l.subject}</span>
              <span className="mt-0.5 block text-[14px] text-muted">{showGroup ? l.groupName : l.teacher} · {t.common.room} {l.room}</span>
            </span>
            {active && <Badge tone="primary" dot>{t.dashboard.nowLesson}</Badge>}
            {l.substitution && <ArrowRightLeft className="size-4 shrink-0 text-warning" />}
          </button>
        )
      })}
    </div>
  )
}

export default function SchedulePage() {
  const { t, locale } = useI18n()
  const w = words[locale]
  const { user } = useAuth()
  const [params] = useSearchParams()
  const date = params.get('date') ?? ''
  const [view, setView] = useState<View>(() => isSchoolDay(date) || window.matchMedia('(max-width: 639px)').matches ? 'day' : 'week')
  const [anchor, setAnchor] = useState(() => isSchoolDay(date) ? fromISODate(date) : schoolDay(clockNow()))
  const [scope, setScope] = useState('mine')
  const [regular, setRegular] = useState(false)
  const [detail, setDetail] = useState<GridBlock | null>(null)
  const ownGroup = user?.groupName
  const showGroup = user?.role === 'teacher' && scope === 'mine'
  const allGroups = scope === 'all'
  const dayMode = view === 'day' || allGroups
  const groupName = scope === 'mine' ? undefined : allGroups ? undefined : scope
  const displayedGroup = groupName ?? (scope === 'mine' ? ownGroup : undefined)
  const course = displayedGroup ? Number(displayedGroup[0]) : undefined
  const weekStart = startOfWeek(anchor)
  const dates = Array.from({ length: 5 }, (_, i) => addDays(weekStart, i))
  const from = toISODate(dayMode ? anchor : weekStart)
  const to = toISODate(dayMode ? anchor : dates[4])
  // the demo also shows made-up groups of the catalogue; the portal the real ones, to the staff
  const known = useAsync(async () => (USE_MOCKS || !user || ['student', 'parent', 'applicant'].includes(user.role) ? [] : call('groupPicker')), [user?.role])
  const names = USE_MOCKS ? SCHEDULE_GROUPS : (known.data ?? []).map(g => g.name)
  const { data, loading, error, reload } = useAsync(
    () => academicService.getSchedule({ from, to, ...(groupName ? { groupName } : {}), ...(allGroups ? { allGroups } : {}), ...(regular ? { regular } : {}) }),
    [from, to, groupName, allGroups, regular],
  )
  const byDay = useMemo(() => {
    const m = new Map<string, Lesson[]>()
    data?.forEach(l => m.set(l.date, [...(m.get(l.date) ?? []), l]))
    return m
  }, [data])
  const rows: ScheduleRow[] = allGroups ? names.map(g => ({
    key: g, label: g, date: from, course: Number(g[0]), lessons: (data ?? []).filter(l => l.groupName === g),
    onClick: () => { setScope(g); setView('week') },
  })) : (dayMode ? [anchor] : dates).map(d => ({
    key: toISODate(d), label: weekdayShort[locale][(d.getDay() + 6) % 7],
    sub: formatDate(d, locale, { day: 'numeric', month: 'short' }), date: toISODate(d), course,
    lessons: byDay.get(toISODate(d)) ?? [],
    onClick: dayMode ? undefined : () => { setAnchor(d); setView('day') },
  }))
  const shift = (dir: 1 | -1) => setAnchor(a => schoolDay(addDays(a, dayMode ? dir : dir * 7), dir))
  const title = dayMode
    ? formatDate(anchor, locale, { weekday: 'long', day: 'numeric', month: 'long' })
    : `${formatDate(weekStart, locale, { day: 'numeric', month: 'short' })} – ${formatDate(dates[4], locale, { day: 'numeric', month: 'short', year: 'numeric' })}`
  const substitutions = data?.filter(l => l.substitution).length ?? 0

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label={w.select} value={scope} onChange={e => { setScope(e.target.value); if (e.target.value !== 'all') setView('week') }}
            className="h-10 max-w-full rounded-[10px] border border-[#c3cddb] bg-surface px-3 text-[15px] font-semibold text-ink outline-none focus:border-primary">
            <option value="mine">{w.mine}{ownGroup ? `, ${ownGroup}` : ''}</option>
            {names.length > 0 && <><option value="all">{w.all}</option>{[1, 2, 3].map(c => <optgroup key={c} label={`${c} ${locale === 'en' ? 'year' : 'курс'}`}>{names.filter(g => Number(g[0]) === c && g !== ownGroup).map(g => <option key={g} value={g}>{g}</option>)}</optgroup>)}</>}
          </select>
          {USE_MOCKS && <span className="ml-2 text-[14px] text-muted">{w.demo}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-1">
          {<Tabs value={regular ? 'regular' : 'current'} onChange={v => setRegular(v === 'regular')} size="sm" items={[{ value: 'current', label: w.current }, { value: 'regular', label: w.regular }]} />}
          {!allGroups && <Tabs<View> value={view} onChange={setView} size="sm" items={[{ value: 'week', label: t.schedule.week }, { value: 'day', label: t.schedule.day }]} />}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <IconButton label={t.ui.prev} onClick={() => shift(-1)}><ChevronLeft className="size-[18px]" /></IconButton>
          <IconButton label={t.ui.forward} onClick={() => shift(1)}><ChevronRight className="size-[18px]" /></IconButton>
          <Button variant="outline" size="sm" className="h-10" onClick={() => setAnchor(schoolDay(clockNow()))}>{t.common.today}</Button>
          <h2 className="ml-2 text-[20px] leading-tight font-semibold tracking-[-0.02em] first-letter:uppercase sm:text-[26px]">{title}</h2>
        </div>
        {!loading && substitutions > 0 && <Badge tone="warning"><ArrowRightLeft className="size-3" /> {fmt(t.schedule.substitutions, { n: substitutions })}</Badge>}
      </div>
      {dayMode && <div className="flex gap-1.5 overflow-x-auto">
        {dates.map(d => {
          const active = toISODate(d) === toISODate(anchor)
          return <button key={toISODate(d)} aria-pressed={active} onClick={() => setAnchor(d)}
            className={cn('flex min-w-[58px] flex-1 items-center justify-center gap-1.5 rounded-[8px] px-2 py-2.5 text-[14px]', active ? 'bg-light font-semibold text-deep' : 'text-muted hover:bg-line-soft')}>
            {weekdayShort[locale][(d.getDay() + 6) % 7]} <span className="tabular">{d.getDate()}</span>
          </button>
        })}
      </div>}
      {error ? <ErrorState message={t.common.error} onRetry={reload} retryLabel={t.common.retry} /> : loading ? <Skeleton className="h-[470px]" /> : (
        <>
          {!allGroups && dayMode ? (
            <div className="border-t border-ink">
              <DayList lessons={rows[0].lessons} course={course} showGroup={showGroup} onLesson={setDetail} />
            </div>
          ) : <ScheduleGrid rows={rows} showGroup={showGroup} onLesson={setDetail} />}
        </>
      )}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.lessons[0].subject ?? w.detail} description={detail ? `${detail.start}–${detail.end} · ${detail.lessons[0].groupName}` : undefined}>
        {detail && <div className="space-y-3">
          {detail.lessons.map(l => <div className="border-b border-line-soft pb-3 text-[15px] last:border-0" key={l.id}>
            <p className="font-medium">{l.pair} {t.common.pair} · {pairTime(l)}</p>
            {l.topic && <p className="mt-1 wrap-anywhere">{l.topic}</p>}
            <p className="mt-2 flex items-center gap-2 text-muted"><UserRound className="size-4" />{l.teacher}</p>
            <p className="mt-1 flex items-center gap-2 text-muted"><MapPin className="size-4" />{t.common.room} {l.room}</p>
            <p className="mt-1 flex items-center gap-2 text-muted"><Users className="size-4" />{l.groupName} · {lessonTypeLabel[locale][l.type]}</p>
            {l.substitution && <p className="mt-2 text-warning">{l.substitution.note}{l.substitution.originalTeacher && ` · ${t.schedule.instead} ${l.substitution.originalTeacher}`}</p>}
            {l.cancelled && <p className="mt-2 text-error">{w.cancelled}</p>}
          </div>)}
          {user?.role === 'student' && scope === 'mine' && <ButtonLink size="sm" variant="outline" to={'/app/journal?date=' + detail.lessons[0].date + '&lesson=' + encodeURIComponent(detail.lessons[0].id)}>{t.nav.classJournal}</ButtonLink>}
        </div>}
      </Modal>
    </div>
  )
}
