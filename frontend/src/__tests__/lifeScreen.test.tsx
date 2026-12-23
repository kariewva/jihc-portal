import { expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen, signInDemo } from '@/test/renderScreen'
import LifePage from '@/pages/LifePage'

it('shows events beside the feed, books the final seat and cancels', async () => {
  signInDemo('student')
  Object.defineProperty(navigator, 'locks', { configurable: true, value: {
    request: vi.fn((_key, run) => Promise.resolve(run())),
  } })
  renderScreen(<LifePage />)
  const first = await screen.findByRole('button', { name: /Записаться.*Code Week/ }, { timeout: 4000 })
  expect(screen.getByRole('button', { name: /Мест не осталось.*концерт/i })).toBeDisabled()
  await userEvent.click(first)
  const form = within(await screen.findByRole('dialog'))
  await userEvent.click(form.getByRole('checkbox'))
  await userEvent.click(form.getByRole('button', { name: 'Записаться' }))
  expect(await screen.findByText('Скачать .ics')).toBeInTheDocument()
  expect(screen.getByText(/Занято 50\/50/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /Отменить запись.*Code Week/ }))
  await userEvent.click(await screen.findByRole('button', {name:'Подтвердить отмену'}))
  expect(await screen.findByText(/Занято 49\/50/)).toBeInTheDocument()
  expect(await screen.findAllByRole('button', { name: 'Следующее фото' })).toHaveLength(2)
  await userEvent.click(screen.getAllByRole('button', { name: 'Сохранить' })[0])
  await userEvent.click(screen.getByRole('button', { name: 'Сохранённые' }))
  expect(screen.getAllByRole('button', { name: 'Убрать из сохранённых' })).toHaveLength(1)
  await userEvent.click(screen.getByRole('button', { name: 'Лента' }))
  await userEvent.click(screen.getAllByRole('button', { name: 'Смотреть видео' })[0])
  expect(document.querySelector('iframe')?.src).toContain('/reel/Dd_mIf-Mgij/embed/')
}, 12000)
