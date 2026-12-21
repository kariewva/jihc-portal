import type { Announcement, AppNotification, Lesson, SubjectGrades } from '@/types'
import { currentLocale } from '@/services/config'
import { localizeDemo } from '@/mocks/demoI18n'
import { localized } from '@/mocks/mockSession'
import { formatDate, fromISODate } from '@/utils'
import { belowThreshold, recentChange } from '@/utils/gradePlan'

export function studentNotices(group: string | undefined, news: Announcement[], grades: SubjectGrades[], lessons: Lesson[]) {
  const result: AppNotification[] = []
  const add = (id: string, kind: AppNotification['kind'], title: string, text: string, createdAt: string, link: string) =>
    result.push({ id, kind, title, text, createdAt, link, read: false })

  for (const item of news) {
    if (item.audience !== group && !['Все', 'Все студенты', 'Барлығы', 'Барлық студенттер', 'Everyone', 'All students'].includes(item.audience)) continue
    add('news-' + item.id, 'announcement', localized('Объявление', 'Хабарландыру', 'Announcement'),
      localizeDemo(item.title), item.publishedAt, '/app/announcements?id=' + encodeURIComponent(item.id))
  }

  const low = new Set(belowThreshold(grades).map(s => s.subjectId))
  for (const s of grades) {
    const entries = [...s.entries].sort((a,b) => a.date.localeCompare(b.date))
    const last = entries.at(-1)
    if (!last) continue
    const stamp = fromISODate(last.date).toISOString()
    const subject = localizeDemo(s.subject)
    const delta = recentChange(entries.map(e => e.value))?.delta
    if (low.has(s.subjectId) || (delta !== undefined && delta < 0)) {
      const title = low.has(s.subjectId)
        ? localized('Средний балл ниже 70', 'Орташа балл 70-тен төмен', 'Average below 70')
        : localized('Снижение успеваемости', 'Үлгерім төмендеді', 'Recent average declined')
      const change = delta !== undefined && delta < 0 ? ' · Δ ' + delta : ''
      add('risk-' + last.id + '-' + s.average, 'risk', title, subject + ' · ' + s.average + '/100' + change, stamp, '/app/grades?subject=' + encodeURIComponent(s.subjectId))
    }
    add('grade-' + last.id + '-' + last.value, 'grade', localized('Новая оценка', 'Жаңа баға', 'New grade'),
      subject + ' · ' + last.value + '/' + last.maxValue, stamp, '/app/grades?subject=' + encodeURIComponent(s.subjectId))
  }

  for (const lesson of lessons) {
    if (!lesson.substitution) continue
    const day = formatDate(lesson.date, currentLocale(), { day: 'numeric', month: 'short' })
    const title = lesson.substitution.originalTeacher
      ? localized('Замена преподавателя', 'Оқытушы ауысты', 'Teacher substitution')
      : localized('Смена аудитории', 'Аудитория ауысты', 'Room change')
    add(['lesson', lesson.date, lesson.pair, lesson.room, lesson.teacher].join('-'), 'schedule', title,
      [day, lesson.start, localizeDemo(lesson.subject), localizeDemo({ teacher: lesson.teacher }).teacher, lesson.room].join(' · '),
      fromISODate(lesson.date).toISOString(), '/app/schedule?date=' + lesson.date)
  }
  return result
}
