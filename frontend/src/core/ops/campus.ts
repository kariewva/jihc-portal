/** Spaces of the dormitories and the yard, joint evenings, the weekly plan of tutors, JIHC Life and the new academic year */
import type { ActivityKind, Booking, BookingInput, Gender, GroupBusy, LifeCategory, LifeChannel, LifePost, LifePostInput, PlanInput, PlannedActivity, Space, YearGroup, YearPreview, YearResult } from '@/types'
import { bellsFor, type Course } from '@/utils/bells'
import { findConflicts, overlaps, sameAudience } from '@/utils/conflicts'
import type { Ctx, GroupRow, SpaceBookingRow } from '../db'
import { clock, activeGroups, audit, day, daysBetween, fail, forbid, invalid, missing, mondayOf, myGroups, newId, notify, oneOf, only, optional, plusDays, say, text, time, today } from '../kit'

const OPEN = '08:00'
const CLOSE = '22:30'
const KINDS = ['cinema', 'tea', 'drawing', 'study', 'free', 'crafts', 'football', 'bbq', 'other'] as const satisfies readonly ActivityKind[]
/** evening study: Monday to Friday and on Sunday */
const ETUDES = [{ start: '18:40', end: '19:40' }, { start: '20:00', end: '20:40' }]
const busyError = (ctx: Ctx, name: string, b: { start: string; end: string }) => fail(ctx, 409, 'GROUP_BUSY', [`У группы ${name} уже есть активити ${b.start}–${b.end}`, `${name} тобының ${b.start}–${b.end} белсенділігі бар`, `${name} already has an activity ${b.start}–${b.end}`])

