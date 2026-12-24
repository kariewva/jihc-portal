import { SchoolDate } from '@/components/ui/SchoolDate'
import { schoolDay, isSchoolDay } from '@/utils/schoolDays'
import { AttendanceStats } from './AttendanceStats'
import { StudentName } from './StudentCard'
import { useMemo, useState } from 'react'
import { useAuth } from '@/features/auth/AuthProvider'
import { USE_MOCKS } from '@/services/config'
import { attendanceMessages, lessonKey, readMarks, type Marks } from './attendanceSession'
import { CheckCheck, Save } from 'lucide-react'
import type { AttendanceStatus } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { ApiError } from '@/core/errors'
import { academicService } from '@/services/academic.service'
import { teacherService } from '@/services/teacher.service'
import { bellsFor, pairTime, type Course } from '@/utils/bells'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Field, Select } from '@/components/ui/Input'
import { SkeletonRows } from '@/components/ui/Feedback'
import { Avatar } from '@/components/shared/Avatar'
import { useToast } from '@/components/ui/Toast'
import { useI18n } from '@/locales'
import { attendanceLabel } from '@/locales/enums'
import { cn, fmt, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'

const statuses: AttendanceStatus[] = ['present', 'absent', 'late', 'excused']
const active: Record<AttendanceStatus, string> = {
  present: 'bg-success text-white',
  absent: 'bg-error text-white',
  late: 'bg-warning text-white',
  excused: 'bg-primary text-white',
}

export default function TeacherAttendancePage() {
  const { t, locale } = useI18n()
  const toast = useToast()
  const groups = useAsync(() => teacherService.getMyGroups(), [])
  const subjects = useAsync(() => teacherService.getMySubjects(), [])
  const [picked, setGroupId] = useState(USE_MOCKS ? 'g-p221' : '')
  const groupId = picked || (groups.data?.[0]?.id ?? '')
  const [subjectId, setSubjectId] = useState('s-web')
  const [date, setDate] = useState(toISODate(schoolDay(clockNow())))
  const [wanted, setPair] = useState(2)
  const [version, setVersion] = useState(0)
  const students = useAsync(async () => (groupId ? teacherService.getGroupStudents(groupId) : []), [groupId])
  const { user } = useAuth()
  const msg = attendanceMessages[locale]
  const [lessons, setLessons] = useState<Record<string, { values: Marks; dirty: boolean }>>({})
  const available = subjects.data?.filter((s) => s.groupIds.includes(groupId)) ?? []
  const subject = available.some((s) => s.id === subjectId) ? subjectId : (available[0]?.id ?? subjectId)
  // the portal marks only lessons that stand in the timetable; the demo lets any pair be tried
  const day = useAsync(async () => (USE_MOCKS || !groupId ? [] : academicService.getSchedule({ from: date, to: date })), [date, groupId])
  const mine = day.data?.filter((l) => l.groupId === groupId && l.subjectId === subject && !l.cancelled).map((l) => l.pair) ?? []
  const pair = USE_MOCKS || mine.includes(wanted) ? wanted : (mine[0] ?? wanted)
  const marked = useAsync(async () => (USE_MOCKS || !available.length ? [] : teacherService.getLessonMarks(groupId, subject)), [groupId, subject, available.length, version])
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
  const disabled = saving || (!USE_MOCKS && !mine.length) || !isSchoolDay(date) || !available.length || students.loading || !!students.error || !students.data?.length

  const save = async () => {
    if (disabled) return
    setSaving(true)
    try {
      await teacherService.saveAttendance({
        groupId, subjectId: subject, date, pair,
        marks: Object.entries(marks).map(([studentId, status]) => ({ studentId, status })),
      })
      if (USE_MOCKS) sessionStorage.setItem(key, JSON.stringify(marks))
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
      <Card className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t.common.group} htmlFor="ta-group">
          <Select id="ta-group" value={groupId} onChange={(e) => {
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
          <Select id="ta-subj" value={subject} onChange={(e) => setSubjectId(e.target.value)}>
            {available.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t.ui.date} htmlFor="ta-date">
          <SchoolDate id="ta-date" value={date} onChange={setDate} />
        </Field>
        <Field label={t.markAttendance.pairLabel} htmlFor="ta-pair">
          <Select id="ta-pair" value={pair} onChange={(e) => setPair(Number(e.target.value))}>
            {bellsFor((groups.data?.find((g) => g.id === groupId)?.course ?? 2) as Course).filter((b) => USE_MOCKS || !mine.length || mine.includes(b.pair)).map((b) => (
              <option key={b.pair} value={b.pair}>
                {fmt(t.markAttendance.pairOption, { n: b.pair, time: pairTime(b) })}
              </option>
            ))}
          </Select>
        </Field>
      </Card>

      {!students.loading && <AttendanceStats version={version} teacher={user?.id} group={groupId} subject={subject} students={students.data ?? []} date={date} />}
      <div role="status" className="flex flex-wrap gap-3 text-sm text-muted">
        {USE_MOCKS && <span>{msg.demo}</span>}
        {!USE_MOCKS && !day.loading && !mine.length && <span>{msg.none}</span>}
        {lessons[key]?.dirty && <span className="font-medium text-warning">{msg.dirty}</span>}
      </div>
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line-soft p-4 md:flex-row md:items-center md:justify-between md:px-5">
          <div className="flex flex-wrap gap-2">
            {counts.map(([s, n]) => (
              <span key={s} className="inline-flex items-center gap-1.5 rounded-full bg-bg px-3 py-1 text-[12.5px] font-medium">
                <span className={cn('size-2 rounded-full', active[s].split(' ')[0])} />
                {attendanceLabel[locale][s]}: <span className="tabular">{n}</span>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<CheckCheck className="size-4" />}
              disabled={disabled}
              onClick={() => edit({})}
            >
              {t.markAttendance.allPresent}
            </Button>
            <Button size="sm" disabled={disabled} loading={saving} icon={<Save className="size-4" />} onClick={save}>
              {t.common.save}
            </Button>
          </div>
        </div>
        {students.loading ? (
          <SkeletonRows rows={8} className="p-5" />
        ) : (
          <ul className="divide-y divide-line-soft">
            {students.data?.map((s, i) => (
              <li key={s.id} className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between md:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="tabular w-5 text-[13px] text-faint">{i + 1}</span>
                  <Avatar name={s.fullName} size={32} />
                  <StudentName id={s.id} name={s.fullName} group={groupId} subject={subject} />
                </div>
                <div className="grid grid-cols-4 gap-1 rounded-[12px] bg-line-soft p-1 sm:w-[440px]" role="radiogroup" aria-label={s.fullName}>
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
                          'h-9 rounded-[9px] px-1 text-[12px] font-medium transition-all duration-150',
                          on ? active[st] + ' shadow-xs' : 'text-muted hover:bg-white hover:text-ink',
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
      </Card>
    </div>
  )
}
