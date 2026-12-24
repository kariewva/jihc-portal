import { withDemoLanguage } from '@/mocks/demoI18n'
import type { AdminOverview, Group, Subject } from '@/types'
import { api } from './api/client'
import { USE_MOCKS } from './config'
import { groups, studentsByGroup, studentSubjects, subjects } from '@/mocks/data'
import { addDays, sleep, startOfWeek, toISODate } from '@/utils'

export interface AdminService {
  getOverview(): Promise<AdminOverview>
  getActivity(): Promise<{ date: string; students: number; teachers: number }[]>
  getPerformanceByGroup(): Promise<{ group: string; average: number; attendance: number }[]>
  getGroups(): Promise<Group[]>
  getSubjects(): Promise<Subject[]>
}

const httpAdmin: AdminService = {
  getOverview: () => api.get('/admin/overview'),
  getActivity: () => api.get('/admin/analytics/activity'),
  getPerformanceByGroup: () => api.get('/admin/analytics/groups'),
  getGroups: () => api.get('/groups'),
  getSubjects: () => api.get('/subjects'),
}

const allStudents = Object.values(studentsByGroup).flat()

/** every discipline of the demo college, with its teacher */
const allSubjects: Subject[] = [
  ...subjects.map((s) => ({ ...s, teacher: 'Жумабеков Е.С.' })),
  ...studentSubjects
    .filter((s) => !subjects.some((x) => x.id === s.id))
    .map((s, i) => ({
      id: s.id,
      name: s.name,
      teacher: s.teacher,
      hoursPerWeek: [4, 2, 2, 4, 2][i % 5],
      groupIds: i % 2 ? ['g-p221', 'g-p222'] : ['g-p221', 'g-is231', 'g-vt241'],
    })),
]

const mockAdmin: AdminService = {
  async getOverview() {
    await sleep(350)
    return {
      students: allStudents.length,
      teachers: new Set(allSubjects.map((s) => s.teacher)).size,
      groups: groups.length,
      subjects: allSubjects.length,
      activeToday: Math.round(allStudents.length * 0.72),
    }
  },
  async getActivity() {
    await sleep(300)
    const monday = startOfWeek(new Date())
    return [71, 78, 74, 80, 69, 32].map((students, i) => ({
      date: toISODate(addDays(monday, i)),
      students,
      teachers: [8, 8, 7, 8, 8, 3][i],
    }))
  },
  async getPerformanceByGroup() {
    await sleep(300)
    return groups.map((g) => {
      const list = studentsByGroup[g.id]
      const avg = list.reduce((a, s) => a + (s.average ?? 0), 0) / list.length
      const att = list.reduce((a, s) => a + (s.attendanceRate ?? 0), 0) / list.length
      return { group: g.name, average: Math.round(avg), attendance: Math.round(att) }
    })
  },
  async getGroups() {
    await sleep(300)
    return groups
  },
  async getSubjects() {
    await sleep(250)
    return allSubjects
  },
}

export const adminService: AdminService = USE_MOCKS ? withDemoLanguage(mockAdmin) : httpAdmin
