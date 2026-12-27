import { studentGrades, studentAttendance } from '@/features/staff/academicEdits'
import { DEMO_STUDENT } from '@/core/seed'
import { sessionUser } from '@/mocks/mockSession'
import { studentSubjects } from '@/mocks/data'
/**
 * Schedule, grades, attendance — student & teacher academic data.
 */
import { withDemoLanguage } from '@/mocks/demoI18n'
import type {
  AttendanceRecord,
  AttendanceSummary,
  GradeTrendPoint,
  Lesson,
  Semester,
  SubjectGrades,
} from '@/types'
import { api } from './api/client'
import { USE_MOCKS } from './config'
import { call } from './core.service'
import { buildGroupLessons, groups } from '@/mocks/data'
import { SCHEDULE_GROUPS } from '@/features/schedule/catalog'
import { buildAttendance, buildStudentGrades } from './mock/grades.mock'
import { fromISODate, round1, sleep } from '@/utils'

export interface ScheduleQuery {
  from: string // YYYY-MM-DD
  to: string // YYYY-MM-DD inclusive
  groupName?: string
  allGroups?: boolean
  regular?: boolean
}

export interface AcademicService {
  getSchedule(q: ScheduleQuery): Promise<Lesson[]>
  getSemesters(): Promise<Semester[]>
  getGrades(semesterId: string): Promise<SubjectGrades[]>
  getGradeTrend(semesterId: string): Promise<GradeTrendPoint[]>
  getAttendance(q: { from?: string; to?: string }): Promise<AttendanceRecord[]>
  getAttendanceSummary(q: { from?: string; to?: string }): Promise<AttendanceSummary>
}

const httpAcademic: AcademicService = {
  getSchedule: (q) => api.get('/me/schedule', { ...q }),
  getSemesters: () => api.get('/semesters'),
  getGrades: (semesterId) => api.get('/me/grades', { semesterId }),
  getGradeTrend: (semesterId) => api.get('/me/grades/trend', { semesterId }),
  getAttendance: (q) => api.get('/me/attendance', q),
  getAttendanceSummary: (q) => api.get('/me/attendance/summary', q),
}

function summarize(records: AttendanceRecord[]): AttendanceSummary {
  const s = { total: records.length, present: 0, absent: 0, late: 0, excused: 0 }
  records.forEach((r) => s[r.status]++)
  const rate = s.total ? round1(((s.present + s.late) / s.total) * 100) : 100
  return { ...s, rate }
}

function filterRange(records: AttendanceRecord[], from?: string, to?: string) {
  return records.filter((r) => (!from || r.date >= from) && (!to || r.date <= to))
}

// The explicit demo account is linked to the same roster record in the seed.
const ownDemo = () => sessionUser()?.id === 'u-st-001'
const demoGrades = (sem:string) => ownDemo() && sem==='sem-1' ? studentGrades(buildStudentGrades(sem),DEMO_STUDENT,'g-p221') : buildStudentGrades(sem)
const demoAttendance = () => ownDemo() ? studentAttendance(buildAttendance(),DEMO_STUDENT,'g-p221',Object.fromEntries(studentSubjects.map(s=>[s.id,s.name]))) : buildAttendance()
const mockAcademic: AcademicService = {
  async getSchedule({ from, to, groupName, allGroups, regular }) {
    await sleep(350)
    const known = (name: string) => groups.some((g) => g.name === name)
    // groups the demo core does not know only have a made-up regular week
    const start = fromISODate(from)
    const days = Math.round((fromISODate(to).getTime() - start.getTime()) / 86400000) + 1
    if (groupName && !known(groupName)) return buildGroupLessons(groupName, start, days)
    const lessons = await call('mySchedule', { from, to, groupName, allGroups, regular })
    return allGroups ? [...lessons, ...SCHEDULE_GROUPS.filter((g) => !known(g)).flatMap((g) => buildGroupLessons(g, start, days))] : lessons
  },
  async getSemesters() {
    await sleep(150)
    return [
      { id: 'sem-1', title: '2026–2027, I семестр', current: true },
      { id: 'sem-0', title: '2025–2026, II семестр', current: false },
    ]
  },
  async getGrades(semesterId) {
    await sleep(450)
    return demoGrades(semesterId)
  },
  async getGradeTrend(semesterId) {
    await sleep(400)
    const grades = demoGrades(semesterId)
    const weeks = 10
    return Array.from({ length: weeks }, (_, i) => {
      const vals = grades.map((g) => g.entries[i]?.value).filter((v): v is number => v !== undefined)
      return { label: `${i + 1} нед.`, average: round1(vals.reduce((a, b) => a + b, 0) / vals.length) }
    })
  },
  async getAttendance({ from, to }) {
    await sleep(400)
    return filterRange(demoAttendance(), from, to)
  },
  async getAttendanceSummary({ from, to }) {
    await sleep(300)
    return summarize(filterRange(demoAttendance(), from, to))
  },
}

export const academicService: AcademicService = USE_MOCKS ? withDemoLanguage(mockAcademic) : httpAcademic
