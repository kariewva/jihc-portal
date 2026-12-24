import { useState } from 'react'
import { FileUp, UserX } from 'lucide-react'
import { isoDay, plusDays } from '@/core/kit'
import type { SlotImport } from '@/core/ops/college'
import type { OpResult } from '@/core/routes'
import type { Lesson } from '@/types'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { FULL_FORM, Loaded, Note, Row, Rows, Section, SheetPick, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { useI18n } from '@/locales'
import { cn, formatDate } from '@/utils'
import { clockNow } from '@/utils/clock'
import { readSheet } from '@/utils/sheet'

type WeekData = OpResult<'week'>

export default function WeekPage() {
  const L = useL()
  const { locale } = useI18n()
  const { day } = useFormat()
  const { user } = useAuth()
  const canEdit = user?.role === 'deputy'
  const weeks = useOp('weeks')
  const [monday, setMonday] = useState('')
  const current = monday || weeks.data?.find((w) => !w.confirmed && w.monday >= isoDay(clockNow()))?.monday || weeks.data?.[1]?.monday || ''
  const week = useOp('week', { monday: current }, !current)
  const { act, busy } = useAct(weeks.reload, week.reload)
  const [group, setGroup] = useState('')
  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [form, setForm] = useState<'absence' | 'import' | null>(null)
  const refresh = () => { weeks.reload(); week.reload() }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:w-72">
          <Select value={current} onChange={(e) => setMonday(e.target.value)} aria-label={L('Неделя', 'Апта', 'Week')}>
            {weeks.data?.map((w) => <option key={w.monday} value={w.monday}>{day(w.monday)} – {day(plusDays(w.monday, 4))}{w.confirmed ? L(', подтверждена', ', бекітілген', ', confirmed') : ''}</option>)}
          </Select>
        </div>
        <div className="flex flex-wrap gap-2">
          {['deputy', 'office', 'admin'].includes(user?.role ?? '') && <Button size="sm" variant="outline" icon={<FileUp className="size-4" />} onClick={() => setForm('import')}>{L('Загрузить расписание', 'Кестені жүктеу', 'Load a timetable')}</Button>}
          {canEdit && <Button size="sm" variant="outline" icon={<UserX className="size-4" />} onClick={() => setForm('absence')}>{L('Преподаватель отсутствует', 'Оқытушы жоқ', 'A teacher is away')}</Button>}
        </div>
      </div>
      <Loaded state={week}>
        {(w) => {
          const groups = [...new Set(w.lessons.map((l) => l.groupName))].sort()
          const shown = group || groups[0]
          return (
            <>
              <Section title={w.confirmed ? L('Неделя подтверждена', 'Апта бекітілген', 'The week is confirmed') : w.blocking ? L(`Нужно решить: ${w.blocking}`, `Шешу керек: ${w.blocking}`, `To resolve: ${w.blocking}`) : L('Можно подтверждать', 'Бекітуге болады', 'Ready to confirm')}
                hint={w.confirmed ? `${w.confirmed.confirmedBy}, ${day(w.confirmed.confirmedAt)}` : L('Пока неделя не подтверждена, расписание предварительное', 'Апта бекітілгенше кесте алдын ала', 'Until it is confirmed, the timetable is preliminary')}
                action={canEdit && !w.confirmed && <Button size="sm" loading={busy} disabled={w.blocking > 0} onClick={() => act('confirmWeek', { monday: w.monday }, L('Неделя подтверждена', 'Апта бекітілді', 'Week confirmed'))}>{L('Подтвердить неделю', 'Аптаны бекіту', 'Confirm the week')}</Button>}>
                <Issues week={w} canEdit={canEdit} onPick={setLesson} />
              </Section>
              <Section title={L('Расписание', 'Кесте', 'Timetable')} hint={canEdit ? L('Нажмите на урок, чтобы поставить замену, сменить кабинет или отменить', 'Ауыстыру, кабинетті өзгерту немесе болдырмау үшін сабақты басыңыз', 'Click a lesson to substitute, move or cancel it') : undefined}
                action={<div className="w-32"><Select value={shown} onChange={(e) => setGroup(e.target.value)} aria-label={L('Группа', 'Топ', 'Group')}>{groups.map((g) => <option key={g}>{g}</option>)}</Select></div>}>
                <div className="grid gap-4 md:grid-cols-5 md:gap-3">
                  {Array.from({ length: 5 }, (_, i) => plusDays(w.monday, i)).map((date) => (
                    <div key={date} className="min-w-0 space-y-2">
                      <h3 className="text-[13px] font-semibold capitalize">{formatDate(date, locale, { weekday: 'short', day: 'numeric', month: 'short' })}</h3>
                      {w.lessons.filter((l) => l.date === date && l.groupName === shown).map((l) => (
                        <button key={l.id} disabled={!canEdit || date < isoDay(clockNow())} onClick={() => setLesson(l)} className={cn('w-full rounded-[10px] border border-line p-2.5 text-left text-[13px] enabled:hover:border-bright', l.substitution && 'border-warning/40 bg-warning-soft', l.cancelled && 'bg-error-soft line-through')}>
                          <span className="tabular block text-[12px] text-muted">{l.pair}. {l.start}</span>
                          <span className="block wrap-anywhere font-medium">{l.subject}</span>
                          <span className="block text-[12.5px] text-muted">{l.teacher}, {l.room}</span>
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </Section>
              {lesson && <LessonForm lesson={lesson} week={w} onClose={() => setLesson(null)} onDone={refresh} />}
            </>
          )
        }}
      </Loaded>
      {form === 'absence' && <AbsenceForm teachers={[...new Set(week.data?.lessons.map((l) => l.teacher) ?? [])].sort()} onClose={() => setForm(null)} onDone={refresh} />}
      {form === 'import' && <ImportForm onClose={() => setForm(null)} onDone={refresh} />}
    </div>
  )
}

function Issues({ week: w, canEdit, onPick }: { week: WeekData; canEdit: boolean; onPick: (l: Lesson) => void }) {
  const L = useL()
  const { day } = useFormat()
  if (!w.issues.length) return <p className="text-[14px] text-muted">{L('Замечаний нет', 'Ескерту жоқ', 'No remarks')}</p>
  return (
    <Rows>
      {w.issues.map((i, n) => {
        if (i.kind === 'hours') return <Row key={n} title={L(`${i.groupName}: ${i.subject}, ${i.have} ч из ${i.need}`, `${i.groupName}: ${i.subject}, ${i.need} сағаттан ${i.have}`, `${i.groupName}: ${i.subject}, ${i.have} of ${i.need} hours`)}><Badge>{L('Меньше нагрузки', 'Жүктемеден аз', 'Below the workload')}</Badge></Row>
        const l = i.lesson
        const what = i.kind === 'absent' ? L(`${l.teacher} отсутствует: ${i.reason}`, `${l.teacher} жоқ: ${i.reason}`, `${l.teacher} is away: ${i.reason}`)
          : i.kind === 'teacher' ? L(`${l.teacher} в двух группах: ${l.groupName} и ${i.other}`, `${l.teacher} екі топта: ${l.groupName} және ${i.other}`, `${l.teacher} has two groups: ${l.groupName} and ${i.other}`)
            : L(`Кабинет ${l.room} занят дважды: ${l.groupName} и ${i.other}`, `${l.room} кабинеті екі рет алынған: ${l.groupName} және ${i.other}`, `Room ${l.room} is taken twice: ${l.groupName} and ${i.other}`)
        return <Row key={n} title={what} meta={`${day(l.date)}, ${l.start} · ${l.groupName}, ${l.subject}`}>{canEdit && <Button size="sm" variant="secondary" onClick={() => onPick(l)}>{L('Решить', 'Шешу', 'Resolve')}</Button>}</Row>
      })}
    </Rows>
  )
}

function LessonForm({ lesson: l, week: w, onClose, onDone }: { lesson: Lesson; week: WeekData; onClose: () => void; onDone: () => void }) {
  const L = useL()
  const { day } = useFormat()
  const rooms = useOp('rooms')
  const { act, busy } = useAct(onDone)
  const [kind, setKind] = useState<'substitute' | 'room' | 'cancel'>('substitute')
  const same = w.lessons.filter((x) => x.date === l.date && x.pair === l.pair && !x.cancelled)
  const free = [...new Set(w.lessons.map((x) => x.teacher))].filter((t) => t !== l.teacher && !same.some((x) => x.teacher === t)).sort()
  const freeRooms = (rooms.data ?? []).filter((r) => !same.some((x) => x.room === r.name))
  const [teacher, setTeacher] = useState(free[0] ?? '')
  const [room, setRoom] = useState('')
  return (
    <Modal open onClose={onClose} title={l.subject} description={`${l.groupName}, ${day(l.date)}, ${l.start} · ${l.teacher}, ${l.room}`}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act('changeLesson', { date: l.date, groupName: l.groupName, pair: l.pair, kind, teacher, room: room || freeRooms[0]?.name }, L('Изменено, группа получит уведомление', 'Өзгертілді, топқа хабарлама барады', 'Changed, the group is notified'))) onClose() }}>
        <div className={FULL_FORM}>
          <Field label={L('Что сделать', 'Не істеу керек', 'What to do')} htmlFor="wk-kind"><Select id="wk-kind" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}><option value="substitute">{L('Поставить замену', 'Ауыстыру қою', 'Substitute the teacher')}</option><option value="room">{L('Сменить кабинет', 'Кабинетті ауыстыру', 'Change the room')}</option><option value="cancel">{L('Отменить урок', 'Сабақты болдырмау', 'Cancel the lesson')}</option></Select></Field>
          {kind === 'substitute' && <Field label={L('Кто заменит', 'Кім ауыстырады', 'Who teaches')} htmlFor="wk-t" hint={L('Только свободные на этой паре', 'Осы сабақта бос оқытушылар ғана', 'Only those free at that time')}><Select id="wk-t" value={teacher} onChange={(e) => setTeacher(e.target.value)}>{free.map((t) => <option key={t}>{t}</option>)}</Select></Field>}
          {kind === 'room' && <Field label={L('Кабинет', 'Кабинет', 'Room')} htmlFor="wk-r"><Select id="wk-r" value={room || freeRooms[0]?.name} onChange={(e) => setRoom(e.target.value)}>{freeRooms.map((r) => <option key={r.id}>{r.name}</option>)}</Select></Field>}
        </div>
        <Button type="submit" loading={busy} variant={kind === 'cancel' ? 'danger' : 'primary'}>{L('Применить', 'Қолдану', 'Apply')}</Button>
      </form>
    </Modal>
  )
}
function AbsenceForm({ teachers, onClose, onDone }: { teachers: string[]; onClose: () => void; onDone: () => void }) {
  const L = useL()
  const { act, busy } = useAct(onDone)
  const now = isoDay(clockNow())
  const [f, setF] = useState({ teacher: teachers[0] ?? '', from: now, to: now, reason: '' })
  return (
    <Modal open onClose={onClose} title={L('Преподаватель отсутствует', 'Оқытушы жоқ', 'A teacher is away')} description={L('Его уроки появятся в списке на замену', 'Сабақтары ауыстыру тізімінде шығады', 'Their lessons appear in the list to resolve')}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act('addTeacherAbsence', f, L('Записано', 'Жазылды', 'Saved'))) onClose() }}>
        <div className={FULL_FORM}>
          <Field label={L('Преподаватель', 'Оқытушы', 'Teacher')} htmlFor="ab-t"><Select id="ab-t" value={f.teacher} onChange={(e) => setF({ ...f, teacher: e.target.value })}>{teachers.map((t) => <option key={t}>{t}</option>)}</Select></Field>
          <Field label={L('Причина', 'Себебі', 'Reason')} htmlFor="ab-r"><Input id="ab-r" required value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
          <Field label={L('С', 'Бастап', 'From')} htmlFor="ab-f"><Input id="ab-f" type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
          <Field label={L('По', 'Дейін', 'To')} htmlFor="ab-to"><Input id="ab-to" type="date" min={f.from} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
        </div>
        <Button type="submit" loading={busy}>{L('Записать', 'Жазу', 'Save')}</Button>
      </form>
    </Modal>
  )
}

