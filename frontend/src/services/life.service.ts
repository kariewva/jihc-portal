/**
 * JIHC Life: stories about college life, linked with the college's Instagram @jihc.life.
 * The administration publishes; everyone reads.
 */
import { withDemoLanguage } from '@/mocks/demoI18n'
import type { LifeCategory, LifeChannel, LifePost, LifePostInput } from '@/types'
import { api, ApiError } from './api/client'
import { USE_MOCKS } from './config'
import { forgetUploads, uploadPhotos } from './photo'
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
  getPosts(category?: LifeCategory | 'all', channel?: LifeChannel): Promise<LifePost[]>
  createPost(input: LifePostInput): Promise<LifePost>
  deletePost(id: string): Promise<void>
}

const httpLife: LifeService = {
  getPosts: (category, channel = 'campus') => api.get('/life/posts', { category: category === 'all' ? undefined : category, channel }),
  async createPost({ photos = [], ...input }) {
    const post = await api.post<LifePost>('/life/posts', { ...input, photos: await uploadPhotos(photos) })
    forgetUploads()
    return post
  },
  deletePost: (id) => api.delete(`/life/posts/${id}`),
}

let store: LifePost[] | null = null
const archiveKey = 'jihc:life:archive:v1'
function loadArchive(): LifePost[] {
  try {
    const saved = JSON.parse(localStorage.getItem(archiveKey) ?? 'null')
    if (Array.isArray(saved) && saved.every(p => p && typeof p.id === 'string' && typeof p.publishedAt === 'string')) return saved
  } catch { /* use source archive if storage is unavailable */ }
  return seedLife()
}
const posts = () => (store ??= loadArchive())
function saveArchive(next: LifePost[]) {
  try {
    localStorage.setItem(archiveKey, JSON.stringify(next))
    store = next
  } catch {
    throw new ApiError(507, 'LIFE_STORAGE', msg('Не удалось сохранить публикацию в браузере. Попробуйте файл меньшего размера.', 'Жарияланымды сақтау мүмкін болмады. Файл көлемін азайтыңыз.', 'Could not save the post in this browser. Try a smaller file.'))
  }
}

/** for tests */
export function resetMockLife() {
  store = null
  localStorage.removeItem(archiveKey)
}

export function canPublishLife(role: string | undefined, gender: string | undefined, channel: LifeChannel) {
  return role === 'admin' || (role === 'tutor' && channel !== 'campus' && channel === (gender === 'male' ? 'boys' : gender === 'female' ? 'girls' : undefined))
}

function requirePublish(channel: LifeChannel) {
  const actor = me()
  if (!canPublishLife(actor?.role, actor?.gender, channel)) {
    throw new ApiError(403, 'FORBIDDEN', msg('Нет права публиковать в этом разделе', 'Әкімшілік жариялайды', 'You cannot publish in this channel'))
  }
}

const mockLife: LifeService = {
  async getPosts(category, channel = 'campus') {
    await sleep(300)
    if (channel !== 'campus' && !['student', 'tutor', 'admin'].includes(me()?.role ?? '')) throw new ApiError(403, 'FORBIDDEN', 'Dorm community access required')
    return posts()
      .filter(p => (p.channel ?? 'campus') === channel)
      .filter((p) => !category || category === 'all' || p.category === category)
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
  },
  async createPost(input) {
    await sleep(400)
    requirePublish(input.channel ?? 'campus')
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
      category: input.channel && input.channel !== 'campus' ? 'dorm' : input.category,
      channel: input.channel,
      authorId: me()?.id,
      cover: input.photos?.[0],
      gallery: input.photos && input.photos.length > 1 ? input.photos.slice(1) : undefined,
      instagramUrl: input.instagramUrl?.trim() || undefined,
      publishedAt: new Date().toISOString(),
      author: me()?.name ?? '',
    }
    saveArchive([post, ...posts()])
    return post
  },
  async deletePost(id) {
    await sleep(250)
    const i = posts().findIndex((p) => p.id === id)
    if (i < 0) throw new ApiError(404, 'NOT_FOUND', msg('Публикация не найдена', 'Жарияланым табылмады', 'Post not found'))
    requirePublish(posts()[i].channel ?? 'campus')
    if (me()?.role !== 'admin' && posts()[i].authorId !== me()?.id) throw new ApiError(403, 'FORBIDDEN', 'Only the author may delete this post')
    saveArchive(posts().filter(p => p.id !== id))
  },
}

export const lifeService: LifeService = USE_MOCKS ? withDemoLanguage(mockLife) : httpLife
