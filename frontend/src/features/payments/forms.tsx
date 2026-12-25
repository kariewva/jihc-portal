import { useState } from 'react'
import { Search } from 'lucide-react'
import { CHARGE_KINDS, type AccountRow } from '@/core/ops/payments'
import type { ChargeKind } from '@/core/db'
import { isoDay, plusDays } from '@/core/kit'
import { Button } from '@/components/ui/Button'
import { Checkbox, Field, Input, Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { useLabels } from '@/features/work/labels'
import { FULL_FORM, Note, SheetPick, Table, useAct, useFormat, useL } from '@/features/work/ui'
import { clockNow } from '@/utils/clock'
import { readSheet, sheetDate, sheetMoney } from '@/utils/sheet'
import { FilterPicks, useFilter } from './kit'

export function ChargeForm({ rows, onClose, onDone }: { rows: AccountRow[]; onClose: () => void; onDone: () => void }) {
  const L = useL()
  const labels = useLabels()
  const { money } = useFormat()
  const { act, busy } = useAct(onDone)
  const [kind, setKind] = useState<ChargeKind>('tuition')
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [dueDate, setDueDate] = useState(plusDays(isoDay(clockNow()), 14))
  const [picked, setPicked] = useState<Set<string>>(new Set())
  // tuition is for fee-paying students, the dormitory fee for residents
  const fits = rows.filter((r) => (kind !== 'tuition' || r.funding === 'paid') && (kind !== 'dorm' || r.dorm))
  const filter = useFilter(fits)
  const chosen = fits.filter((r) => picked.has(r.studentId))
  const all = filter.shown.length > 0 && filter.shown.every((r) => picked.has(r.studentId))
  const toggle = (ids: string[], on: boolean) => {
    const n = new Set(picked)
    ids.forEach((i) => (on ? n.add(i) : n.delete(i)))
    setPicked(n)
  }
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={L('Новое начисление', 'Жаңа есептеу', 'New charge')}
      footer={
        <Button
          variant="solid"
          loading={busy}
          disabled={!chosen.length}
          onClick={async () => {
            if (
              await act(
                'payAddCharges',
                { studentIds: chosen.map((r) => r.studentId), kind, title, amount: Number(amount), dueDate },
                L(`Начислено: ${chosen.length}`, `Есептелді: ${chosen.length}`, `Charged: ${chosen.length}`),
              )
            )
              onClose()
          }}
        >
          {L(`Начислить (${chosen.length})`, `Есептеу (${chosen.length})`, `Charge (${chosen.length})`)}
        </Button>
      }
    >
      <div className="space-y-4">
        <div className={FULL_FORM}>
          <Field label={L('За что', 'Не үшін', 'What for')} htmlFor="ch-kind">
            <Select id="ch-kind" value={kind} onChange={(e) => setKind(e.target.value as ChargeKind)}>
              {CHARGE_KINDS.map((k) => (
                <option key={k} value={k}>
                  {labels.charge[k]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={L('Назначение', 'Мақсаты', 'Purpose')} htmlFor="ch-title">
            <Input id="ch-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={L('Обучение, 2 семестр', 'Оқу ақысы, 2 семестр', 'Tuition, semester 2')} />
          </Field>
          <Field label={L('Сумма каждому, ₸', 'Әрқайсысына сома, ₸', 'Amount each, ₸')} htmlFor="ch-sum">
            <Input id="ch-sum" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label={L('Оплатить до', 'Төлеу мерзімі', 'Pay by')} htmlFor="ch-due">
            <Input id="ch-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
        </div>
        {chosen.length > 0 && Number(amount) > 0 && (
          <p className="tabular text-[15px]">
            {chosen.length} × {money(Number(amount))} = <b className="font-semibold">{money(chosen.length * Number(amount))}</b>
          </p>
        )}
        <div>
          <Input
            icon={<Search />}
            value={filter.f.q}
            onChange={(e) => filter.set({ q: e.target.value })}
            aria-label={L('Поиск', 'Іздеу', 'Search')}
            placeholder={L('Фамилия или номер договора', 'Тегі немесе шарт нөмірі', 'Surname or contract number')}
          />
          <div className="mt-1">
            <FilterPicks filter={filter} status />
          </div>
        </div>
        <Checkbox
          checked={all}
          onChange={(on) =>
            toggle(
              filter.shown.map((r) => r.studentId),
              on,
            )
          }
          label={L(`Выбрать всех в списке (${filter.shown.length})`, `Тізімдегі барлығын таңдау (${filter.shown.length})`, `Select everyone listed (${filter.shown.length})`)}
        />
        <div className="scrollbar-thin max-h-64 space-y-2 overflow-y-auto rounded-[12px] border border-line p-3">
          {filter.shown.map((r) => (
            <Checkbox key={r.studentId} checked={picked.has(r.studentId)} onChange={(on) => toggle([r.studentId], on)} label={`${r.fullName} · ${r.groupName}`} />
          ))}
        </div>
      </div>
    </Modal>
  )
}

/** finds the columns by their names, so the accounting program may keep its own order */
const COLUMN = { key: /иин|жсн|iin|договор|шарт|contract/i, debt: /долг|задолж|қарыз|debt|остат/i, due: /срок|дата|мерзім|due/i }
export function ImportForm({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const L = useL()
  const { money } = useFormat()
  const toast = useToast()
  const { act, busy } = useAct()
  const [file, setFile] = useState<{ name: string; rows: { key: string; debt: number; dueDate?: string }[] } | null>(null)
  const [check, setCheck] = useState<Awaited<ReturnType<typeof run>>>()
  function run(f: NonNullable<typeof file>, apply: boolean) {
    return act('payImport', { fileName: f.name, rows: f.rows, apply })
  }
  const load = async (f: File) => {
    try {
      const [head = [], ...lines] = await readSheet(f)
      const at = (re: RegExp) => head.findIndex((h) => re.test(h))
      const [key, debt, due] = [at(COLUMN.key), at(COLUMN.debt), at(COLUMN.due)]
      if (key < 0 || debt < 0)
        return toast({
          kind: 'error',
          title: L('Нет столбцов «ИИН» или «Договор» и «Долг»', '«ЖСН» немесе «Шарт» және «Қарыз» бағандары жоқ', 'The columns “IIN” or “Contract” and “Debt” are missing'),
        })
      const next = { name: f.name, rows: lines.map((l) => ({ key: l[key] ?? '', debt: sheetMoney(l[debt]), dueDate: due < 0 ? undefined : sheetDate(l[due]) })) }
      setFile(next)
      setCheck(await run(next, false))
    } catch {
      toast({ kind: 'error', title: L('Файл не читается. Подойдут .xlsx и .csv', 'Файл оқылмайды. .xlsx және .csv жарайды', 'The file cannot be read. Use .xlsx or .csv') })
    }
  }
  const bad = check ? check.invalidRows.length + check.repeated.length : 0
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={L('Файл из учётной программы', 'Есеп бағдарламасынан файл', 'File from the accounting program')}
      description={L('Первая строка: «ИИН» или «Договор», «Долг», «Срок»', 'Бірінші жол: «ЖСН» немесе «Шарт», «Қарыз», «Мерзім»', 'First row: “IIN” or “Contract”, “Debt”, “Due”')}
      footer={
        check &&
        !check.applied && (
          <Button
            variant="solid"
            loading={busy}
            disabled={!check.changes.length || bad > 0}
            onClick={async () => {
              if (file && (await run(file, true))) {
                toast({ kind: 'success', title: L('Долги обновлены', 'Қарыздар жаңартылды', 'Debts updated') })
                onDone()
                onClose()
              }
            }}
          >
            {L(`Применить (${check.changes.length})`, `Қолдану (${check.changes.length})`, `Apply (${check.changes.length})`)}
          </Button>
        )
      }
    >
      <div className="space-y-4">
        <SheetPick
          label={
            file?.name ??
            L(
              'Перетащите файл или выберите его. До проверки ничего не меняется.',
              'Файлды сүйреңіз немесе таңдаңыз. Тексеруге дейін ештеңе өзгермейді.',
              'Drop a file or choose one. Nothing changes until you apply it.',
            )
          }
          onPick={load}
        />
        {check && (
          <>
            <p className="text-[14px]">
              {L(
                `Прочитано строк: ${check.read}. Изменится долгов: ${check.changes.length}.`,
                `Оқылған жол: ${check.read}. Өзгеретін қарыз: ${check.changes.length}.`,
                `Rows read: ${check.read}. Debts that change: ${check.changes.length}.`,
              )}
            </p>
            {check.notFound.length > 0 && (
              <Note tone="warning">
                {L('Не нашли в портале, строки пропустим: ', 'Порталда табылмады, жолдар өткізіледі: ', 'Not found in the portal, these rows are skipped: ')}
                {check.notFound.slice(0, 10).join(', ')}
                {check.notFound.length > 10 && ` +${check.notFound.length - 10}`}
              </Note>
            )}
            {bad > 0 && (
              <Note tone="error">
                {L('Исправьте в файле: неверная сумма или повтор у ', 'Файлда түзетіңіз: сома қате немесе қайталанған: ', 'Fix in the file: a wrong amount or a repeat for ')}
                {[...check.invalidRows, ...check.repeated].slice(0, 10).join(', ')}
              </Note>
            )}
            {check.changes.length > 0 && (
              <Table min={420} head={[L('Студент', 'Студент', 'Student'), L('Было', 'Болған', 'Before'), L('Станет', 'Болады', 'After')]}>
                {check.changes.slice(0, 100).map((c) => (
                  <tr key={c.studentId}>
                    <td>{c.fullName}</td>
                    <td className="tabular">{money(c.before)}</td>
                    <td className="tabular font-semibold">{money(c.after)}</td>
                  </tr>
                ))}
              </Table>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}
