/**
 * Runtime configuration for the service layer.
 * VITE_USE_MOCKS defaults to true so the demo works without a backend.
 */
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api/v1'

export const USE_MOCKS: boolean = (import.meta.env.VITE_USE_MOCKS ?? 'true') !== 'false'

export const STORAGE_KEYS = {
  session: 'jihc.session',
  locale: 'jihc.locale',
  sidebar: 'jihc.sidebar.collapsed',
} as const

/** Interface language, sent to the backend as Accept-Language (kz → kk). */
export function currentLocale(): 'kz' | 'ru' | 'en' {
  const l = localStorage.getItem(STORAGE_KEYS.locale)
  return l === 'kz' || l === 'en' ? l : 'ru'
}
export const acceptLanguage = () => ({ kz: 'kk', ru: 'ru', en: 'en' })[currentLocale()]
