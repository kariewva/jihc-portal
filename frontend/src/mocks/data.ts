/* ------------------------------------------------------------------
 * Fictional demo data. NOT real people, grades or schedules.
 * Consumed only by src/services/mock/* — UI never imports this file.
 * ------------------------------------------------------------------ */
import type {
  Announcement,
  Role,
  CollegeEvent,
  Group,
  Lesson,
  LessonType,
  Student,
  Subject,
  User,
  AppNotification,
} from '@/types'
import { addDays, startOfWeek, toISODate } from '@/utils'

export const demoUsers: Record<Role, User> = {
  student: {
    id: 'u-st-001',
    role: 'student',
    firstName: 'Азхар',
    lastName: 'Сапарова',
    email: 'azkhar.saparova@demo.jihc.kz',
    groupId: 'g-p221',
    groupName: '3F-1',
    gender: 'female',
  },
  tutor: {
    id: 'u-tu-ali', role: 'tutor', firstName: 'Руслан', lastName: 'Алиев',
    email: 'tutor@demo.jihc.kz', gender: 'male',
  },
  teacher: {
    id: 'u-tc-001',
    role: 'teacher',
    firstName: 'Ерлан',
    lastName: 'Жумабеков',
    middleName: 'Серикович',
    email: 'erlan.zhumabekov@demo.jihc.kz',
    department: 'Информационные технологии',
    position: 'Преподаватель',
    gender: 'male',
    curatorOf: ['g-p221'],
  },
  admin: {
    id: 'u-ad-001',
    role: 'admin',
    firstName: 'Динара',
    lastName: 'Абдиева',
    email: 'dinara.abdieva@demo.jihc.kz',
    position: 'Системный администратор',
    gender: 'female',
  },
  parent: { id: 'u-pa-001', role: 'parent', firstName: 'Ермек', lastName: 'Сапаров', email: 'parent@demo.jihc.kz', position: 'Родитель', gender: 'male' },
  applicant: { id: 'u-ap-001', role: 'applicant', firstName: 'Тимур', lastName: 'Касымов', email: 'applicant@demo.jihc.kz', position: 'Абитуриент', gender: 'male' },
  admission: { id: 'u-am-001', role: 'admission', firstName: 'Гульнара', lastName: 'Абенова', email: 'admission@demo.jihc.kz', position: 'Приёмная комиссия', gender: 'female' },
  office: { id: 'u-of-001', role: 'office', firstName: 'Мадина', lastName: 'Оспанова', email: 'office@demo.jihc.kz', position: 'Учебная часть', gender: 'female' },
  facilities: { id: 'u-fa-001', role: 'facilities', firstName: 'Марат', lastName: 'Жаксыбеков', email: 'facilities@demo.jihc.kz', position: 'Руководитель хозчасти', gender: 'male' },
  accountant: { id: 'u-ac-001', role: 'accountant', firstName: 'Жанар', lastName: 'Смагулова', email: 'accountant@demo.jihc.kz', position: 'Бухгалтер', gender: 'female' },
  psychologist: { id: 'u-ps-001', role: 'psychologist', firstName: 'Дана', lastName: 'Исаева', email: 'psychologist@demo.jihc.kz', position: 'Психолог', gender: 'female' },
  medic: { id: 'u-me-001', role: 'medic', firstName: 'Роза', lastName: 'Кенжебаева', email: 'medic@demo.jihc.kz', position: 'Медработник', gender: 'female' },
  librarian: { id: 'u-li-001', role: 'librarian', firstName: 'Алма', lastName: 'Сейтова', email: 'librarian@demo.jihc.kz', position: 'Библиотекарь', gender: 'female' },
  director: { id: 'u-di-001', role: 'director', firstName: 'Марат', lastName: 'Тулегенов', email: 'director@demo.jihc.kz', position: 'Директор', gender: 'male' },
  deputy: { id: 'u-de-001', role: 'deputy', firstName: 'Сауле', lastName: 'Ибраева', email: 'deputy@demo.jihc.kz', position: 'Завуч по учебной работе', gender: 'female' },
}

