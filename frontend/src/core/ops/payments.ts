/** Accounting: charges, payments, debts, the file of the college accounting program. Money never passes through the portal. */
import type { ChargeKind, ChargeRow, Ctx, Funding, PaymentRow, PayMethod, StudentRow } from '../db'
import {
  audit, child, conflict, day, daysBetween, forbid, groupBy, groupNames, invalid, missing, money, newId, notify, oneOf, only, optional, parentsOf, plusDays, self, student, text, today,
} from '../kit'

export const CHARGE_KINDS = ['tuition', 'dorm', 'meals', 'other'] as const satisfies ChargeKind[]
export const PAY_METHODS = ['cash', 'transfer', 'card', 'kaspi'] as const satisfies PayMethod[]
/** a reminder goes out this many days before the date */
export const REMIND_DAYS = 7

export interface ChargeView extends ChargeRow { paid: number; left: number; overdueDays: number }
export type PayStatus = 'paid' | 'due' | 'overdue'
export interface AccountRow {
  studentId: string
  fullName: string
  groupId: string
  groupName: string
  course?: number
  funding: Funding
  dorm: boolean
  contractNo?: string
  charged: number
  paid: number
  debt: number
  status: PayStatus
  dueDate?: string
  overdueDays: number
}

export function viewCharge(c: ChargeRow, payments: PaymentRow[], now: string): ChargeView {
  const paid = payments.filter((p) => p.chargeId === c.id && !p.refundedAt).reduce((a, p) => a + p.amount, 0)
  const left = c.cancelledAt ? 0 : Math.max(0, c.amount - paid)
  return { ...c, paid, left, overdueDays: left > 0 ? Math.max(0, daysBetween(c.dueDate, now)) : 0 }
}

