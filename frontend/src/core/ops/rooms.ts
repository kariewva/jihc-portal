/** Classrooms and halls: lessons, free time, bookings that the person responsible for the room confirms */
import type { Ctx, RoomBookingRow, RoomRow } from '../db'
import {
  audit, conflict, day, forbid, invalid, missing, mondayOf, newId, notify, oneOf, only, optional, plusDays, text, time, today, whole,
} from '../kit'
import { lessonsOf } from './college'

const BOOKERS = ['student', 'teacher', 'tutor', 'admin', 'deputy', 'director', 'office', 'facilities', 'accountant', 'admission', 'psychologist', 'medic', 'librarian'] as const
const MAX_SERIES = 20
const overlaps = (a: { start: string; end: string }, b: { start: string; end: string }) => a.start < b.end && b.start < a.end
const active = ['pending', 'approved'] as RoomBookingRow['status'][]
const decides = (ctx: Ctx, r: RoomRow) => ctx.actor.role === 'admin' || r.responsibleId === ctx.actor.id || r.deputyId === ctx.actor.id

export async function rooms(ctx: Ctx) {
  only(ctx, ...BOOKERS)
  const users = new Map((await ctx.db.list('users')).map((u) => [u.id, `${u.lastName} ${u.firstName[0]}.`]))
  return (await ctx.db.list('rooms')).sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true })).map((r) => ({ ...r, responsible: users.get(r.responsibleId ?? ''), deputy: users.get(r.deputyId ?? '') }))
}
export async function roomWeek(ctx: Ctx, input: { id: string; monday: string }) {
  only(ctx, ...BOOKERS)
  const r = (await ctx.db.get('rooms', input.id)) ?? missing(ctx)
  const monday = mondayOf(day(ctx, input.monday))
  const to = plusDays(monday, 6)
  const lessons = (await lessonsOf(ctx, monday, to)).filter((l) => l.room === r.name && !l.cancelled)
  const bookings = (await ctx.db.list('roomBookings', { roomId: r.id, status: active })).filter((b) => b.date >= monday && b.date <= to)
  return {
    monday,
    lessons: lessons.map((l) => ({ date: l.date, start: l.start, end: l.end, title: `${l.subject} · ${l.groupName}` })),
    bookings: bookings.map((b) => ({ id: b.id, date: b.date, start: b.start, end: b.end, status: b.status, title: b.purpose, author: b.authorName, mine: b.authorId === ctx.actor.id })),
  }
}
/** A weekly series books every free date and tells which ones were skipped */
export async function bookRoom(ctx: Ctx, input: { roomId: string; date: string; start: string; end: string; purpose: string; until?: string }) {
  only(ctx, ...BOOKERS)
  const r = (await ctx.db.get('rooms', String(input.roomId))) ?? missing(ctx)
  const first = day(ctx, input.date)
  const start = time(ctx, input.start)
  const end = time(ctx, input.end)
  const purpose = text(ctx, input.purpose, ['Цель', 'Мақсаты', 'Purpose'], { min: 3, max: 250 })
  const until = input.until ? day(ctx, input.until) : first
  if (end <= start || start < r.opens || end > r.closes) invalid(ctx, [`Кабинет можно занять с ${r.opens} до ${r.closes}`, `Кабинетті ${r.opens} – ${r.closes} аралығында алуға болады`, `The room is open from ${r.opens} to ${r.closes}`])
  if (first < today(ctx) || until < first) invalid(ctx, ['Проверьте даты', 'Күндерді тексеріңіз', 'Check the dates'])
  if (first === today(ctx) && start <= new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Almaty', hour: '2-digit', minute: '2-digit' }).format(ctx.now)) {
    invalid(ctx, ['Это время уже прошло', 'Бұл уақыт өтіп кетті', 'That time has passed'])
  }
  const dates: string[] = []
  for (let d = first; d <= until; d = plusDays(d, 7)) dates.push(d)
  if (dates.length > MAX_SERIES) invalid(ctx, [`Не больше ${MAX_SERIES} дат в серии`, `Серияда ${MAX_SERIES} күннен артық емес`, `No more than ${MAX_SERIES} dates in a series`])
  const [lessons, taken] = await Promise.all([lessonsOf(ctx, first, until), ctx.db.list('roomBookings', { roomId: r.id, status: active })])
  const free = dates.filter((d) => ![...lessons.filter((l) => l.room === r.name && !l.cancelled), ...taken].some((x) => x.date === d && overlaps(x, { start, end })))
  if (!free.length) conflict(ctx, ['Кабинет в это время занят', 'Кабинет бұл уақытта бос емес', 'The room is taken at that time'])
  const seriesId = free.length > 1 ? newId() : undefined
  // the person responsible does not ask themself
  const status = decides(ctx, r) ? ('approved' as const) : ('pending' as const)
  for (const date of free) await ctx.db.insert('roomBookings', { id: newId(), seriesId, roomId: r.id, date, start, end, purpose, authorId: ctx.actor.id, authorName: ctx.actor.name, status })
  if (status === 'pending') await notify(ctx, [r.responsibleId, r.deputyId], 'requests', 'Бронь кабинета', `${r.name}, ${free[0]} ${start}–${end}: ${purpose}`, '/app/rooms')
  return { booked: free, skipped: dates.filter((d) => !free.includes(d)), status }
}
export async function roomBookings(ctx: Ctx) {
  only(ctx, ...BOOKERS)
  const [rows, all] = await Promise.all([ctx.db.list('roomBookings'), ctx.db.list('rooms')])
  const by = new Map(all.map((r) => [r.id, r]))
  const now = today(ctx)
  const view = rows.filter((b) => b.date >= now).sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start)).map((b) => ({ ...b, roomName: by.get(b.roomId)?.name ?? '' }))
  return { mine: view.filter((b) => b.authorId === ctx.actor.id), waiting: view.filter((b) => b.status === 'pending' && b.authorId !== ctx.actor.id && by.has(b.roomId) && decides(ctx, by.get(b.roomId)!)) }
}
const series = async (ctx: Ctx, b: RoomBookingRow) => (b.seriesId ? ctx.db.list('roomBookings', { seriesId: b.seriesId, status: b.status }) : [b])
export async function decideBooking(ctx: Ctx, input: { id: string; ok: boolean; note?: string }) {
  const b = (await ctx.db.get('roomBookings', input.id)) ?? missing(ctx)
  const r = (await ctx.db.get('rooms', b.roomId)) ?? missing(ctx)
  if (!decides(ctx, r)) forbid(ctx)
  if (b.status !== 'pending') conflict(ctx, ['Решение уже принято', 'Шешім қабылданған', 'Already decided'])
  const note = input.ok ? undefined : optional(input.note, 250)
  const list = await series(ctx, b)
  for (const x of list) await ctx.db.update('roomBookings', x.id, { status: input.ok ? 'approved' : 'rejected', note })
  await notify(ctx, [b.authorId], 'requests', input.ok ? 'Бронь согласована' : 'Бронь отклонена', `${r.name}, ${b.date} ${b.start}–${b.end}${note ? `: ${note}` : ''}`, '/app/rooms')
  return { decided: list.length }
}
export async function cancelRoomBooking(ctx: Ctx, { id }: { id: string }) {
  const b = (await ctx.db.get('roomBookings', id)) ?? missing(ctx)
  if (b.authorId !== ctx.actor.id && ctx.actor.role !== 'admin') missing(ctx)
  if (!active.includes(b.status)) conflict(ctx, ['Бронь уже закрыта', 'Бронь жабылған', 'The booking is already closed'])
  return ctx.db.update('roomBookings', id, { status: 'cancelled' })
}
/** a lesson wins over a booking: the author learns at once */
export async function freeRoomFrom(ctx: Ctx, roomName: string, date: string, start: string, end: string) {
  const [r] = await ctx.db.list('rooms', { name: roomName })
  if (!r) return missing(ctx)
  for (const b of await ctx.db.list('roomBookings', { roomId: r.id, date, status: active })) {
    if (!overlaps(b, { start, end })) continue
    await ctx.db.update('roomBookings', b.id, { status: 'rejected', note: 'Кабинет занят уроком' })
    await notify(ctx, [b.authorId, r.responsibleId], 'requests', 'Бронь снята: в кабинете урок', `${r.name}, ${date} ${b.start}–${b.end}`, '/app/rooms')
  }
}
export async function saveRoom(ctx: Ctx, input: Omit<RoomRow, 'id'> & { id?: string }) {
  if (!['admin', 'office'].includes(ctx.actor.role) && !ctx.actor.permissions.includes('rooms')) forbid(ctx)
  const opens = time(ctx, input.opens)
  const closes = time(ctx, input.closes)
  if (closes <= opens) invalid(ctx, ['Время закрытия раньше открытия', 'Жабылу уақыты ашылудан бұрын', 'The room closes before it opens'])
  const person = async (id?: string) => (id ? ((await ctx.db.get('users', id)) ?? missing(ctx)).id : undefined)
  const row = {
    name: text(ctx, input.name, ['Название', 'Атауы', 'Name'], { max: 60 }), kind: oneOf(ctx, input.kind, ['computer', 'class', 'hall', 'sport', 'common'] as const), capacity: whole(ctx, input.capacity, 1, 2000),
    responsibleId: await person(input.responsibleId), deputyId: await person(input.deputyId), opens, closes,
  }
  if ((await ctx.db.list('rooms', { name: row.name })).some((r) => r.id !== input.id)) conflict(ctx, ['Помещение с таким названием уже есть', 'Мұндай атаулы бөлме бар', 'A room with this name already exists'])
  await audit(ctx, 'room.save', 'room', input.id ?? row.name, row.name)
  if (input.id) {
    if (!(await ctx.db.get('rooms', input.id))) missing(ctx)
    return ctx.db.update('rooms', input.id, row)
  }
  return ctx.db.insert('rooms', { id: newId(), ...row })
}