export const femaleTutor: User = {
  id: 'u-tu-ahm', role: 'tutor', firstName: 'Алия', lastName: 'Ахметова',
  email: 'tutor.f@demo.jihc.kz', gender: 'female',
}

const ali = { id: 'u-tu-ali', name: 'Алиев Р.' }
const ahm = { id: 'u-tu-ahm', name: 'Ахметова А.' }
const nur = { id: 'u-tu-nur', name: 'Нурланова Г.' }
const bek = { id: 'u-tu-bek', name: 'Беков Д.' }

export const groups: Group[] = [
  { id: 'g-p221', name: '3F-1', course: 3, specialty: 'Информационные технологии', studentsCount: 24, curator: 'Жумабеков Е.С.', tutors: { male: bek, female: ahm }, tutorId: 'u-tu-ahm', tutor: 'Ахметова А.' },
  { id: 'g-p222', name: '3F-2', course: 3, specialty: 'Информационные технологии', studentsCount: 22, curator: 'Касымова А.Б.', tutors: { male: ali, female: ahm }, tutorId: ali.id, tutor: ali.name },
  { id: 'g-is231', name: '2D-1', course: 2, specialty: 'Учёт и аудит', studentsCount: 25, curator: 'Омаров Н.Т.', tutors: { male: bek, female: nur }, tutorId: 'u-tu-nur', tutor: 'Нурланова Г.' },
  { id: 'g-vt241', name: '1F-2', course: 1, specialty: 'Информационные технологии', studentsCount: 26, curator: 'Ли А.В.', tutors: { male: ali, female: nur }, tutorId: ali.id, tutor: ali.name },
]

export const subjects: Subject[] = [
  { id: 's-web', name: 'Веб-программирование', hoursPerWeek: 6, groupIds: ['g-p221', 'g-p222'] },
  { id: 's-db', name: 'Базы данных', hoursPerWeek: 4, groupIds: ['g-p221'] },
  { id: 's-algo', name: 'Алгоритмы и структуры данных', hoursPerWeek: 4, groupIds: ['g-p222', 'g-vt241'] },
  { id: 's-1c', name: '1С: Бухгалтерия', hoursPerWeek: 2, groupIds: ['g-is231'] },
]

/** All subjects a demo student has (for the student view) */
export const studentSubjects = [
  { id: 's-web', name: 'Веб-программирование', teacher: 'Жумабеков Е.С.' },
  { id: 's-db', name: 'Базы данных', teacher: 'Касымова А.Б.' },
  { id: 's-math', name: 'Высшая математика', teacher: 'Омаров Н.Т.' },
  { id: 's-eng', name: 'Профессиональный английский', teacher: 'Ли Е.В.' },
  { id: 's-kaz', name: 'Казахский язык', teacher: 'Нурланова Г.А.' },
  { id: 's-os', name: 'Операционные системы', teacher: 'Беков Р.М.' },
  { id: 's-pe', name: 'Физическая культура', teacher: 'Сатыбалдиев К.К.' },
]

const studentNames = [
  'Абенов Даурен', 'Ахметова Аружан', 'Байжанов Алихан', 'Бекова Камила', 'Ворошилов Артём',
  'Гусейнова Лейла', 'Ермеков Диас', 'Жакупова Томирис', 'Ибраев Нурсултан', 'Ким Виктория',
  'Кенжебаев Айбек', 'Мухамедиева Әсел', 'Назарбеков Ерасыл', 'Оразалиева Дана', 'Петров Максим',
  'Рахимжанова Айғаным', 'Сапарова Азхар', 'Серикбаев Тимур', 'Тлеуханова Інжу', 'Утепов Санжар',
  'Хасенова Мадина', 'Шарипов Руслан', 'Ыдырысова Жанель', 'Юсупов Арман', 'Оспанова Дина', 'Беков Алан',
]

