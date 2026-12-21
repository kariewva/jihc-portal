import type { Gender, Role } from '@/types'
import { STORAGE_KEYS, currentLocale } from '@/services/config'

/** The signed-in demo user, as the mock services see it; the real backend reads the token instead */
export function sessionUser(): { id: string; role: Role; gender?: Gender; name: string; groupName?: string } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.session) ?? sessionStorage.getItem(STORAGE_KEYS.session)
    const u = raw ? JSON.parse(raw).user : null
    return u ? { id: u.id, role: u.role, gender: u.gender, groupName: u.groupName, name: `${u.lastName} ${u.firstName?.[0] ?? ''}.` } : null
  } catch {
    return null
  }
}

/** A mock error message in the current language */
export const localized = (ru: string, kz: string, en: string) => ({ ru, kz, en })[currentLocale()]
