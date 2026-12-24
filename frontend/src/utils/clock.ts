/**
 * Demo clock. In Demo Access sessions the portal behaves as if it were
 * 10:35 today, so "current lesson" highlighting is visible at any time of
 * a presentation. Real sessions always use the real clock.
 */
const KEY = 'jihc.demoClock'
const DEMO_HOUR = 10
const DEMO_MINUTE = 35

export function enableDemoClock() {
  const target = new Date()
  target.setHours(DEMO_HOUR, DEMO_MINUTE, 0, 0)
  sessionStorage.setItem(KEY, String(target.getTime() - Date.now()))
}

export function disableDemoClock() {
  sessionStorage.removeItem(KEY)
}

export function isDemoClock() {
  return sessionStorage.getItem(KEY) !== null
}

export function clockNow(): Date {
  // the backend seeds its demo data with the same code and has no tab storage
  const off = typeof window === 'undefined' ? 0 : Number(sessionStorage.getItem(KEY) ?? 0)
  return new Date(Date.now() + off)
}
