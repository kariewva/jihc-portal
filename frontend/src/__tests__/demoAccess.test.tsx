import { expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DemoAccess } from '@/features/auth/DemoAccess'
import { I18nProvider } from '@/locales'
import { ApiError, request } from '@/services/api/client'

it('says why a demo role did not open and lets one try again', async () => {
  const onPick = vi.fn().mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'Сервер не отвечает')).mockResolvedValue(undefined)
  render(<I18nProvider><DemoAccess onPick={onPick} /></I18nProvider>)
  const student = screen.getByRole('button', { name: /^Студент/ })
  await userEvent.click(student)
  expect(await screen.findByRole('alert')).toHaveTextContent('Сервер не отвечает')
  await userEvent.click(student)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(onPick).toHaveBeenCalledTimes(2)
})

it('names an unreachable server in the language of the page', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  await expect(request('/events')).rejects.toMatchObject({ code: 'NETWORK_ERROR', message: expect.stringContaining('Сервер не отвечает') })
  vi.unstubAllGlobals()
})
