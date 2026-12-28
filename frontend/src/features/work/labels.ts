import type { ChargeKind, DocKind, PayMethod, TicketRow, TicketStatus } from '@/core/db'
import type { PayStatus } from '@/core/ops/payments'
import type { Tone } from '@/components/ui/Badge'
import { useL } from './ui'

/** Names of statuses and kinds that several service screens share */
export function useLabels() {
  const L = useL()
  return {
    charge: {
      tuition: L('Обучение', 'Оқу ақысы', 'Tuition'), dorm: L('Общежитие', 'Жатақхана', 'Dormitory'), meals: L('Питание', 'Тамақтану', 'Meals'), other: L('Другое', 'Басқа', 'Other'),
    } satisfies Record<ChargeKind, string>,
    method: {
      cash: L('Наличные', 'Қолма-қол', 'Cash'), transfer: L('Банковский перевод', 'Банк аударымы', 'Bank transfer'), kaspi: 'Kaspi QR', card: L('Карта в кассе', 'Кассадағы карта', 'Card at the desk'), import: L('Из файла', 'Файлдан', 'From a file'),
    } satisfies Record<PayMethod, string>,
    pay: {
      paid: [L('Оплачено', 'Төленген', 'Paid'), 'success'], due: [L('Ждёт оплаты', 'Төлем күтуде', 'Due'), 'primary'], overdue: [L('Просрочено', 'Мерзімі өткен', 'Overdue'), 'error'],
    } satisfies Record<PayStatus, [string, Tone]>,
    ticket: {
      new: [L('Новая', 'Жаңа', 'New'), 'primary'], work: [L('В работе', 'Орындалуда', 'In progress'), 'warning'], done: [L('Сделано', 'Орындалды', 'Done'), 'success'], closed: [L('Закрыта', 'Жабылды', 'Closed'), 'neutral'],
    } satisfies Record<TicketStatus, [string, Tone]>,
    category: {
      repair: L('Ремонт', 'Жөндеу', 'Repair'), tech: L('Техника и сеть', 'Техника және желі', 'IT'), equipment: L('Оборудование', 'Жабдық', 'Equipment'),
    } satisfies Record<TicketRow['category'], string>,
    doc: {
      id: L('Удостоверение или свидетельство о рождении', 'Жеке куәлік немесе туу туралы куәлік', 'ID or birth certificate'), school: L('Аттестат', 'Аттестат', 'School certificate'),
      medical: L('Справка 075/у', '075/у анықтамасы', 'Medical form 075/u'), photo: L('Фото 3×4', '3×4 фото', 'Photo 3×4'),
    } satisfies Record<DocKind, string>,
    gender: { male: L('Мужской', 'Ер', 'Male'), female: L('Женский', 'Әйел', 'Female') },
    funding: { paid: L('Платно', 'Ақылы', 'Fee-paying'), grant: L('Грант', 'Грант', 'Grant') },
  }
}

