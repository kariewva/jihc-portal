import { useState } from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { Loaded, Section, Table, useFormat, useL, useOp } from '@/features/work/ui'

/** Who did what: read by the administrator and the director */
export default function AuditPage() {
  const L = useL()
  const { moment } = useFormat()
  const state = useOp('auditLog')
  const [q, setQ] = useState('')
  const actions: Record<string, string> = {
    'payment.create': L('Записал оплату', 'Төлемді жазды', 'Recorded a payment'), 'payment.refund': L('Вернул оплату', 'Төлемді қайтарды', 'Refunded a payment'), 'payment.import': L('Загрузил файл долгов', 'Қарыз файлын жүктеді', 'Loaded a debt file'), 'payment.remind': L('Разослал напоминания', 'Ескерту жіберді', 'Sent reminders'), 'charge.create': L('Начислил', 'Есептеді', 'Added a charge'), 'charge.cancel': L('Отменил начисление', 'Есептеуді жойды', 'Cancelled a charge'),
    'care.open': L('Открыл закрытую запись', 'Жабық жазбаны ашты', 'Opened a closed record'), 'care.create': L('Создал закрытую запись', 'Жабық жазба жасады', 'Added a closed record'), 'care.unflag': L('Снял отметку внимания', 'Назар белгісін алды', 'Removed a flag'), 'gov.open': L('Открыл данные для госсистемы', 'Мемлекеттік жүйе деректерін ашты', 'Opened data for a state system'), 'gov.export': L('Выгрузил группу', 'Топты жүктеді', 'Exported a group'), 'gov.transfer': L('Отметил перенос', 'Көшіруді белгіледі', 'Marked a transfer'),
    'application.open': L('Открыл анкету', 'Сауалнаманы ашты', 'Opened a form'), 'application.accepted': L('Принял анкету', 'Сауалнаманы қабылдады', 'Accepted a form'), 'application.returned': L('Вернул анкету', 'Сауалнаманы қайтарды', 'Returned a form'), 'application.rejected': L('Отклонил анкету', 'Сауалнамадан бас тартты', 'Declined a form'), 'application.enrol': L('Зачислил по приказу', 'Бұйрықпен қабылдады', 'Enrolled by order'), 'family.link': L('Привязал ребёнка', 'Баланы қосты', 'Linked a child'),
    'grade.change': L('Исправил оценку', 'Бағаны түзетті', 'Corrected a grade'), 'year.move': L('Перевёл группы на новый год', 'Топтарды жаңа жылға көшірді', 'Moved groups to the new year'),
    'lesson.substitute': L('Поставил замену', 'Ауыстыру қойды', 'Substituted a teacher'), 'lesson.room': L('Сменил кабинет', 'Кабинетті ауыстырды', 'Changed a room'), 'lesson.cancel': L('Отменил урок', 'Сабақты болдырмады', 'Cancelled a lesson'), 'week.confirm': L('Подтвердил неделю', 'Аптаны бекітті', 'Confirmed a week'), 'teacher.absence': L('Записал отсутствие', 'Болмауын жазды', 'Recorded an absence'), 'timetable.import': L('Загрузил расписание', 'Кестені жүктеді', 'Loaded a timetable'),
    'workload.save': L('Изменил нагрузку', 'Жүктемені өзгертті', 'Changed the workload'), 'workload.remove': L('Удалил нагрузку', 'Жүктемені жойды', 'Removed workload'), 'approval.send': L('Отправил на утверждение', 'Бекітуге жіберді', 'Sent for approval'), 'approval.approve': L('Утвердил', 'Бекітті', 'Approved'), 'approval.return': L('Вернул на доработку', 'Толықтыруға қайтарды', 'Returned'),
    'room.save': L('Изменил помещение', 'Бөлмені өзгертті', 'Changed a room record'), 'user.reset.request': L('Запросил сброс пароля (демо)', 'Құпиясөзді қалпына келтіруді сұрады (демо)', 'Requested a password reset (demo)'), 'user.password': L('Выдал временный пароль', 'Уақытша құпиясөз берді', 'Gave a temporary password'), 'user.save': L('Изменил права', 'Құқықтарды өзгертті', 'Changed rights'), 'catalogs.save': L('Изменил справочники', 'Анықтамалықтарды өзгертті', 'Changed catalogues'), 'report.export': L('Скачал отчёт', 'Есепті жүктеді', 'Downloaded a report'),
  }
  return (
    <Section title={L('Журнал действий', 'Әрекеттер журналы', 'Activity log')} hint={L('Записи нельзя изменить или удалить', 'Жазбаларды өзгертуге немесе жоюға болмайды', 'Entries cannot be changed or removed')}>
      <div className="my-4 max-w-md"><Input icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} placeholder={L('Кто или что', 'Кім немесе не', 'Who or what')} aria-label={L('Поиск', 'Іздеу', 'Search')} /></div>
      <Loaded state={state} empty={L('Записей нет', 'Жазбалар жоқ', 'No entries')}>
        {(rows) => (
          <Table stack head={[L('Когда', 'Қашан', 'When'), L('Кто', 'Кім', 'Who'), L('Действие', 'Әрекет', 'Action'), L('Подробности', 'Толығырақ', 'Details')]}>
            {rows.filter((r) => `${r.actorName} ${actions[r.action] ?? r.action} ${r.details ?? ''}`.toLowerCase().includes(q.trim().toLowerCase())).map((r) => <tr key={r.id}><td className="tabular whitespace-nowrap">{moment(r.at)}</td><td>{r.actorName}</td><td className="font-medium">{actions[r.action] ?? r.action}</td><td className="wrap-anywhere text-muted">{r.details}</td></tr>)}
          </Table>
        )}
      </Loaded>
    </Section>
  )
}

