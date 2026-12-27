import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarDays, ChevronLeft, ChevronRight, ChevronRight as OpenIcon, NotebookPen, Search, ArrowRightLeft } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthProvider'
import { useI18n } from '@/locales'
import { attendanceLabel, lessonTypeLabel, weekdayShort } from '@/locales/enums'
import { useAsync } from '@/hooks/useAsync'
import { academicService } from '@/services/academic.service'
import { USE_MOCKS } from '@/services/config'
import { Badge, DemoBadge, type Tone } from '@/components/ui/Badge'
import { Button, ButtonLink, IconButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback'
import { Modal } from '@/components/ui/Modal'
import { addDays, cn, formatDate, fromISODate, scoreTone, startOfWeek, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'
import { isSchoolDay, schoolDay } from '@/utils/schoolDays'
import { joinLessons, lessonTopic, readNotes, saveNote, type JournalEntry } from '@/features/classJournal/model'
import type { AttendanceStatus } from '@/types'

const copy = {
  ru: { all: 'Все предметы', allDays: 'Вся неделя', search: 'Найти предмет или тему', topic: 'Тема занятия', noTopic: 'Тема не опубликована', lessons: 'Занятия', planned: 'Запланировано', unmarked: 'Не отмечено', cancelled: 'Отменено', note: 'Личная заметка', local: 'Заметка хранится только в этом браузере и не отправляется преподавателю.', save: 'Сохранить заметку', saved: 'Заметка сохранена', failed: 'Не удалось сохранить заметку', notes: 'С заметками', allStatus: 'Все занятия', issues: 'Пропуски и опоздания', changes: 'Замены', noResults: 'Занятия не найдены', open: 'Открыть занятие', attendance: 'Посещаемость', grades: 'Оценки по предмету за этот день', noGrades: 'Нет оценок за эту дату', schedule: 'Расписание на этот день', noteHint: 'Что повторить, что спросить…', notAvailable: 'Личные заметки пока доступны только в демо-режиме.', partial: 'Часть данных не загрузилась. Повторите попытку.', count: 'занятий', upcoming: 'Будущие занятия' },
  kz: { all: 'Барлық пәндер', allDays: 'Бүкіл апта', search: 'Пәнді немесе тақырыпты іздеу', topic: 'Сабақ тақырыбы', noTopic: 'Тақырып жарияланбаған', lessons: 'Сабақтар', planned: 'Жоспарланған', unmarked: 'Белгіленбеген', cancelled: 'Болдырылмады', note: 'Жеке жазба', local: 'Жазба осы браузерде ғана сақталады және оқытушыға жіберілмейді.', save: 'Жазбаны сақтау', saved: 'Жазба сақталды', failed: 'Жазбаны сақтау мүмкін болмады', notes: 'Жазбалары бар', allStatus: 'Барлық сабақтар', issues: 'Қатыспаған және кешіккен', changes: 'Ауыстырулар', noResults: 'Сабақтар табылмады', open: 'Сабақты ашу', attendance: 'Қатысу', grades: 'Осы күнгі пән бағалары', noGrades: 'Бұл күнге баға жоқ', schedule: 'Осы күннің кестесі', noteHint: 'Нені қайталау, нені сұрау…', notAvailable: 'Жеке жазбалар әзірге тек демо режимінде қолжетімді.', partial: 'Кейбір деректер жүктелмеді. Қайталап көріңіз.', count: 'сабақ', upcoming: 'Алдағы сабақтар' },
  en: { all: 'All subjects', allDays: 'Entire week', search: 'Find a subject or topic', topic: 'Lesson topic', noTopic: 'Topic not published', lessons: 'Lessons', planned: 'Scheduled', unmarked: 'Not recorded', cancelled: 'Cancelled', note: 'Personal note', local: 'Your note stays in this browser and is not sent to the teacher.', save: 'Save note', saved: 'Note saved', failed: 'Could not save note', notes: 'With notes', allStatus: 'All lessons', issues: 'Absences and lateness', changes: 'Substitutions', noResults: 'No lessons found', open: 'Open lesson', attendance: 'Attendance', grades: 'Grades for this subject on this date', noGrades: 'No grades for this date', schedule: 'Timetable for this day', noteHint: 'What to review, what to ask…', notAvailable: 'Personal notes are currently available in demo mode only.', partial: 'Some data could not be loaded. Try again.', count: 'lessons', upcoming: 'Upcoming lessons' },
}
const tones: Record<AttendanceStatus, Tone> = { present: 'success', absent: 'error', late: 'warning', excused: 'primary' }
type Filter = 'all' | 'issues' | 'changes' | 'notes' | 'upcoming'
function isUpcoming(entry: JournalEntry, now: Date) {
  const { lesson } = entry
  return !lesson.cancelled && (lesson.date > toISODate(now) || (lesson.date === toISODate(now) && lesson.start > now.toTimeString().slice(0, 5)))
}

export default function ClassJournalPage() {
  const { t, locale } = useI18n()
  const w = copy[locale]
  const { user } = useAuth()
  const userId = user?.id ?? ''
  const [params] = useSearchParams()
  const initial = params.get('date') ?? ''
  const [week, setWeek] = useState(() => startOfWeek(isSchoolDay(initial) ? fromISODate(initial) : schoolDay(clockNow(), -1)))
  const [day, setDay] = useState(isSchoolDay(initial) ? initial : '')
  const [subject, setSubject] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [selected, setSelected] = useState<string | null>(params.get('lesson'))
  const [draft, setDraft] = useState(() => USE_MOCKS && userId ? readNotes(userId)[params.get('lesson') ?? ''] ?? '' : '')
  const [notice, setNotice] = useState('')
  const [notes, setNotes] = useState(() => USE_MOCKS && userId ? readNotes(userId) : {})
  const from = toISODate(week)
  const to = toISODate(addDays(week, 4))
  const days = Array.from({ length: 5 }, (_, i) => addDays(week, i))
  const schedule = useAsync(() => academicService.getSchedule({ from, to }), [from, to])
  const attendance = useAsync(() => academicService.getAttendance({ from, to }), [from, to])
  const grades = useAsync(async () => {
    const semesters = await academicService.getSemesters()
    const current = semesters.find(s => s.current)
    return current ? academicService.getGrades(current.id) : []
  }, [])
  const now = clockNow()
  const entries = useMemo(() => joinLessons(schedule.data ?? [], attendance.data ?? [], grades.data ?? []), [schedule.data, attendance.data, grades.data])
  const subjects = [...new Map(entries.map(e => [e.lesson.subjectId, e.lesson.subject])).entries()].sort((a, b) => a[1].localeCompare(b[1]))
  const shown = entries.filter(e => {
    const l = e.lesson
    const search = query.trim().toLocaleLowerCase()
    return (!day || l.date === day) && (!subject || subject === l.subjectId)
      && (!search || [l.subject, l.teacher, l.room, lessonTopic(l, locale, USE_MOCKS) ?? ''].some(v => v.toLocaleLowerCase().includes(search)))
      && (filter === 'all' || (filter === 'issues' && !!e.attendance && e.attendance.status !== 'present')
        || (filter === 'changes' && (!!l.substitution || !!l.cancelled))
        || (filter === 'notes' && !!notes[l.id]) || (filter === 'upcoming' && isUpcoming(e, now)))
  })
  const detail = entries.find(e => e.lesson.id === selected)
  const shift = (n: number) => { setWeek(d => addDays(d, n * 7)); setDay(''); setSubject(''); setSelected(null) }
  const open = (entry: JournalEntry) => { setDraft(notes[entry.lesson.id] ?? ''); setNotice(''); setSelected(entry.lesson.id) }
  const status = (e: JournalEntry) => e.lesson.cancelled ? <Badge tone="error">{w.cancelled}</Badge> :
    e.attendance ? <Badge dot tone={tones[e.attendance.status]}>{attendanceLabel[locale][e.attendance.status]}</Badge> :
    <Badge>{isUpcoming(e, now) ? w.planned : w.unmarked}</Badge>
  const pending = schedule.loading || attendance.loading || grades.loading
  const failed = [schedule, attendance, grades].filter(r => r.error)

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <IconButton label={t.ui.prev} onClick={() => shift(-1)} className="border border-line bg-surface"><ChevronLeft className="size-5" /></IconButton>
          <IconButton label={t.ui.forward} onClick={() => shift(1)} className="border border-line bg-surface"><ChevronRight className="size-5" /></IconButton>
          <Button size="sm" variant="outline" onClick={() => { setWeek(startOfWeek(schoolDay(now, -1))); setDay(''); setSubject(''); setSelected(null) }}>{t.common.today}</Button>
          <h2 className="ml-1 text-lg font-semibold tabular">{formatDate(from, locale, { day: 'numeric', month: 'short' })} – {formatDate(to, locale, { day: 'numeric', month: 'short', year: 'numeric' })}</h2>
        </div>
        {USE_MOCKS && <DemoBadge label={t.common.demo} />}
      </div>
      <div className="grid grid-cols-5 gap-1.5 sm:flex sm:gap-2">
        <button onClick={() => setDay('')} aria-pressed={!day} className={cn('col-span-5 shrink-0 rounded-[8px] border px-4 py-2.5 text-sm font-medium', !day ? 'border-primary bg-ice text-primary' : 'border-line bg-surface text-muted')}>{w.allDays}</button>
        {days.map((d, i) => {
          const iso = toISODate(d)
          return <button key={iso} onClick={() => setDay(iso)} aria-pressed={day === iso} className={cn('min-w-0 flex-1 rounded-[8px] border px-1 py-2 text-sm font-medium sm:min-w-16 sm:px-3', day === iso ? 'border-primary bg-ice text-primary' : 'border-line bg-surface text-muted hover:bg-ice')}>
            {weekdayShort[locale][i]} <span className="tabular block sm:ml-1 sm:inline">{d.getDate()}</span>
          </button>
        })}
      </div>
      <Card className="p-3 sm:p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_220px_220px]">
          <Input aria-label={w.search} placeholder={w.search} icon={<Search />} value={query} onChange={e => setQuery(e.target.value)} />
          <Select aria-label={t.ui.subject} value={subject} onChange={e => setSubject(e.target.value)}><option value="">{w.all}</option>{subjects.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select>
          <Select aria-label={t.ui.status} value={filter} onChange={e => setFilter(e.target.value as Filter)}>
            <option value="all">{w.allStatus}</option><option value="issues">{w.issues}</option><option value="changes">{w.changes}</option>
            {USE_MOCKS && <option value="notes">{w.notes}</option>}<option value="upcoming">{w.upcoming}</option>
          </Select>
        </div>
      </Card>
      {failed.length > 0 && <Card><ErrorState message={w.partial} onRetry={() => failed.forEach(r => r.reload())} /></Card>}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="font-semibold">{w.lessons}</h2>
          {!pending && <span className="text-xs text-muted tabular">{shown.length} {w.count}</span>}
        </div>
        {pending ? <SkeletonRows rows={6} className="p-4" /> : !shown.length ? <EmptyState title={w.noResults} icon={<NotebookPen />} /> : (
          <div className="divide-y divide-line">
            {days.filter(d => shown.some(e => e.lesson.date === toISODate(d))).map(d => {
              const iso = toISODate(d)
              return <section key={iso}>
                <header className="flex items-center gap-2 bg-bg px-4 py-2 text-xs font-semibold text-muted first-letter:uppercase"><CalendarDays className="size-4" />{formatDate(d, locale, { weekday: 'long', day: 'numeric', month: 'long' })}</header>
                {shown.filter(e => e.lesson.date === iso).map(e => {
                  const l = e.lesson
                  return <button key={l.id} onClick={() => open(e)} aria-label={w.open + ': ' + l.subject + ', ' + l.start} className="grid w-full grid-cols-[68px_minmax(0,1fr)] items-start gap-x-3 gap-y-1.5 sm:items-center border-b border-line-soft px-4 py-3.5 text-left last:border-b-0 hover:bg-ice/60 sm:grid-cols-[92px_minmax(0,1fr)_140px_auto]">
                    <div className="text-xs text-muted"><strong className="block text-sm font-semibold text-ink">{l.pair} {t.common.pair}</strong><span className="tabular">{l.start}–{l.end}</span></div>
                    <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="min-w-0 break-words font-semibold text-[14px]">{l.subject}</span>{l.substitution && <ArrowRightLeft className="size-3.5 text-warning" />}{notes[l.id] && <NotebookPen aria-label={w.note} className="size-3.5 text-primary" />}</div>
                      <p className="mt-1 break-words text-sm text-muted">{lessonTopic(l, locale, USE_MOCKS) ?? w.noTopic}</p>
                      <p className="mt-1 text-xs text-faint">{l.teacher} · {t.common.room} {l.room} · {lessonTypeLabel[locale][l.type]}</p>
                    </div>
                    <div className="col-start-2 justify-self-start sm:col-start-auto sm:justify-self-end">{status(e)}</div><OpenIcon className="hidden size-4 text-faint sm:block" />
                  </button>
                })}
              </section>
            })}
          </div>
        )}
      </Card>
      <Modal open={!!detail && !pending} onClose={() => { setSelected(null); setNotice('') }} title={detail?.lesson.subject} description={detail ? formatDate(detail.lesson.date, locale, { weekday: 'long', day: 'numeric', month: 'long' }) + ' · ' + detail.lesson.start + '–' + detail.lesson.end : undefined} size="lg">
        {detail && <div className="space-y-4">
          <div className="rounded-xl border border-line p-4">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-xs text-muted">{w.topic}</p><p className="mt-1 font-semibold">{lessonTopic(detail.lesson, locale, USE_MOCKS) ?? w.noTopic}</p></div>{status(detail)}</div>
            <p className="mt-3 text-sm text-muted">{detail.lesson.teacher} · {t.common.room} {detail.lesson.room} · {lessonTypeLabel[locale][detail.lesson.type]}</p>
            {detail.lesson.substitution && <p className="mt-2 text-sm text-warning">{detail.lesson.substitution.note}</p>}
            {detail.attendance?.note && <p className="mt-2 text-sm text-muted">{w.attendance}: {detail.attendance.note}</p>}
          </div>
          <div><h3 className="mb-2 text-sm font-semibold">{w.grades}</h3>{grades.error ? <p className="text-sm text-error">{w.partial}</p> : detail.grades.length ? <div className="flex flex-wrap gap-2">{detail.grades.map(g => <Badge key={g.id} tone={scoreTone(g.value / g.maxValue * 100)}>{g.title} · {g.value}/{g.maxValue}</Badge>)}</div> : <p className="text-sm text-muted">{w.noGrades}</p>}</div>
          <div><label htmlFor="journal-note" className="text-sm font-semibold">{w.note}</label>
            {USE_MOCKS && userId ? <><p className="my-2 text-xs text-muted">{w.local}</p>
              <Textarea id="journal-note" value={draft} maxLength={1000} onChange={e => { setDraft(e.target.value); setNotice('') }} placeholder={w.noteHint} />
              <div className="mt-2 flex flex-wrap items-center gap-2"><Button size="sm" onClick={() => { try { setNotes(saveNote(userId, detail.lesson.id, draft)); setNotice(w.saved) } catch { setNotice(w.failed) } }}>{w.save}</Button><span role="status" className="text-xs text-muted">{notice}</span></div></> : <p className="mt-2 text-sm text-muted">{w.notAvailable}</p>}
          </div>
          <div className="flex flex-wrap gap-2"><ButtonLink size="sm" variant="outline" to={'/app/schedule?date=' + detail.lesson.date}>{w.schedule}</ButtonLink><ButtonLink size="sm" variant="outline" to={'/app/attendance?date=' + detail.lesson.date}>{t.nav.attendance}</ButtonLink><ButtonLink size="sm" variant="outline" to="/app/grades">{t.nav.grades}</ButtonLink></div>
        </div>}
      </Modal>
    </div>
  )
}