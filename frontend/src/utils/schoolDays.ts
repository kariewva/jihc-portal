import { addDays, fromISODate, toISODate } from '@/utils'

export function schoolDay(date: Date, direction: 1 | -1 = 1) {
  const day = date.getDay()
  if (day === 6) return addDays(date, direction === 1 ? 2 : -1)
  if (day === 0) return addDays(date, direction === 1 ? 1 : -2)
  return date
}

export function isSchoolDay(value: string) {
  const date = fromISODate(value)
  return toISODate(date) === value && date.getDay() >= 1 && date.getDay() <= 5
}
