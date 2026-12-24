import type { Lesson } from '@/types'
import { minutesOf } from '@/utils'

export const PERIODS = [
  ['1', '08:30', '09:15'], ['2', '09:20', '10:05'],
  ['3', '10:20', '11:05'], ['4', '11:10', '11:55'],
  ['5', '12:00', '12:45'], ['5', '12:50', '13:35'],
  ['6', '13:40', '14:25'], ['7', '14:35', '15:20'],
  ['8', '15:25', '16:10'], ['9', '16:15', '17:00'], ['10', '17:05', '17:50'],
] as const

export const GRID_START = minutesOf(PERIODS[0][1])
export const GRID_END = minutesOf(PERIODS[PERIODS.length - 1][2])
export const position = (time: string | number) => 100 * ((typeof time === 'string' ? minutesOf(time) : time) - GRID_START) / (GRID_END - GRID_START)

/** The full break includes changing rooms before and after the meal slot. */
export function lunchWindow(course: number) {
  return course === 1 ? { start: '12:45', end: '13:40' } : { start: '13:35', end: '14:35' }
}

export interface GridBlock {
  start: string
  end: string
  lessons: Lesson[]
  lane: number
}

/** Keep lunch clear even when it interrupts a pair. Merge equivalent adjacent
 * lessons only when they share the subject, room, teacher, type and status. */
export function gridBlocks(lessons: Lesson[]): GridBlock[] {
  const items: GridBlock[] = lessons.flatMap(l => {
    const spans = l.lunch && l.halves?.length ? l.halves : [l]
    return spans.map(s => ({ start: s.start, end: s.end, lessons: [l], lane: 0 }))
  }).sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end))
  const out: GridBlock[] = []
  const laneEnds: string[] = []
  for (const b of items) {
    const l = b.lessons[0]
    const prev = out.findLast(p => {
      const a = p.lessons[0]
      const gap = minutesOf(b.start) - minutesOf(p.end)
      return gap >= 0 && gap <= 15 && laneEnds[p.lane] === p.end &&
        a.subjectId === l.subjectId && a.room === l.room && a.teacher === l.teacher &&
        a.groupId === l.groupId && a.type === l.type && a.cancelled === l.cancelled &&
        JSON.stringify(a.substitution) === JSON.stringify(l.substitution)
    })
    if (prev) {
      prev.end = b.end
      if (!prev.lessons.some(x => x.id === l.id)) prev.lessons.push(l)
      laneEnds[prev.lane] = b.end
    } else {
      let lane = laneEnds.findIndex(end => end <= b.start)
      if (lane < 0) lane = laneEnds.length
      laneEnds[lane] = b.end
      out.push({ ...b, lane })
    }
  }
  return out
}
