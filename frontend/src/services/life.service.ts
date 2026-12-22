/**
 * JIHC Life: stories about college life, linked with the college's Instagram @jihc.life.
 * The administration publishes; everyone reads.
 */
import { withDemoLanguage } from '@/mocks/demoI18n'
import type { LifeCategory, LifePost, LifePostInput } from '@/types'
import { api, ApiError } from './api/client'
import { USE_MOCKS } from './config'
import { seedLife } from '@/mocks/life'
import { localized as msg, sessionUser as me } from '@/mocks/mockSession'
import { sleep } from '@/utils'

/** The college's Instagram account */
export const INSTAGRAM_HANDLE = '@jihc.life'
export const INSTAGRAM_URL = 'https://www.instagram.com/jihc.life/'

/**
 * Only a link to one post or reel (with its id), or to the @jihc.life profile, is accepted.
 * A post opened from the profile has the address instagram.com/jihc.life/p/<id>/.
 */
export const isInstagramLink = (url: string) =>
  /^https:\/\/(www\.)?instagram\.com\/((jihc\.life\/)?(p|reels?)\/[\w-]+|jihc\.life)\/?(\?.*)?$/.test(url.trim())

export interface LifeService {
  getPosts(category?: LifeCategory | 'all'): Promise<LifePost[]>
  createPost(input: LifePostInput): Promise<LifePost>
  deletePost(id: string): Promise<void>
}

const httpLife: LifeService = {
  getPosts: (category) => api.get('/life/posts', { category: category === 'all' ? undefined : category }),
  createPost: (input) => api.post('/life/posts', input),
  deletePost: (id) => api.delete(`/life/posts/${id}`),
}

let store: LifePost[] | null = null
const posts = () => (store ??= seedLife())

/** for tests */
export function resetMockLife() {
  store = null
}

function adminOnly() {
  if (me()?.role !== 'admin') {
    throw new ApiError(403, 'FORBIDDEN', msg('Публикует администрация', 'Әкімшілік жариялайды', 'Only the administration publishes'))
  }
}

const mockLife: LifeService = {
  async getPosts(category) {
    await sleep(300)
    return posts()
      .filter((p) => !category || category === 'all' || p.category === category)
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
  },
  async createPost(input) {
    await sleep(400)
    adminOnly()
    if (input.title.trim().length < 5 || input.text.trim().length < 20) {
      throw new ApiError(
        422,
        'VALIDATION_ERROR',
        msg('Заполните заголовок и текст', 'Тақырып пен мәтінді толтырыңыз', 'Fill in the title and the text'),
      )
    }
    if (input.instagramUrl && !isInstagramLink(input.instagramUrl)) {
      throw new ApiError(
        422,
        'VALIDATION_ERROR',
        msg('Нужна ссылка на пост в Instagram', 'Instagram-дағы постқа сілтеме керек', 'A link to an Instagram post is needed'),
      )
    }
    const post: LifePost = {
      id: `lp-${Date.now()}`,
      title: input.title.trim(),
      text: input.text.trim(),
      category: input.category,
      cover: input.cover,
      instagramUrl: input.instagramUrl?.trim() || undefined,
      publishedAt: new Date().toISOString(),
      author: me()?.name ?? '',
    }
    posts().unshift(post)
    return post
  },
  async deletePost(id) {
    await sleep(250)
    adminOnly()
    const i = posts().findIndex((p) => p.id === id)
    if (i < 0) throw new ApiError(404, 'NOT_FOUND', msg('Публикация не найдена', 'Жарияланым табылмады', 'Post not found'))
    posts().splice(i, 1)
  },
}

export const lifeService: LifeService = USE_MOCKS ? withDemoLanguage(mockLife) : httpLife
