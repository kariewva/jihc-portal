import type { ApiErrorBody } from '@/types'
import { ApiError } from '@/core/errors'
import { API_BASE_URL, STORAGE_KEYS, acceptLanguage } from '../config'

export { ApiError }

function getToken(): string | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.session) ?? sessionStorage.getItem(STORAGE_KEYS.session)
    return raw ? (JSON.parse(raw).accessToken as string) : null
  } catch {
    return null
  }
}

const OFFLINE = {
  ru: 'Сервер не отвечает. Попробуйте ещё раз чуть позже',
  kk: 'Сервер жауап бермейді. Сәл кейінірек қайталап көріңіз',
  en: 'The server is not responding. Try again a little later',
}

type Query = Record<string, string | number | boolean | undefined>

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  query?: Query
  signal?: AbortSignal
}

/** Thin fetch wrapper: base URL, bearer token, JSON, normalised errors. */
export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const url = new URL(API_BASE_URL.replace(/\/$/, '') + path)
  Object.entries(opts.query ?? {}).forEach(([k, v]) => {
    if (v !== undefined) url.searchParams.set(k, String(v))
  })

  const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Language': acceptLanguage() }
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(url, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
    })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', OFFLINE[acceptLanguage() as keyof typeof OFFLINE] ?? OFFLINE.ru)
  }

  if (res.status === 204) return undefined as T

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    // Expired or revoked token: drop the session and return to the login page.
    if (res.status === 401 && !path.startsWith('/auth/')) {
      localStorage.removeItem(STORAGE_KEYS.session)
      sessionStorage.removeItem(STORAGE_KEYS.session)
      if (!location.pathname.startsWith('/login')) location.assign('/login')
    }
    const body = data as ApiErrorBody | null
    throw new ApiError(
      res.status,
      body?.error?.code ?? 'HTTP_ERROR',
      body?.error?.message ?? res.statusText,
      body?.error?.details,
    )
  }
  return data as T
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>(path, { query }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
}
