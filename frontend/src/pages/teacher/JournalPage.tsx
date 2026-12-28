import { saveDemoScore } from '@/features/staff/academicEdits'
import { ButtonLink } from '@/components/ui/Button'
import { GradeScalePicker } from '@/components/shared/GradeScalePicker'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { readLessonTarget } from '@/features/overview/teacher'
import { useL } from '@/features/work/ui'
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
import { Checkbox, Input, Select } from '@/components/ui/Input'
import { Bar, EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { useI18n } from '@/locales'
import { cn, formatDate, scoreTone } from '@/utils'

const cellTone = {
  success: 'text-ink',
  primary: 'text-ink',
  warning: 'text-warning',
  error: 'text-error font-semibold',
}

export default function JournalPage() {
  const { t, locale } = useI18n()
  const [params] = useSearchParams()
  const L = useL()
  const [target, setTarget] = useState(() => readLessonTarget(params))
  const groups = useAsync(() => teacherService.getMyGroups(), [])
  const subjects = useAsync(() => teacherService.getMySubjects(), [])
  const [picked, setGroupId] = useState(params.get('group') ?? (USE_MOCKS ? 'g-p221' : ''))
  const [subjectId, setSubjectId] = useState(target?.subjectId ?? 's-web')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'none' | 'ascending' | 'descending'>('none')
  const [belowOnly, setBelowOnly] = useState(false)
  const [format, setFormat] = useState<Format>('raw')
  const SortIcon = sort === 'none' ? ArrowDownUp : sort === 'ascending' ? ArrowUp : ArrowDown

  const groupId = picked || (groups.data?.[0]?.id ?? '')
  const available = subjects.data?.filter((s) => s.groupIds.includes(groupId)) ?? []
  // keep the subject valid for the selected group (derived, no effect needed)
  const subject = target || available.some((s) => s.id === subjectId) ? subjectId : (available[0]?.id ?? subjectId)
  const validSubject = available.some(s => s.id === subject)
  const validGroup = !!groups.data?.some(g => g.id === groupId)

  const journal = useAsync(async () => (validGroup && validSubject ? teacherService.getJournal(groupId, subject) : undefined), [groupId, subject, validGroup, validSubject])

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

  const focusedDate = target?.date
  const dateMissing = !!focusedDate && !journal.data?.dates.includes(focusedDate)
  return (
    <div className="space-y-5">
      <div className="flex justify-end"><ButtonLink size="sm" variant="outline" to="/app/teacher/homework">{t.nav.studyHomework}</ButtonLink></div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[180px_220px_minmax(0,1fr)] md:items-end">
        <Select value={groupId} onChange={(e) => { setTarget(null); setGroupId(e.target.value) }} aria-label={t.common.group}>
          {groups.data?.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </Select>
        <Select value={subject} onChange={(e) => { setTarget(null); setSubjectId(e.target.value) }} aria-label={t.ui.subject}>
          {available.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <Input type="search" aria-label={t.journal.searchStudent} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.journal.searchStudent} icon={<Search />} />
      </div>

      {focusedDate && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-bg px-3 py-2 text-sm">
        <span>{L('Оценки за', 'Бағалар күні:', 'Grades for')} <strong>{formatDate(focusedDate, locale, { day:'numeric', month:'long' })}</strong></span>
        <button type="button" className="font-medium text-primary hover:underline" onClick={() => setTarget(null)}>{L('Весь журнал', 'Толық журнал', 'Full journal')}</button>
      </div>}
      <dl className="flex flex-wrap gap-x-14 gap-y-4">
        {[
          [t.journal.studentsCount, roster.length],
          [t.common.average, groupAvg],
          [t.journal.below70, risk],
        ].map(([k, v], i) => (
          <div key={k as string}>
            <dt className="text-[14px] text-muted">{k}</dt>
            <dd className={cn('tabular mt-1 text-[30px] leading-tight font-semibold tracking-[-0.02em]', i === 2 && Number(v) > 0 && 'text-error')}>{v}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap items-start gap-x-8 gap-y-3">
        <Checkbox checked={belowOnly} onChange={setBelowOnly} label={t.journal.below70} />
        <GradeScalePicker format={format} setFormat={setFormat} />
        <span role="status" className="tabular ml-auto text-[14px] text-muted">
          {t.journal.studentsCount} {rows.length} / {roster.length}
        </span>
      </div>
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
            saveDemoScore({groupId,subjectId:subject,studentId:cell.studentId,date:cell.date,score,reason})
            sessionStorage.setItem(storageKey, JSON.stringify(next))
            return setSaved({ key: storageKey, changes: next })
          }
          await teacherService.saveGrade({ groupId, subjectId: subject, studentId: cell.studentId, date: cell.date, score, reason })
          journal.reload()
        }} />}
      <div className="border-t border-ink">
        {journal.error ? <ErrorState message={t.common.error} onRetry={journal.reload}/> : journal.loading || groups.loading || subjects.loading ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : focusedDate && (!validGroup || !validSubject || dateMissing) ? (
          <p role="status" className="py-5 text-sm text-muted">{L('Для выбранной группы, предмета и даты нет доступной колонки журнала. Можно открыть весь журнал.', 'Таңдалған топ, пән және күн үшін журнал бағаны жоқ. Толық журналды аша аласыз.', 'No journal column is available for the selected group, subject and date. You can open the full journal.')}</p>
        ) : rows.length === 0 ? (
          <EmptyState title={t.journal.noStudents} />
        ) : (
          <div ref={(el) => { if (el && !USE_MOCKS) el.scrollLeft = el.scrollWidth }} className="scrollbar-thin max-h-[calc(100svh-320px)] min-h-[360px] overflow-auto">
            <table className="w-full border-separate border-spacing-0 text-[15px]">
              <thead>
                <tr className="text-[13px] font-normal text-muted">
                  <th className="sticky top-0 left-0 z-30 min-w-[160px] sm:min-w-[220px] border-b border-line bg-surface py-3 pr-4 text-left font-normal">{t.journal.fullName}</th>
                  {journal.data?.dates.map((d) => {
                    if (focusedDate && focusedDate !== d) return null
                    const work = works[d] ?? initialWork
                    const dateLabel = formatDate(d, locale, { day: '2-digit', month: '2-digit' })
                    return (
                    <th key={d} className="tabular sticky top-0 z-20 min-w-[52px] border-b border-line bg-surface px-1 py-3 text-center font-medium">
                      <button onClick={() => setWorkDate(d)}
                        className="rounded-[8px] px-2 py-1 text-ink hover:bg-line-soft">
                        {dateLabel}
                        <span className="mt-0.5 block whitespace-nowrap text-[13px] font-normal text-muted">
                          {l[work.kind]} ×{work.weight}
                        </span>
                      </button>
                    </th>
                    )
                  })}
                  <th aria-sort={sort} className="sticky top-0 sm:right-0 z-30 min-w-[84px] sm:min-w-[120px] border-b border-line bg-surface px-4 py-3 text-right">
                    <button onClick={() => setSort((v) => v === 'none' ? 'descending' : v === 'descending' ? 'ascending' : 'none')} className={cn('inline-flex items-center gap-1 hover:text-ink', sort !== 'none' && 'text-primary')}>
                      {format === 'raw' ? l.result : formats[format]} <SortIcon className="size-3.5" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.studentId} className="group">
                    <td className="sticky left-0 z-10 border-b border-line-soft bg-surface py-2.5 pr-4 group-hover:bg-bg">
                      <span className="tabular mr-2.5 inline-block w-5 text-faint">{i + 1}</span>
                      <StudentName id={r.studentId} name={r.fullName} group={groupId} subject={subject} />
                    </td>
                    {r.grades.map((g, gi) => {
                      const date = journal.data!.dates[gi]
                      if (focusedDate && focusedDate !== date) return null
                      const edited = changes[cellKey(r.studentId, date)]
                      return (
                        <td key={date} className="tabular border-b border-line-soft px-1 py-1 text-center group-hover:bg-bg">
                          <button
                            aria-label={[r.fullName, formatDate(date, locale), g === null ? labels[locale].add : labels[locale].edit, g].join(' ')}
                            className={cn('size-11 rounded-lg transition-colors enabled:hover:bg-light focus-visible:bg-light',
                              edited && 'bg-light', g === null ? 'text-faint' : cellTone[scoreTone(g)])}
                            onClick={() => setCell({ studentId: r.studentId, name: r.fullName, date, grade: g })}>
                            {g ?? '+'}
                          </button>
                        </td>
                      )
                    })}
                    <td className="sm:sticky sm:right-0 z-10 border-b border-line-soft bg-surface px-4 py-2.5 group-hover:bg-bg">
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
        <p className="mt-3 text-[14px] text-muted">
          {l.hint} {labels[locale].hint}
        </p>
      </div>
    </div>
  )
}
