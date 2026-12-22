import type { CollegeEvent } from '@/types'

// Fixed demo attendance excludes the demo student. Store IDs only, never form details.
const examples: Record<string, [number, number]> = {
  'e-1': [50, 49], 'e-2': [80, 46], 'e-3': [120, 120], 'e-4': [32, 18],
}
export type Bookings = Record<string, string[]>
export const storageKey = 'jihc:life:bookings:v2'

export function seats(id: string, bookings: Bookings) {
  const [capacity, initial] = examples[id] ?? [50, 0]
  const occupied = initial + (bookings[id]?.length ?? 0)
  return { capacity, occupied, left: Math.max(0, capacity - occupied) }
}

export function changeBooking(current: Bookings, id: string, student: string, join: boolean) {
  const members = current[id] ?? []
  if (members.includes(student) === join) return current
  if (join && !seats(id, current).left) return null
  return { ...current, [id]: join ? [...members, student] : members.filter(v => v !== student) }
}

export function readBookings(): Bookings {
  const data = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
    !Object.values(data).every(v => Array.isArray(v) && v.every(item => typeof item === 'string'))) {
    throw new Error('Invalid booking data')
  }
  return data
}

export function reserve(event: CollegeEvent, student: string, join: boolean) {
  return navigator.locks.request(storageKey, () => {
    const current = readBookings()
    const updated = changeBooking(current, event.id, student, join)
    if (updated) localStorage.setItem(storageKey, JSON.stringify(updated))
    return { bookings: updated ?? current, full: updated === null }
  })
}
