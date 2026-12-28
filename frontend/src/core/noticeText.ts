import type { Locale } from '@/types'

/** Notices are stored in Russian and told in the language of the reader. What people typed stays as it is. */
const TITLES: Record<string, [kz: string, en: string]> = {
  'Изменение в расписании': ['Кестеде өзгеріс', 'Timetable change'],
  'Ждёт утверждения': ['Бекітуді күтуде', 'Waiting for approval'],
  'Утверждено директором': ['Директор бекітті', 'Approved by the director'],
  'Возвращено директором': ['Директор қайтарды', 'Returned by the director'],
  'Новое начисление': ['Жаңа есептеу', 'New charge'],
  'Оплата принята': ['Төлем қабылданды', 'Payment received'],
  'Напоминание об оплате': ['Төлем туралы ескерту', 'Payment reminder'],
  'Новая анкета': ['Жаңа сауалнама', 'New application'],
  'Решение по анкете': ['Сауалнама бойынша шешім', 'Decision on your application'],
  'Вы зачислены': ['Сіз қабылдандыңыз', 'You are enrolled'],
  'Бронь кабинета': ['Кабинет брондау', 'Room booking'],
  'Бронь согласована': ['Брондау келісілді', 'Booking approved'],
  'Бронь отклонена': ['Брондау қабылданбады', 'Booking declined'],
  'Бронь снята: в кабинете урок': ['Брондау алынды: кабинетте сабақ', 'Booking dropped: the room has a lesson'],
  'Нужно внимание': ['Назар аудару керек', 'Needs attention'],
  Освобождение: ['Босату', 'Exemption'],
  'Отпуск домой': ['Үйге демалыс', 'Going home'],
  'Причина пропуска': ['Сабақ босату себебі', 'Reason for an absence'],
  'Новое обращение': ['Жаңа өтініш', 'New request'],
  'Куратор ответил': ['Куратор жауап берді', 'The curator answered'],
  'Обращение передано в хозчасть': ['Өтініш шаруашылық бөліміне берілді', 'Your request went to facilities'],
  'Новая заявка': ['Жаңа өтінім', 'New repair request'],
  'Заявка обновлена': ['Өтінім жаңартылды', 'Request updated'],
  'Заказана справка': ['Анықтамаға тапсырыс берілді', 'Certificate ordered'],
  'Справка готова': ['Анықтама дайын', 'Certificate ready'],
  'В справке отказано': ['Анықтамадан бас тартылды', 'Certificate refused'],
  'Новая оценка': ['Жаңа баға', 'New grade'],
  'Отмечен пропуск': ['Сабақ босату белгіленді', 'Marked absent'],
  'Отмечено опоздание': ['Кешігу белгіленді', 'Marked late'],
  'Приглашение на совместное мероприятие': ['Бірлескен іс-шараға шақыру', 'Invitation to a joint event'],
  'Приглашение принято': ['Шақыру қабылданды', 'Invitation accepted'],
  'Приглашение отклонено': ['Шақырудан бас тартылды', 'Invitation declined'],
  'Совместное мероприятие отменено': ['Бірлескен іс-шара болмайды', 'Joint event cancelled'],
  'Мероприятие перенесено': ['Іс-шара ауыстырылды', 'Event moved'],
  'Мероприятие отменено': ['Іс-шара болмайды', 'Event cancelled'],
  'Новое задание': ['Жаңа тапсырма', 'New homework'],
  'Сдана работа': ['Жұмыс тапсырылды', 'Work handed in'],
  'Работа проверена': ['Жұмыс тексерілді', 'Work reviewed'],
  'Новое объявление': ['Жаңа хабарландыру', 'New announcement'],
}
const PHRASES: [ru: RegExp, kz: string, en: string][] = [
  [/^(\S+) приглашает (\S+): (.+)$/, '$1 $2 тобын шақырады: $3', '$1 invites $2: $3'],
  [/^Нагрузка преподавателей$/, 'Оқытушылар жүктемесі', 'Teachers’ workload'],
  [/^Расписание семестра$/, 'Семестр кестесі', 'Semester timetable'],
  [/^Документы приняты$/, 'Құжаттар қабылданды', 'Documents accepted'],
  [/^Заберите в учебной части$/, 'Оқу бөлімінен алыңыз', 'Collect it at the academic office'],
  [/^Родитель не дал согласия$/, 'Ата-ана келіспеді', 'The parent did not agree'],
  [/^Родитель отпускает: (.+)$/, 'Ата-ана жібереді: $1', 'The parent agrees: $1'],
  [/^(?:Воспитатель|Тьютор) отпустил домой$/, 'Тьютор үйге жіберді', 'The tutor allowed it'],
  [/^(?:Воспитатель|Тьютор) отказал в отпуске$/, 'Тьютор рұқсат бермеді', 'The tutor refused'],
  [/^Куратор принял причину как уважительную$/, 'Куратор себепті дәлелді деп қабылдады', 'The curator accepted the reason'],
  [/^Куратор не принял причину$/, 'Куратор себепті қабылдамады', 'The curator did not accept the reason'],
  [/^(\S+ \S+) просит отпустить домой$/, '$1 үйге жіберуді сұрайды', '$1 asks to go home'],
  [/^(\S+ \S+) просит отпустить домой (.+)$/, '$1 үйге жіберуді сұрайды: $2', '$1 asks to go home: $2'],
  [/^Группа (.+), приказ (.+)$/, '$1 тобы, $2 бұйрық', 'Group $1, order $2'],
  [/^К оплате (.+), срок (.+)$/, 'Төлеуге $1, мерзімі $2', '$1 due by $2'],
  [/^(.+): (\d+ ₸), до (.+)$/, '$1: $2, $3 дейін', '$1: $2, due $3'],
  [/^(.+): (\d+ ₸), квитанция №(.+)$/, '$1: $2, №$3 түбіртек', '$1: $2, receipt No. $3'],
  [/^(.+), (\d) пара: (.+)$/, '$1, $2-сабақ: $3', '$1, period $2: $3'],
]
/** 2026-12-25 → 25.12 */
const dates = (s: string) => s.replace(/\b\d{4}-(\d{2})-(\d{2})\b/g, '$2.$1')

export function noticeText<T extends { title: string; text: string }>(n: T, locale: Locale): T {
  const text = dates(n.text)
  if (locale === 'ru') return { ...n, text }
  const i = locale === 'kz' ? 0 : 1
  const hit = PHRASES.find(([re]) => re.test(text))
  return { ...n, title: TITLES[n.title]?.[i] ?? n.title, text: hit ? text.replace(hit[0], hit[i + 1] as string) : text }
}
