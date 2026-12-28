import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { matchesLesson, readLessonTarget } from '@/features/overview/teacher'
import { isoDay, mondayOf, plusDays } from '@/core/kit'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { PeriodHeader } from '@/features/study/ui'
import { Loaded, Section, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { useI18n } from '@/locales'
import type { Lesson } from '@/types'
import { cn, formatDate } from '@/utils'
import { clockNow } from '@/utils/clock'

const WEEKS = 4

/** A teacher writes what each lesson is about, for the past ones and ahead */
export default function TeacherTopicsPage() {
  const L = useL()
  const { locale, t } = useI18n()
  const { day } = useFormat()
  const [params] = useSearchParams()
  const [target, setTarget] = useState(() => readLessonTarget(params))
  const today = isoDay(clockNow())
  const start = plusDays(mondayOf(today), -7)
  const [from, setFrom] = useState(target ? mondayOf(target.date) : start)
  const to = plusDays(from, WEEKS * 7 - 3)
  const lessons = useOp('mySchedule', { from, to })
  const { act, busy } = useAct(lessons.reload)
  const [picked, setPicked] = useState(target ? target.groupId + '|' + target.subjectId : '')
  /** what is typed and not saved yet; it stays while the group or the weeks are switched */
  const [edits, setEdits] = useState<Record<string, { lesson: Lesson; topic: string }>>({})
  const changed = Object.values(edits).filter((e) => e.topic.trim() !== (e.lesson.topic ?? ''))

  const type = (lesson: Lesson, topic: string) => setEdits((all) => ({ ...all, [lesson.id]: { lesson, topic } }))
  const save = async () => {
    const topics = changed.map(({ lesson: l, topic }) => ({ date: l.date, groupId: l.groupId, pair: l.pair, topic }))
    if (await act('saveTopics', { topics }, L('Темы сохранены', 'Тақырыптар сақталды', 'Topics saved')))
      setEdits((all) => Object.fromEntries(Object.entries(all).map(([id, e]) => [id, { ...e, lesson: { ...e.lesson, topic: e.topic.trim() } }])))
  }

  return (
    <div className="space-y-6">
      <PeriodHeader
        title={`${day(from)} – ${day(to)}`}
        onPrev={() => { setTarget(null); setFrom(plusDays(from, -7 * WEEKS)) }}
        onNext={() => { setTarget(null); setFrom(plusDays(from, 7 * WEEKS)) }}
        onToday={() => { setTarget(null); setFrom(start) }}
      />
      <Loaded state={lessons}>
        {(all) => {
          const live = all.filter((l) => !l.cancelled)
          const keyOf = (l: Lesson) => `${l.groupId}|${l.subjectId}`
          const courses = [...new Map(live.map((l) => [keyOf(l), `${l.groupName}, ${l.subject}`]))].sort((a, b) => a[1].localeCompare(b[1]))
          const course = courses.some(([k]) => k === picked) ? picked : courses[0]?.[0]
          const rows = live.filter((l) => target ? matchesLesson(l, target) : keyOf(l) === course)
          const weeks = [...new Set(rows.map((l) => mondayOf(l.date)))]
          const empty = rows.filter((l) => l.date <= today && !l.topic).length
          return (
            <>
              <div className="sticky top-(--header-h) z-10 flex flex-wrap items-center justify-between gap-3 bg-surface py-3">
                <div className="w-full sm:w-80">
                  {courses.length > 0 && (
                    <Select aria-label={L('Группа и предмет', 'Топ және пән', 'Group and subject')} value={course} onChange={(e) => { setTarget(null); setPicked(e.target.value) }}>
                      {courses.map(([k, name]) => (
                        <option key={k} value={k}>
                          {name}
                        </option>
                      ))}
                    </Select>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  {changed.length > 0 && (
                    <span role="status" className="text-[14px] text-warning">
                      {L(`Не сохранено: ${changed.length}`, `Сақталмаған: ${changed.length}`, `Not saved: ${changed.length}`)}
                    </span>
                  )}
                  <Button loading={busy} disabled={!changed.length} onClick={save}>
                    {t.common.save}
                  </Button>
                </div>
              </div>
              {target && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-bg px-3 py-2 text-sm">
                <span>{L('Выбранная пара', 'Таңдалған сабақ', 'Selected lesson')} · {day(target.date)} · {target.pair} {t.common.pair}</span>
                <button type="button" className="font-medium text-primary hover:underline" onClick={() => setTarget(null)}>{L('Все занятия', 'Барлық сабақтар', 'All lessons')}</button>
              </div>}
              {target && !rows.length && <p role="status" className="py-3 text-sm text-warning">{L('Этой пары нет в вашем актуальном расписании.', 'Бұл сабақ ағымдағы кестеңізде жоқ.', 'This lesson is not in your current timetable.')}</p>}
              {!target && !rows.length && (
                <p className="py-6 text-[15px] text-muted">{L('В эти недели у вас нет занятий', 'Бұл апталарда сабағыңыз жоқ', 'You have no lessons in these weeks')}</p>
              )}
              {empty > 0 && (
                <p className="text-[14px] text-muted">
                  {L(`Прошедших занятий без темы: ${empty}`, `Тақырыбы жазылмаған өткен сабақтар: ${empty}`, `Past lessons without a topic: ${empty}`)}
                </p>
              )}
              <div className="space-y-9">
                {weeks.map((monday) => (
                  <Section key={monday} title={`${day(monday)} – ${day(plusDays(monday, 4))}`}>
                    <ul className="divide-y divide-line-soft">
                      {rows
                        .filter((l) => mondayOf(l.date) === monday)
                        .map((l) => {
                          const when = `${formatDate(l.date, locale, { weekday: 'short', day: 'numeric', month: 'short' })}, ${l.pair} ${t.common.pair}`
                          return (
                            <li key={l.id} className="grid gap-2 py-2.5 sm:grid-cols-[170px_minmax(0,1fr)] sm:items-center">
                              <span className={cn('tabular text-[14px]', l.date === today ? 'font-semibold text-primary' : 'text-muted')}>{when}</span>
                              <Input
                                aria-label={L(`Тема: ${when}`, `Тақырып: ${when}`, `Topic: ${when}`)}
                                placeholder={L('Тема занятия', 'Сабақ тақырыбы', 'Lesson topic')}
                                maxLength={160}
                                value={edits[l.id]?.topic ?? l.topic ?? ''}
                                onChange={(e) => type(l, e.target.value)}
                              />
                            </li>
                          )
                        })}
                    </ul>
                  </Section>
                ))}
              </div>
            </>
          )
        }}
      </Loaded>
    </div>
  )
}