const demoGender = (i: number): 'male' | 'female' =>
  (i < 16 ? i % 2 === 0 : i % 2 === 1) ? 'male' : 'female'

export const studentsByGroup: Record<string, Student[]> = Object.fromEntries(
  groups.map((g, gi) => [
    g.id,
    studentNames.slice(0, g.studentsCount).map((name, i) => ({
      id: `${g.id}-st-${i + 1}`,
      fullName: gi === 0 ? name : rotateName(name, gi, demoGender(i)),
      gender: demoGender(i),
      groupId: g.id,
      email: `student${gi}${i + 1}@demo.jihc.kz`,
      average: Math.min(100, [66, 60, 70, 63][gi % 4] + ((i * 37 + gi * 11) % 34)),
      attendanceRate: Math.min(100, [86, 78, 90, 72][gi % 4] + ((i * 13 + gi * 7) % 14)),
    })),
  ]),
)

function rotateName(name: string, shift: number, gender: 'male' | 'female') {
  const [last, first] = name.split(' ')
  const firsts = studentNames.filter((_, i) => demoGender(i) === gender).map((n) => n.split(' ')[1])
  const idx = (firsts.indexOf(first) + shift * 5) % firsts.length
  return `${last} ${firsts[idx]}`
}

/* ---------------- Schedule ---------------- */

export { bells } from '@/utils/bells'
import { bellsFor, type Course } from '@/utils/bells'

type Tpl = [pair: number, subjectId: string, type: LessonType, room: string]

/** Weekly template for group 3F-1 (Mon..Sat) */
const studentWeek: Tpl[][] = [
  [[1, 's-web', 'lecture', '305'], [2, 's-web', 'lab', 'Лаб. 2'], [3, 's-math', 'practice', '214']],
  [[1, 's-db', 'lecture', '307'], [2, 's-eng', 'practice', '118'], [3, 's-os', 'lab', 'Лаб. 4'], [4, 's-pe', 'practice', 'Спортзал']],
  [[2, 's-kaz', 'practice', '121'], [3, 's-web', 'practice', 'Лаб. 2'], [4, 's-db', 'lab', 'Лаб. 3']],
  [[1, 's-math', 'lecture', '214'], [2, 's-os', 'lecture', '305'], [3, 's-eng', 'practice', '118']],
  [[1, 's-db', 'practice', 'Лаб. 3'], [2, 's-web', 'lab', 'Лаб. 2'], [3, 's-kaz', 'practice', '121'], [4, 's-pe', 'practice', 'Спортзал']],
  [[1, 's-os', 'practice', 'Лаб. 4'], [2, 's-math', 'practice', '214']],
]

/** Subjects of the accounting groups (D = «Учёт и аудит») */
const accountingSubjects = [
  { id: 's-acc', name: 'Бухгалтерский учёт', teacher: 'Касымова А.Б.' },
  { id: 's-audit', name: 'Аудит', teacher: 'Омаров Н.Т.' },
  { id: 's-tax', name: 'Налоги и налогообложение', teacher: 'Касымова А.Б.' },
  { id: 's-econ', name: 'Экономика организации', teacher: 'Омаров Н.Т.' },
]

/** Weekly template for group 2D-1 (Mon..Sat) */
const accountingWeek: Tpl[][] = [
  [[1, 's-acc', 'lecture', '210'], [2, 's-acc', 'practice', '210'], [3, 's-kaz', 'practice', '121']],
  [[1, 's-econ', 'lecture', '214'], [2, 's-tax', 'lecture', '210'], [3, 's-pe', 'practice', 'Спортзал']],
  [[1, 's-audit', 'lecture', '214'], [2, 's-1c', 'lab', 'Лаб. 5'], [3, 's-eng', 'practice', '118']],
  [[1, 's-acc', 'practice', '210'], [2, 's-tax', 'practice', '210'], [3, 's-math', 'lecture', '214']],
  [[1, 's-audit', 'practice', '214'], [2, 's-econ', 'practice', '214'], [3, 's-pe', 'practice', 'Спортзал']],
  [[1, 's-1c', 'lab', 'Лаб. 5'], [2, 's-kaz', 'practice', '121']],
]

