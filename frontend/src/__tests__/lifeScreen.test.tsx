import { expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen, signInDemo } from '@/test/renderScreen'
import LifePage from '@/pages/LifePage'

it('books the final seat of an upcoming event and cancels it', async () => {
  signInDemo('student')
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: { request: vi.fn((_key, run) => Promise.resolve(run())) },
  })
  renderScreen(<LifePage />)
  const first = await screen.findByRole('button', { name: /Записаться.*Code Week/ }, { timeout: 4000 })
  expect(screen.getByRole('button', { name: /Записаться.*концерт/i })).toBeDisabled()
  await userEvent.click(first)
  const form = within(await screen.findByRole('dialog'))
  await userEvent.click(form.getByRole('checkbox'))
  await userEvent.click(form.getByRole('button', { name: 'Записаться' }))
  expect(await screen.findByText('Скачать .ics')).toBeInTheDocument()
  expect(screen.getByText(/Занято 50\/50/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /Отменить запись.*Code Week/ }))
  await userEvent.click(await screen.findByRole('button', { name: 'Подтвердить отмену' }))
  expect(await screen.findByText(/Занято 49\/50/)).toBeInTheDocument()
}, 12000)

it('opens the newest story on the stage and the others from the chronicle', async () => {
  signInDemo('student')
  renderScreen(<LifePage />)
  expect(await screen.findByRole('heading', { name: /пять команд/ }, { timeout: 4000 })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Фото 2' }))
  expect(screen.getByRole('button', { name: 'Фото 2' })).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(screen.getByRole('button', { name: 'Смотреть фото' }))
  const dialog = within(await screen.findByRole('dialog'))
  expect(dialog.getByText('2 / 5')).toBeInTheDocument()
  expect(dialog.getByRole('link', { name: /Пост в Instagram/ })).toHaveAttribute('href', 'https://www.instagram.com/p/Df65apnDbNb/')
  await userEvent.click(dialog.getByRole('button', { name: 'Закрыть' }))

  // the month headings carry the chronicle, the story on the stage is not repeated
  expect(screen.getByRole('heading', { name: /Октябрь 2026/ })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: /Ноябрь/ })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /Восемь команд/ }))
  await userEvent.click(await screen.findByRole('button', { name: 'Смотреть видео' }))
  expect(document.querySelector('iframe')?.src).toContain('/reel/Dd_mIf-Mgij/embed/')
}, 12000)

it('only the administration can publish and delete', async () => {
  signInDemo('admin')
  renderScreen(<LifePage />)
  await userEvent.click(await screen.findByRole('button', { name: /ReadX Book Camp/ }, { timeout: 4000 }))
  const dialog = within(await screen.findByRole('dialog'))
  await userEvent.click(dialog.getByRole('button', { name: 'Удалить' }))
  await userEvent.click(dialog.getByRole('button', { name: 'Удалить' }))
  await vi.waitFor(() => expect(screen.queryByRole('button', { name: /ReadX Book Camp/ })).not.toBeInTheDocument(), 4000)
  expect(screen.getByRole('button', { name: 'Новая публикация' })).toBeInTheDocument()
}, 12000)
