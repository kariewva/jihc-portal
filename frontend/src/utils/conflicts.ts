import type { Gender, GroupBusy } from '@/types'

export interface Slot {
  date: string
  start: string
  end: string
  groupIds: string[]
  /** set when the slot is in a dormitory */
  gender?: Gender
}

/**
 * Every group has girls and boys, and they live in different dormitories:
 * an evening in the girls' dorm and one in the boys' dorm do not take the same people.
 */
export const sameAudience = (a?: Gender, b?: Gender) => !a || !b || a === b

export function overlaps(a: { start: string; end: string }, b: { start: string; end: string }) {
  return a.start < b.end && b.start < a.end // HH:mm compares as text
}

/**
 * What the chosen groups already have during the slot.
 * `blocking` are other bookings and planned activities of the same group (a group cannot be in two places);
 * `warnings` are lessons, electives and etudes the curator may still decide to override.
 */
export function findConflicts(slot: Slot, busy: GroupBusy[], ignoreBookingId?: string) {
  const hits = busy.filter(
    (b) =>
      b.date === slot.date &&
      slot.groupIds.includes(b.groupId) &&
      (!ignoreBookingId || b.bookingId !== ignoreBookingId) &&
      sameAudience(slot.gender, b.gender) &&
      overlaps(b, slot),
  )
  return {
    blocking: hits.filter((b) => b.kind === 'booking' || b.kind === 'activity'),
    warnings: hits.filter((b) => b.kind !== 'booking' && b.kind !== 'activity'),
  }
}
