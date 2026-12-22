import { assignedTo } from './tutor.service'
/**
 * Spaces catalogue and room bookings.
 * Who sees which dormitory is decided by the backend from the signed-in user;
 * the mock only imitates that rule with the demo session.
 */
import { withDemoLanguage } from '@/mocks/demoI18n'
import type { Booking, BookingInput, Gender, GroupBusy, Role, Space, Group, AppNotification } from '@/types'
import { api, ApiError } from './api/client'
import { USE_MOCKS, currentLocale } from './config'
import { groups } from '@/mocks/data'
import { seedBookings, spaces } from '@/mocks/spaces'
import { buildGroupBusy } from '@/mocks/groupBusy'
import { dropPlanFor, planStore } from '@/mocks/planStore'
import { localized as msg, sessionUser as me } from '@/mocks/mockSession'
import appRu from '@/locales/app.ru'
import appKz from '@/locales/app.kz'
import appEn from '@/locales/app.en'
import { findConflicts, overlaps } from '@/utils/conflicts'

export { overlaps }
import { minutesOf, sleep, toISODate, formatDate } from '@/utils'
import { clockNow } from '@/utils/clock'

/** bookings run between the end of classes and lights-out */
export const BOOKING_OPEN = '08:00'
export const BOOKING_CLOSE = '22:30'
export const MAX_GROUPS = 2

export interface SpacesService {
  /** only the spaces this user may see: outdoor ones plus their own dormitory */
  getSpaces(): Promise<Space[]>
  getBookings(q: { from: string; to: string }): Promise<Booking[]>
  /** 409 BOOKING_CONFLICT when the space is taken at that time */
  createBooking(input: BookingInput): Promise<Booking>
  cancelBooking(id: string): Promise<void>
  /** lessons, etudes and bookings of these groups, for the clash check */
  getGroupBusy(q: { groupIds: string[]; from: string; to: string }): Promise<GroupBusy[]>
  /** joint events the user's groups are invited to and have not answered */
  getInvitations(): Promise<Booking[]>
  /** the guest group's tutor accepts, or declines (the group leaves the booking) */
  respondInvitation(id: string, accept: boolean): Promise<Booking>
}

const httpSpaces: SpacesService = {
  getSpaces: () => api.get('/spaces'),
  getBookings: (q) => api.get('/bookings', q),
  createBooking: (input) => api.post('/bookings', input),
  cancelBooking: (id) => api.delete(`/bookings/${id}`),
  getGroupBusy: ({ groupIds, from, to }) => api.get('/groups/busy', { groupIds: groupIds.join(','), from, to }),
  getInvitations: () => api.get('/bookings/invitations'),
  respondInvitation: (id, accept) => api.post(`/bookings/${id}/${accept ? 'accept' : 'decline'}`),
}

/* ---------------- Mock ---------------- */

/** admin sees every space; everyone else sees outdoor spaces and their own dormitory */
export function visibleSpaces(all: Space[], user: { role: Role; gender?: Gender } | null): Space[] {
  if (user?.role === 'admin') return all
  return all.filter((s) => s.zone === 'outdoor' || (!!user?.gender && s.gender === user.gender))
}

let store: Booking[] | null = null
const bookings = () => (store ??= seedBookings())

/** for tests */
export function resetMockBookings() {
  store = null
  answers = []
}

