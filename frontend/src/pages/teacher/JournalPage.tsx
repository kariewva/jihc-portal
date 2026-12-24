import { GradeScalePicker } from '@/components/shared/GradeScalePicker'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, ArrowDownUp, Search } from 'lucide-react'
import { filterJournal, journalThreshold } from './filterJournal'
import { useAuth } from '@/features/auth/AuthProvider'
import { USE_MOCKS } from '@/services/config'
import { labels } from './gradeLabels'
import { GradeEditor } from './GradeEditor'
import { StudentName } from './StudentCard'
import { journalKey } from './studentReport'
import { displayGrade, formats, type Format } from './gradeScale'
import { WorkEditor } from './WorkEditor'
import { initialWork, readWorks, workLabels, type Works } from './work'
import { applyChanges, cellKey, readChanges, type Cell, type Changes } from './journalChanges'
import { useAsync } from '@/hooks/useAsync'
import { teacherService } from '@/services/teacher.service'
import { Card } from '@/components/ui/Card'
import { Checkbox, Input, Select } from '@/components/ui/Input'
import { Bar, EmptyState, Skeleton } from '@/components/ui/Feedback'
import { useI18n } from '@/locales'
import { cn, formatDate, scoreTone } from '@/utils'

const cellTone = {
  success: 'text-success',
  primary: 'text-deep',
  warning: 'text-warning',
  error: 'text-error font-semibold',
}

