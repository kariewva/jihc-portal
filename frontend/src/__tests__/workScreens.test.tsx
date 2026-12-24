import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createElement, type ComponentType } from 'react'
import type { Role } from '@/types'
import { renderScreen, signInDemo } from '@/test/renderScreen'
import { academicService } from '@/services/academic.service'
import { contentService } from '@/services/content.service'
import { call, resetDemoCore } from '@/services/core.service'
import { STORAGE_KEYS } from '@/services/config'
import { DEMO_STUDENT } from '@/core/seed'
import AdmissionPage from '@/pages/work/AdmissionPage'
import ApplicationPage from '@/pages/work/ApplicationPage'
import AuditPage from '@/pages/work/AuditPage'
import CarePage from '@/pages/work/CarePage'
import CatalogsPage from '@/pages/work/CatalogsPage'
import CertificatesPage from '@/pages/work/CertificatesPage'
import CuratorPage from '@/pages/work/CuratorPage'
import DirectorPage from '@/pages/work/DirectorPage'
import DormPage from '@/pages/work/DormPage'
import FamilyPage from '@/pages/work/FamilyPage'
import GovPage from '@/pages/work/GovPage'
import LibraryPage from '@/pages/work/LibraryPage'
import MyPaymentsPage from '@/pages/work/MyPaymentsPage'
import NotificationsPage from '@/pages/work/NotificationsPage'
import PaymentsPage from '@/pages/work/PaymentsPage'
import PeoplePage from '@/pages/work/PeoplePage'
import ReportsPage from '@/pages/work/ReportsPage'
import RequestsPage from '@/pages/work/RequestsPage'
import RoomsPage from '@/pages/work/RoomsPage'
import TicketsPage from '@/pages/work/TicketsPage'
import WeekPage from '@/pages/work/WeekPage'
import WorkloadPage from '@/pages/work/WorkloadPage'

const WAIT = { timeout: 4000 }
const pages: [Role, string, ComponentType][] = [
  ['student', 'requests', RequestsPage], ['student', 'my payments', MyPaymentsPage], ['student', 'certificates', CertificatesPage], ['student', 'library', LibraryPage], ['student', 'rooms', RoomsPage],
  ['parent', 'family', FamilyPage], ['parent', 'payments', MyPaymentsPage], ['parent', 'certificates', CertificatesPage], ['parent', 'notices', NotificationsPage],
  ['teacher', 'curator', CuratorPage], ['teacher', 'gov', GovPage], ['teacher', 'tickets', TicketsPage], ['teacher', 'reports', ReportsPage],
  ['tutor', 'dorm', DormPage], ['applicant', 'application', ApplicationPage], ['admission', 'admission', AdmissionPage],
  ['office', 'certificates', CertificatesPage], ['office', 'catalogs', CatalogsPage], ['facilities', 'tickets', TicketsPage],
  ['accountant', 'payments', PaymentsPage], ['accountant', 'reports', ReportsPage], ['psychologist', 'care', CarePage], ['medic', 'care', CarePage], ['librarian', 'library', LibraryPage],
  ['deputy', 'week', WeekPage], ['deputy', 'workload', WorkloadPage], ['director', 'summary', DirectorPage], ['director', 'payments', PaymentsPage], ['director', 'audit', AuditPage],
  ['admin', 'people', PeoplePage], ['admin', 'audit', AuditPage],
]

describe('screens of the college services', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-23T05:35:00Z'))
    localStorage.clear()
    sessionStorage.clear()
    resetDemoCore()
  })
  afterEach(() => vi.useRealTimers())

  it.each(pages)('%s opens %s without an error, in English too', async (role, _name, Page) => {
    signInDemo(role)
    const view = renderScreen(createElement(Page), { locale: 'en' })
    await waitFor(() => expect(view.container.querySelector('.animate-pulse, .skeleton')).toBeNull(), WAIT)
    await waitFor(() => expect(view.container.textContent!.length).toBeGreaterThan(20), WAIT)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    // nothing Russian is left on an English screen; contract numbers and names of languages stay
    expect(view.container.textContent!.replace(/Д-\d|Русский|Қазақша/g, '').match(/[\u0400-\u04FF][\u0400-\u04FF ,.:-]*/g) ?? []).toEqual([])
  })

  it('a leave goes from the student to the parent and on to the tutor', async () => {
    localStorage.setItem(STORAGE_KEYS.locale, 'ru')
    signInDemo('student')
    await call('askLeave', { from: '2026-12-29', to: '2026-12-30', reason: 'Праздник дома' })
    signInDemo('parent')
    renderScreen(<FamilyPage />)
    const row = (await screen.findByText(/Праздник дома/, {}, WAIT)).closest('li')!
    await userEvent.click(within(row).getByRole('button', { name: /Отпускаю|Разрешаю|Согласен/ }))
    await waitFor(async () => expect((await call('leaves', { studentId: DEMO_STUDENT })).find((l) => l.reason === 'Праздник дома')?.consent).toBe('yes'), WAIT)
  })

  it('a change made by the deputy reaches the timetable and the notices of the group', async () => {
    localStorage.setItem(STORAGE_KEYS.locale, 'en')
    signInDemo('deputy')
    const { lessons } = await call('week', { monday: '2026-12-21' })
    const l = lessons.find((x) => x.date === '2026-12-24' && x.groupName === '3F-1' && x.pair === 1)!
    const busy = lessons.filter((x) => x.date === l.date && x.pair === 1).map((x) => x.room)
    // the room comes from the list in English and is stored as the college wrote it
    const room = (await call('rooms')).find((r) => !busy.includes(r.name) && /^Lab/.test(r.name))!
    await call('changeLesson', { date: l.date, groupName: '3F-1', pair: 1, kind: 'room', room: room.name })
    signInDemo('student')
    const day = await academicService.getSchedule({ from: l.date, to: l.date })
    expect(day.find((x) => x.pair === 1)).toMatchObject({ room: room.name, substitution: { note: 'Moved to another room' } })
    expect((await contentService.getNotifications()).map((n) => n.title)).toContain('Timetable change')
  })
})