/** one line per student; the oldest unpaid date decides the status */
export function accountOf(s: StudentRow, groupName: string, charges: ChargeView[]): AccountRow {
  const live = charges.filter((c) => !c.cancelledAt)
  const open = live.filter((c) => c.left > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const overdueDays = Math.max(0, ...open.map((c) => c.overdueDays))
  return {
    studentId: s.id, fullName: s.fullName, groupId: s.groupId, groupName, funding: s.funding, dorm: !!s.dormRoom, contractNo: s.contractNo,
    charged: live.reduce((a, c) => a + c.amount, 0),
    paid: live.reduce((a, c) => a + c.paid, 0),
    debt: open.reduce((a, c) => a + c.left, 0),
    status: !open.length ? 'paid' : overdueDays ? 'overdue' : 'due',
    dueDate: open[0]?.dueDate, overdueDays,
  }
}

async function ledger(ctx: Ctx, where?: { studentId: string }) {
  const [charges, payments] = await Promise.all([ctx.db.list('charges', where), ctx.db.list('payments', where)])
  const now = today(ctx)
  const by = new Map<string, ChargeView[]>()
  const paid = groupBy(payments, (p) => p.chargeId)
  for (const c of charges) by.set(c.studentId, [...(by.get(c.studentId) ?? []), viewCharge(c, paid.get(c.id) ?? [], now)])
  return { by, payments }
}
export async function accounts(ctx: Ctx): Promise<AccountRow[]> {
  const [students, groups, { by }] = await Promise.all([ctx.db.list('students'), ctx.db.list('groups'), ledger(ctx)])
  const info = new Map(groups.map(g => [g.id, g]))
  return students.map((s) => ({ ...accountOf(s, info.get(s.groupId)?.name ?? '', by.get(s.id) ?? []), course: info.get(s.groupId)?.course })).sort((a, b) => a.fullName.localeCompare(b.fullName, 'ru'))
}
export const debtOf = async (ctx: Ctx, s: StudentRow) => accountOf(s, '', (await ledger(ctx, { studentId: s.id })).by.get(s.id) ?? [])

export async function overview(ctx: Ctx) {
  only(ctx, 'accountant', 'director')
  const [rows, { by, payments }, imports] = await Promise.all([accounts(ctx), ledger(ctx), ctx.db.list('paymentImports')])
  const month = today(ctx).slice(0, 7)
  const charges = [...by.values()].flat().filter((c) => !c.cancelledAt)
  const groups = [...groupBy(rows, (r) => r.groupName)].map(([group, list]) => ({
    group, debt: list.reduce((a, r) => a + r.debt, 0), debtors: list.filter((r) => r.debt > 0).length,
  }))
  return {
    paidStudents: rows.filter((r) => r.funding === 'paid').length,
    settled: rows.filter((r) => r.charged > 0 && !r.debt).length,
    debtors: rows.filter((r) => r.debt > 0).length,
    overdue: rows.filter((r) => r.status === 'overdue').length,
    debt: rows.reduce((a, r) => a + r.debt, 0),
    receivedMonth: payments.filter((p) => !p.refundedAt && p.paidOn.startsWith(month)).reduce((a, p) => a + p.amount, 0),
    kinds: CHARGE_KINDS.map((kind) => {
      const list = charges.filter((c) => c.kind === kind)
      return { kind, charged: list.reduce((a, c) => a + c.amount, 0), left: list.reduce((a, c) => a + c.left, 0) }
    }).filter((k) => k.charged > 0),
    groups: groups.filter((g) => g.debt > 0).sort((a, b) => b.debt - a.debt),
    lastImport: imports.sort((a, b) => b.at.localeCompare(a.at))[0] ?? null,
  }
}

export async function list(ctx: Ctx) {
  only(ctx, 'accountant', 'director')
  return accounts(ctx)
}

async function detail(ctx: Ctx, s: StudentRow) {
  const [names, { by, payments }] = await Promise.all([groupNames(ctx), ledger(ctx, { studentId: s.id })])
  const charges = (by.get(s.id) ?? []).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  return { account: accountOf(s, names.get(s.groupId) ?? '', charges), charges, payments: payments.sort((a, b) => b.receiptNo - a.receiptNo) }
}
export async function account(ctx: Ctx, { id }: { id: string }) {
  only(ctx, 'accountant', 'director')
  return detail(ctx, await student(ctx, id))
}
/** what a student sees about themself and a parent about a child */
export async function mine(ctx: Ctx, { studentId }: { studentId?: string }) {
  if (ctx.actor.role === 'parent') return detail(ctx, await child(ctx, studentId))
  return detail(ctx, await self(ctx))
}

export async function addCharges(ctx: Ctx, input: { studentIds: string[]; kind: ChargeKind; title: string; amount: number; dueDate: string }) {
  only(ctx, 'accountant')
  const kind = oneOf(ctx, input.kind, CHARGE_KINDS)
  const title = text(ctx, input.title, ['Назначение', 'Мақсаты', 'Purpose'], { max: 160 })
  const amount = money(ctx, input.amount)
  const dueDate = day(ctx, input.dueDate)
  const ids = Array.isArray(input.studentIds) ? [...new Set(input.studentIds)] : []
  if (!ids.length) invalid(ctx, ['Выберите хотя бы одного студента', 'Кемінде бір студентті таңдаңыз', 'Choose at least one student'])
  const students = await Promise.all(ids.map((id) => student(ctx, id)))
  if (kind === 'tuition' && students.some((s) => s.funding === 'grant')) {
    invalid(ctx, ['Обучение начисляется только студентам на платном отделении', 'Оқу ақысы тек ақылы бөлім студенттеріне есептеледі', 'Tuition is charged to fee-paying students only'])
  }
  if (kind === 'dorm' && students.some((s) => !s.dormRoom)) {
    invalid(ctx, ['Общежитие начисляется только проживающим', 'Жатақхана ақысы тек тұратындарға есептеледі', 'Dormitory fees are for residents only'])
  }
  for (const s of students) {
    const c = await ctx.db.insert('charges', { id: newId(), studentId: s.id, kind, title, amount, dueDate, createdBy: ctx.actor.name, createdAt: ctx.now.toISOString() })
    await audit(ctx, 'charge.create', 'charge', c.id, `${s.fullName}: ${amount} ₸, ${title}`)
    await notify(ctx, [s.userId, ...(await parentsOf(ctx, s.id))], 'payments', 'Новое начисление', `${title}: ${amount} ₸, до ${dueDate}`, '/app/payments')
  }
  return { added: students.length }
}
export async function cancelCharge(ctx: Ctx, { id, reason }: { id: string; reason: string }) {
  only(ctx, 'accountant')
  const why = text(ctx, reason, ['Причина', 'Себебі', 'Reason'], { min: 3, max: 250 })
  const c = (await ctx.db.get('charges', id)) ?? missing(ctx)
  if (c.cancelledAt) conflict(ctx, ['Начисление уже отменено', 'Есептеу бұрын жойылған', 'The charge is already cancelled'])
  if (viewCharge(c, await ctx.db.list('payments', { chargeId: id }), today(ctx)).paid > 0) {
    conflict(ctx, ['Сначала верните оплату по этому начислению', 'Алдымен осы есептеу бойынша төлемді қайтарыңыз', 'Refund the payments of this charge first'])
  }
  await audit(ctx, 'charge.cancel', 'charge', id, why)
  return ctx.db.update('charges', id, { cancelledAt: ctx.now.toISOString(), cancelReason: why })
}

async function record(ctx: Ctx, c: ChargeRow, amount: number, method: PayMethod, paidOn: string, comment?: string) {
  const receiptNo = Math.max(1000, ...(await ctx.db.list('payments')).map((p) => p.receiptNo)) + 1
  const p = await ctx.db.insert('payments', {
    id: newId(), receiptNo, chargeId: c.id, studentId: c.studentId, amount, method, paidOn, comment, recordedBy: ctx.actor.name, recordedAt: ctx.now.toISOString(),
  })
  await audit(ctx, 'payment.create', 'payment', p.id, `№${receiptNo}: ${amount} ₸, ${method}`)
  return p
}
export async function pay(ctx: Ctx, input: { chargeId: string; amount: number; method: PayMethod; paidOn: string; comment?: string }) {
  only(ctx, 'accountant')
  const amount = money(ctx, input.amount)
  const method = oneOf(ctx, input.method, PAY_METHODS)
  const paidOn = day(ctx, input.paidOn)
  if (paidOn > today(ctx)) invalid(ctx, ['Дата оплаты не может быть в будущем', 'Төлем күні болашақта бола алмайды', 'The payment date cannot be in the future'])
  const c = (await ctx.db.get('charges', String(input.chargeId))) ?? missing(ctx)
  const { left } = viewCharge(c, await ctx.db.list('payments', { chargeId: c.id }), today(ctx))
  if (amount > left) conflict(ctx, [`Сумма больше остатка: осталось ${left} ₸`, `Сома қалдықтан көп: ${left} ₸ қалды`, `More than is due: ${left} ₸ left`])
  const p = await record(ctx, c, amount, method, paidOn, optional(input.comment, 250))
  const s = await student(ctx, c.studentId)
  await notify(ctx, [s.userId, ...(await parentsOf(ctx, s.id))], 'payments', 'Оплата принята', `${c.title}: ${amount} ₸, квитанция №${p.receiptNo}`, '/app/payments')
  return p
}
export async function refund(ctx: Ctx, { id, reason }: { id: string; reason: string }) {
  only(ctx, 'accountant')
  const why = text(ctx, reason, ['Причина', 'Себебі', 'Reason'], { min: 3, max: 250 })
  const p = (await ctx.db.get('payments', id)) ?? missing(ctx)
  if (p.refundedAt) conflict(ctx, ['Эта оплата уже возвращена', 'Бұл төлем бұрын қайтарылған', 'This payment is already refunded'])
  await audit(ctx, 'payment.refund', 'payment', id, `№${p.receiptNo}: ${why}`)
  return ctx.db.update('payments', id, { refundedAt: ctx.now.toISOString(), refundReason: why })
}

export async function journal(ctx: Ctx) {
  only(ctx, 'accountant', 'director')
  const [payments, students, charges, names] = await Promise.all([ctx.db.list('payments'), ctx.db.list('students'), ctx.db.list('charges'), groupNames(ctx)])
  const st = new Map(students.map((s) => [s.id, s]))
  const ch = new Map(charges.map((c) => [c.id, c]))
  return payments
    .sort((a, b) => b.receiptNo - a.receiptNo)
    .map((p) => ({ ...p, fullName: st.get(p.studentId)?.fullName ?? '', groupName: names.get(st.get(p.studentId)?.groupId ?? '') ?? '', title: ch.get(p.chargeId)?.title ?? '', kind: ch.get(p.chargeId)?.kind ?? 'other' }))
}

export interface ImportRow { key: string; debt: number; dueDate?: string }
/**
 * The file says how much every student owes now. The portal brings its own balance to that number:
 * a smaller debt is recorded as a payment "from the file", a larger one as a new charge. Loading the same file twice changes nothing.
 */
export async function importFile(ctx: Ctx, input: { fileName: string; rows: ImportRow[]; apply?: boolean }) {
  only(ctx, 'accountant')
  const fileName = text(ctx, input.fileName, ['Файл', 'Файл', 'File'], { max: 200 })
  if (!Array.isArray(input.rows) || !input.rows.length || input.rows.length > 5000) {
    invalid(ctx, ['В файле нет строк со студентами', 'Файлда студенттер жолы жоқ', 'The file has no student rows'])
  }
  const [students, { by }] = await Promise.all([ctx.db.list('students'), ledger(ctx)])
  const find = new Map(students.flatMap((s) => [[s.iin, s] as const, ...(s.contractNo ? [[s.contractNo.toLowerCase(), s] as const] : [])]))
  const names = await groupNames(ctx)
  const notFound: string[] = []
  const invalidRows: string[] = []
  const repeated: string[] = []
  const seen = new Set<string>()
  const changes: { studentId: string; fullName: string; before: number; after: number; dueDate: string }[] = []
  for (const r of input.rows) {
    const key = String(r?.key ?? '').trim()
    const s = find.get(key.toLowerCase())
    if (typeof r?.debt !== 'number' || !Number.isInteger(r.debt) || r.debt < 0 || r.debt > 100_000_000) { invalidRows.push(key || '—'); continue }
    if (!s) { notFound.push(key || '—'); continue }
    if (seen.has(s.id)) { repeated.push(key); continue }
    seen.add(s.id)
    const acc = accountOf(s, names.get(s.groupId) ?? '', by.get(s.id) ?? [])
    const dueDate = r.dueDate ? day(ctx, r.dueDate) : (acc.dueDate ?? plusDays(today(ctx), 30))
    if (acc.debt !== r.debt) changes.push({ studentId: s.id, fullName: s.fullName, before: acc.debt, after: r.debt, dueDate })
  }
  if (input.apply) {
    if (invalidRows.length || repeated.length) conflict(ctx, ['Исправьте ошибки в файле и загрузите его снова', 'Файлдағы қателерді түзетіп, қайта жүктеңіз', 'Fix the errors in the file and load it again'])
    for (const c of changes) {
      if (c.after > c.before) {
        await ctx.db.insert('charges', {
          id: newId(), studentId: c.studentId, kind: 'other', title: 'По данным учётной программы', amount: c.after - c.before, dueDate: c.dueDate, createdBy: ctx.actor.name, createdAt: ctx.now.toISOString(),
        })
      } else {
        let rest = c.before - c.after
        const open = (by.get(c.studentId) ?? []).filter((x) => x.left > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        for (const charge of open) {
          const amount = Math.min(rest, charge.left)
          if (amount <= 0) break
          await record(ctx, charge, amount, 'import', today(ctx), fileName)
          rest -= amount
        }
      }
    }
    const entry = await ctx.db.insert('paymentImports', { id: newId(), fileName, rowsCount: input.rows.length, changed: changes.length, notFound: notFound.length, authorName: ctx.actor.name, at: ctx.now.toISOString() })
    await audit(ctx, 'payment.import', 'import', entry.id, `${fileName}: ${changes.length}`)
  }
  return { read: input.rows.length, notFound, invalidRows, repeated, changes, applied: !!input.apply }
}

/** Reminds every debtor whose date is near or has passed; not more than once a day */
export async function remind(ctx: Ctx) {
  only(ctx, 'accountant')
  const limit = plusDays(today(ctx), REMIND_DAYS)
  const due = (await accounts(ctx)).filter((a) => a.debt > 0 && a.dueDate! <= limit)
  const key = `remind:${today(ctx)}`
  if (await ctx.db.get('settings', key)) conflict(ctx, ['Напоминания сегодня уже отправлены', 'Ескертулер бүгін жіберілген', 'Reminders were already sent today'])
  if (due.length) await ctx.db.insert('settings', { id: key, value: due.length })
  for (const a of due) {
    const s = await student(ctx, a.studentId)
    await notify(ctx, [s.userId, ...(await parentsOf(ctx, s.id))], 'payments', 'Напоминание об оплате', `К оплате ${a.debt} ₸, срок ${a.dueDate}`, '/app/payments')
  }
  await audit(ctx, 'payment.remind', 'payment', key, String(due.length))
  return { sent: due.length }
}

/** the curator sees only that there is a debt, never the sums */
export async function statusFor(ctx: Ctx, students: StudentRow[]) {
  if (!['teacher', 'tutor', 'admin'].includes(ctx.actor.role)) forbid(ctx)
  const { by } = await ledger(ctx)
  return new Map(students.map((s) => [s.id, accountOf(s, '', by.get(s.id) ?? []).status]))
}