/** Weekly template for the demo teacher */
const teacherWeek: Tpl[][] = [
  [[1, 's-web', 'lecture', '305'], [2, 's-web', 'lab', 'Лаб. 2'], [4, 's-algo', 'practice', '210']],
  [[1, 's-db', 'lecture', '307'], [3, 's-web', 'lab', 'Лаб. 2'], [4, 's-1c', 'lecture', '305']],
  [[3, 's-web', 'practice', 'Лаб. 2'], [4, 's-db', 'lab', 'Лаб. 3'], [5, 's-algo', 'lecture', '210']],
  [[2, 's-web', 'lecture', '305'], [3, 's-algo', 'lab', 'Лаб. 1']],
  [[1, 's-db', 'practice', 'Лаб. 3'], [2, 's-web', 'lab', 'Лаб. 2'], [3, 's-algo', 'practice', '210'], [4, 's-1c', 'lab', 'Лаб. 5']],
  [[2, 's-db', 'lecture', '307']],
]
const teacherGroupFor: Record<string, string[]> = {
  's-web': ['g-p221', 'g-p222'],
  's-db': ['g-p221'],
  's-algo': ['g-vt241', 'g-p222'],
  's-1c': ['g-is231'],
}

/** Extra lessons and electives some groups have on top of the usual pairs */
const groupExtras: Record<string, Tpl[][]> = {
  'g-p222': [[], [[5, 's-algo', 'practice', '210']], [], [], [], []],
  'g-is231': [[], [], [[5, 's-1c', 'practice', '305']], [], [], []],
  'g-vt241': [[], [], [], [[6, 's-eng', 'practice', '118']], [], []],
}

/** Weekly template (Mon..Sat) of any demo group: 3F-1 has its own, the others are shifted copies */
export function groupWeek(groupId: string): Tpl[][] {
  const k = Math.max(0, groups.findIndex((g) => g.id === groupId))
  // the accounting group has its own subjects; IT groups are shifted copies of 3F-1
  if (groupId === 'g-is231') return accountingWeek.map((day, wd) => [...day, ...(groupExtras[groupId]?.[wd] ?? [])])
  return studentWeek.map((_, wd) => [...studentWeek[(wd + k) % 6], ...(groupExtras[groupId]?.[wd] ?? [])])
}

export function subjectName(id: string) {
  return (
    studentSubjects.find((s) => s.id === id)?.name ??
    accountingSubjects.find((s) => s.id === id)?.name ??
    subjects.find((s) => s.id === id)?.name ??
    id
  )
}
function subjectTeacher(id: string) {
  return studentSubjects.find((s) => s.id === id)?.teacher ?? 'Жумабеков Е.С.'
}

export function buildLessons(role: 'student' | 'teacher', from: Date, days: number, regular = false): Lesson[] {
  const out: Lesson[] = []
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i)
    const wd = (d.getDay() + 6) % 7 // 0 = Monday
    if (wd >= 5) continue
    const iso = toISODate(d)
    const week = role === 'student' ? studentWeek : teacherWeek
    week[wd].forEach(([pair, sid, type, room], idx) => {
      const gList = teacherGroupFor[sid] ?? ['g-p221']
      const gid = role === 'student' ? 'g-p221' : gList[(pair + wd) % gList.length]
      const course = (groups.find((g) => g.id === gid)?.course ?? 2) as Course
      const bell = bellsFor(course)[pair - 1]
      const lesson: Lesson = {
        id: `${role}-${iso}-${pair}`,
        date: iso,
        pair,
        start: bell.start,
        end: bell.end,
        halves: bell.halves,
        lunch: bell.lunch,
        course,
        subjectId: sid,
        subject: subjectName(sid),
        type,
        teacher: role === 'student' ? subjectTeacher(sid) : 'Жумабеков Е.С.',
        room,
        groupId: gid,
        groupName: groups.find((g) => g.id === gid)?.name ?? '3F-1',
      }
      // deterministic substitution: Wednesday's DB lab and every 2nd Friday lesson
      if (!regular && role === 'student' && ((wd === 2 && idx === 2) || (wd === 4 && idx === 0))) {
        lesson.substitution = {
          originalTeacher: lesson.teacher,
          note: 'Замена преподавателя',
        }
        lesson.teacher = 'Ахметов Б.К.'
      }
      if (!regular && role === 'student' && wd === 3 && idx === 2) {
        lesson.room = '204'
        lesson.substitution = { note: 'Перенос в другую аудиторию' }
      }
      out.push(lesson)
    })
  }
  return out
}

