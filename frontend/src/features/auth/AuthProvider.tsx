import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { LoginRequest, Role, Session, User } from '@/types'
import { authService } from '@/services/auth.service'
import { STORAGE_KEYS } from '@/services/config'
import { disableDemoClock, enableDemoClock } from '@/utils/clock'
import { useLocaleKey } from '@/locales'
import { localizeDemo } from '@/mocks/demoI18n'

interface AuthValue {
  session: Session | null
  user: User | null
  login: (req: LoginRequest) => Promise<Session>
  demoLogin: (role: Role, gender?: User['gender']) => Promise<Session>
  logout: () => Promise<void>
  changePassword: (current: string, next: string) => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

function readSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.session) ?? sessionStorage.getItem(STORAGE_KEYS.session)
    if (!raw) return null
    const s = JSON.parse(raw) as Session
    return new Date(s.expiresAt).getTime() > Date.now() ? s : null
  } catch {
    return null
  }
}

function persist(s: Session, remember: boolean) {
  const raw = JSON.stringify(s)
  localStorage.removeItem(STORAGE_KEYS.session)
  sessionStorage.removeItem(STORAGE_KEYS.session)
  ;(remember ? localStorage : sessionStorage).setItem(STORAGE_KEYS.session, raw)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(readSession)

  const login = useCallback(async (req: LoginRequest) => {
    const s = await authService.login(req)
    disableDemoClock()
    persist(s, req.remember)
    setSession(s)
    return s
  }, [])

  const demoLogin = useCallback(async (role: Role, gender?: User['gender']) => {
    const s = await authService.demoLogin(role, gender)
    enableDemoClock()
    persist(s, false)
    setSession(s)
    return s
  }, [])

  const logout = useCallback(async () => {
    await authService.logout().catch(() => undefined)
    localStorage.removeItem(STORAGE_KEYS.session)
    sessionStorage.removeItem(STORAGE_KEYS.session)
    disableDemoClock()
    setSession(null)
  }, [])

  const changePassword = useCallback(async (current: string, next: string) => {
    await authService.changePassword(current, next)
    const s = readSession()
    if (!s) return
    const fresh = { ...s, mustChangePassword: false }
    persist(fresh, !!localStorage.getItem(STORAGE_KEYS.session))
    setSession(fresh)
  }, [])

  // a demo profile follows the language (Latin letters in English); a real one is shown as the backend sends it
  const locale = useLocaleKey()
  const user = useMemo(() => (session?.isDemo && locale ? localizeDemo(session.user) : (session?.user ?? null)), [session, locale])

  const value = useMemo(() => ({ session, user, login, demoLogin, logout, changePassword }), [session, user, login, demoLogin, logout, changePassword])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

export const homeFor: Record<Role, string> = {
  student: '/app/student',
  tutor: '/app/tutor',
  teacher: '/app/teacher',
  admin: '/app/admin',
  parent: '/app/family',
  applicant: '/app/application',
  admission: '/app/admission',
  office: '/app/office/certificates',
  facilities: '/app/tickets',
  accountant: '/app/payments',
  psychologist: '/app/care',
  medic: '/app/care',
  librarian: '/app/library',
  director: '/app/director',
  deputy: '/app/deputy',
}

