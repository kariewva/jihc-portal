import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen, signInDemo } from '@/test/renderScreen'
import { lifeService, resetMockLife } from '@/services/life.service'
import * as photo from '@/services/photo'
import { api } from '@/services/api/client'
import { LifePhoto } from '@/features/life/LifePhoto'
import LifePage from '@/pages/LifePage'

const jpeg = (n: number) => `data:image/jpeg;base64,AAA${n}`
const picture = (name: string) => new File(['x'], name, { type: 'image/jpeg' })

beforeEach(() => signInDemo('admin'))
afterEach(() => {
  vi.restoreAllMocks()
  photo.forgetUploads()
  localStorage.clear()
  sessionStorage.clear()
  resetMockLife()
})

it('publishes a post with several photos, the first one is the cover', async () => {
  let n = 0
  vi.spyOn(photo, 'shrinkPhoto').mockImplementation(async (f) => {
    if (f.name === 'broken.jpg') throw new Error('no picture')
    return jpeg(++n)
  })
  renderScreen(<LifePage />)
  await userEvent.click(await screen.findByRole('button', { name: /Новая публикация/ }, { timeout: 4000 }))
  await userEvent.upload(screen.getByLabelText('Фото'), [picture('a.jpg'), picture('b.jpg'), picture('c.jpg'), picture('broken.jpg')])
  expect(await screen.findByText('Не удалось открыть фото: broken.jpg')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Убрать фото 2' }))
  await userEvent.type(screen.getByLabelText('Заголовок'), 'Турнир по шахматам')
  await userEvent.type(screen.getByLabelText('Текст'), 'Финал прошёл в коворкинге второго этажа.')
  await userEvent.click(screen.getByRole('button', { name: 'Опубликовать' }))
  await waitFor(async () => expect((await lifeService.getPosts())[0]).toMatchObject({ title: 'Турнир по шахматам', cover: jpeg(1), gallery: [jpeg(3)] }), { timeout: 6000 })
}, 20000)

it('does not send again the photos that were already sent', async () => {
  const post = vi.spyOn(api, 'post').mockResolvedValueOnce({ id: 'f1' }).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ id: 'f2' })
  await expect(photo.uploadPhotos([jpeg(1), jpeg(2)])).rejects.toThrow('offline')
  expect(await photo.uploadPhotos([jpeg(1), jpeg(2)])).toEqual(['f1', 'f2'])
  expect(post).toHaveBeenCalledTimes(3)
  expect(post).toHaveBeenLastCalledWith('/files', { name: 'photo-2.jpg', mime: 'image/jpeg', data: 'AAA2' })
})

it('opens a stored photo with the session of the reader', async () => {
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:photo' }))
  const get = vi.spyOn(api, 'get').mockResolvedValue({ mime: 'image/jpeg', data: 'AAAA' })
  render(<LifePhoto src="file:f9" alt="матч" />)
  await waitFor(() => expect(screen.getByAltText('матч')).toHaveAttribute('src', 'blob:photo'))
  expect(get).toHaveBeenCalledWith('/files/f9')
  vi.unstubAllGlobals()
})
