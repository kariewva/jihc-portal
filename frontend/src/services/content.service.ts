/**
 * Announcements, events and notifications.
 */
import { localizeDemo, withDemoLanguage } from '@/mocks/demoI18n'
import type { Announcement, AnnouncementCategory, AppNotification, CollegeEvent } from '@/types'
import { api } from './api/client'
import { USE_MOCKS } from './config'
import { announcements, events, notifications, buildLessons } from '@/mocks/data'
import { buildStudentGrades } from './mock/grades.mock'
import { studentNotices } from './mock/studentNotices'
import { sleep } from '@/utils'
import { mockBookingNotices } from './spaces.service'
import { sessionUser as me } from '@/mocks/mockSession'

export interface AnnouncementQuery {
  category?: AnnouncementCategory | 'all'
  search?: string
}

export interface ContentService {
  getAnnouncements(q?: AnnouncementQuery): Promise<Announcement[]>
  getAnnouncement(id: string): Promise<Announcement>
  createAnnouncement(input: Pick<Announcement, 'title' | 'body' | 'category' | 'audience' | 'pinned'>): Promise<Announcement>
  getEvents(): Promise<CollegeEvent[]>
  getNotifications(): Promise<AppNotification[]>
  markNotificationsRead(): Promise<void>
}

const httpContent: ContentService = {
  getAnnouncements: (q) => api.get('/announcements', { category: q?.category, search: q?.search }),
  getAnnouncement: (id) => api.get(`/announcements/${id}`),
  createAnnouncement: (input) => api.post('/announcements', input),
  getEvents: () => api.get('/events'),
  getNotifications: () => api.get('/me/notifications'),
  markNotificationsRead: () => api.post('/me/notifications/read-all'),
}

const store = announcements.filter(a => ['important', 'academic', 'group'].includes(a.category))
function feed() {
  const user = me()
  const items = mockBookingNotices()
  if (user?.role === 'student') {
    items.push(...studentNotices(user.groupName, store, buildStudentGrades('sem-1'), buildLessons('student', new Date(), 7)))
    items.push(...notifications.filter(n => n.kind === 'attendance').map(n => ({ ...n, link: '/app/attendance' })))
  }
  return items
}

function readKey() {
  return 'notices:v1:' + me()?.id
}

function readIds(): Set<string> {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(readKey()) ?? '[]'))
  } catch {
    return new Set()
  }
}

export function markDemoRead(ids: string[]) {
  const read = readIds()
  ids.forEach(id => read.add(id))
  sessionStorage.setItem(readKey(), JSON.stringify([...read]))
}

const mockContent: ContentService = {
  async getAnnouncements(q) {
    await sleep(380)
    const s = q?.search?.trim().toLowerCase()
    // search what the user reads: the demo text in the current language
    return localizeDemo(store)
      .filter((a) => !q?.category || q.category === 'all' || a.category === q.category)
      .filter((a) => !s || a.title.toLowerCase().includes(s) || a.excerpt.toLowerCase().includes(s))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishedAt.localeCompare(a.publishedAt))
  },
  async getAnnouncement(id) {
    await sleep(200)
    const a = store.find((x) => x.id === id)
    if (!a) throw new Error('Not found')
    return a
  },
  async createAnnouncement(input) {
    await sleep(500)
    const actor = me()
    if (!actor || !['teacher', 'admin'].includes(actor.role) || !['important', 'academic', 'group'].includes(input.category)) {
      throw new Error('Academic announcements require teaching or administration access')
    }
    const a: Announcement = {
      ...input,
      id: `a-${Date.now()}`,
      excerpt: input.body.slice(0, 160),
      author: { name: 'Вы', position: 'Демо' },
      publishedAt: new Date().toISOString(),
    }
    store.unshift(a)
    return a
  },
  async getEvents() {
    await sleep(300)
    return events
  },
  async getNotifications() {
    await sleep(200)
    const read = readIds()
    return feed().map(n => ({ ...n, read: n.read || read.has(n.id) }))
      .sort((a,b) => Number(a.read) - Number(b.read) || b.createdAt.localeCompare(a.createdAt))
  },
  async markNotificationsRead() {
    markDemoRead(feed().map(n => n.id))
  },
}

export const contentService: ContentService = USE_MOCKS ? withDemoLanguage(mockContent) : httpContent
