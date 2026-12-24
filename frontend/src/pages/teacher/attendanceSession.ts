import type { AttendanceStatus } from '@/types'

export type Marks = Record<string, AttendanceStatus>

export function lessonKey(user: string | undefined, group: string, subject: string, date: string, pair: number) {
  return 'attendance:v1:' + JSON.stringify([user, group, subject, date, pair])
}

export function readMarks(key: string): Marks {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

export const attendanceMessages = {
  ru: { none: 'В этот день у группы нет вашего урока по этому предмету', dirty: 'Есть несохранённые изменения', demo: 'Демо · Сохранение в этой вкладке', error: 'Не удалось сохранить отметки. Попробуйте ещё раз.' },
  kz: { none: 'Бұл күні топта осы пәннен сабағыңыз жоқ', dirty: 'Сақталмаған өзгерістер бар', demo: 'Демо · Осы қойындыда сақталады', error: 'Белгілер сақталмады. Қайталап көріңіз.' },
  en: { none: 'The group has no lesson of yours in this subject that day', dirty: 'Unsaved changes', demo: 'Demo · Saved in this tab only', error: 'Could not save attendance. Please retry.' },
}
