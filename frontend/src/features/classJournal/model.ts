import type { AttendanceRecord, GradeEntry, Lesson, Locale, SubjectGrades } from '@/types'

export type JournalEntry = { lesson: Lesson; attendance?: AttendanceRecord; grades: GradeEntry[] }

export function joinLessons(lessons: Lesson[], attendance: AttendanceRecord[], grades: SubjectGrades[]): JournalEntry[] {
  return [...lessons].sort((a, b) => a.date.localeCompare(b.date) || a.pair - b.pair).map(lesson => ({
    lesson,
    attendance: lesson.cancelled ? undefined : attendance.find(a => a.date === lesson.date && a.pair === lesson.pair && a.subject === lesson.subject),
    grades: lesson.cancelled ? [] : (grades.find(g => g.subjectId === lesson.subjectId)?.entries ?? []).filter(g => g.date === lesson.date),
  }))
}

const topics: Record<string, [string[], string[], string[]]> = {
  's-web': [['Семантическая разметка', 'Адаптивная вёрстка', 'Компоненты и состояние', 'Работа с API'], ['Семантикалық белгілеу', 'Бейімделетін беттеу', 'Компоненттер және күй', 'API-мен жұмыс'], ['Semantic markup', 'Responsive layouts', 'Components and state', 'Working with APIs']],
  's-db': [['Реляционная модель', 'Запросы SQL', 'Связи и ключи', 'Нормализация'], ['Реляциялық модель', 'SQL сұраныстары', 'Байланыстар және кілттер', 'Нормалау'], ['Relational model', 'SQL queries', 'Keys and relationships', 'Normalization']],
  's-math': [['Пределы функций', 'Производные', 'Интегралы', 'Линейные уравнения'], ['Функция шектері', 'Туындылар', 'Интегралдар', 'Сызықтық теңдеулер'], ['Limits of functions', 'Derivatives', 'Integrals', 'Linear equations']],
  's-eng': [['Техническая лексика', 'Деловая переписка', 'Описание проекта', 'Презентация'], ['Техникалық лексика', 'Іскерлік хат алмасу', 'Жоба сипаттамасы', 'Таныстырылым'], ['Technical vocabulary', 'Business correspondence', 'Project description', 'Presentation']],
  's-kaz': [['Работа с текстом', 'Профессиональная лексика', 'Грамматика', 'Письменная речь'], ['Мәтінмен жұмыс', 'Кәсіби лексика', 'Грамматика', 'Жазбаша сөйлеу'], ['Text analysis', 'Professional vocabulary', 'Grammar', 'Written language']],
  's-os': [['Файловая система', 'Управление процессами', 'Оперативная память', 'Права доступа'], ['Файлдық жүйе', 'Процестерді басқару', 'Жедел жады', 'Қолжетімділік құқықтары'], ['File systems', 'Process management', 'Memory management', 'Access permissions']],
  's-pe': [['Общая физическая подготовка', 'Командные упражнения', 'Координация', 'Спортивные игры'], ['Жалпы дене дайындығы', 'Командалық жаттығулар', 'Үйлесімділік', 'Спорт ойындары'], ['General fitness', 'Team exercises', 'Coordination', 'Sports games']],
}

export function lessonTopic(lesson: Lesson, locale: Locale, demo: boolean) {
  if (lesson.topic) return lesson.topic
  if (!demo || !topics[lesson.subjectId]) return undefined
  const list = topics[lesson.subjectId][({ ru: 0, kz: 1, en: 2 })[locale]]
  return list[(Number(lesson.date.slice(-2)) + lesson.pair) % list.length]
}

export function notesKey(userId: string) { return 'jihc.classJournal.notes:' + userId }
export function readNotes(userId: string): Record<string, string> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(notesKey(userId)) ?? '{}')
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
    return Object.fromEntries(Object.entries(raw).filter(([, value]) => typeof value === 'string'))
  } catch { return {} }
}
export function saveNote(userId: string, lessonId: string, value: string) {
  const notes = readNotes(userId)
  if (value.trim()) notes[lessonId] = value.trim()
  else delete notes[lessonId]
  localStorage.setItem(notesKey(userId), JSON.stringify(notes))
  return notes
}