/** Public-facing prototype uses the real group codes but synthetic lessons.
 * Keep the existing mock directory and group IDs intact for other modules. */
export function buildGroupLessons(groupName: string, from: Date, days: number): Lesson[] {
  const existing = groups.find(g => g.name === groupName)
  const course = (Number(groupName[0]) || 2) as Course
  const gid = existing?.id ?? `schedule-${groupName}`
  const shift = Number(groupName.slice(-1)) - 1
  const template = existing ? groupWeek(existing.id) :
    (groupName.includes('D') ? accountingWeek : studentWeek).slice(0, 5).map((_, i, w) => w[(i + shift) % 5])
  const out: Lesson[] = []
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i)
    const wd = (d.getDay() + 6) % 7
    if (wd >= 5) continue
    const date = toISODate(d)
    for (const [pair, sid, type, room] of template[wd] ?? []) {
      const bell = bellsFor(course)[pair - 1]
      out.push({
        id: `${gid}-${date}-${pair}`, date, pair, start: bell.start, end: bell.end,
        halves: bell.halves, lunch: bell.lunch, course, subjectId: sid, subject: subjectName(sid),
        type, room, teacher: accountingSubjects.find(s => s.id === sid)?.teacher ?? subjectTeacher(sid),
        groupId: gid, groupName,
      })
    }
  }
  return out
}

export function currentWeekStart() {
  return startOfWeek(new Date())
}

/* ---------------- Announcements ---------------- */

const now = Date.now()
const daysAgo = (n: number) => new Date(now - n * 86400000 - 2 * 3600000).toISOString()