/* ---------------- spaces ---------------- */
/** the administrator sees everything; the others the yard and their own dormitory */
export async function spaces(ctx: Ctx): Promise<Space[]> {
  only(ctx, 'student', 'teacher', 'tutor', 'admin')
  const all = await ctx.db.list('spaces')
  return ctx.actor.role === 'admin' ? all : all.filter((s) => s.zone === 'outdoor' || (!!ctx.actor.gender && s.gender === ctx.actor.gender))
}
function toBooking(b: SpaceBookingRow, groups: GroupRow[], names: Map<string, string>): Booking {
  const name = (id: string) => groups.find((g) => g.id === id)?.name ?? id
  const { guestGroupId, guestTutorId, guestStatus, ...rest } = b
  return {
    ...rest, groupNames: b.groupIds.map(name),
    guest: guestGroupId && guestStatus ? { groupId: guestGroupId, groupName: name(guestGroupId), tutorId: guestTutorId, tutor: names.get(guestTutorId ?? '') ?? '', status: guestStatus } : undefined,
  }
}
async function shown(ctx: Ctx, rows: SpaceBookingRow[]) {
  const [groups, users] = await Promise.all([ctx.db.list('groups'), ctx.db.list('users', { role: 'tutor' })])
  const names = new Map(users.map((u) => [u.id, `${u.lastName} ${u.firstName[0]}.`]))
  return rows.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)).map((b) => toBooking(b, groups, names))
}
function period(ctx: Ctx, q: { from: string; to: string }) {
  const from = day(ctx, q.from)
  const to = day(ctx, q.to)
  if (to < from || daysBetween(from, to) > 62) invalid(ctx, ['Проверьте период', 'Кезеңді тексеріңіз', 'Check the period'])
  return { from, to }
}
export async function spaceBookings(ctx: Ctx, q: { from: string; to: string }): Promise<Booking[]> {
  const { from, to } = period(ctx, q)
  const ids = (await spaces(ctx)).map((s) => s.id)
  return shown(ctx, (await ctx.db.list('spaceBookings', { spaceId: ids })).filter((b) => b.date >= from && b.date <= to))
}
function checkSlot(ctx: Ctx, input: { date: string; start: string; end: string }) {
  const slot = { date: day(ctx, input.date), start: time(ctx, input.start), end: time(ctx, input.end) }
  if (slot.end <= slot.start) invalid(ctx, ['Конец должен быть позже начала', 'Аяқталуы басталуынан кейін болуы керек', 'End must be after start'])
  if (slot.start < OPEN || slot.end > CLOSE) invalid(ctx, [`Бронь возможна с ${OPEN} до ${CLOSE}`, `Брондау ${OPEN}–${CLOSE} аралығында`, `Bookings run ${OPEN}–${CLOSE}`])
  if (slot.date < today(ctx) || (slot.date === today(ctx) && slot.start < clock(ctx.now))) invalid(ctx, ['Это время уже прошло', 'Бұл уақыт өтіп кетті', 'That time has passed'])
  return slot
}
export async function bookSpace(ctx: Ctx, input: BookingInput): Promise<Booking> {
  only(ctx, 'tutor', 'admin')
  const space = (await spaces(ctx)).find((s) => s.id === input.spaceId) ?? missing(ctx)
  const ids = [...new Set(Array.isArray(input.groupIds) ? input.groupIds : [])]
  if (!ids.length) invalid(ctx, ['Выберите группу', 'Топты таңдаңыз', 'Choose a group'])
  if (ids.length > 2) invalid(ctx, ['Не больше двух групп', 'Екі топтан артық емес', 'Two groups at most'])
  const slot = checkSlot(ctx, input)
  const all = await activeGroups(ctx)
  const picked = ids.map((id) => all.find((g) => g.id === id) ?? missing(ctx))
  const mine = ctx.actor.role === 'tutor' ? new Set((await myGroups(ctx)).map((g) => g.id)) : undefined
  if (mine && !ids.some((id) => mine.has(id))) forbid(ctx)
  const taken = (await ctx.db.list('spaceBookings', { spaceId: space.id, date: slot.date })).find((b) => overlaps(b, slot))
  if (taken) {
    const who = taken.groupIds.map((id) => all.find((g) => g.id === id)?.name).filter(Boolean).join(', ')
    fail(ctx, 409, 'BOOKING_CONFLICT', [`Занято с ${taken.start} до ${taken.end} (${who})`, `${taken.start}–${taken.end} аралығы бос емес (${who})`, `Taken ${taken.start}–${taken.end} (${who})`])
  }
  const [clash] = findConflicts({ ...slot, groupIds: ids, gender: space.gender }, await busyOf(ctx, picked, slot.date, slot.date)).blocking
  if (clash) busyError(ctx, clash.groupName, clash)
  // the group the author does not tutor has to agree; it goes second, so the host is named first
  const foreign = ids.length === 2 ? picked.filter((g) => !mine?.has(g.id)) : []
  const guest = foreign.length === 1 ? foreign[0] : foreign.length ? picked[1] : undefined
  const guestTutorId = guest && (space.gender === 'male' ? guest.tutorMaleId : space.gender === 'female' ? guest.tutorFemaleId : (guest.tutorFemaleId ?? guest.tutorMaleId))
  const row = await ctx.db.insert('spaceBookings', {
    id: newId(), spaceId: space.id, ...slot, groupIds: guest ? [...ids.filter((id) => id !== guest.id), guest.id] : ids, activity: oneOf(ctx, input.activity, KINDS), note: optional(input.note, 300), bookedById: ctx.actor.id, bookedBy: ctx.actor.name,
    createdAt: ctx.now.toISOString(), guestGroupId: guest?.id, guestTutorId, guestStatus: guest && 'pending',
  })
  if (guest) await notify(ctx, [guestTutorId], 'requests', 'Приглашение на совместное мероприятие', `${picked.find((g) => g !== guest)!.name} приглашает ${guest.name}: ${slot.date}, ${slot.start}–${slot.end}`, '/app/tutor')
  return (await shown(ctx, [row]))[0]
}
export async function cancelSpace(ctx: Ctx, { id }: { id: string }) {
  only(ctx, 'tutor', 'admin')
  const b = (await ctx.db.get('spaceBookings', id)) ?? missing(ctx)
  if (ctx.actor.role !== 'admin' && b.bookedById !== ctx.actor.id) forbid(ctx)
  for (const p of await ctx.db.list('plan', { bookingId: id })) await ctx.db.remove('plan', p.id)
  await ctx.db.remove('spaceBookings', id)
  if (b.guestStatus !== 'declined') await notify(ctx, [b.guestTutorId], 'requests', 'Совместное мероприятие отменено', `${b.date}, ${b.start}–${b.end}`, '/app/tutor')
}
export async function invitations(ctx: Ctx) {
  only(ctx, 'tutor', 'admin')
  const rows = await ctx.db.list('spaceBookings', { guestStatus: 'pending', ...(ctx.actor.role === 'tutor' ? { guestTutorId: ctx.actor.id } : {}) })
  return shown(ctx, rows.filter((b) => b.date >= today(ctx)))
}
async function answer(ctx: Ctx, id: string, yes: boolean) {
  only(ctx, 'tutor', 'admin')
  const b = (await ctx.db.get('spaceBookings', id)) ?? missing(ctx)
  if (ctx.actor.role !== 'admin' && b.guestTutorId !== ctx.actor.id) forbid(ctx)
  if (b.guestStatus !== 'pending') missing(ctx)
  const row = await ctx.db.update('spaceBookings', id, yes ? { guestStatus: 'accepted' } : { guestStatus: 'declined', groupIds: b.groupIds.filter((g) => g !== b.guestGroupId) })
  const name = (await ctx.db.get('groups', b.guestGroupId!))?.name
  await notify(ctx, [b.bookedById], 'requests', yes ? 'Приглашение принято' : 'Приглашение отклонено', `${name}: ${b.date}, ${b.start}–${b.end}`, '/app/spaces')
  return (await shown(ctx, [row]))[0]
}
export const acceptInvitation = (ctx: Ctx, { id }: { id: string }) => answer(ctx, id, true)
export const declineInvitation = (ctx: Ctx, { id }: { id: string }) => answer(ctx, id, false)

