import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen, signInDemo } from '@/test/renderScreen'
import { resetMockBookings, spacesService } from '@/services/spaces.service'
import { resetMockPlan } from '@/services/activities.service'
import LoginPage from '@/pages/LoginPage'
import ActivitiesPage from '@/pages/ActivitiesPage'
import TutorPage from '@/pages/TutorPage'
import AnnouncementsPage from '@/pages/AnnouncementsPage'
import HomeworkPage from '@/pages/student/HomeworkPage'
import RegistrationPage from '@/pages/student/RegistrationPage'
import EventsPage from '@/pages/work/EventsPage'
import ClassJournalPage from '@/pages/student/ClassJournalPage'
import TeacherTopicsPage from '@/pages/teacher/TeacherTopicsPage'
import TeacherHomeworkPage from '@/pages/teacher/TeacherHomeworkPage'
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

  it('a teacher writes a topic and the student finds it in the journal', async () => {
    signInDemo('teacher')
    const page = renderScreen(<TeacherTopicsPage />)
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Группа и предмет' }, WAIT), '3F-1, Веб-программирование')
    const [field] = await screen.findAllByRole('textbox', { name: /^Тема: пн, 21 дек/ }, WAIT)
    await userEvent.clear(field)
    await userEvent.type(field, 'Формы и проверка ввода')
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить' }))
    expect(await screen.findByText('Темы сохранены', {}, WAIT)).toBeInTheDocument()
    expect(screen.queryByText(/Не сохранено/)).not.toBeInTheDocument()
    page.unmount()
    signInDemo('student')
    renderScreen(<ClassJournalPage />, { path: '/app/journal', at: '/app/journal?date=2026-12-21' })
    expect(await screen.findByText('Формы и проверка ввода', {}, WAIT)).toBeInTheDocument()
  })

  it('a tutor announces an event and a student sees it', async () => {
    signInDemo('tutor')
    const page = renderScreen(<EventsPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Открыть: Турнир по волейболу' }, WAIT))
    expect(await screen.findByText('Кто записался')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Закрыть' }))
    expect(screen.queryByRole('button', { name: 'Открыть: Новогодний концерт' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Новое мероприятие' }))
    await userEvent.type(screen.getByLabelText('Название'), 'Вечер настольных игр')
    fireEvent.change(screen.getByLabelText('Дата'), { target: { value: '2026-12-22' } })
    await userEvent.type(screen.getByLabelText('Место'), 'Коворкинг')
    await userEvent.click(screen.getByRole('button', { name: 'Опубликовать' }))
    expect(await screen.findByRole('button', { name: 'Открыть: Вечер настольных игр' }, WAIT)).toBeInTheDocument()
    page.unmount()
    signInDemo('student')
    renderScreen(<RegistrationPage />)
    expect(await screen.findByRole('button', { name: 'Записаться · Вечер настольных игр' }, WAIT)).toBeInTheDocument()
  })

  it('a student takes a seat at an event and gives it back', async () => {
    signInDemo('student')
    renderScreen(<RegistrationPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Записаться · Хакатон JIHC Code Week' }, WAIT))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('checkbox'))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Записаться' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Отменить запись · Хакатон JIHC Code Week' }, WAIT))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Подтвердить отмену' }))
    expect(await screen.findByRole('button', { name: 'Записаться · Хакатон JIHC Code Week' }, WAIT)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Мест не осталось · Новогодний концерт' })).toBeDisabled()
  })

  it('a student hands in homework and the teacher sees it', async () => {
    signInDemo('student')
    const home = renderScreen(<HomeworkPage />)
    await userEvent.click(await screen.findByRole('button', { name: /Нормализация/ }, WAIT))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Закрыть' }))
    await userEvent.click(screen.getByRole('button', { name: /Адаптивная вёрстка/ }))
    await userEvent.type(screen.getByLabelText('Ваш ответ'), 'Готово')
    await userEvent.click(screen.getByRole('button', { name: 'Сдать работу' }))
    expect(await screen.findByText('Работа сдана', {}, WAIT)).toBeInTheDocument()
    home.unmount()
    signInDemo('teacher')
    renderScreen(<TeacherHomeworkPage />)
    await userEvent.click(await screen.findByRole('button', { name: /Адаптивная вёрстка.*сдали 3 из 24/ }, WAIT))
    expect(await screen.findByText('Готово', {}, WAIT)).toBeInTheDocument()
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