export const announcements: Announcement[] = [
  {
    id: 'a-1',
    title: 'Изменение графика промежуточной аттестации',
    excerpt: 'Зимняя сессия для 2–3 курсов начинается на неделю позже. Обновлённое расписание экзаменов доступно в разделе «Расписание».',
    body: 'Уважаемые студенты! В связи с корректировкой учебного плана зимняя промежуточная аттестация для 2–3 курсов переносится на одну неделю. Обновлённое расписание экзаменов уже доступно в разделе «Расписание». Консультации проводятся по прежнему графику. По вопросам обращайтесь к кураторам групп.',
    category: 'important',
    pinned: true,
    author: { name: 'Абдиева Д.', position: 'Учебная часть' },
    publishedAt: daysAgo(0),
    audience: 'Все студенты',
  },
  {
    id: 'a-2',
    title: 'Открыта регистрация на хакатон JIHC Code Week',
    excerpt: 'Команды по 3–4 человека, 48 часов, задачи от преподавателей IT-отделения. Регистрация до конца недели.',
    body: 'Приглашаем студентов всех курсов принять участие во внутреннем хакатоне JIHC Code Week. Формат: команды по 3–4 человека, 48 часов работы над задачами от преподавателей IT-отделения. Регистрация открыта до конца недели у кураторов групп.',
    category: 'event',
    pinned: false,
    author: { name: 'Жумабеков Е.С.', position: 'IT-отделение' },
    publishedAt: daysAgo(1),
    audience: 'Все студенты',
    imageUrl: 'hackathon',
  },
  {
    id: 'a-3',
    title: '3F-1: перенос лабораторной по базам данных',
    excerpt: 'Лабораторная работа №6 переносится на среду, аудитория Лаб. 3. Подготовьте ER-диаграммы заранее.',
    body: 'Лабораторная работа №6 по дисциплине «Базы данных» переносится на среду, 4 пара, аудитория Лаб. 3. Подготовьте ER-диаграммы по варианту заранее — они понадобятся в начале занятия.',
    category: 'group',
    pinned: false,
    author: { name: 'Касымова А.Б.', position: 'Преподаватель' },
    publishedAt: daysAgo(2),
    audience: '3F-1',
  },
  {
    id: 'a-4',
    title: 'Обновлён читальный зал библиотеки',
    excerpt: 'После ремонта читальный зал снова открыт: 40 рабочих мест, розетки у каждого стола и тихая зона.',
    body: 'После ремонта читальный зал библиотеки снова работает. Доступно 40 рабочих мест, розетки у каждого стола и отдельная тихая зона для самостоятельной подготовки. Режим работы: будни с 9:00 до 18:00.',
    category: 'academic',
    pinned: false,
    author: { name: 'Пресс-служба', position: 'JIHC' },
    publishedAt: daysAgo(4),
    audience: 'Все',
    imageUrl: 'library',
  },
  {
    id: 'a-5',
    title: 'Консультации перед сессией',
    excerpt: 'Преподаватели публикуют график консультаций по дисциплинам. Проверьте расписание своей группы.',
    body: 'Преподаватели опубликовали график консультаций перед сессией. Расписание консультаций отображается в разделе «Расписание» с пометкой «Консультация».',
    category: 'academic',
    pinned: false,
    author: { name: 'Учебная часть', position: 'JIHC' },
    publishedAt: daysAgo(5),
    audience: 'Все студенты',
  },
  {
    id: 'a-6',
    title: 'Дни открытых дверей для абитуриентов',
    excerpt: 'Студенты-волонтёры могут записаться в команду встречи гостей у своих кураторов.',
    body: 'Колледж проводит дни открытых дверей для абитуриентов. Студенты, желающие стать волонтёрами и провести экскурсии по лабораториям, могут записаться у кураторов.',
    category: 'news',
    pinned: false,
    author: { name: 'Пресс-служба', position: 'JIHC' },
    publishedAt: daysAgo(8),
    audience: 'Все',
    imageUrl: 'campus',
  },
]

export const events: CollegeEvent[] = [
  { id: 'e-1', title: 'Хакатон JIHC Code Week', date: toISODate(addDays(new Date(), 3)), time: '10:00', place: 'Коворкинг, 2 этаж', category: 'academic' },
  { id: 'e-2', title: 'Встреча с IT-компаниями региона', date: toISODate(addDays(new Date(), 6)), time: '14:00', place: 'Актовый зал', category: 'career' },
  { id: 'e-3', title: 'Новогодний концерт', date: toISODate(addDays(new Date(), 9)), time: '16:00', place: 'Актовый зал', category: 'culture' },
  { id: 'e-4', title: 'Турнир по волейболу', date: toISODate(addDays(new Date(), 12)), time: '15:00', place: 'Спортзал', category: 'sport' },
]

export const notifications: AppNotification[] = [
  { id: 'n-1', kind: 'grade', title: 'Новая оценка', text: 'Веб-программирование — 92/100, лабораторная №7', createdAt: new Date(now - 40 * 60000).toISOString(), read: false },
  { id: 'n-2', kind: 'schedule', title: 'Замена в расписании', text: 'Базы данных, ср, 4 пара — Ахметов Б.К.', createdAt: new Date(now - 3 * 3600000).toISOString(), read: false },
  { id: 'n-3', kind: 'attendance', title: 'Отмечено опоздание', text: 'Высшая математика, 3 пара', createdAt: new Date(now - 26 * 3600000).toISOString(), read: true },
]