/** lessons, evening study, bookings and evenings in the classroom */
async function busyOf(ctx: Ctx, groups: GroupRow[], from: string, to: string): Promise<GroupBusy[]> {
  const [slots, changes, bookings, plan, all] = await Promise.all([
    ctx.db.list('slots', { groupName: groups.map((g) => g.name) }), ctx.db.list('lessonChanges', { kind: 'cancel' }), ctx.db.list('spaceBookings'), ctx.db.list('plan', { groupId: groups.map((g) => g.id) }), ctx.db.list('spaces'),
  ])
  const out: GroupBusy[] = []
  for (const g of groups) {
    const who = { groupId: g.id, groupName: g.name }
    const bells = bellsFor(g.course as Course)
    for (let date = from; date <= to; date = plusDays(date, 1)) {
      const weekday = daysBetween(mondayOf(date), date)
      for (const s of slots) {
        const bell = bells[s.pair - 1]
        if (s.groupName !== g.name || s.weekday !== weekday || !bell || changes.some((c) => c.date === date && c.groupName === g.name && c.pair === s.pair)) continue
        out.push({ ...who, date, start: bell.start, end: bell.end, kind: bell.kind, title: s.subject })
      }
      if (weekday !== 5) for (const e of ETUDES) out.push({ ...who, date, ...e, kind: 'etude', title: say(ctx, ['Этюд', 'Этюд', 'Study hour']) })
    }
    for (const b of bookings) {
      if (b.date >= from && b.date <= to && b.groupIds.includes(g.id)) out.push({ ...who, date: b.date, start: b.start, end: b.end, kind: 'booking', title: b.activity, bookingId: b.id, gender: all.find((s) => s.id === b.spaceId)?.gender })
    }
    for (const p of plan) if (p.groupId === g.id && p.place === 'classroom' && p.date >= from && p.date <= to) out.push({ ...who, date: p.date, start: p.start, end: p.end, kind: 'activity', title: p.activity })
  }
  return out.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
}
export async function groupBusy(ctx: Ctx, q: { groupIds: string; from: string; to: string }) {
  only(ctx, 'student', 'tutor', 'admin')
  const { from, to } = period(ctx, q)
  const ids = String(q.groupIds ?? '').split(',')
  return busyOf(ctx, (await activeGroups(ctx)).filter((g) => ids.includes(g.id)), from, to)
}

