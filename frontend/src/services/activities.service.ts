import { assignedTo } from './tutor.service'
/**
 * Weekly plan of evening activities (after the second etude, until lights-out).
 * A tutor plans each evening of the group: in the etude classroom, or in a space,
 * in which case the booking is made together with the plan.
 */
import { withDemoLanguage } from '@/mocks/demoI18n'
import type { Booking, PlanInput, PlannedActivity } from '@/types'
import { api, ApiError } from './api/client'
import { USE_MOCKS } from './config'
import { findMockBooking, spacesService, validateBooking } from './spaces.service'
import { groups } from '@/mocks/data'
import { spaces } from '@/mocks/spaces'
import { planStore as plan, resetPlanStore } from '@/mocks/planStore'
import { localized as msg, sessionUser as me } from '@/mocks/mockSession'
import { overlaps, sameAudience } from '@/utils/conflicts'
import { sleep } from '@/utils'

/** activities start after the second etude ends */
export const EVENING_START = '21:00'

export interface ActivitiesService {
  /** the plan of one group, with the group's bookings made outside the plan */
  getPlan(q: { groupId: string; from: string; to: string }): Promise<PlannedActivity[]>
  /** 403 for students; 409 when the group already has something then; books the space when place is 'space' */
  planActivity(input: PlanInput): Promise<PlannedActivity>
  /** also cancels the booking made for it */
  removeActivity(id: string): Promise<void>
}

const httpActivities: ActivitiesService = {
  getPlan: (q) => api.get('/activities', q),
  planActivity: (input) => api.post('/activities', input),
  removeActivity: (id) => api.delete(`/activities/${id}`),
}

/* ---------------- Mock ---------------- */

/** for tests */
export const resetMockPlan = resetPlanStore

/** a booking of the group that nobody planned, shown in the plan as it is */
const fromBooking = (b: Booking, groupId: string): PlannedActivity => ({
  id: `bk:${b.id}`,
  groupId,
  groupName: b.groupNames[b.groupIds.indexOf(groupId)] ?? groupId,
  date: b.date,
  start: b.start,
  end: b.end,
  activity: b.activity,
  place: 'space',
  spaceId: b.spaceId,
  bookingId: b.id,
  note: b.note,
  plannedById: b.bookedById,
  plannedBy: b.bookedBy,
  gender: spaces.find((s) => s.id === b.spaceId)?.gender,
  sharedWith: b.groupNames.filter((_, i) => b.groupIds[i] !== groupId),
  pending: b.guest?.status === 'pending' && b.guest.groupId === groupId,
})

const hidden = { place: 'space' as const, plannedById: '', plannedBy: '' }

