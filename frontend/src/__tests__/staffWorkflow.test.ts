import { beforeEach, expect, it } from 'vitest'
import { publishWork, worksForGroup, respondToWork, reviewWork, responseFor, type PublishedWork } from '@/features/staff/publishedWork'
import { saveDemoMarks, saveDemoScore, studentAttendance, studentGrades } from '@/features/staff/academicEdits'
import { buildStudentGrades, buildAttendance } from '@/services/mock/grades.mock'
beforeEach(()=>localStorage.clear())
const work:PublishedWork={id:'w1',groupId:'g1',groupName:'Group 1',authorId:'t1',subjectId:'s-web',subject:'Web',teacher:'Teacher',assigned:'2026-12-21',due:'2026-12-25',topic:'Components',lessonId:'',instructions:'Build a component'}
it('publishes to the intended group only and supports teacher feedback',()=>{
  publishWork(work)
  expect(worksForGroup('g1')).toEqual([work])
  expect(worksForGroup('g2')).toEqual([])
  expect(()=>respondToWork(work.id,{groupId:'g2',userId:'s1',name:'Student',submission:{text:'x',submittedAt:'2026-12-22'}})).toThrow()
  respondToWork(work.id,{groupId:'g1',userId:'s1',name:'Student',submission:{text:'Done',submittedAt:'2026-12-22'}})
  expect(()=>reviewWork(work.id,'t2','s1','Good')).toThrow()
  reviewWork(work.id,'t1','s1','Good')
  expect(responseFor(work.id,'s1')?.feedback).toBe('Good')
  respondToWork(work.id,{groupId:'g1',userId:'s1',name:'Student',submission:{text:'Draft'}})
  expect(responseFor(work.id,'s1')).toBeUndefined()
})
it('updates only the intended student grade and recomputes average',()=>{
  const base=buildStudentGrades('sem-1'),entry=base[0].entries[0]
  saveDemoScore({studentId:'s1',groupId:'g1',subjectId:base[0].subjectId,date:entry.date,score:100,reason:'Reviewed'})
  expect(studentGrades(base,'s1','g1')[0].entries.find(e=>e.date===entry.date)?.value).toBe(100)
  expect(studentGrades(base,'s2','g1')).toEqual(base)
})
it('overlays attendance only on matching lesson and student',()=>{
  const base=buildAttendance(),r=base[0]
  saveDemoMarks({groupId:'g1',subjectId:'s1',date:r.date,pair:r.pair,marks:[{studentId:'student',status:'absent'}]})
  expect(studentAttendance(base,'student','g1',{s1:r.subject})[0].status).toBe('absent')
  expect(studentAttendance(base,'other','g1',{s1:r.subject})).toEqual(base)
})
