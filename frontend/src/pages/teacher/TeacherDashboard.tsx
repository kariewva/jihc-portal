import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowRightLeft, BookOpenCheck, CalendarDays, CheckSquare, Coffee, FilePenLine, MapPin } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { useNow } from '@/hooks/useNow'
import { academicService } from '@/services/academic.service'
import { Card } from '@/components/ui/Card'
import { ErrorState, SkeletonRows } from '@/components/ui/Feedback'
import { useI18n } from '@/locales'
import { useL } from '@/features/work/ui'
import { addDays, cn, formatDate, minutesOf, toISODate } from '@/utils'
import { isSchoolDay } from '@/utils/schoolDays'
import { lunchBetween } from '@/utils/bells'
import { lessonStatus } from '@/features/schedule/lessonStatus'
import { overviewCopy } from '@/features/overview/copy'
import { lessonsToday } from '@/features/overview/model'
import { lessonQuery, teacherChanges } from '@/features/overview/teacher'
import type { Lesson } from '@/types'

function LessonActions({ lesson }: { lesson?: Lesson }) {
  const L = useL()
  const suffix = lesson ? '?' + lessonQuery(lesson) : ''
  const actions = [
    { path: '/app/teacher/topics', label: L('Тема занятия', 'Сабақ тақырыбы', 'Lesson topic'), icon: FilePenLine },
    { path: '/app/teacher/journal', label: L('Оценки', 'Бағалар', 'Grades'), icon: BookOpenCheck },
    { path: '/app/teacher/attendance', label: L('Посещаемость', 'Қатысу', 'Attendance'), icon: CheckSquare },
  ]
  return <div className="flex flex-wrap items-center gap-1.5">
    {actions.map(({ path, label, icon: Icon }) => <Link key={path} to={path + suffix}
      aria-label={lesson ? [label, lesson.groupName, lesson.subject, lesson.start].join(' · ') : label}
      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 text-xs font-medium text-primary hover:border-primary hover:bg-ice focus-visible:outline-primary">
      <Icon className="size-4 shrink-0" aria-hidden="true"/>{label}
    </Link>)}
  </div>
}