const mockSpaces: SpacesService = {
  async getSpaces() {
    await sleep(250)
    return visibleSpaces(spaces, me())
  },
  async getBookings({ from, to }) {
    await sleep(200)
    const ids = new Set(visibleSpaces(spaces, me()).map((s) => s.id))
    return bookings()
      .filter((b) => ids.has(b.spaceId) && b.date >= from && b.date <= to)
      .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
  },
  async createBooking(input) {
    await sleep(350)
    const user = me()
    if (!user || (user.role !== 'tutor' && user.role !== 'admin')) {
      throw new ApiError(
        403,
        'FORBIDDEN',
        msg(
          'Бронировать могут тьюторы и администрация',
          'Брондауды тьюторлар және әкімшілік жасай алады',
          'Only tutors and administration can book',
        ),
      )
    }
    const space = visibleSpaces(spaces, user).find((s) => s.id === input.spaceId)
    if (!space) throw new ApiError(404, 'NOT_FOUND', msg('Помещение не найдено', 'Орын табылмады', 'Space not found'))
    if (user.role === 'tutor' && (!input.groupIds.some(id => assignedTo(groups.find(g => g.id === id), user)) ||
        input.groupIds.some(id => !groups.some(g => g.id === id)))) {
      throw new ApiError(403, 'FORBIDDEN', msg('Выберите свою группу', 'Өз тобыңызды таңдаңыз', 'Choose your assigned group'))
    }
    const problem = validateBooking(input)
    if (problem) throw new ApiError(422, 'VALIDATION_ERROR', problem)
    const clash = bookings().find((b) => b.spaceId === input.spaceId && b.date === input.date && overlaps(b, input))
    if (clash) {
      throw new ApiError(
        409,
        'BOOKING_CONFLICT',
        msg(
          `Занято с ${clash.start} до ${clash.end} (${clash.groupNames.join(', ')})`,
          `${clash.start}–${clash.end} аралығы бос емес (${clash.groupNames.join(', ')})`,
          `Taken ${clash.start}–${clash.end} (${clash.groupNames.join(', ')})`,
        ),
      )
    }
    const busy = buildGroupBusy(input.groupIds, input.date, input.date, bookings(), currentLocale(), planStore())
    const [taken] = findConflicts({ ...input, gender: space.gender }, busy).blocking
    if (taken) {
      throw new ApiError(
        409,
        'GROUP_BUSY',
        msg(
          `У группы ${taken.groupName} уже есть активити ${taken.start}–${taken.end}`,
          `${taken.groupName} тобының ${taken.start}–${taken.end} белсенділігі бар`,
          `${taken.groupName} already has an activity ${taken.start}–${taken.end}`,
        ),
      )
    }
    // the second group of a joint event confirms it, unless the booker is its tutor too
    const guestGroup = jointGuest(input.groupIds, user.id, groups, space.gender)
    const guest = guestGroup
      ? { tutorId: guestGroup.tutorId, groupId: guestGroup.id, groupName: guestGroup.name, tutor: guestGroup.tutor ?? '', status: 'pending' as const }
      : undefined
    // the invited group goes second, so the host is named first
    const groupIds = guestGroup ? [...input.groupIds.filter((id) => id !== guestGroup.id), guestGroup.id] : input.groupIds
    const created: Booking = {
      guest,
      ...input,
      groupIds,
      id: `bk-${Date.now()}`,
      groupNames: groupIds.map((id) => groups.find((g) => g.id === id)?.name ?? id),
      bookedById: user.id,
      bookedBy: user.name,
      createdAt: new Date().toISOString(),
    }
    bookings().push(created)
    return created
  },
  async cancelBooking(id) {
    await sleep(250)
    const user = me()
    const i = bookings().findIndex((b) => b.id === id)
    if (i < 0) return
    if (user?.role !== 'admin' && (user?.role !== 'tutor' || bookings()[i].bookedById !== user.id)) {
      throw new ApiError(
        403,
        'FORBIDDEN',
        msg('Отменить можно только свою бронь', 'Тек өз брондауыңызды болдырмауға болады', 'You can cancel only your own booking'),
      )
    }
    bookings().splice(i, 1)
    dropPlanFor(id)
  },
  async getInvitations() {
    await sleep(200)
    const user = me()
    const today = toISODate(clockNow())
    return bookings().filter(
      (b) => b.guest?.status === 'pending' && b.date >= today && (user?.role === 'admin' || (user?.role === 'tutor' && invitationOwner(b) === user.id)),
    )
  },
  async respondInvitation(id, accept) {
    await sleep(250)
    const user = me()
    const b = bookings().find((x) => x.id === id)
    if (!b?.guest || b.guest.status !== 'pending') {
      throw new ApiError(404, 'NOT_FOUND', msg('Приглашение не найдено', 'Шақыру табылмады', 'Invitation not found'))
    }
    const tutorId = invitationOwner(b)
    if (user?.role !== 'admin' && (user?.role !== 'tutor' || tutorId !== user.id)) {
      throw new ApiError(
        403,
        'FORBIDDEN',
        msg(
          'Ответить может тьютор приглашённой группы',
          'Шақырылған топтың тьюторы жауап бере алады',
          'Only the invited group’s tutor can answer',
        ),
      )
    }
    answers.push({ bookingId: b.id, at: new Date().toISOString() })
    if (accept) {
      b.guest.status = 'accepted'
    } else {
      b.guest.status = 'declined'
      const i = b.groupIds.indexOf(b.guest.groupId)
      if (i >= 0) {
        b.groupIds.splice(i, 1)
        b.groupNames.splice(i, 1)
      }
    }
    return { ...b }
  },
  async getGroupBusy({ groupIds, from, to }) {
    await sleep(200)
    return buildGroupBusy(groupIds, from, to, bookings(), currentLocale(), planStore())
  },
}

/** answers to invitations, so the inviting tutor is told (mock only) */
let answers: { bookingId: string; at: string }[] = []

const ACTIVITY_NAMES = { ru: appRu.spaces.activities, kz: appKz.spaces.activities, en: appEn.spaces.activities }

/**
 * Mock only: what the bell shows about joint events. The invited tutor hears about a new invitation,
 * the tutor who invited hears the answer. The backend sends these as ordinary notifications.
 */
