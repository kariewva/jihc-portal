/** College events: the staff announce them, students take the seats */
import type { CollegeEvent, Role } from '@/types'
import type { Ctx } from '../db'
import { clock, conflict, day, forbid, invalid, missing, newId, notify, oneOf, only, optional, plusDays, self, text, time, today, whole } from '../kit'

export const EVENT_HOSTS = ['teacher', 'tutor', 'psychologist', 'medic', 'deputy', 'director', 'admin'] as const satisfies readonly Role[]
export const EVENT_KINDS = ['academic', 'culture', 'sport', 'career'] as const satisfies readonly CollegeEvent['category'][]
export type EventView = CollegeEvent & { taken: number; joined: boolean; canEdit: boolean }

const started = (ctx: Ctx, e: Pick<CollegeEvent, 'date' | 'time'>) => e.date + e.time <= today(ctx) + clock(ctx.now)
/** everyone keeps their own events, the administrator any */
const runs = (ctx: Ctx, e: CollegeEvent) => ctx.actor.role === 'admin' || (EVENT_HOSTS.some((r) => r === ctx.actor.role) && e.authorId === ctx.actor.id)
const find = async (ctx: Ctx, id: unknown) => (await ctx.db.get('events', String(id))) ?? missing(ctx)
async function own(ctx: Ctx, id: unknown): Promise<CollegeEvent> {
  only(ctx, ...EVENT_HOSTS)
  const e = await find(ctx, id)
  return runs(ctx, e) ? e : forbid(ctx)
}
async function ahead(ctx: Ctx, e: CollegeEvent) {
  if (started(ctx, e)) conflict(ctx, ['Мероприятие уже началось', 'Іс-шара басталып кетті', 'The event has already started'])
}
async function guests(ctx: Ctx, eventId: string) {
  const seats = await ctx.db.list('eventSeats', { eventId })
  return { seats, students: seats.length ? await ctx.db.list('students', { id: seats.map((s) => s.studentId) }) : [] }
}

/** what is ahead; of the past ones, those the student had a seat at or the person runs */
export async function events(ctx: Ctx): Promise<EventView[]> {
  const [list, seats] = await Promise.all([ctx.db.list('events'), ctx.db.list('eventSeats')])
  const me = ctx.actor.role === 'student' ? (await self(ctx)).id : undefined
  return list
    .map((e) => {
      const taken = seats.filter((s) => s.eventId === e.id)
      return { ...e, taken: taken.length, joined: taken.some((s) => s.studentId === me), canEdit: runs(ctx, e) }
    })
    .filter((e) => e.joined || e.canEdit || e.date >= today(ctx))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
}
/** takes a seat or gives it back, until the event starts */
export async function joinEvent(ctx: Ctx, input: { id: string; join: boolean }) {
  const s = await self(ctx)
  const e = await find(ctx, input.id)
  await ahead(ctx, e)
  const seats = await ctx.db.list('eventSeats', { eventId: e.id })
  const mine = seats.find((x) => x.studentId === s.id)
  if (input.join !== true) {
    if (mine) await ctx.db.remove('eventSeats', mine.id)
    return { joined: false }
  }
  if (mine) return { joined: true }
  if (e.capacity !== undefined && seats.length >= e.capacity) conflict(ctx, ['Мест не осталось', 'Бос орын қалмады', 'No seats left'])
  await ctx.db.insert('eventSeats', { id: newId(), eventId: e.id, studentId: s.id, at: ctx.now.toISOString() })
  return { joined: true }
}

export async function eventGuests(ctx: Ctx, { id }: { id: string }) {
  const e = await own(ctx, id)
  const [{ seats, students }, groups] = await Promise.all([guests(ctx, e.id), ctx.db.list('groups')])
  return students
    .map((s) => ({ id: s.id, fullName: s.fullName, groupName: groups.find((g) => g.id === s.groupId)?.name ?? '', at: seats.find((x) => x.studentId === s.id)!.at }))
    .sort((a, b) => a.groupName.localeCompare(b.groupName) || a.fullName.localeCompare(b.fullName, 'ru'))
}
/** no `id`: a new event; no `capacity`: everyone may come */
export async function saveEvent(
  ctx: Ctx,
  input: { id?: string; title: string; about?: string; date: string; time: string; place: string; category: CollegeEvent['category']; capacity?: number },
) {
  only(ctx, ...EVENT_HOSTS)
  const old = input.id ? await own(ctx, input.id) : undefined
  if (old) await ahead(ctx, old)
  const values = {
    title: text(ctx, input.title, ['Название', 'Атауы', 'Title'], { max: 120 }),
    about: optional(input.about),
    date: day(ctx, input.date),
    time: time(ctx, input.time),
    place: text(ctx, input.place, ['Место', 'Орны', 'Place'], { max: 120 }),
    category: oneOf(ctx, input.category, EVENT_KINDS),
    capacity: input.capacity === undefined || input.capacity === null ? undefined : whole(ctx, input.capacity, 1, 2000),
  }
  if (started(ctx, values)) invalid(ctx, ['Это время уже прошло', 'Бұл уақыт өтіп кетті', 'That time has passed'])
  if (values.date > plusDays(today(ctx), 366)) invalid(ctx, ['Выберите дату в пределах года', 'Бір жыл ішіндегі күнді таңдаңыз', 'Choose a date within a year'])
  if (!old) return ctx.db.insert('events', { id: newId(), ...values, authorId: ctx.actor.id, authorName: ctx.actor.name })

  const { seats, students } = await guests(ctx, old.id)
  if (values.capacity !== undefined && values.capacity < seats.length) {
    conflict(ctx, [
      `Уже записались: ${seats.length}. Мест не может быть меньше`,
      `Тіркелгендер: ${seats.length}. Орын одан аз бола алмайды`,
      `Already registered: ${seats.length}. There cannot be fewer seats`,
    ])
  }
  const saved = await ctx.db.update('events', old.id, values)
  if (old.date !== values.date || old.time !== values.time || old.place !== values.place) {
    await notify(
      ctx,
      students.map((s) => s.userId),
      'study',
      'Мероприятие перенесено',
      `${values.title}: ${values.date}, ${values.time}, ${values.place}`,
      '/app/registration',
    )
  }
  return saved
}
export async function cancelEvent(ctx: Ctx, { id }: { id: string }) {
  const e = await own(ctx, id)
  await ahead(ctx, e)
  const { seats, students } = await guests(ctx, e.id)
  for (const s of seats) await ctx.db.remove('eventSeats', s.id)
  await ctx.db.remove('events', e.id)
  await notify(
    ctx,
    students.map((s) => s.userId),
    'study',
    'Мероприятие отменено',
    `${e.title}: ${e.date}, ${e.time}`,
    '/app/registration',
  )
  return { told: students.length }
}
