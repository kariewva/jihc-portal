import { localizeDemo, withDemoLanguage } from '@/mocks/demoI18n'
import type { AdminOverview, AdminUserRow, Group, Role, Subject } from '@/types'
import { api } from './api/client'
import { USE_MOCKS } from './config'
import { demoUsers, femaleTutor, groups, studentsByGroup, studentSubjects, subjects } from '@/mocks/data'
import { addDays, sleep, startOfWeek, toISODate } from '@/utils'

export interface AdminService {
  getOverview(): Promise<AdminOverview>
  getUsers(q: { role?: Role | 'all'; search?: string }): Promise<AdminUserRow[]>
  getActivity(): Promise<{ date: string; students: number; teachers: number }[]>
  getPerformanceByGroup(): Promise<{ group: string; average: number; attendance: number }[]>
  getGroups(): Promise<Group[]>
  getSubjects(): Promise<Subject[]>
}

const httpAdmin: AdminService = {
  getOverview: () => api.get('/admin/overview'),
  getUsers: (q) => api.get('/admin/users', { role: q.role, search: q.search }),
  getActivity: () => api.get('/admin/analytics/activity'),
  getPerformanceByGroup: () => api.get('/admin/analytics/groups'),
  getGroups: () => api.get('/groups'),
  getSubjects: () => api.get('/subjects'),
}

const teachers: AdminUserRow[] = [
  'Жумабеков Ерлан',
  'Касымова Айгуль',
  'Омаров Нурлан',
  'Ли Елена',
  'Нурланова Гульнара',
  'Беков Руслан',
  'Сатыбалдиев Канат',
  'Ахметов Бауыржан',
].map((n, i) => ({
  id: `t-${i}`,
  fullName: n,
  email: `teacher${i + 1}@demo.jihc.kz`,
  role: 'teacher',
  status: i === 7 ? 'invited' : 'active',
  lastSeen: new Date(Date.now() - i * 5400000).toISOString(),
}))

const tutors: AdminUserRow[] = [demoUsers.tutor, femaleTutor].map(u => ({
  id: u.id, fullName: u.lastName + ' ' + u.firstName, role: 'tutor', email: u.email, status: 'active',
  group: groups.filter(g => g.tutors?.[u.gender!].id === u.id).map(g => g.name).join(', '),
}))

const allStudents: AdminUserRow[] = Object.values(studentsByGroup)
  .flat()
  .map((s, i) => ({
    id: s.id,
    fullName: s.fullName,
    email: s.email,
    role: 'student',
    group: groups.find((g) => g.id === s.groupId)?.name,
    status: i % 29 === 5 ? 'blocked' : i % 17 === 3 ? 'invited' : 'active',
    lastSeen: new Date(Date.now() - ((i * 7919) % 200) * 3600000).toISOString(),
  }))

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
      teachers: teachers.length,
      groups: groups.length,
      subjects: allSubjects.length,
      activeToday: Math.round(allStudents.length * 0.72),
      syncsThisWeek: 14,
    }
  },
  async getUsers({ role = 'all', search }) {
    await sleep(350)
    const s = search?.trim().toLowerCase()
    // search what the user reads: names in the current language
    return localizeDemo([...teachers, ...tutors, ...allStudents])
      .filter((u) => role === 'all' || u.role === role)
      .filter((u) => !s || u.fullName.toLowerCase().includes(s) || u.email.includes(s))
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