const mockActivities: ActivitiesService = {
  async getPlan({ groupId, from, to }) {
    const [bookings, busy] = await Promise.all([
      spacesService.getBookings({ from, to }),
      spacesService.getGroupBusy({ groupIds: [groupId], from, to }),
    ])
    const own = plan().filter((p) => p.groupId === groupId && p.date >= from && p.date <= to)
    const linked = new Set(
      plan()
        .map((p) => p.bookingId)
        .filter(Boolean),
    )
    // bookings of the group made outside the plan; one in the other dormitory shows as busy, without the room
    const extra = busy
      .filter((b) => b.kind === 'booking' && !linked.has(b.bookingId))
      .map((b) => {
        const full = bookings.find((x) => x.id === b.bookingId)
        return full
          ? fromBooking(full, groupId)
          : ({
              ...hidden,
              id: `bk:${b.bookingId}`,
              groupId,
              groupName: b.groupName,
              date: b.date,
              start: b.start,
              end: b.end,
              activity: b.title,
              bookingId: b.bookingId,
              gender: b.gender,
            } as PlannedActivity)
      })
    return [...own, ...extra].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
  },

  async planActivity(input) {
    await sleep(250)
    const user = me()
    if (!user || (user.role !== 'tutor' && user.role !== 'admin')) {
      throw new ApiError(403, 'FORBIDDEN', msg('Вечера планируют тьюторы', 'Кештерді тьюторлар жоспарлайды', 'Tutors plan the evenings'))
    }
    if (user.role !== 'admin' && !assignedTo(groups.find(g => g.id === input.groupId), user)) {
      throw new ApiError(
        403,
        'FORBIDDEN',
        msg('Вечер группы планирует её тьютор', 'Топтың кешін оның тьюторы жоспарлайды', 'The group’s tutor plans its evenings'),
      )
    }
    const problem = validateBooking({ ...input, groupIds: [input.groupId] })
    if (problem) throw new ApiError(422, 'VALIDATION_ERROR', problem)
    const current = await mockActivities.getPlan({ groupId: input.groupId, from: input.date, to: input.date })
    const gender = input.place === 'space' ? spaces.find((s) => s.id === input.spaceId)?.gender : undefined
    const clash = current.find((p) => overlaps(p, input) && sameAudience(p.gender, gender))
    if (clash) {
      throw new ApiError(
        409,
        'GROUP_BUSY',
        msg(
          `В это время у группы уже есть активити (${clash.start}–${clash.end})`,
          `Бұл уақытта топтың белсенділігі бар (${clash.start}–${clash.end})`,
          `The group already has an activity then (${clash.start}–${clash.end})`,
        ),
      )
    }
    if (input.place === 'space' && !input.spaceId) {
      throw new ApiError(422, 'VALIDATION_ERROR', msg('Выберите помещение', 'Орынды таңдаңыз', 'Choose a space'))
    }
    // the space is booked first: if it is taken, nothing is planned
    const booking =
      input.place === 'space'
        ? await spacesService.createBooking({
            spaceId: input.spaceId!,
            date: input.date,
            start: input.start,
            end: input.end,
            groupIds: [input.groupId],
            activity: input.activity,
            note: input.note,
          })
        : undefined
    const created: PlannedActivity = {
      ...input,
      spaceId: input.place === 'space' ? input.spaceId : undefined,
      id: `pa-${Date.now()}`,
      groupName: groups.find((g) => g.id === input.groupId)?.name ?? input.groupId,
      bookingId: booking?.id,
      // a dorm activity takes only the girls or only the boys of the group
      gender,
      plannedById: user.id,
      plannedBy: user.name,
    }
    plan().push(created)
    return created
  },

  async removeActivity(id) {
    await sleep(200)
    const user = me()
    if (id.startsWith('bk:')) {
      // a joint booking belongs to several groups: removing it from one plan must not cancel it for the others
      if ((findMockBooking(id.slice(3))?.groupIds.length ?? 0) > 1) {
        throw new ApiError(
          409,
          'SHARED_BOOKING',
          msg(
            'Это общая бронь нескольких групп, отменить её можно в «Помещениях»',
            'Бұл бірнеше топтың ортақ брондауы, оны «Орындар» бетінде болдырмауға болады',
            'This booking is shared by several groups; cancel it on the Spaces page',
          ),
        )
      }
      return spacesService.cancelBooking(id.slice(3))
    }
    const i = plan().findIndex((p) => p.id === id)
    if (i < 0) return
    const item = plan()[i]
    if (user?.role !== 'admin' && (user?.role !== 'tutor' || item.plannedById !== user.id)) {
      throw new ApiError(
        403,
        'FORBIDDEN',
        msg('Удалить можно только свой план', 'Тек өз жоспарыңызды өшіруге болады', 'You can remove only your own plan'),
      )
    }
    // cancelling the booking also drops the plan item made with it
    if (item.bookingId) await spacesService.cancelBooking(item.bookingId)
    const j = plan().findIndex((p) => p.id === id)
    if (j >= 0) plan().splice(j, 1)
  },
}

export const activitiesService: ActivitiesService = USE_MOCKS ? withDemoLanguage(mockActivities) : httpActivities
