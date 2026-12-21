export const kinds = ['lesson', 'quiz', 'homework', 'exam'] as const
export type Work = { kind: typeof kinds[number]; weight: number }
export type Works = Record<string, Work>
export const initialWork: Work = { kind: 'lesson', weight: 1 }

export function readWorks(key: string): Works {
  try {
    const data: Works = JSON.parse(sessionStorage.getItem(key) ?? '{}')
    return Object.fromEntries(Object.entries(data).filter(([, w]) =>
      w && kinds.includes(w.kind) && Number.isInteger(w.weight) && w.weight >= 1 && w.weight <= 10))
  } catch {
    return {}
  }
}

export const workLabels = {
  ru: {
    title: 'Настройки работы', type: 'Тип работы', weight: 'Вес работы', result: 'Итог',
    lesson: 'Урок', quiz: 'Тест', homework: 'Домашняя работа', exam: 'Экзамен',
    hint: 'Нажмите на дату, чтобы изменить тип и вес работы для всей группы.',
    formula: 'Каждый балл умножаем на вес работы, складываем и делим на сумму весов работ с оценкой. Пропускаем пустые ячейки, учитываем нули.',
  },
  kz: {
    title: 'Жұмыс параметрлері', type: 'Жұмыс түрі', weight: 'Жұмыс салмағы', result: 'Қорытынды',
    lesson: 'Сабақ', quiz: 'Тест', homework: 'Үй жұмысы', exam: 'Емтихан',
    hint: 'Бүкіл топ үшін жұмыс түрі мен салмағын өзгертуге қажетті күнді басыңыз.',
    formula: 'Әр балды жұмыс салмағына көбейтіп, қосындыны бағаланған жұмыстардың жалпы салмағына бөлеміз. Бос ұяшықтар есептелмейді, нөлдер ескеріледі.',
  },
  en: {
    title: 'Assignment settings', type: 'Assignment type', weight: 'Weight', result: 'Total',
    lesson: 'Classwork', quiz: 'Quiz', homework: 'Homework', exam: 'Exam',
    hint: 'Select a date to set the assignment type and weight for the whole group.',
    formula: 'Multiply each score by its weight, add the products and divide by the sum of graded weights. Blank cells are skipped. Zeros count.',
  },
}
