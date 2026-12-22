import type { Gender, Group, Role, Student } from '@/types'
import { groups, studentsByGroup } from '@/mocks/data'
import { sessionUser } from '@/mocks/mockSession'
import { withDemoLanguage } from '@/mocks/demoI18n'
import { api, ApiError } from './api/client'
import { USE_MOCKS } from './config'

type Actor = { role: Role; id?: string; gender?: Gender }
export function assignedTo(group: Group | undefined, user?: Actor | null) {
  if (!group || user?.role !== 'tutor' || !user.id) return false
  if (!group.tutors) return group.tutorId === user.id
  return user.gender ? group.tutors[user.gender].id === user.id :
    Object.values(group.tutors).some(person => person.id === user.id)
}

function tutor() {
  const user = sessionUser()
  if (user?.role !== 'tutor' || !user.gender) throw new ApiError(403, 'FORBIDDEN', 'Tutor access required')
  return user
}

interface TutorService {
  getTutorGroups(): Promise<Group[]>
  bookingGroups(): Promise<Group[]>
  roster(groupId: string): Promise<Pick<Student, 'id' | 'fullName'>[]>
}

const demo: TutorService = {
  async getTutorGroups() {
    const user = tutor()
    return groups.filter(g => assignedTo(g, user))
  },
  async bookingGroups() {
    const user = tutor()
    return groups.some(g => assignedTo(g, user)) ? groups : []
  },
  async roster(groupId) {
    const user = tutor()
    if (!assignedTo(groups.find(g => g.id === groupId), user)) throw new ApiError(403, 'FORBIDDEN', 'Outside assignment')
    return (studentsByGroup[groupId] ?? []).filter(s => s.gender === user.gender)
      .map(({ id, fullName }) => ({ id, fullName }))
  },
}

export const tutorService: TutorService = USE_MOCKS ? withDemoLanguage(demo) : {
  getTutorGroups: () => api.get('/tutor/groups'),
  bookingGroups: () => api.get('/tutor/booking-groups'),
  roster: groupId => api.get('/tutor/groups/' + groupId + '/residents'),
}