export default function TeacherDashboard() {
  const { user } = useAuth()
  const { t, locale } = useI18n(), L = useL(), w = overviewCopy[locale]
  const now = useNow(), today = toISODate(now), end = toISODate(addDays(now, 7))
  const schedule = useAsync(() => academicService.getSchedule({ from: today, to: end }), [today, end])
  const regular = useAsync(() => academicService.getSchedule({ from: today, to: end, regular: true }), [today, end])
  const lessons = lessonsToday(schedule.data ?? [], today)
  const live = lessons.filter(l => !l.cancelled)
  const changes = schedule.data && regular.data ? teacherChanges(schedule.data, regular.data) : []
  const noChanges = schedule.loading || regular.loading
  const retry = () => { schedule.reload(); regular.reload() }
  return <div className="mx-auto max-w-[1240px] space-y-5 pb-5">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">{L('Мой учебный день', 'Менің оқу күнім', 'My teaching day')}</h2>
      <p className="text-sm first-letter:uppercase text-muted">{formatDate(today, locale, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    </div>
    <Card className="min-w-0 rounded-xl border border-line border-t-2 border-t-primary bg-surface shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft px-4 py-3 sm:px-5">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold"><CalendarDays className="size-[17px] text-muted"/>{w.today}</h3>
        <Link to="/app/schedule" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">{w.week}<ArrowRight className="size-3.5"/></Link>
      </div>
      {schedule.error ? <ErrorState message={t.common.error} onRetry={schedule.reload}/> : schedule.loading ? <SkeletonRows className="p-4" rows={4}/> : !lessons.length ? <div className="space-y-1 px-4 py-5 sm:px-5">
        <p className="font-semibold">{isSchoolDay(today) ? w.noLessons : w.weekend}</p>
        {!isSchoolDay(today) && <p className="text-sm text-muted">{w.weekendHint}</p>}
      </div> : <ol className="divide-y divide-line-soft">
        {lessons.map((l, i) => {
          const status = lessonStatus(l, live, now)
          const previous = lessons.slice(0, i).reverse().find(p => !p.cancelled)
          const lunch = previous && !l.cancelled ? lunchBetween(l.course, previous.end, l.start) : undefined
          return <Fragment key={l.id}>
            {lunch && <li className="flex flex-wrap items-center gap-2 bg-bg px-4 py-2 text-xs text-muted sm:px-5"><Coffee className="size-4 text-primary"/><strong>{w.lunch}</strong> {lunch.start}–{lunch.end} · {minutesOf(lunch.end) - minutesOf(lunch.start)} {t.dashboard.min}</li>}
            <li className={cn('grid grid-cols-[68px_minmax(0,1fr)] items-start gap-x-3 gap-y-2 px-4 py-3 sm:grid-cols-[90px_minmax(0,1fr)] lg:grid-cols-[90px_minmax(0,1fr)_auto] sm:px-5', !l.cancelled && (status === 'now' || status === 'lunch') && 'border-l-2 border-l-primary bg-ice/70')}>
              <div className="text-xs tabular-nums leading-relaxed"><strong className="block text-sm font-semibold">{l.start}</strong><span className="text-muted">{l.end}</span></div>
              <div className="min-w-0">
                <p className={cn('break-words text-sm font-semibold', l.cancelled && 'text-muted line-through')}>{l.subject}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted"><strong className="font-medium text-ink">{l.groupName}</strong><span className="inline-flex items-center gap-1"><MapPin className="size-3.5"/>{l.room}</span>
                  {l.cancelled ? <strong className="text-error">{w.cancelled}</strong> : status === 'now' || status === 'next' || status === 'lunch' ? <strong className="text-primary">{status === 'now' ? w.now : status === 'next' ? w.next : w.lunch}</strong> : status === 'done' ? <span>{w.ended}</span> : null}
                </p>
                {l.lunch && !l.cancelled && <p className="mt-1 text-xs text-muted">{w.lunch} {l.lunch.start}–{l.lunch.end}</p>}
                {l.substitution && !l.cancelled && <p className="mt-1 text-xs font-medium text-warning">{l.substitution.note}</p>}
                {l.topic && !l.cancelled && <p className="mt-1 text-xs text-muted break-words">{l.topic}</p>}
              </div>
              {!l.cancelled && <div className="col-start-2 lg:col-start-3"><LessonActions lesson={l}/></div>}
            </li>
          </Fragment>
        })}
      </ol>}
    </Card>
    <Card className="min-w-0 rounded-xl border border-line bg-surface shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft px-4 py-3 sm:px-5">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold"><ArrowRightLeft className="size-[17px] text-muted"/>{w.changes}</h3>
        <span className="text-xs text-muted">{w.next7}</span>
      </div>
      {schedule.error || regular.error ? <ErrorState message={t.common.error} onRetry={retry}/> : noChanges ? <SkeletonRows className="p-4" rows={2}/> : !changes.length ? <p className="px-4 py-4 text-sm text-muted sm:px-5">{w.noChanges}</p> :
        <ul className="divide-y divide-line-soft">{changes.map(c => <li key={c.key} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3 sm:px-5">
          <div><p className="text-xs text-muted">{formatDate(c.lesson.date, locale, { weekday: 'short', day: 'numeric', month: 'short' })} · {c.lesson.start} · {c.lesson.groupName}</p>
            <p className="mt-1 text-sm font-medium">{c.lesson.subject}</p></div>
          <p className={cn('text-xs font-medium', c.lesson.cancelled ? 'text-error' : 'text-warning')}>
            {c.removed ? L('Снято с вашего расписания', 'Сіздің кестеңізден алынды', 'Removed from your timetable') : c.lesson.cancelled ? w.cancelled :
              c.kinds.map(k => k === 'room' ? [c.before?.room, c.lesson.room].filter(Boolean).join(' → ') :
                k === 'teacher' ? L('Замена преподавателя', 'Оқытушы ауыстырылды', 'Teacher substitution') :
                k === 'subject' ? L('Изменён предмет', 'Пән өзгерді', 'Subject changed') : c.lesson.substitution?.note ?? L('Изменение', 'Өзгеріс', 'Change')).join(' · ')}
          </p>
        </li>)}</ul>}
    </Card>
    {!schedule.loading && (schedule.error || !live.length) && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 sm:px-5">
      <h3 className="text-sm font-semibold">{L('Классный журнал', 'Сынып журналы', 'Class journal')}</h3>
      <LessonActions/>
    </div>}
    {!!user?.curatorOf?.length && <Link to="/app/curator" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">{L('Моя группа · кураторство', 'Менің тобым · кураторлық', 'My group · curation')}<ArrowRight className="size-4"/></Link>}
  </div>
}
