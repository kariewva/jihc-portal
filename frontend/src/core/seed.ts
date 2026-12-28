/** Fictional demo records for the core. People, sums and dates are made up; nothing here is real college data. */
import { buildGroupLessons, demoUsers, events, femaleTutor, groups, studentsByGroup } from '@/mocks/data'
import type { Role, User } from '@/types'
import type { ChargeRow, LessonChangeRow, LessonTopicRow, PaymentRow, SlotRow, StudentRow, UserRow } from './db'
import type { Seed } from './memoryStore'
import { groupBy, isoDay, mondayOf, plusDays, short } from './kit'

const SPARE_TEACHERS = ['Ахметов Б.К.', 'Есенова М.Т.', 'Калиев С.Д.', 'Мусина Г.Р.']
const APPLICANTS = ['Ахметов Данияр', 'Оспанова Айым', 'Ли Максим', 'Серикова Дильназ']
const TOPICS: Record<string, string[]> = {
  's-web': ['Семантическая разметка', 'Адаптивная вёрстка', 'Компоненты и состояние', 'Работа с API'],
  's-db': ['Реляционная модель', 'Запросы SQL', 'Связи и ключи', 'Нормализация'],
  's-math': ['Пределы функций', 'Производные', 'Интегралы', 'Линейные уравнения'],
  's-eng': ['Техническая лексика', 'Деловая переписка', 'Описание проекта', 'Презентация'],
  's-kaz': ['Работа с текстом', 'Профессиональная лексика', 'Грамматика', 'Письменная речь'],
  's-os': ['Файловая система', 'Управление процессами', 'Оперативная память', 'Права доступа'],
  's-pe': ['Общая физическая подготовка', 'Командные упражнения', 'Координация', 'Спортивные игры'],
}
const SPARE_ROOMS = ['208', '211', '304', '309']

/** The weekly template without clashes: a taken teacher or room is swapped for a spare one */
function seedSlots(monday: string): SlotRow[] {
  const [y, m, d] = monday.split('-').map(Number)
  const out: SlotRow[] = []
  for (const g of groups) {
    for (const l of buildGroupLessons(g.name, new Date(y, m - 1, d), 5)) {
      const weekday = (Date.parse(l.date) - Date.parse(monday)) / 86400000
      const same = out.filter((s) => s.weekday === weekday && s.pair === l.pair)
      const pick = (want: string, used: string[], spare: string[]) => (used.includes(want) ? (spare.find((x) => !used.includes(x)) ?? want) : want)
      out.push({
        id: `slot-${g.id}-${weekday}-${l.pair}`, groupName: g.name, weekday, pair: l.pair, subject: l.subject, subjectId: l.subjectId, type: l.type,
        teacher: pick(l.teacher, same.map((s) => s.teacher), SPARE_TEACHERS), room: l.room === 'Спортзал' ? l.room : pick(l.room, same.map((s) => s.room), SPARE_ROOMS),
      })
    }
  }
  return out
}

/** the topics of three weeks, in order: two that have passed and the current one; what comes next is still to be written */
function seedTopics(slots: SlotRow[], monday: string): LessonTopicRow[] {
  return groups.flatMap((g) =>
    Object.entries(TOPICS).flatMap(([subjectId, titles]) => {
      const week = slots.filter((s) => s.groupName === g.name && s.subjectId === subjectId).sort((a, b) => a.weekday - b.weekday || a.pair - b.pair)
      const lessons = [-14, -7, 0].flatMap((shift) => week.map((s) => ({ date: plusDays(monday, shift + s.weekday), pair: s.pair, byName: s.teacher })))
      return lessons.map((l, i) => ({ id: `tp-${g.id}-${l.date}-${l.pair}`, groupId: g.id, subjectId, ...l, topic: titles[Math.floor((i * titles.length) / lessons.length)] }))
    }),
  )
}

/** one substitute and one change of room in this week of the demo group */
function seedChanges(slots: SlotRow[], monday: string): LessonChangeRow[] {
  const free = (weekday: number, pair: number, key: 'teacher' | 'room', from: string[]) => from.find((x) => !slots.some((s) => s.weekday === weekday && s.pair === pair && s[key] === x))
  return [
    { id: 'lc-1', date: plusDays(monday, 2), groupName: '3F-1', pair: 4, kind: 'substitute', teacher: free(2, 4, 'teacher', SPARE_TEACHERS), byName: 'Ибраева С.' },
    { id: 'lc-2', date: plusDays(monday, 3), groupName: '3F-1', pair: 3, kind: 'room', room: free(3, 3, 'room', SPARE_ROOMS), byName: 'Ибраева С.' },
  ]
}