/* ---------------- the plan of evenings ---------------- */
async function planGroup(ctx: Ctx, groupId: unknown): Promise<GroupRow> {
  only(ctx, 'student', 'tutor', 'admin')
  const g = (await activeGroups(ctx)).find((x) => x.id === groupId) ?? missing(ctx)
  if (ctx.actor.role === 'student' && !(await ctx.db.list('students', { userId: ctx.actor.id, groupId: g.id })).length) forbid(ctx)
  return g
}
export async function plan(ctx: Ctx, q: { groupId: string; from: string; to: string }): Promise<PlannedActivity[]> {
  const g = await planGroup(ctx, q.groupId)
  const { from, to } = period(ctx, q)
  const [own, linked, busy, visible, all] = await Promise.all([ctx.db.list('plan', { groupId: g.id }), ctx.db.list('plan', { place: 'space' }), busyOf(ctx, [g], from, to), spaceBookings(ctx, { from, to }), ctx.db.list('spaces')])
  const genderOf = (id?: string) => all.find((s) => s.id === id)?.gender
  const made = new Set(linked.map((p) => p.bookingId))
  const items: PlannedActivity[] = own.filter((p) => p.date >= from && p.date <= to).map((p) => ({ ...p, groupName: g.name, gender: genderOf(p.spaceId) }))
  for (const b of busy) {
    if (b.kind !== 'booking' || made.has(b.bookingId)) continue
    const base = { id: `bk:${b.bookingId}`, groupId: g.id, groupName: g.name, date: b.date, start: b.start, end: b.end, activity: b.title as ActivityKind, place: 'space' as const, bookingId: b.bookingId, gender: b.gender }
    const full = visible.find((x) => x.id === b.bookingId)
    // an evening in the other dormitory shows as busy, without the room
    items.push(full
      ? { ...base, spaceId: full.spaceId, note: full.note, plannedById: full.bookedById, plannedBy: full.bookedBy, sharedWith: full.groupNames.filter((n) => n !== g.name), pending: full.guest?.status === 'pending' && full.guest.groupId === g.id }
      : { ...base, plannedById: '', plannedBy: '' })
  }
  return items.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
}
export async function planActivity(ctx: Ctx, input: PlanInput): Promise<PlannedActivity> {
  only(ctx, 'tutor', 'admin')
  const g = await planGroup(ctx, input.groupId)
  if (ctx.actor.role === 'tutor' && !(await myGroups(ctx)).some((x) => x.id === g.id)) forbid(ctx)
  const slot = checkSlot(ctx, input)
  const place = oneOf(ctx, input.place, ['classroom', 'space'] as const)
  const space = place === 'space' ? ((await spaces(ctx)).find((s) => s.id === input.spaceId) ?? invalid(ctx, ['Выберите помещение', 'Орынды таңдаңыз', 'Choose a space'])) : undefined
  const clash = (await plan(ctx, { groupId: g.id, from: slot.date, to: slot.date })).find((p) => overlaps(p, slot) && sameAudience(p.gender, space?.gender))
  if (clash) busyError(ctx, g.name, clash)
  const activity = oneOf(ctx, input.activity, KINDS)
  const booking = space && (await bookSpace(ctx, { spaceId: space.id, ...slot, groupIds: [g.id], activity, note: input.note }))
  const row = await ctx.db.insert('plan', { id: newId(), groupId: g.id, ...slot, activity, place, spaceId: space?.id, bookingId: booking?.id, note: optional(input.note, 300), plannedById: ctx.actor.id, plannedBy: ctx.actor.name })
  return { ...row, groupName: g.name, gender: space?.gender }
}
export async function removeActivity(ctx: Ctx, { id }: { id: string }) {
  only(ctx, 'tutor', 'admin')
  if (id.startsWith('bk:')) {
    const b = (await ctx.db.get('spaceBookings', id.slice(3))) ?? missing(ctx)
    if (b.groupIds.length > 1) fail(ctx, 409, 'SHARED_BOOKING', ['Это общая бронь нескольких групп, отменить её можно в «Помещениях»', 'Бұл бірнеше топтың ортақ брондауы, оны «Орындар» бетінде болдырмауға болады', 'This booking is shared by several groups; cancel it on the Spaces page'])
    return cancelSpace(ctx, { id: b.id })
  }
  const p = (await ctx.db.get('plan', id)) ?? missing(ctx)
  if (ctx.actor.role !== 'admin' && p.plannedById !== ctx.actor.id) forbid(ctx)
  if (p.bookingId) return cancelSpace(ctx, { id: p.bookingId })
  return ctx.db.remove('plan', id)
}

