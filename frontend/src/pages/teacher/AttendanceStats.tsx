import { useState } from 'react'
import { Card } from '@/components/ui/Card'
import { StudentName } from './StudentCard'
import { useAsync } from '@/hooks/useAsync'
import { useI18n } from '@/locales'
import { attendanceLabel } from '@/locales/enums'
import { addDays, formatDate, fromISODate, startOfWeek } from '@/utils'
import { loadLessons, summarize, type Period } from './attendanceReport'

const copy = {
  ru: ['Аналитика посещаемости', 'Неделя', 'Месяц', 'Всё время', 'Сохраните отметки за занятие, чтобы увидеть статистику за этот период.', 'Посещаемость', 'Сохранено занятий', 'Опоздания входят в посещения. Оба вида пропусков снижают процент.'],
  kz: ['Қатысу статистикасы', 'Апта', 'Ай', 'Барлық уақыт', 'Осы кезеңнің статистикасын көру үшін қатысу белгілерін сақтаңыз.', 'Қатысу', 'Сақталған сабақтар', 'Кешігу қатысуға жатады. Себепті және себепсіз қалу пайызды төмендетеді.'],
  en: ['Attendance analytics', 'Week', 'Month', 'All time', 'Save attendance for a lesson in this period to see statistics.', 'Attendance', 'Saved lessons', 'Late arrivals count as attended. Both types of absence lower the rate.'],
}

export function AttendanceStats({ teacher, group, subject, students, date, version = 0 }: {
  /** changes after a save, so the numbers are read again */
  version?: number; teacher?: string; group: string; subject: string; students: { id: string; fullName: string }[]; date: string
}) {
  const { locale, t } = useI18n()
  const [period, setPeriod] = useState<Period>('week')
  const [open, setOpen] = useState(false)
  const [title, week, month, all, empty, rate, count, help] = copy[locale]
  const first = startOfWeek(fromISODate(date))
  const labels = attendanceLabel[locale]
  const dates = period === 'week' ? formatDate(first, locale) + ' – ' + formatDate(addDays(first, 4), locale)
    : period === 'month' ? formatDate(date, locale, { month: 'long', year: 'numeric' }) : ''
  const { data: lessons = [] } = useAsync(async () => (open ? loadLessons(teacher, group, subject, date, period) : []), [open, teacher, group, subject, date, period, version])
  return <Card className="p-4 text-sm">
    <details onToggle={e => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold text-deep">{title}</summary>
      <div className="my-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-xl bg-bg p-1">
          {(['week', 'month', 'all'] as const).map((key, i) =>
            <button key={key} aria-pressed={period === key} onClick={() => setPeriod(key)}
              className="rounded-lg px-3 py-2 hover:text-primary aria-pressed:bg-surface aria-pressed:shadow-sm">
              {[week, month, all][i]}
            </button>)}
        </div>
        <span className="text-muted">{dates} · {count} {lessons.length}</span>
      </div>
      {!lessons.length ? <p className="text-muted">{empty}</p> : <>
        <div className="scrollbar-thin max-h-96 overflow-auto">
          <table className="w-full text-right tabular">
            <thead className="sticky top-0 bg-bg text-xs text-muted">
              <tr><th className="p-3 text-left">{t.journal.fullName}</th>
                {[rate, labels.late, labels.absent, labels.excused].map(h => <th className="p-3" key={h}>{h}</th>)}
              </tr>
            </thead>
            <tbody>{students.map(s => {
              const r = summarize(lessons, s.id)
              return <tr key={s.id} className="border-b border-line-soft">
                <th className="whitespace-nowrap p-3 text-left font-medium">
                  <StudentName id={s.id} name={s.fullName} group={group} subject={subject} />
                </th>
                <td className="p-3 font-semibold text-deep">{r.rate === null ? '—' : r.rate + '%'}</td>
                <td className="p-3">{r.late}</td><td className="p-3">{r.absent}</td><td className="p-3">{r.excused}</td>
              </tr>
            })}</tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">{help}</p>
      </>}
    </details>
  </Card>
}
