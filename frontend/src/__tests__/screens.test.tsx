import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen, signInDemo } from '@/test/renderScreen'
import { resetMockBookings, spacesService } from '@/services/spaces.service'
import { resetMockPlan } from '@/services/activities.service'
import LoginPage from '@/pages/LoginPage'
import ActivitiesPage from '@/pages/ActivitiesPage'
import TutorPage from '@/pages/TutorPage'
import AnnouncementsPage from '@/pages/AnnouncementsPage'
import StudentDashboard from '@/pages/student/StudentDashboard'
import { InvitationsCard } from '@/features/spaces/InvitationsCard'

// screens run on real timers (the mocks answer in ~0.3 s); only the date is fixed: Saturday 19 Dec 2026, noon
const WAIT = { timeout: 4000 }

describe('screens', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 19, 12, 0))
    localStorage.clear()
    sessionStorage.clear()
    resetMockBookings()
    resetMockPlan()
  })
  afterEach(() => vi.useRealTimers())

  it('the login page signs in with a demo role and leaves for the app', async () => {
    renderScreen(<LoginPage />, { path: '/login' })
    await userEvent.click(screen.getByRole('button', { name: /Студент/ }))
    expect(await screen.findByText('route: other', {}, WAIT)).toBeInTheDocument()
    expect(JSON.parse(sessionStorage.getItem('jihc.session')!).user.role).toBe('student')
  })

  it('the student home says what is on now and lays out the whole day', async () => {
    vi.setSystemTime(new Date(2026, 11, 18, 12, 16))
    signInDemo('student')
    renderScreen(<StudentDashboard />)
    expect(await screen.findByRole('heading', { name: 'Казахский язык до 13:35, потом обед' }, WAIT)).toBeInTheDocument()
    const now = screen.getByText('Идёт сейчас').closest('li')!
    expect(now).toHaveAttribute('aria-current', 'time')
    expect(within(now.closest('ol')!).getByText('Этюд')).toBeInTheDocument()
  })

  it('selects the separate female tutor demo and opens her assigned roster', async () => {
    renderScreen(<LoginPage />, { path: '/login' })
    await userEvent.click(screen.getByRole('button', { name: 'Девушки' }))
    await userEvent.click(screen.getByRole('button', { name: /Тьютор · Девушки/ }))
    expect(await screen.findByText('route: other', {}, WAIT)).toBeInTheDocument()
    const { user } = JSON.parse(sessionStorage.getItem('jihc.session')!)
    expect(user).toMatchObject({ role: 'tutor', gender: 'female', id: 'u-tu-ahm' })
  })

  it('a tutor accepts an invitation to a joint event', async () => {
    signInDemo('tutor')
    renderScreen(<InvitationsCard />)
    const row = (await screen.findByText('2D-1 приглашает 1F-2', {}, WAIT)).closest('li')!
    expect(within(row).getByText(/Знакомство первокурсников/)).toBeInTheDocument()
    await userEvent.click(within(row).getByRole('button', { name: /Принять/ }))
    await waitFor(() => expect(screen.queryByText('2D-1 приглашает 1F-2')).not.toBeInTheDocument(), WAIT)
    expect(await spacesService.getInvitations()).toHaveLength(0)
  })

  it('the tutor desk shows only assigned groups', async () => {
    signInDemo('tutor')
    renderScreen(<TutorPage />)
    expect((await screen.findAllByText('1F-2', {}, WAIT)).length).toBeGreaterThan(0)
    expect(screen.getAllByText('3F-2').length).toBeGreaterThan(0)
    // the teacher is the curator of 3F-1, not its tutor
    expect(screen.queryByText('3F-1')).not.toBeInTheDocument()
  })

  it('a student sees the plan of their own group, even with another group in the link', async () => {
    signInDemo('student')
    renderScreen(<ActivitiesPage />, { path: '/app/activities', at: '/app/activities?group=g-vt241' })
    expect(await screen.findByText(/^3F-1,/, {}, WAIT)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Запланировать/ })).not.toBeInTheDocument()
  })

  it('news come in the chosen language', async () => {
    signInDemo('student')
    renderScreen(<AnnouncementsPage />, { locale: 'en' })
    expect((await screen.findAllByText('Change to the midterm exam schedule', {}, WAIT)).length).toBeGreaterThan(0)
    expect(screen.queryByText('Изменение графика промежуточной аттестации')).not.toBeInTheDocument()
  })
})