export function mockBookingNotices(): AppNotification[] {
  const user = me()
  if (!user || (user.role !== 'tutor' && user.role !== 'admin')) return []
  const locale = currentLocale()
  const what = (b: Booking) =>
    `${ACTIVITY_NAMES[locale][b.activity]}, ${formatDate(b.date, locale, { weekday: 'short', day: 'numeric', month: 'short' })}, ${b.start}–${b.end}`
  // the invited group's tutor answers on the tutor page; the administration has no such page, so it is not notified
  const today = toISODate(clockNow())
  const out: AppNotification[] = []
  for (const b of bookings()) {
    // the same invitations the tutor page lists: still waiting and not in the past
    if (b.guest?.status === 'pending' && b.date >= today && invitationOwner(b) === user.id) {
      out.push({
        id: `inv-${b.id}`,
        kind: 'invitation',
        title: msg('Приглашение на совместное мероприятие', 'Бірлескен іс-шараға шақыру', 'Invitation to a joint event'),
        text: `${msg(`${b.groupNames[0]} приглашает ${b.guest.groupName}`, `${b.groupNames[0]} ${b.guest.groupName} тобын шақырады`, `${b.groupNames[0]} invites ${b.guest.groupName}`)}: ${what(b)}`,
        createdAt: b.createdAt,
        read: false,
        link: '/app/tutor',
      })
    }
  }
  for (const a of answers) {
    const b = bookings().find((x) => x.id === a.bookingId)
    if (!b?.guest || b.bookedById !== user.id) continue
    const yes = b.guest.status === 'accepted'
    out.push({
      id: `ans-${b.id}`,
      kind: 'invitation',
      title: yes
        ? msg(`${b.guest.groupName} придут`, `${b.guest.groupName} келеді`, `${b.guest.groupName} are coming`)
        : msg(`${b.guest.groupName} отказались`, `${b.guest.groupName} бас тартты`, `${b.guest.groupName} declined`),
      text: what(b),
      createdAt: a.at,
      read: false,
      link: '/app/spaces',
    })
  }
  return out
}

/**
 * The group of a joint event whose tutor has to confirm it: the one the booker does not tutor,
 * whichever order the groups were picked in. None when the booker tutors both.
 */
export function jointGuest(groupIds: string[], userId: string | undefined, all: Group[], gender?: Gender): Group | undefined {
  if (groupIds.length < 2) return undefined
  const foreign = groupIds.filter((id) => !assignedTo(all.find(g => g.id === id), { id: userId, role: 'tutor' }))
  if (!foreign.length) return undefined
  const guest = all.find(g => g.id === (foreign.length === 1 ? foreign[0] : groupIds[1]))
  const contact = gender && guest?.tutors?.[gender]
  return guest && contact ? { ...guest, tutorId: contact.id, tutor: contact.name } : guest
}

function invitationOwner(b: Booking) {
  return b.guest?.tutorId ?? groups.find(g => g.id === b.guest?.groupId)?.tutorId
}

/** mock only: a group got a new name in the new academic year */
export function renameMockGroup(groupId: string, name: string) {
  for (const b of bookings()) {
    const i = b.groupIds.indexOf(groupId)
    if (i >= 0) b.groupNames[i] = name
    if (b.guest?.groupId === groupId) b.guest.groupName = name
  }
}

/** mock only: the booking behind a plan item, to tell a joint booking */
export const findMockBooking = (id: string) => bookings().find((b) => b.id === id)

/** Checks the form before sending; the backend repeats them. Returns a message or null. */
export function validateBooking(b: Pick<BookingInput, 'date' | 'start' | 'end' | 'groupIds'>, now = clockNow()): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date)) return msg('Выберите дату', 'Күнді таңдаңыз', 'Choose a date')
  if (!b.groupIds.length) return msg('Выберите группу', 'Топты таңдаңыз', 'Choose a group')
  if (b.groupIds.length > MAX_GROUPS) return msg('Не больше двух групп', 'Екі топтан артық емес', 'Two groups at most')
  if (minutesOf(b.end) <= minutesOf(b.start))
    return msg('Конец должен быть позже начала', 'Аяқталуы басталуынан кейін болуы керек', 'End must be after start')
  if (minutesOf(b.start) < minutesOf(BOOKING_OPEN) || minutesOf(b.end) > minutesOf(BOOKING_CLOSE))
    return msg(
      `Бронь возможна с ${BOOKING_OPEN} до ${BOOKING_CLOSE}`,
      `Брондау ${BOOKING_OPEN}–${BOOKING_CLOSE} аралығында`,
      `Bookings run ${BOOKING_OPEN}–${BOOKING_CLOSE}`,
    )
  const today = toISODate(now)
  const nowMin = now.getHours() * 60 + now.getMinutes()
  if (b.date < today || (b.date === today && minutesOf(b.start) < nowMin))
    return msg('Это время уже прошло', 'Бұл уақыт өтіп кетті', 'That time has passed')
  return null
}

export const spacesService: SpacesService = USE_MOCKS ? withDemoLanguage(mockSpaces) : httpSpaces
