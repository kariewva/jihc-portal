import type { CollegeEvent } from '@/types'

export function registrations(key: string): string[] {
  try {
    const values = JSON.parse(sessionStorage.getItem(key) ?? '[]')
    return Array.isArray(values) ? values.filter(v => typeof v === 'string') : []
  } catch {
    return []
  }
}

export function toggleEvent(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter(v => v !== id) : [...ids, id]
}

export function agenda(events: CollegeEvent[], ids: string[]) {
  return events.filter(e => ids.includes(e.id)).sort((a,b) => (a.date + a.time).localeCompare(b.date + b.time))
}

function escapeField(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&')
}

export function calendarFile(events: CollegeEvent[]) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//JIHC Portal//Life Demo//EN']
  for (const event of events) {
    const start = new Date(event.date + 'T' + event.time + ':00+05:00')
    lines.push('BEGIN:VEVENT', 'UID:' + event.id + '@jihc-life.demo', 'DTSTAMP:' + stamp,
      'DTSTART:' + start.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z'),
      'SUMMARY:' + escapeField(event.title), 'LOCATION:' + escapeField(event.place), 'END:VEVENT')
  }
  return [...lines, 'END:VCALENDAR', ''].join('\r\n')
}
