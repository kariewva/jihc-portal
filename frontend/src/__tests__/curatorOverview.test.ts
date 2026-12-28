import { expect, it } from 'vitest'
import { dailyMarks, dailySummary, demoStudentAverages, groupMetrics, studentMetrics } from '@/features/overview/curator'
import { buildLessons } from '@/mocks/data'
import { buildFullSeed } from '@/core/seedStudy'
import { memoryStore } from '@/core/memoryStore'
import { curatorGroup } from '@/core/ops/people'
import { demoUsers } from '@/mocks/data'

const lesson = buildLessons('student',new Date(2026,11,28),1,true)[0]
it('does not turn missing marks into absences and ignores cancelled lessons',()=>{
  const cancelled = {...lesson,pair:6,cancelled:true}
  const mark={pair:lesson.pair,subjectId:lesson.subjectId,status:'present' as const}
  const edited={...mark,status:'late' as const}
  const rows=[dailyMarks([mark],[edited],[lesson,cancelled]),dailyMarks([],[],[lesson,cancelled])]
  expect(rows[0]).toEqual([edited])
  expect(dailySummary(rows,[lesson,cancelled])).toEqual({present:0,absent:0,late:1,excused:0,marked:1,expected:2,unmarked:1})
  expect(dailyMarks([mark],[],[{...lesson,cancelled:true}])).toEqual([])
})
it('calculates GPA from subject averages and excludes ungraded students',()=>{
  expect(studentMetrics({subjectAverages:[100,50],marks:[]})).toEqual({average:75,gpa:2.5})
  expect(studentMetrics({subjectAverages:[],marks:[]})).toEqual({average:null,gpa:null})
  expect(groupMetrics([{studentId:'a',academic:{subjectAverages:[100,50],marks:[]}},{studentId:'b'}])).toEqual({average:75,gpa:2.5,graded:1})
})
it('uses current semester fictional grades and incorporates saved score edits',()=>{
  const base=[{studentId:'a',subjectId:'web',date:'2026-12-01',value:80},{studentId:'a',subjectId:'web',date:'2026-12-02',value:100},{studentId:'a',subjectId:'db',date:'2026-05-02',value:100}]
  expect(demoStudentAverages(base,[{studentId:'a',subjectId:'web',date:'2026-12-01',score:60}], 'a','2026-12-28')).toEqual([80])
})
it('returns only the curator’s own roster and actual marks for today',async()=>{
  const now=new Date(2026,11,28,10,35)
  const seed=buildFullSeed(now)
  const own=seed.students.find(s=>s.groupId==='g-p221')!
  const other=seed.students.find(s=>s.groupId!=='g-p221')!
  const mark={id:'cur-test',studentId:own.id,groupId:own.groupId,subjectId:lesson.subjectId,subject:lesson.subject,date:'2026-12-28',pair:lesson.pair,status:'late' as const,teacher:lesson.teacher}
  seed.attendance.push(mark,{...mark,id:'cur-other',studentId:other.id,groupId:other.groupId})
  const group=await curatorGroup({db:memoryStore(seed),now,locale:'en',actor:{id:demoUsers.teacher.id,role:'teacher',name:'Demo',permissions:[]}})
  expect(group.every(r=>r.groupId==='g-p221')).toBe(true)
  expect(group.find(r=>r.studentId===own.id)?.academic?.marks).toEqual([{pair:lesson.pair,subjectId:lesson.subjectId,status:'late'}])
  expect(group.some(r=>r.studentId===other.id)).toBe(false)
})