/* ---------------- JIHC Life ---------------- */
const CATEGORIES = ['events', 'sport', 'culture', 'study', 'dorm', 'achievement', 'council'] as const satisfies readonly LifeCategory[]
const CHANNELS = ['campus', 'boys', 'girls'] as const satisfies readonly LifeChannel[]
const INSTAGRAM = /^https:\/\/(www\.)?instagram\.com\/((jihc\.life\/)?(p|reels?)\/[\w-]+|jihc\.life)\/?(\?.*)?$/
function mayPublish(ctx: Ctx, channel: LifeChannel) {
  const own = ({ male: 'boys', female: 'girls' } as Record<Gender, LifeChannel>)[ctx.actor.gender ?? ('' as Gender)]
  if (ctx.actor.role !== 'admin' && (ctx.actor.role !== 'tutor' || channel !== own)) forbid(ctx)
}
export async function lifePosts(ctx: Ctx, q: { category?: string; channel?: string }): Promise<LifePost[]> {
  const channel = oneOf(ctx, q.channel ?? 'campus', CHANNELS)
  if (channel !== 'campus') only(ctx, 'student', 'tutor', 'admin')
  return (await ctx.db.list('lifePosts', { channel })).filter((p) => !q.category || q.category === 'all' || p.category === q.category).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
}
/** pictures of a post are files of its author, kept as `file:<id>` */
async function lifePhotos(ctx: Ctx, ids: unknown): Promise<string[]> {
  if (ids === undefined || ids === null) return []
  if (!Array.isArray(ids) || ids.length > 10) return invalid(ctx, ['Можно добавить до 10 фото', '10 фотоға дейін қосуға болады', 'Up to 10 photos can be added'])
  const unique = [...new Set(ids.map(String))]
  const files = unique.length ? await ctx.db.list('files', { id: unique }) : []
  if (files.length !== unique.length || files.some((f) => f.ownerId !== ctx.actor.id)) missing(ctx)
  if (files.some((f) => !f.mime.startsWith('image/'))) invalid(ctx, ['Нужны фото, а не документ', 'Құжат емес, фото керек', 'Photos are needed, not a document'])
  return unique.map((id) => `file:${id}`)
}
export async function publishLife(ctx: Ctx, input: LifePostInput): Promise<LifePost> {
  const channel = oneOf(ctx, input.channel ?? 'campus', CHANNELS)
  mayPublish(ctx, channel)
  const link = optional(input.instagramUrl, 300)
  if (link && !INSTAGRAM.test(link)) invalid(ctx, ['Нужна ссылка на пост в Instagram', 'Instagram-дағы постқа сілтеме керек', 'A link to an Instagram post is needed'])
  const [cover, ...gallery] = await lifePhotos(ctx, input.photos)
  return ctx.db.insert('lifePosts', {
    id: newId(), channel, title: text(ctx, input.title, ['Заголовок', 'Тақырып', 'Title'], { min: 5, max: 200 }), text: text(ctx, input.text, ['Текст', 'Мәтін', 'Text'], { min: 20, max: 5000 }), category: channel === 'campus' ? oneOf(ctx, input.category, CATEGORIES) : 'dorm',
    cover, gallery: gallery.length ? gallery : undefined, instagramUrl: link, authorId: ctx.actor.id, author: ctx.actor.name, publishedAt: ctx.now.toISOString(),
  })
}
export async function removeLife(ctx: Ctx, { id }: { id: string }) {
  const p = (await ctx.db.get('lifePosts', id)) ?? missing(ctx)
  mayPublish(ctx, p.channel ?? 'campus')
  if (ctx.actor.role !== 'admin' && p.authorId !== ctx.actor.id) forbid(ctx)
  await ctx.db.remove('lifePosts', id)
  for (const src of [p.cover, ...(p.gallery ?? [])]) if (src?.startsWith('file:')) await ctx.db.remove('files', src.slice(5))
}

