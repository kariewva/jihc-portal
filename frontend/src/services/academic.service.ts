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
import { buildGroupLessons, buildLessons } from '@/mocks/data'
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

/** Role-aware mock: the teacher sees their own teaching schedule */
function currentRole(): 'student' | 'teacher' {
  try {
    const raw = localStorage.getItem('jihc.session') ?? sessionStorage.getItem('jihc.session')
    const role = raw ? JSON.parse(raw).user.role : 'student'
    return role === 'teacher' ? 'teacher' : 'student'
  } catch {
    return 'student'
  }
}

const mockAcademic: AcademicService = {
  async getSchedule({ from, to, groupName, allGroups, regular }) {
    await sleep(350)
    const start = fromISODate(from)
    const days = Math.round((fromISODate(to).getTime() - start.getTime()) / 86400000) + 1
    const groupLessons = (name: string) => name === '3F-1'
      ? buildLessons('student', start, days, regular)
      : buildGroupLessons(name, start, days)
    return allGroups ? SCHEDULE_GROUPS.flatMap(groupLessons)
      : groupName ? groupLessons(groupName)
      : buildLessons(currentRole(), start, days, regular)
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
    return buildStudentGrades(semesterId)
  },
  async getGradeTrend(semesterId) {
    await sleep(400)
    const grades = buildStudentGrades(semesterId)
    const weeks = 10
    return Array.from({ length: weeks }, (_, i) => {
      const vals = grades.map((g) => g.entries[i]?.value).filter((v): v is number => v !== undefined)
      return { label: `${i + 1} нед.`, average: round1(vals.reduce((a, b) => a + b, 0) / vals.length) }
    })
  },
  async getAttendance({ from, to }) {
    await sleep(400)
    return filterRange(buildAttendance(), from, to)
  },
  async getAttendanceSummary({ from, to }) {
    await sleep(300)
    return summarize(filterRange(buildAttendance(), from, to))
  },
}

export const academicService: AcademicService = USE_MOCKS ? withDemoLanguage(mockAcademic) : httpAcademic