export const DEMO_STUDENT = 'g-p221-st-17'
/** the demo parent can add the second child with this code */
export const DEMO_CODE = 'JIHC2026'

export function buildSeed(now: Date): Seed {
  const today = isoDay(now)
  const at = (days: number, h = 9) => new Date(Date.parse(today) + days * 86400000 + (h - 5) * 3600000).toISOString()
  const on = (days: number) => plusDays(today, days)
  const users: UserRow[] = [
    ...Object.values(demoUsers), femaleTutor,
    { ...femaleTutor, id: 'u-tu-nur', firstName: 'Гульмира', lastName: 'Нурланова', email: 'nurlanova@college.test' },
    { ...demoUsers.tutor, id: 'u-tu-bek', firstName: 'Дархан', lastName: 'Беков', email: 'bekov@college.test' },
    ...APPLICANTS.map((name, i): User => ({ id: `u-ap-10${i + 1}`, role: 'applicant', lastName: name.split(' ')[0], firstName: name.split(' ')[1], email: `applicant${i + 1}@college.test`, gender: i % 2 ? 'female' : 'male' })),
  ].map((u) => ({
    id: u.id, role: u.role as Role, firstName: u.firstName, lastName: u.lastName, middleName: u.middleName, email: u.email, gender: u.gender, position: u.position, status: 'active',
    permissions: u.role === 'teacher' ? ['books'] : [],
  }))
  users.push(
    { id: 'u-demo-invited', firstName: 'Алия', lastName: 'Исаева', email: 'invited@college.test', role: 'office', status: 'invited', permissions: [] },
    { id: 'u-demo-blocked', firstName: 'Данияр', lastName: 'Нуров', email: 'blocked@college.test', role: 'librarian', status: 'blocked', permissions: [] },
  )
  const students: StudentRow[] = groups.flatMap((g, gi) =>
    studentsByGroup[g.id].map((s, i) => {
      const paid = s.id !== DEMO_STUDENT ? (i + gi) % 3 !== 0 : true
      const last = s.fullName.split(' ')[0]
      return {
        id: s.id, userId: s.id === DEMO_STUDENT ? demoUsers.student.id : undefined, fullName: s.fullName, gender: s.gender!, groupId: s.groupId, funding: paid ? 'paid' : 'grant',
        contractNo: paid ? `Д-${2027 - g.course}-${String(gi * 30 + i + 1).padStart(3, '0')}` : undefined, dormRoom: s.id === DEMO_STUDENT ? '214' : i % 2 === 0 || i % 5 === 1 ? `${s.gender === 'male' ? 1 : 2}${String(1 + ((gi * 9 + i) % 20)).padStart(2, '0')}` : undefined,
        average: s.average!, attendanceRate: s.attendanceRate!, birthDate: `${2012 - g.course - 1}-${String((i % 12) + 1).padStart(2, '0')}-${String(((i * 7) % 27) + 1).padStart(2, '0')}`,
        iin: `00000${gi}0${String(i + 1).padStart(5, '0')}`, citizenship: 'Казахстан', address: `Тараз, ул. Демонстрационная, ${gi * 30 + i + 1}`, phone: `+7 700 000 0${gi} ${String(i).padStart(2, '0')}`,
        school: `Школа №${(i % 30) + 1}`, parentName: s.id === DEMO_STUDENT ? 'Сапаров Ермек' : `${last.replace(/а$/, '')} Асхат`, parentPhone: `+7 701 000 0${gi} ${String(i).padStart(2, '0')}`, parentWork: 'Не указано',
      }
    }),
  )
  const of = (g: number, i: number) => students.find((s) => s.id === `${groups[g].id}-st-${i}`)!

  /* accounting: tuition in two parts, dormitory for residents */
  const charges: ChargeRow[] = []
  const payments: PaymentRow[] = []
  students.forEach((s, i) => {
    const add = (kind: ChargeRow['kind'], title: string, amount: number, due: number, paidPart: number) => {
      const c: ChargeRow = { id: `ch-${charges.length + 1}`, studentId: s.id, kind, title, amount, dueDate: on(due), createdBy: 'Смагулова Ж.', createdAt: at(-100) }
      charges.push(c)
      if (paidPart > 0) {
        const method = (['transfer', 'cash', 'card'] as const)[i % 3]
        payments.push({ id: `pay-${payments.length + 1}`, receiptNo: 1000 + payments.length + 1, chargeId: c.id, studentId: s.id, amount: Math.round(amount * paidPart), method, paidOn: on(Math.min(-1, due - 3 - (i % 20))), recordedBy: 'Смагулова Ж.', recordedAt: at(Math.min(-1, due - 3 - (i % 20))) })
      }
    }
    if (s.funding === 'paid') {
      add('tuition', 'Обучение, 1 семестр', 180000, -75, i % 23 === 4 ? 0.5 : 1)
      add('tuition', 'Обучение, 2 семестр', 180000, i % 11 === 3 ? -10 : 6, s.id === DEMO_STUDENT ? 0 : i % 5 === 2 ? 0 : i % 7 === 1 ? 0.5 : 1)
    }
    if (s.dormRoom) add('dorm', 'Общежитие, декабрь', 15000, 9, s.id === DEMO_STUDENT || i % 6 === 5 ? 0 : 1)
  })

  const demo = of(0, 17)
  const boy = of(1, 3) // lives with the boys' tutor
  const slots = seedSlots(mondayOf(today))
  const nextMonday = plusDays(mondayOf(today), 7)
  const lines = [...groupBy(slots, (s) => `${s.groupName}|${s.subject}`).values()].map((list, i) => {
    const [s] = list
    const count = (t: string) => list.filter((x) => x.teacher === t).length
    const teacher = [...new Set(list.map((x) => x.teacher))].sort((a, b) => count(b) - count(a))[0]
    const autumn = list.length * 2 * 18
    return { id: `wl-${i + 1}`, subject: s.subject, groupId: groups.find((g) => g.name === s.groupName)!.id, teacher, autumn: i === 1 ? autumn + 36 : autumn, spring: autumn, plan: autumn * 2 + (i === 5 ? 36 : 0) }
  })
  const staffRoom = demoUsers.teacher.id
  /** a deadline never falls on a weekend */
  const due = (n: number) => { const d = new Date(on(n)).getUTCDay(); return on(n + (d === 6 ? 2 : d === 0 ? 1 : 0)) }
  const task = (id: string, g: number, subjectId: string, subject: string, teacher: string, title: string, instructions: string, from: number, to: number) => ({
    id, groupId: groups[g].id, subjectId, subject, teacherId: teacher === 'Жумабеков Е.С.' ? staffRoom : undefined, teacher, title, instructions, assignedOn: on(from), dueOn: due(to),
  })
  const roomNames = [...new Set([...slots.map((s) => s.room), ...SPARE_ROOMS])]

  return {
    users,
    groups: groups.map((g) => ({ id: g.id, name: g.name, course: g.course, specialty: g.specialty, curator: g.curator, curatorId: g.id === 'g-p221' ? demoUsers.teacher.id : undefined, tutorMaleId: g.tutors?.male.id, tutorFemaleId: g.tutors?.female.id })),
    students,
    parentLinks: [{ id: 'pl-1', parentId: demoUsers.parent.id, studentId: demo.id, relation: 'father' }],
    parentCodes: [{ id: 'pc-1', studentId: of(2, 17).id, code: DEMO_CODE, expiresAt: at(3) }],
    charges,
    payments,
    paymentImports: [{ id: 'pi-1', fileName: 'dolgi-demo.xlsx', rowsCount: students.filter((s) => s.funding === 'paid').length, changed: 9, notFound: 0, authorName: 'Смагулова Ж.', at: at(-4, 11) }],
    leaves: [
      { id: 'lv-1', studentId: demo.id, from: on(1), to: on(3), reason: 'День рождения бабушки', consent: 'pending', decision: 'pending', createdAt: at(-1) },
      { id: 'lv-2', studentId: boy.id, from: on(1), to: on(2), reason: 'Семейные обстоятельства', consent: 'yes', decision: 'pending', createdAt: at(-2) },
      { id: 'lv-3', studentId: of(3, 1).id, from: on(-4), to: on(-1), reason: 'Поездка домой', consent: 'yes', decision: 'yes', leftAt: at(-4), createdAt: at(-6) },
    ],
    presence: [],
    excuses: [{ id: 'ex-1', studentId: demo.id, from: on(-6), to: on(-6), reason: 'Приём у врача', status: 'pending', authorId: demoUsers.parent.id, createdAt: at(-5) }],
    appeals: [
      { id: 'ap-dorm-1', studentId: boy.id, topic: 'dorm', room: boy.dormRoom, body: 'Можно ли перенести вечернюю активность в спортивный зал?', status: 'new', createdAt: at(-1, 18) },
      { id: 'ap-dorm-2', studentId: demo.id, topic: 'dorm', room: demo.dormRoom, body: 'Где можно получить запасной ключ от комнаты?', status: 'new', createdAt: at(-2, 17) },
      { id: 'ap-1', studentId: demo.id, topic: 'repair', room: '305', body: 'Не работает проектор, третий день пары идут без экрана.', status: 'new', createdAt: at(-1, 12) },
      { id: 'ap-2', studentId: demo.id, topic: 'study', body: 'Можно ли пересдать рубежный контроль по математике?', status: 'answered', answer: 'Да, подойдите к преподавателю до конца недели.', createdAt: at(-8) },
    ],
    tickets: [
      { id: 'tk-1', title: 'Сломан замок двери', category: 'repair', room: '210', description: 'Дверь не закрывается на ключ.', authorId: staffRoom, authorName: 'Жумабеков Е.', fromStudent: false, status: 'new', createdAt: at(-1, 10) },
      { id: 'tk-2', title: 'Нужен HDMI-кабель', category: 'equipment', room: '305', description: '', authorId: demoUsers.deputy.id, authorName: 'Ибраева С.', fromStudent: false, status: 'new', createdAt: at(-2) },
      { id: 'tk-3', title: 'Не работает кондиционер', category: 'repair', room: '214', description: '', authorId: staffRoom, authorName: 'Жумабеков Е.', fromStudent: false, assignee: 'Сейткали А.', status: 'work', createdAt: at(-9) },
      { id: 'tk-4', title: 'Настроить Wi-Fi', category: 'tech', room: 'Лаб. 2', description: '', authorId: staffRoom, authorName: 'Жумабеков Е.', fromStudent: false, assignee: 'Сейткали А.', status: 'done', createdAt: at(-5) },
      { id: 'tk-5', title: 'Заменить лампы', category: 'repair', room: 'Актовый зал', description: '', authorId: demoUsers.admin.id, authorName: 'Абдиева Д.', fromStudent: false, assignee: 'Сейткали А.', status: 'closed', createdAt: at(-8), closedAt: at(-6) },
    ],
    certificates: [
      { id: 'ct-1', number: 1, studentId: demo.id, kind: 'study', lang: 'ru', copies: 1, place: 'По месту требования', status: 'ready', createdAt: at(-3) },
      { id: 'ct-2', number: 2, studentId: demo.id, kind: 'transcript', lang: 'en', copies: 1, status: 'new', createdAt: at(-1) },
      { id: 'ct-3', number: 3, studentId: of(2, 1).id, kind: 'military', lang: 'kz', copies: 1, status: 'new', createdAt: at(-1, 15) },
    ],
    files: [],
    applications: [
      ...(['review', 'review', 'returned', 'accepted'] as const).map((status, i) => ({
        id: `app-${i + 1}`, userId: `u-ap-10${i + 1}`, status, step: 5, fullName: APPLICANTS[i], birthDate: `2011-0${i + 2}-1${i}`, gender: (i % 2 ? 'female' : 'male') as 'female' | 'male', iin: `00000900000${i + 1}`, phone: `+7 702 000 00 0${i}`,
        address: `Тараз, ул. Примерная, ${i + 1}`, school: `Школа №${i + 5}`, specialty: i % 2 ? 'Учёт и аудит' : 'Информационные технологии', funding: (i === 1 ? 'grant' : 'paid') as 'grant' | 'paid', parentName: ['Ахметов Серик', 'Оспанов Нурлан', 'Ли Виктор', 'Сериков Болат'][i], parentPhone: `+7 702 000 10 0${i}`, parentWork: 'Не указано',
        documents: Object.fromEntries((['id', 'school', 'medical', 'photo'] as const).slice(0, status === 'returned' ? 3 : 4).map((k) => [k, { fileId: `demo-${k}`, original: status === 'accepted' }])), consent: true,
        comment: status === 'returned' ? 'Приложите фото 3×4' : undefined, submittedAt: at(-i - 1),
      })),
    ],
    govTransfers: [],
    books: [
      { id: 'bk-1', title: 'Чистый код', author: 'Р. Мартин', year: 2018, copies: 6 }, { id: 'bk-2', title: 'Бухгалтерский учёт', author: 'Учебник', year: 2022, copies: 25 },
      { id: 'bk-3', title: 'Алгоритмы', author: 'Учебное пособие', year: 2020, copies: 30 }, { id: 'bk-4', title: 'Налоги и налогообложение', author: 'Учебник', year: 2023, copies: 1 },
    ],
    loans: [
      { id: 'ln-1', bookId: 'bk-1', studentId: demo.id, issuedOn: on(-28), dueOn: on(3) }, { id: 'ln-2', bookId: 'bk-3', studentId: of(1, 4).id, issuedOn: on(-50), dueOn: on(-6) },
      { id: 'ln-3', bookId: 'bk-4', studentId: of(2, 5).id, issuedOn: on(-10), dueOn: on(20) },
    ],
    careRecords: [
      { id: 'cr-1', studentId: of(0, 1).id, kind: 'psych', type: 'consult', day: on(-3), body: 'Демонстрационная запись. Настоящих сведений здесь нет.', authorId: demoUsers.psychologist.id, flagUntil: on(25) },
      { id: 'cr-2', studentId: of(0, 5).id, kind: 'medical', type: 'visit', day: on(-2), body: 'Демонстрационная запись. Настоящих сведений здесь нет.', authorId: demoUsers.medic.id },
    ],
    exemptions: [{ id: 'em-1', studentId: of(0, 5).id, scope: 'pe', from: on(-2), to: on(8), authorId: demoUsers.medic.id }],
    workload: lines,
    teacherNorms: [...new Set(lines.map((l) => l.teacher))].map((teacher, i) => {
      const year = lines.filter((l) => l.teacher === teacher).reduce((a, l) => a + l.autumn + l.spring, 0)
      return { id: `tn-${i + 1}`, teacher, norm: i % 4 === 1 ? year - 36 : i % 4 === 2 ? year + 54 : year }
    }),
    approvals: [{ id: 'workload', kind: 'workload', status: 'draft' }, { id: 'timetable', kind: 'timetable', status: 'sent', byName: 'Ибраева С.', at: at(-2) }],
    weeks: [plusDays(nextMonday, -14), plusDays(nextMonday, -7)].map((monday, i) => ({ id: `wk-${i}`, monday, confirmedBy: 'Ибраева С.', confirmedAt: at(-10 + i * 5) })),
    teacherAbsences: [{ id: 'ta-1', teacher: 'Касымова А.Б.', from: plusDays(nextMonday, 1), to: plusDays(nextMonday, 1), reason: 'Командировка' }],
    slots,
    lessonChanges: seedChanges(slots, mondayOf(today)),
    rooms: [
      ...roomNames.map((name, i) => ({
        id: `rm-${i + 1}`, name, kind: (name === 'Спортзал' ? 'sport' : name.startsWith('Лаб') ? 'computer' : 'class') as 'sport' | 'computer' | 'class', capacity: name === 'Спортзал' ? 60 : 26,
        responsibleId: ['305', 'Лаб. 2'].includes(name) ? staffRoom : demoUsers.admin.id, opens: '08:00', closes: '20:00',
      })),
      { id: 'rm-hall', name: 'Актовый зал', kind: 'hall', capacity: 120, responsibleId: demoUsers.deputy.id, deputyId: staffRoom, opens: '08:00', closes: '20:00' },
    ],
    roomBookings: [
      { id: 'rb-1', roomId: 'rm-hall', date: on(2), start: '15:00', end: '17:00', purpose: 'Репетиция концерта', authorId: demoUsers.student.id, authorName: 'Сапарова А.', status: 'pending' },
      { id: 'rb-2', roomId: 'rm-hall', date: on(3), start: '15:00', end: '16:30', purpose: 'Хор', authorId: demoUsers.librarian.id, authorName: 'Сейтова А.', status: 'approved' },
    ],
    reports: [
      { id: 'rp-1', name: 'Пропуски больше 15%', dataset: 'attendance', min: 15, roles: ['teacher', 'tutor', 'deputy', 'director'], authorName: 'Ибраева С.' },
      { id: 'rp-2', name: 'Отстающие студенты', dataset: 'grades', min: 70, roles: ['teacher', 'deputy', 'director'], authorName: 'Ибраева С.' },
      { id: 'rp-3', name: 'Должники по оплате', dataset: 'payments', min: 1, roles: ['accountant', 'director'], authorName: 'Смагулова Ж.' },
      { id: 'rp-4', name: 'Заявки старше недели', dataset: 'tickets', min: 7, roles: ['facilities', 'director'], authorName: 'Жаксыбеков М.' },
    ],
    audit: [{ id: 'au-1', at: at(-4, 11), actorId: demoUsers.accountant.id, actorName: short('Смагулова Жанар'), action: 'payment.import', entity: 'import', entityId: 'pi-1', details: 'dolgi-demo.xlsx: 9' }],
    notices: [
      { id: 'nt-1', userId: demoUsers.parent.id, category: 'requests', title: 'Отпуск домой', text: 'Сапарова А. просит отпустить домой', link: '/app/family', createdAt: at(-1) },
      { id: 'nt-2', userId: demoUsers.student.id, category: 'requests', title: 'Справка готова', text: 'Заберите в учебной части', link: '/app/certificates', createdAt: at(-1) },
      { id: 'nt-3', userId: demoUsers.teacher.id, category: 'requests', title: 'Новое обращение', text: 'Сапарова А.: Не работает проектор', link: '/app/curator', createdAt: at(-1, 12) },
    ],
    settings: [],
    homework: [
      task('hw-1', 0, 's-web', 'Веб-программирование', 'Жумабеков Е.С.', 'Адаптивная вёрстка', 'Сверстайте страницу каталога для телефона и компьютера. Приложите снимок экрана.', -4, 3),
      task('hw-2', 0, 's-db', 'Базы данных', 'Касымова А.Б.', 'Нормализация', 'Приведите таблицу заказов к третьей нормальной форме.', -3, 1),
      task('hw-3', 0, 's-eng', 'Профессиональный английский', 'Ли Е.В.', 'Описание проекта', 'Опишите свой проект на английском, 150–200 слов.', -2, 5),
      task('hw-4', 0, 's-math', 'Высшая математика', 'Омаров Н.Т.', 'Интегралы', 'Решите задачи 12–18 из раздела «Определённый интеграл».', -11, -5),
      task('hw-5', 0, 's-web', 'Веб-программирование', 'Жумабеков Е.С.', 'Семантическая разметка', 'Замените div на подходящие теги и объясните выбор.', -14, -7),
      task('hw-6', 1, 's-web', 'Веб-программирование', 'Жумабеков Е.С.', 'Компоненты и состояние', 'Соберите список задач с добавлением и удалением.', -5, 2),
    ],
    homeworkAnswers: [
      { id: 'ha-1', homeworkId: 'hw-5', studentId: demo.id, text: 'Заменила div на header, nav, main и article: так страницу понимают поиск и программы чтения с экрана.', submittedAt: at(-9), feedback: 'Хорошо. Добавьте подписи к картинкам.', reviewedAt: at(-6) },
      { id: 'ha-2', homeworkId: 'hw-1', studentId: of(0, 2).id, text: 'Готово: на телефоне карточки в один столбец, на компьютере в три.', submittedAt: at(-1) },
      { id: 'ha-3', homeworkId: 'hw-1', studentId: of(0, 9).id, text: 'Сделано на сетке, меню сворачивается на узком экране.', submittedAt: at(-1, 15) },
      { id: 'ha-4', homeworkId: 'hw-6', studentId: of(1, 3).id, text: 'Список работает, удаление по кнопке.', submittedAt: at(-2) },
    ],
    events: events.map((e, i) => {
      const by = [demoUsers.teacher, demoUsers.deputy, demoUsers.director, demoUsers.tutor][i]
      return { ...e, date: plusDays(today, 3 * (i + 1)), capacity: [50, 80, 30, 32][i], authorId: by.id, authorName: short(`${by.lastName} ${by.firstName}`) }
    }),
    lessonTopics: seedTopics(slots, mondayOf(today)),
    eventSeats: events.flatMap((e, i) => students.filter((s) => s.id !== demo.id).slice(i, i + [18, 25, 30, 12][i]).map((s) => ({ id: `${e.id}-${s.id}`, eventId: e.id, studentId: s.id, at: at(-1) }))),
    // the demo keeps these in its own services; seedStudy fills them for the backend
    grades: [], gradeChanges: [], works: [], attendance: [], announcements: [], visits: Array.from({length: 6}, (_, i) => on(i - 6)).flatMap((date, i) => users.filter((u, j) => u.status === 'active' && (i + j) % 4 !== 0).map(u => ({id: `visit-${u.id}-${date}`, userId:u.id, date}))), spaces: [], spaceBookings: [], plan: [], lifePosts: [],
  }
}

