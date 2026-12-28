import { saveDemoMarks } from '@/features/staff/academicEdits'
import { SchoolDate } from '@/components/ui/SchoolDate'
import { schoolDay, isSchoolDay } from '@/utils/schoolDays'
import { AttendanceStats } from './AttendanceStats'
import { StudentName } from './StudentCard'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { readLessonTarget } from '@/features/overview/teacher'
import { useL } from '@/features/work/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { USE_MOCKS } from '@/services/config'
import { attendanceMessages, lessonKey, readMarks, type Marks } from './attendanceSession'
import type { AttendanceStatus } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { ApiError } from '@/core/errors'
import { academicService } from '@/services/academic.service'
import { teacherService } from '@/services/teacher.service'
import { bellsFor, pairTime, type Course } from '@/utils/bells'
import { Button } from '@/components/ui/Button'
import { Field, Select } from '@/components/ui/Input'
import { SkeletonRows } from '@/components/ui/Feedback'
import { useToast } from '@/components/ui/Toast'
import { useI18n } from '@/locales'
import { attendanceLabel } from '@/locales/enums'
import { cn, fmt, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'

const statuses: AttendanceStatus[] = ['present', 'absent', 'late', 'excused']
const active: Record<AttendanceStatus, string> = {
  present: 'bg-light font-semibold text-deep',
  absent: 'bg-error font-semibold text-white',
  late: 'bg-warning font-semibold text-white',
  excused: 'bg-muted font-semibold text-white',
}

export default function TeacherAttendancePage() {
  const { t, locale } = useI18n()
  const toast = useToast()
  const L = useL()
  const [params] = useSearchParams()
  const [target, setTarget] = useState(() => readLessonTarget(params))
  const groups = useAsync(() => teacherService.getMyGroups(), [])
  const subjects = useAsync(() => teacherService.getMySubjects(), [])
  const [picked, setGroupId] = useState(target?.groupId ?? (USE_MOCKS ? 'g-p221' : ''))
  const groupId = picked || (groups.data?.[0]?.id ?? '')
  const validGroup = !!groups.data?.some(g => g.id === groupId)
  const [subjectId, setSubjectId] = useState(target?.subjectId ?? 's-web')
  const [date, setDate] = useState(target?.date ?? toISODate(schoolDay(clockNow())))
  const [wanted, setPair] = useState(target?.pair ?? 2)
  const [version, setVersion] = useState(0)
  const students = useAsync(async () => (validGroup ? teacherService.getGroupStudents(groupId) : []), [groupId, validGroup])
  const { user } = useAuth()
  const msg = attendanceMessages[locale]
  const [lessons, setLessons] = useState<Record<string, { values: Marks; dirty: boolean }>>({})
  const available = subjects.data?.filter((s) => s.groupIds.includes(groupId)) ?? []
  const subject = target || available.some((s) => s.id === subjectId) ? subjectId : (available[0]?.id ?? subjectId)
  const validSubject = available.some(s => s.id === subject)
  // the portal marks only lessons that stand in the timetable; the demo lets any pair be tried
  const day = useAsync(async () => (USE_MOCKS || !groupId ? [] : academicService.getSchedule({ from: date, to: date })), [date, groupId])
  const mine = day.data?.filter((l) => l.groupId === groupId && l.subjectId === subject && !l.cancelled).map((l) => l.pair) ?? []
  const pair = target || USE_MOCKS || mine.includes(wanted) ? wanted : (mine[0] ?? wanted)
  const marked = useAsync(async () => (USE_MOCKS || !validSubject ? [] : teacherService.getLessonMarks(groupId, subject)), [groupId, subject, validSubject, version])
  const key = lessonKey(user?.id, groupId, subject, date, pair)
  const stored = useMemo(() => (USE_MOCKS ? readMarks(key) : (marked.data?.find((l) => l.date === date && l.pair === pair)?.marks ?? {})), [key, marked.data, date, pair])
  const overrides = lessons[key]?.values ?? stored
  const edit = (values: Marks) => setLessons(prev => ({ ...prev, [key]: { values, dirty: true } }))
  const [saving, setSaving] = useState(false)

  // everyone is present unless the teacher marks otherwise
  const marks: Record<string, AttendanceStatus> = Object.fromEntries(
    (students.data ?? []).map((s) => [s.id, overrides[s.id] ?? ('present' as AttendanceStatus)]),
  )

  const counts = statuses.map((s) => [s, Object.values(marks).filter((m) => m === s).length] as const)
  const disabled = saving || (!USE_MOCKS && (day.loading || !!day.error || marked.loading || !!marked.error || !mine.includes(pair))) || !isSchoolDay(date) || !validGroup || !validSubject || students.loading || !!students.error || !students.data?.length

  const save = async () => {
    if (disabled) return
    setSaving(true)
    try {
      await teacherService.saveAttendance({
        groupId, subjectId: subject, date, pair,
        marks: Object.entries(marks).map(([studentId, status]) => ({ studentId, status })),
      })
      if (USE_MOCKS) {
        saveDemoMarks({groupId,subjectId:subject,date,pair,marks:Object.entries(marks).map(([studentId,status])=>({studentId,status}))})
        sessionStorage.setItem(key, JSON.stringify(marks))
      }
      setLessons(prev => ({ ...prev, [key]: { values: marks, dirty: false } }))
      setVersion((v) => v + 1)
      toast({ kind: 'success', title: t.markAttendance.saved, text: fmt(t.markAttendance.savedText, { n: Object.keys(marks).length }) })
    } catch (e) {
      toast({ kind: 'error', title: e instanceof ApiError ? e.message : msg.error })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t.common.group} htmlFor="ta-group">
          <Select id="ta-group" value={groupId} onChange={(e) => {
              setTarget(null)
              setGroupId(e.target.value)
            }}>
            {groups.data?.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t.ui.subject} htmlFor="ta-subj">
          <Select id="ta-subj" value={subject} onChange={(e) => { setTarget(null); setSubjectId(e.target.value) }}>
            {available.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t.ui.date} htmlFor="ta-date">
          <SchoolDate id="ta-date" value={date} onChange={v => { setTarget(null); setDate(v) }} />
        </Field>
        <Field label={t.markAttendance.pairLabel} htmlFor="ta-pair">
          <Select id="ta-pair" value={pair} onChange={(e) => { setTarget(null); setPair(Number(e.target.value)) }}>
            {bellsFor((groups.data?.find((g) => g.id === groupId)?.course ?? 2) as Course).filter((b) => USE_MOCKS || !mine.length || mine.includes(b.pair) || (target && b.pair === wanted)).map((b) => (
              <option key={b.pair} value={b.pair}>
                {fmt(t.markAttendance.pairOption, { n: b.pair, time: pairTime(b) })}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {target && !groups.loading && !subjects.loading && (!validGroup || !validSubject) && <p role="status" className="text-sm text-warning">{L('Выбранная группа или предмет недоступны. Проверьте расписание.', 'Таңдалған топ немесе пән қолжетімсіз. Кестені тексеріңіз.', 'The selected group or subject is unavailable. Check your timetable.')}</p>}
      {!students.loading && <AttendanceStats version={version} teacher={user?.id} group={groupId} subject={subject} students={students.data ?? []} date={date} />}
      <div role="status" className="flex flex-wrap gap-3 text-[14px] text-muted empty:hidden">
        {USE_MOCKS && <span>{msg.demo}</span>}
        {!USE_MOCKS && !day.loading && !mine.includes(pair) && <span>{msg.none}</span>}
        {lessons[key]?.dirty && <span className="font-medium text-warning">{msg.dirty}</span>}
      </div>
      <section>
        <div className="sticky top-(--header-h) z-10 flex flex-col gap-3 border-b border-ink bg-surface py-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-[15px]">
            {counts.map(([s, n]) => (
              <span key={s} className={cn(!n && 'text-muted', n > 0 && s === 'absent' && 'text-error', n > 0 && s === 'late' && 'text-warning')}>
                {attendanceLabel[locale][s]} <b className="tabular font-semibold">{n}</b>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={() => edit({})}
            >
              {t.markAttendance.allPresent}
            </Button>
            <Button size="sm" disabled={disabled} loading={saving} onClick={save}>
              {t.common.save}
            </Button>
          </div>
        </div>
        {students.loading ? (
          <SkeletonRows rows={8} className="py-5" />
        ) : (
          <ul className="divide-y divide-line-soft">
            {students.data?.map((s, i) => (
              <li key={s.id} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="tabular w-5 text-[14px] text-muted">{i + 1}</span>
                  <StudentName id={s.id} name={s.fullName} group={groupId} subject={subject} />
                </div>
                <div className="grid grid-cols-4 gap-1 sm:w-[460px]" role="radiogroup" aria-label={s.fullName}>
                  {statuses.map((st) => {
                    const on = marks[s.id] === st
                    return (
                      <button
                        key={st}
                        role="radio"
                        aria-checked={on}
                        disabled={disabled}
                        onClick={() => edit({ ...overrides, [s.id]: st })}
                        className={cn(
                          'h-10 rounded-[8px] px-1 text-[14px] transition-colors',
                          on ? active[st] : 'text-muted hover:bg-line-soft hover:text-ink',
                        )}
                        title={attendanceLabel[locale][st]}
                      >
                        <span className="sm:hidden">{t.markAttendance.short[st]}</span>
                        <span className="hidden sm:inline">{attendanceLabel[locale][st]}</span>
                      </button>
                    )
                  })}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
