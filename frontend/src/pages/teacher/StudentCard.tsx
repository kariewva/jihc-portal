import { useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import { SkeletonRows } from '@/components/ui/Feedback'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { useI18n } from '@/locales'
import { attendanceLabel } from '@/locales/enums'
import { USE_MOCKS } from '@/services/config'
import { teacherService } from '@/services/teacher.service'
import { cn, formatDate, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'
import { savedLessons } from './attendanceReport'
import { readChanges } from './journalChanges'
import { journalKey, studentReport } from './studentReport'
import { readWorks, workLabels } from './work'

const copy = {
  ru: ['Карточка студента', 'Оценки по датам', 'Посещаемость', 'Нет оценок', 'Нет сохранённых отметок', 'Демо · Все сохранённые занятия по предмету в этой вкладке'],
  kz: ['Студент картасы', 'Күндер бойынша бағалар', 'Қатысу', 'Бағалар жоқ', 'Сақталған белгілер жоқ', 'Демо · Осы қойындыда пән бойынша сақталған барлық сабақтар'],
  en: ['Student profile', 'Scores by date', 'Attendance', 'No grades', 'No saved attendance', 'Demo · All lessons saved for this subject in this tab'],
}

type Props = { id: string; name: string; group: string; subject: string }

export function StudentName(props: Props) {
  const [open, setOpen] = useState(false)
  if (!USE_MOCKS) return <span className="truncate font-medium">{props.name}</span>
  return <>
    <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
      className="min-w-0 truncate text-left font-medium text-deep underline-offset-4 hover:underline">
      {props.name}
    </button>
    {open && <StudentCard {...props} close={() => setOpen(false)} />}
  </>
}

function StudentCard({ id, name, group, subject, close }: Props & { close: () => void }) {
  const { user } = useAuth()
  const { locale, t } = useI18n()
  const [selected, setSelected] = useState(subject)
  const [title, trend, attendance, noGrades, noMarks, note] = copy[locale]
  const report = useAsync(async () => {
    const subjects = await teacherService.getMySubjects()
    return Promise.all(subjects.filter(s => s.groupIds.includes(group)).map(async s => {
      const data = await teacherService.getJournal(group, s.id)
      const key = journalKey(user?.id, group, s.id)
      const lessons = savedLessons(sessionStorage, user?.id, group, s.id, toISODate(clockNow()), 'all')
      return { ...s, ...studentReport(id, data, readChanges(key), readWorks(key + ':works'), lessons) }
    }))
  }, [user?.id, group, id])
  const current = report.data?.find(s => s.id === selected) ?? report.data?.[0]
  const low = report.data?.filter(s => s.below) ?? []
  const a = current?.attendance
  return <Modal open size="lg" title={name} description={title} onClose={close}>
    {report.loading ? <SkeletonRows rows={5} /> : report.error || !current || !a ?
      <p role="alert">{t.common.error}</p> :
      <div className="space-y-5 text-sm">
        <p className={low.length ? 'font-semibold text-error' : 'text-muted'}>
          {t.journal.below70} · {low.length} {low.map(s => s.name).join(', ')}
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {report.data?.map(s => <button key={s.id} aria-pressed={s.id === current.id}
            onClick={() => setSelected(s.id)}
            className="flex flex-col justify-between gap-1 rounded-xl border border-line p-3 text-left hover:bg-bg aria-pressed:border-primary aria-pressed:bg-ice">
            <span>{s.name}</span>
            <strong className={cn('text-lg tabular', s.below && 'text-error')}>{s.average ?? '—'}</strong>
          </button>)}
        </div>
        <h3 className="font-semibold">{current.name} · {trend}</h3>
        {!current.scores.length ? <p>{noGrades}</p> :
          <div className="scrollbar-thin flex gap-1 overflow-x-auto pb-2">
            {current.scores.map(({ date, score, work }) => (
              <div key={date} className="flex min-w-14 flex-1 flex-col items-center gap-1 text-xs tabular">
                <strong>{score}</strong>
                <div className="flex h-24 w-6 items-end rounded-md bg-bg">
                  <div className="w-full rounded-md bg-primary" style={{ height: score + '%' }} />
                </div>
                <span>{formatDate(date, locale, { day: '2-digit', month: '2-digit' })}</span>
                <span className="text-center text-muted">{workLabels[locale][work.kind]} ×{work.weight}</span>
              </div>
            ))}
          </div>}
        <section className="space-y-3 rounded-xl bg-bg p-4">
          <h3 className="font-semibold">{attendance} · {a.rate === null ? noMarks : a.rate + '%'}</h3>
          {a.rate !== null && <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(['present', 'late', 'absent', 'excused'] as const).map(status =>
              <div key={status}><dt className="text-xs text-muted">{attendanceLabel[locale][status]}</dt>
                <dd className="text-lg font-semibold">{a[status]}</dd></div>)}
          </dl>}
          <p className="text-xs text-muted">{note}</p>
        </section>
      </div>}
  </Modal>
}
