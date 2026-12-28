import type { Gender, LoginRequest, Role, Session } from '@/types'
import { api, ApiError } from './api/client'
import { USE_MOCKS, currentLocale } from './config'
import { demoUsers, femaleTutor, groups } from '@/mocks/data'
import { sleep } from '@/utils'

export interface AuthService {
  login(req: LoginRequest): Promise<Session>
  /** Demo Access — only ever returns fictional test accounts */
  demoLogin(role: Role, gender?: Gender): Promise<Session>
  logout(): Promise<void>
  changePassword(current: string, next: string): Promise<void>
}

const httpAuth: AuthService = {
  login: (req) => api.post<Session>('/auth/login', req),
  demoLogin: (role, gender) => api.post<Session>('/auth/demo', { role, gender }),
  logout: () => api.post<void>('/auth/logout'),
  changePassword: (current, next) => api.post<void>('/auth/password', { current, next }),
}

function demoSession(role: Role, user = demoUsers[role]): Session {
  // the group name is read at sign-in, so it follows a move to the next course (an archived group keeps its last name)
  const group = user.groupId ? groups.find((g) => g.id === user.groupId) : undefined
  return {
    accessToken: `demo-${role}-${Date.now()}`,
    expiresAt: new Date(Date.now() + 8 * 3600000).toISOString(),
    user: group ? { ...user, groupName: group.name } : user,
    isDemo: true,
  }
}

const mockAuth: AuthService = {
  async login({ email, password }) {
    await sleep(700)
    const match = [...Object.values(demoUsers), femaleTutor].find((u) => u.email.toLowerCase() === email.toLowerCase())
    if (!match || password !== 'demo1234') {
      throw new ApiError(
        401,
        'INVALID_CREDENTIALS',
        { ru: 'Неверный email или пароль', kz: 'Email немесе құпиясөз қате', en: 'Wrong email or password' }[currentLocale()],
      )
    }
    return demoSession(match.role, match)
  },
  async demoLogin(role, gender) {
    await sleep(450)
    return demoSession(role, role === 'tutor' && gender === 'female' ? femaleTutor : demoUsers[role])
  },
  async logout() {
    await sleep(100)
  },
  async changePassword() {
    throw new ApiError(403, 'FORBIDDEN', { ru: 'В демо пароль не меняется', kz: 'Демода құпиясөз өзгермейді', en: 'The demo has no password to change' }[currentLocale()])
  },
}

export const authService: AuthService = USE_MOCKS ? mockAuth : httpAuth