/* ---------------- the new academic year: 1 June – 30 September ---------------- */
const FINAL_COURSE = 3
function academicYear(date: string) {
  const [year, m] = date.split('-').map(Number)
  const y = m >= 10 ? year + 1 : year
  return { from: `${y - 1}–${y}`, to: `${y}–${y + 1}`, open: m >= 6 && m <= 9, opensOn: `${y}-06-01` }
}
const nextName = (g: GroupRow) => g.name.replace(/^\d+/, String(g.course + 1))
export async function yearPreview(ctx: Ctx): Promise<YearPreview> {
  only(ctx, 'admin')
  const y = academicYear(today(ctx))
  const [all, students, done] = await Promise.all([ctx.db.list('groups'), ctx.db.list('students'), ctx.db.get('settings', 'lastTransition')])
  return {
    fromYear: y.from, toYear: y.to, open: y.open, opensOn: y.opensOn, done: done?.value === y.to,
    groups: all.filter((g) => !g.archivedYear).sort((a, b) => a.name.localeCompare(b.name)).map((g): YearGroup => {
      const graduates = g.course >= FINAL_COURSE
      return { groupId: g.id, name: g.name, specialty: g.specialty, course: g.course, studentsCount: students.filter((s) => s.groupId === g.id).length, graduates, nextName: graduates ? g.name : nextName(g), nextCourse: graduates ? g.course : g.course + 1 }
    }),
    archived: all.filter((g) => g.archivedYear).map((g) => ({ name: g.name.split(' · ')[0], year: g.archivedYear! })),
  }
}
export async function moveYear(ctx: Ctx): Promise<YearResult> {
  only(ctx, 'admin')
  const y = academicYear(today(ctx))
  if (!y.open) fail(ctx, 409, 'OUT_OF_SEASON', ['Группы переводят с 1 июня по 30 сентября', 'Топтар 1 маусымнан 30 қыркүйекке дейін ауыстырылады', 'Groups are moved from 1 June to 30 September'])
  const done = await ctx.db.get('settings', 'lastTransition')
  if (done?.value === y.to) fail(ctx, 409, 'ALREADY_DONE', [`Переход на ${y.to} уже выполнен`, `${y.to} жылына көшу орындалған`, `The move to ${y.to} is already done`])
  const result: YearResult = { toYear: y.to, moved: [], graduated: [] }
  // from the last course down, so the name a group moves to is already free
  for (const g of (await activeGroups(ctx)).sort((a, b) => b.course - a.course || a.name.localeCompare(b.name))) {
    const [slots, changes] = await Promise.all([ctx.db.list('slots', { groupName: g.name }), ctx.db.list('lessonChanges', { groupName: g.name })])
    if (g.course >= FINAL_COURSE) {
      for (const s of slots) await ctx.db.remove('slots', s.id)
      for (const c of changes) await ctx.db.remove('lessonChanges', c.id)
      await ctx.db.update('groups', g.id, { name: `${g.name} · ${y.from}`, archivedYear: y.from, curatorId: undefined, tutorMaleId: undefined, tutorFemaleId: undefined })
      result.graduated.push(g.name)
    } else {
      const to = nextName(g)
      await ctx.db.update('groups', g.id, { name: to, course: g.course + 1 })
      for (const s of slots) await ctx.db.update('slots', s.id, { groupName: to })
      for (const c of changes) await ctx.db.update('lessonChanges', c.id, { groupName: to })
      result.moved.push({ from: g.name, to })
    }
  }
  if (done) await ctx.db.update('settings', done.id, { value: y.to })
  else await ctx.db.insert('settings', { id: 'lastTransition', value: y.to })
  await audit(ctx, 'year.move', 'year', y.to, `${result.moved.length} / ${result.graduated.length}`)
  return result
}