export default function JournalPage() {
  const { t, locale } = useI18n()
  const [params] = useSearchParams()
  const groups = useAsync(() => teacherService.getMyGroups(), [])
  const subjects = useAsync(() => teacherService.getMySubjects(), [])
  const [picked, setGroupId] = useState(params.get('group') ?? (USE_MOCKS ? 'g-p221' : ''))
  const [subjectId, setSubjectId] = useState('s-web')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'none' | 'ascending' | 'descending'>('none')
  const [belowOnly, setBelowOnly] = useState(false)
  const [format, setFormat] = useState<Format>('raw')
  const SortIcon = sort === 'none' ? ArrowDownUp : sort === 'ascending' ? ArrowUp : ArrowDown

  const groupId = picked || (groups.data?.[0]?.id ?? '')
  const available = subjects.data?.filter((s) => s.groupIds.includes(groupId)) ?? []
  // keep the subject valid for the selected group (derived, no effect needed)
  const subject = available.some((s) => s.id === subjectId) ? subjectId : (available[0]?.id ?? subjectId)

  const journal = useAsync(async () => (available.length ? teacherService.getJournal(groupId, subject) : undefined), [groupId, subject, available.length])

  const { user } = useAuth()
  const storageKey = journalKey(user?.id, groupId, subject)
  const [saved, setSaved] = useState<{ key: string; changes: Changes } | null>(null)
  const [cell, setCell] = useState<Cell | null>(null)
  const changes = useMemo(() => {
    if (!USE_MOCKS) return journal.data?.changes ?? {}
    return saved?.key === storageKey ? saved.changes : readChanges(storageKey)
  }, [storageKey, saved, journal.data])
  const workKey = storageKey + ':works'
  const [workDate, setWorkDate] = useState<string | null>(null)
  const [savedWorks, setSavedWorks] = useState<{ key: string; works: Works } | null>(null)
  const works = useMemo(() => {
    if (!USE_MOCKS) return journal.data?.works ?? {}
    return savedWorks?.key === workKey ? savedWorks.works : readWorks(workKey)
  }, [workKey, savedWorks, journal.data])
  const l = workLabels[locale]
  const roster = useMemo(() => journal.data ? applyChanges(journal.data, changes, works) : [], [journal.data, changes, works])
  const groupAvg = roster.length ? Math.round(roster.reduce((a, r) => a + r.average, 0) / roster.length) : '—'
  const risk = roster.filter((r) => r.average < journalThreshold).length
  const rows = useMemo(
    () => filterJournal(roster, q, belowOnly, sort),
    [roster, q, belowOnly, sort],
  )

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[180px_220px_minmax(0,1fr)] md:items-end">
        <Select value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label={t.common.group}>
          {groups.data?.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </Select>
        <Select value={subject} onChange={(e) => setSubjectId(e.target.value)} aria-label={t.ui.subject}>
          {available.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <Input type="search" aria-label={t.journal.searchStudent} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.journal.searchStudent} icon={<Search />} />
      </div>

      <div className="grid grid-cols-3 gap-3 md:max-w-xl">
        {[
          [t.journal.studentsCount, roster.length],
          [t.common.average, groupAvg],
          [t.journal.below70, risk],
        ].map(([k, v], i) => (
          <Card key={k as string} className="p-4">
            <p className="text-[12.5px] text-muted">{k}</p>
            <p className={cn('tabular mt-1 text-[24px] font-semibold tracking-[-0.02em]', i === 2 && Number(v) > 0 && 'text-error')}>{v}</p>
          </Card>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <Checkbox checked={belowOnly} onChange={setBelowOnly} label={t.journal.below70} />
        <span role="status" className="tabular text-sm text-muted">
          {t.journal.studentsCount} {rows.length} / {roster.length}
        </span>
      </div>

      <Card className="p-4 text-sm">
        <GradeScalePicker format={format} setFormat={setFormat} />
        <p className="mt-2 text-muted">{l.hint} {labels[locale].hint}</p>
      </Card>
      {workDate && <WorkEditor date={workDate} works={works} close={() => setWorkDate(null)}
        save={async (next, work) => {
          if (USE_MOCKS) {
            sessionStorage.setItem(workKey, JSON.stringify(next))
            return setSavedWorks({ key: workKey, works: next })
          }
          await teacherService.saveWork({ groupId, subjectId: subject, date: workDate, ...work })
          journal.reload()
        }} />}
      {cell && <GradeEditor cell={cell} changes={changes} close={() => setCell(null)}
        save={async (next, score, reason) => {
          if (USE_MOCKS) {
            sessionStorage.setItem(storageKey, JSON.stringify(next))
            return setSaved({ key: storageKey, changes: next })
          }
          await teacherService.saveGrade({ groupId, subjectId: subject, studentId: cell.studentId, date: cell.date, score, reason })
          journal.reload()
        }} />}
      <Card className="overflow-hidden">
        {journal.loading ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState title={t.journal.noStudents} />
        ) : (
          <div ref={(el) => { if (el && !USE_MOCKS) el.scrollLeft = el.scrollWidth }} className="scrollbar-thin max-h-[calc(100svh-320px)] min-h-[360px] overflow-auto">
            <table className="w-full border-separate border-spacing-0 text-[13.5px]">
              <thead>
                <tr className="text-[12px] font-semibold text-faint">
                  <th className="sticky top-0 left-0 z-30 min-w-[160px] sm:min-w-[220px] border-b border-line bg-surface px-4 py-3 text-left">{t.journal.fullName}</th>
                  {journal.data?.dates.map((d) => {
                    const work = works[d] ?? initialWork
                    const dateLabel = formatDate(d, locale, { day: '2-digit', month: '2-digit' })
                    return (
                    <th key={d} className="tabular sticky top-0 z-20 min-w-[52px] border-b border-line bg-surface px-1 py-3 text-center font-medium">
                      <button onClick={() => setWorkDate(d)}
                        className="rounded-lg px-2 py-1 text-muted hover:bg-ice hover:text-deep">
                        {dateLabel}
                        <span className="mt-1 block whitespace-nowrap text-xs font-medium text-deep">
                          {l[work.kind]} ×{work.weight}
                        </span>
                      </button>
                    </th>
                    )
                  })}
                  <th aria-sort={sort} className="sticky top-0 sm:right-0 z-30 min-w-[84px] sm:min-w-[120px] border-b border-l border-line bg-surface px-4 py-3 text-right">
                    <button onClick={() => setSort((v) => v === 'none' ? 'descending' : v === 'descending' ? 'ascending' : 'none')} className={cn('inline-flex items-center gap-1 hover:text-ink', sort !== 'none' && 'text-primary')}>
                      {format === 'raw' ? l.result : formats[format]} <SortIcon className="size-3.5" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.studentId} className="group">
                    <td className="sticky left-0 z-10 border-b border-line-soft bg-surface px-4 py-2.5 group-hover:bg-bg">
                      <span className="tabular mr-2.5 inline-block w-5 text-faint">{i + 1}</span>
                      <StudentName id={r.studentId} name={r.fullName} group={groupId} subject={subject} />
                    </td>
                    {r.grades.map((g, gi) => {
                      const date = journal.data!.dates[gi]
                      const edited = changes[cellKey(r.studentId, date)]
                      return (
                        <td key={date} className="tabular border-b border-line-soft px-1 py-1 text-center group-hover:bg-bg">
                          <button
                            aria-label={[r.fullName, formatDate(date, locale), g === null ? labels[locale].add : labels[locale].edit, g].join(' ')}
                            className={cn('size-11 rounded-lg transition-colors enabled:hover:bg-light focus-visible:bg-ice',
                              edited && 'bg-ice', g === null ? 'text-faint' : cellTone[scoreTone(g)])}
                            onClick={() => setCell({ studentId: r.studentId, name: r.fullName, date, grade: g })}>
                            {g ?? '+'}
                          </button>
                        </td>
                      )
                    })}
                    <td className="sm:sticky sm:right-0 z-10 border-b border-l border-line-soft bg-surface px-4 py-2.5 group-hover:bg-bg">
                      <div className="flex items-center justify-end gap-2.5">
                        <Bar value={r.average} tone={scoreTone(r.average)} className="hidden w-12 sm:block" />
                        <span className="tabular text-right font-semibold">
                          {displayGrade(r.grades.some(g => g !== null) ? r.average : null, format)}
                          {format !== 'raw' && r.grades.some(g => g !== null) && (
                            <small className="block font-normal text-muted">{r.average}/100</small>
                          )}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
