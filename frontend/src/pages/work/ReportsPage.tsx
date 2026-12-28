import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, Save, X } from 'lucide-react'
import type { Dataset, ReportRow } from '@/core/db'
import { datasetsFor } from '@/core/ops/office'
import type { OpInput, OpResult } from '@/core/routes'
import { Button, IconButton } from '@/components/ui/Button'
import { Field, Input, Select } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/AuthProvider'
import { Loaded, Section, Table, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { downloadCsv } from '@/utils/sheet'

const START: Record<Dataset, string> = { attendance: '15', grades: '70', payments: '1', tickets: '7', library: '1' }

export default function ReportsPage() {
  const L = useL()
  const { money, day } = useFormat()
  const { user } = useAuth()
  const role = user!.role
  const allowed = datasetsFor(role)
  const [params] = useSearchParams()
  const requested = params.get('dataset') as Dataset
  const initial = allowed.includes(requested) ? requested : allowed[0]
  const saved = useOp('reports')
  const groups = useOp('groupPicker')
  const { act, busy } = useAct(saved.reload)
  const [f, setF] = useState<{ dataset: Dataset; min: string; groupId: string }>({ dataset: initial, min: START[initial], groupId: params.get('group') ?? '' })
  const [name, setName] = useState('')
  // the first report is on the screen at once: an empty page says nothing
  const [ask, setAsk] = useState<OpInput<'runReport'>>({ dataset: f.dataset, min: Number(f.min), groupId: f.groupId || undefined })
  const answer = useOp('runReport', ask)
  const result = answer.data
  const names: Record<Dataset, string> = { attendance: L('Пропуски', 'Сабақ босату', 'Absences'), grades: L('Успеваемость', 'Үлгерім', 'Grades'), payments: L('Долги по оплате', 'Төлем қарыздары', 'Payments due'), tickets: L('Заявки в хозчасть', 'Шаруашылық өтінімдері', 'Repair requests'), library: L('Невозвращённые книги', 'Қайтарылмаған кітаптар', 'Unreturned books') }
  const limit: Record<Dataset, string> = { attendance: L('Пропущено от, %', 'Босатқаны, % бастап', 'Missed from, %'), grades: L('Балл ниже', 'Баллы төмен', 'Grade below'), payments: L('Долг от, ₸', 'Қарызы, ₸ бастап', 'Due from, ₸'), tickets: L('Дней в работе от', 'Орындалу күні, бастап', 'Days open from'), library: L('Дней просрочки от', 'Кешіктірген күні, бастап', 'Days overdue from') }
  const run = (x: Pick<ReportRow, 'dataset' | 'min' | 'groupId'>) => {
    setF({ dataset: x.dataset, min: String(x.min), groupId: x.groupId ?? '' })
    setAsk({ dataset: x.dataset, min: x.min, groupId: x.groupId || undefined })
    answer.reload()
  }
  const show = (v: number, d: Dataset) => (d === 'payments' ? money(v) : d === 'attendance' ? `${v}%` : v)
  const extra = (r: OpResult<'runReport'>['rows'][number], d: Dataset) => (d === 'payments' ? day(r.extra) : (r.extra ?? ''))
  const head = result && [result.dataset === 'tickets' ? L('Место', 'Орны', 'Place') : L('Группа', 'Топ', 'Group'), result.dataset === 'tickets' ? L('Заявка', 'Өтінім', 'Request') : L('Студент', 'Студент', 'Student'), { attendance: L('Пропущено', 'Босатты', 'Missed'), grades: L('Балл', 'Балл', 'Grade'), payments: L('Долг', 'Қарыз', 'Due'), tickets: L('Дней', 'Күн', 'Days'), library: L('Дней', 'Күн', 'Days') }[result.dataset], { attendance: '', grades: '', payments: L('Срок', 'Мерзімі', 'Due date'), tickets: L('Исполнитель', 'Орындаушы', 'Assignee'), library: L('Книга', 'Кітап', 'Book') }[result.dataset]]
  const canSave = role === 'deputy' || role === 'director'
  return (
    <div className="space-y-8">
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); run({ ...f, min: Number(f.min) }) }}>
        <Field className="w-full sm:w-64" label={L('О чём', 'Не туралы', 'About')} htmlFor="rp-d"><Select id="rp-d" value={f.dataset} onChange={(e) => setF({ ...f, dataset: e.target.value as Dataset, min: START[e.target.value as Dataset] })}>{allowed.map((d) => <option key={d} value={d}>{names[d]}</option>)}</Select></Field>
        <Field className="w-[calc(50%-6px)] sm:w-44" label={limit[f.dataset]} htmlFor="rp-m"><Input id="rp-m" inputMode="numeric" required value={f.min} onChange={(e) => setF({ ...f, min: e.target.value.replace(/\D/g, '') })} /></Field>
        {f.dataset !== 'tickets' && <Field className="w-[calc(50%-6px)] sm:w-40" label={L('Группа', 'Топ', 'Group')} htmlFor="rp-g"><Select id="rp-g" value={f.groupId} onChange={(e) => setF({ ...f, groupId: e.target.value })}><option value="">{L('Все мои', 'Менің бәрі', 'All mine')}</option>{groups.data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>}
        <Button type="submit" loading={answer.loading}>{L('Показать', 'Көрсету', 'Show')}</Button>
      </form>
      {!!saved.data?.length && (
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-[15px]">
          <span className="text-muted">{L('Сохранённые:', 'Сақталғандар:', 'Saved:')}</span>
          {saved.data.map((r) => (
            <span key={r.id} className="inline-flex items-center gap-1">
              <button className="font-medium underline decoration-line underline-offset-4 hover:text-primary" title={r.authorName} onClick={() => run(r)}>{r.name}</button>
              {canSave && (role === 'director' || r.authorName === `${user!.lastName} ${user!.firstName[0]}.`) && <IconButton className="size-8" label={L(`Удалить: ${r.name}`, `Жою: ${r.name}`, `Remove: ${r.name}`)} disabled={busy} onClick={() => act('dropReport', { id: r.id }, L('Удалён', 'Жойылды', 'Removed'))}><X className="size-4" /></IconButton>}
            </span>
          ))}
        </div>
      )}
      <Section title={result ? L(`${names[result.dataset]}: ${result.rows.length}`, `${names[result.dataset]}: ${result.rows.length}`, `${names[result.dataset]}: ${result.rows.length}`) : L('Результат', 'Нәтиже', 'Result')}
        action={result && head && result.rows.length > 0 && <Button size="sm" variant="ghost" icon={<Download className="size-4" />} onClick={async () => { if (await act('logExport', { dataset: result.dataset, rows: result.rows.length })) downloadCsv(`${result.dataset}.csv`, [head, ...result.rows.map((r) => [r.group, r.name, r.value, r.extra ?? ''])]) }}>{L('Скачать для Excel', 'Excel үшін жүктеу', 'Download for Excel')}</Button>}>
        {!result && <Loaded state={answer}>{() => null}</Loaded>}
        {result && !result.rows.length && <p className="py-3 text-[15px] text-muted">{L('Под условие никто не попал', 'Шартқа ешкім сәйкес келмеді', 'Nobody fits the condition')}</p>}
        {result && head && result.rows.length > 0 && <Table stack head={head}>{result.rows.map((r, i) => <tr key={i}><td>{r.group}</td><td className="font-medium">{r.name}</td><td className="tabular">{show(r.value, result.dataset)}</td><td className="text-muted">{extra(r, result.dataset)}</td></tr>)}</Table>}
        {canSave && result && (
          <form className="mt-6 flex max-w-xl flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (await act('saveReport', { name, dataset: f.dataset, min: Number(f.min), groupId: f.groupId || undefined, roles: ['director', 'deputy'] }, L('Отчёт сохранён', 'Есеп сақталды', 'Report saved'))) setName('') }}>
            <div className="min-w-48 flex-1"><Input required value={name} onChange={(e) => setName(e.target.value)} placeholder={L('Название, чтобы сохранить', 'Сақтау үшін атауы', 'Name to save it')} aria-label={L('Название отчёта', 'Есеп атауы', 'Report name')} /></div>
            <Button type="submit" variant="outline" icon={<Save className="size-4" />}>{L('Сохранить', 'Сақтау', 'Save')}</Button>
          </form>
        )}
      </Section>
    </div>
  )
}

