import type { AttendanceStatus, Lesson } from '@/types'
import { demoScale } from '@/pages/teacher/gradeScale'

export type DailyMark = { pair: number; subjectId: string; status: AttendanceStatus }
export type CuratorAcademic = { subjectAverages: number[]; marks: DailyMark[] }
export type RosterAcademic = { studentId: string; academic?: CuratorAcademic }
export function mean(values: number[]): number | null {
  const valid = values.filter(n => Number.isFinite(n) && n >= 0 && n <= 100)
  return valid.length ? valid.reduce((a,b) => a + b,0) / valid.length : null
}
export function studentMetrics(academic?: CuratorAcademic) {
  const marks = academic?.subjectAverages.filter(n => Number.isFinite(n) && n >= 0 && n <= 100) ?? []
  return { average: mean(marks), gpa: mean(marks.map(n => demoScale.find(b => n >= b.min)!.points)) }
}
export function groupMetrics(rows: RosterAcademic[]) {
  const values = rows.map(r => studentMetrics(r.academic))
  return { average: mean(values.flatMap(v => v.average === null ? [] : [v.average])), gpa: mean(values.flatMap(v => v.gpa === null ? [] : [v.gpa])), graded: values.filter(v => v.average !== null).length }
}
const slot = (m: { pair: number; subjectId: string }) => m.pair + ':' + m.subjectId
export function dailyMarks(core: DailyMark[], edits: DailyMark[], lessons: Lesson[]) {
  const slots = new Set(lessons.filter(l => !l.cancelled).map(slot))
  const merged = new Map<string, DailyMark>()
  for (const m of [...core, ...edits]) if (slots.has(slot(m)) && ['present','absent','late','excused'].includes(m.status)) merged.set(slot(m),m)
  return [...merged.values()].sort((a,b) => a.pair-b.pair)
}
export function dailySummary(rows: DailyMark[][], lessons: Lesson[]) {
  const count = { present:0, absent:0, late:0, excused:0 }
  rows.flat().forEach(m => count[m.status]++)
  const marked = Object.values(count).reduce((a,b)=>a+b,0)
  const expected = rows.length * new Set(lessons.filter(l=>!l.cancelled).map(slot)).size
  return { ...count, marked, expected, unmarked: Math.max(0, expected-marked) }
}

/** Grade facts for the mock roster, merged with edits saved in this browser. */
export function demoStudentAverages(grades: {studentId:string;subjectId:string;date:string;value:number}[], edits: {studentId:string;subjectId:string;date:string;score:number}[], studentId:string, today:string) {
  const [year,month,day]=today.split('-').map(Number)
  const start=month>=9 ? `${year}-09-01` : month===1&&day<=15 ? `${year-1}-09-01` : `${year}-01-16`
  const values=new Map<string,{subjectId:string;value:number}>()
  for(const g of grades) if(g.studentId===studentId&&g.date>=start&&g.date<=today) values.set(g.subjectId+'|'+g.date,g)
  for(const e of edits) if(e.studentId===studentId&&e.date>=start&&e.date<=today&&Number.isFinite(e.score)&&e.score>=0&&e.score<=100) values.set(e.subjectId+'|'+e.date,{subjectId:e.subjectId,value:e.score})
  const subjects = new Map<string,number[]>()
  for(const g of values.values()) subjects.set(g.subjectId,[...(subjects.get(g.subjectId)??[]),g.value])
  return [...subjects.values()].flatMap(v=>{const n=mean(v);return n===null?[]:[Math.round(n*10)/10]})
}