const DAYS = [/^(пн|понед|дс|дүй|mon|1$)/i, /^(вт|втор|сс|сей|tue|2$)/i, /^(ср|сред|сәр|wed|3$)/i, /^(чт|четв|бс|бей|thu|4$)/i, /^(пт|пятн|жм|жұм|fri|5$)/i]
const COLUMNS = { groupName: /групп|топ|group/i, weekday: /день|күн|day/i, pair: /пара|жұп|урок|pair/i, subject: /предмет|дисц|пән|subject/i, teacher: /препод|учит|оқыт|teacher/i, room: /каб|ауд|room/i }
function ImportForm({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const L = useL()
  const toast = useToast()
  const { act, busy } = useAct()
  const [rows, setRows] = useState<SlotImport[]>([])
  const [check, setCheck] = useState<OpResult<'importSlots'>>()
  const why = { group: L('нет такой группы', 'мұндай топ жоқ', 'no such group'), room: L('нет такого кабинета', 'мұндай кабинет жоқ', 'no such room'), time: L('неверный день или пара', 'күн немесе жұп қате', 'wrong day or pair'), empty: L('пустой предмет или преподаватель', 'пән немесе оқытушы бос', 'no subject or teacher'), clash: L('накладка', 'қабаттасу', 'clash') }
  const load = async (f: File) => {
    try {
      const [head = [], ...lines] = await readSheet(f)
      const at = Object.fromEntries(Object.entries(COLUMNS).map(([k, re]) => [k, head.findIndex((h) => re.test(h))])) as Record<keyof typeof COLUMNS, number>
      if (Object.values(at).some((i) => i < 0)) return toast({ kind: 'error', title: L('Нужны столбцы: Группа, День, Пара, Предмет, Преподаватель, Кабинет', 'Бағандар керек: Топ, Күн, Жұп, Пән, Оқытушы, Кабинет', 'Columns needed: Group, Day, Pair, Subject, Teacher, Room') })
      const next = lines.map((l) => ({ groupName: l[at.groupName] ?? '', weekday: DAYS.findIndex((re) => re.test(l[at.weekday] ?? '')), pair: Number(l[at.pair]), subject: l[at.subject] ?? '', teacher: l[at.teacher] ?? '', room: l[at.room] ?? '' }))
      setRows(next)
      setCheck(await act('importSlots', { rows: next }))
    } catch {
      toast({ kind: 'error', title: L('Файл не читается. Подойдут .xlsx и .csv', 'Файл оқылмайды. .xlsx және .csv жарайды', 'The file cannot be read. Use .xlsx or .csv') })
    }
  }
  return (
    <Modal open onClose={onClose} title={L('Загрузить расписание', 'Кестені жүктеу', 'Load a timetable')} description={L('Заменит недельное расписание групп, которые есть в файле', 'Файлдағы топтардың апталық кестесін ауыстырады', 'Replaces the weekly timetable of the groups in the file')}
      footer={check && <Button loading={busy} disabled={check.errors.length > 0} onClick={async () => { if (await act('importSlots', { rows, apply: true }, L('Расписание загружено', 'Кесте жүктелді', 'Timetable loaded'))) { onDone(); onClose() } }}>{L(`Загрузить уроков: ${check.good}`, `Сабақ жүктеу: ${check.good}`, `Load ${check.good} lessons`)}</Button>}>
      <div className="space-y-4">
        <SheetPick label={L('Столбцы: Группа, День, Пара, Предмет, Преподаватель, Кабинет', 'Бағандар: Топ, Күн, Жұп, Пән, Оқытушы, Кабинет', 'Columns: Group, Day, Pair, Subject, Teacher, Room')} onPick={load} />
        {check && check.errors.length > 0 && <Note tone="error">{check.errors.slice(0, 12).map((e) => <span key={`${e.row}${e.kind}`} className="block">{L(`Строка ${e.row}`, `${e.row}-жол`, `Row ${e.row}`)}: {why[e.kind]} ({e.value})</span>)}</Note>}
      </div>
    </Modal>
  )
}
