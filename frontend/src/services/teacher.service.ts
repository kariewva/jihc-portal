import { withDemoLanguage } from '@/mocks/demoI18n'
import type { AttendanceMarkRequest, Group, JournalData, LessonMarks, Student, Subject } from '@/types'
import { api } from './api/client'
import { USE_MOCKS } from './config'
import { groups, studentsByGroup, subjects } from '@/mocks/data'
import { addDays, round1, sleep, toISODate } from '@/utils'
import { academicService } from './academic.service'
import { clockNow } from '@/utils/clock'

type Lesson = { groupId: string; subjectId: string; date: string }
export interface TeacherService {
  getMyGroups(): Promise<Group[]>
  getMySubjects(): Promise<Subject[]>
  getGroupStudents(groupId: string): Promise<Student[]>
  getJournal(groupId: string, subjectId: string): Promise<JournalData>
  saveAttendance(req: AttendanceMarkRequest): Promise<void>
  /** the demo keeps grades, works and marks in the tab, so these three only reach the backend */
  getLessonMarks(groupId: string, subjectId: string): Promise<LessonMarks[]>
  saveGrade(req: Lesson & { studentId: string; score: number; reason: string }): Promise<void>
  saveWork(req: Lesson & { kind: string; weight: number }): Promise<void>
}

const httpTeacher: TeacherService = {
  getMyGroups: () => api.get('/teacher/groups'),
  getMySubjects: () => api.get('/teacher/subjects'),
  getGroupStudents: (groupId) => api.get(`/groups/${groupId}/students`),
  getJournal: (groupId, subjectId) => api.get('/teacher/journal', { groupId, subjectId }),
  saveAttendance: (req) => api.post('/teacher/attendance', req),
  getLessonMarks: (groupId, subjectId) => api.get('/teacher/attendance', { groupId, subjectId }),
  saveGrade: (req) => api.post('/teacher/grades', req),
  saveWork: (req) => api.post('/teacher/works', req),
}

const mockTeacher: TeacherService = {
  async getMyGroups() {
    await sleep(300)
    return groups
  },

  async getMySubjects() {
    await sleep(250)
    return subjects
  },
  async getGroupStudents(groupId) {
    await sleep(350)
    return studentsByGroup[groupId] ?? []
  },
  async getJournal(groupId, subjectId) {
    await sleep(450)
    const dates: string[] = []
    let d = new Date()
    while (dates.length < 12) {
      d = addDays(d, -1)
      const wd = d.getDay()
      if (wd === 1 || wd === 3 || wd === 5) dates.unshift(toISODate(d))
    }
    // A quick action from today’s timetable must have a blank column for the actual lesson.
    const today = toISODate(clockNow())
    const day = await academicService.getSchedule({ from: today, to: today }).catch(() => [])
    const insertToday = !dates.includes(today) && day.some(l => !l.cancelled && l.groupId === groupId && l.subjectId === subjectId)
    if (insertToday) dates.push(today)
    const seed = (groupId + subjectId).length
    const rows = (studentsByGroup[groupId] ?? []).map((s, si) => {
      const grades = dates.map((date, di) => {
        if (insertToday && date === today) return null
        const r = (si * 31 + di * 17 + seed * 7) % 100
        if (r < 28) return null // no grade on that lesson
        return Math.min(100, Math.max(45, (s.average ?? 75) + ((r % 21) - 10)))
      })
      const vals = grades.filter((g): g is number => g !== null)
      return {
        studentId: s.id,
        fullName: s.fullName,
        grades,
        average: vals.length ? round1(vals.reduce((a, b) => a + b, 0) / vals.length) : 0,
      }
    })
    return { groupId, subjectId, dates, rows }
  },
  async saveAttendance() {
    await sleep(600)
  },
  async getLessonMarks() {
    return []
  },
  async saveGrade() {},
  async saveWork() {},
}

export const teacherService: TeacherService = USE_MOCKS ? withDemoLanguage(mockTeacher) : httpTeacher
