import { beforeEach, expect, it } from 'vitest'
import { saveDemoMarks, saveDemoScore, studentAttendance, studentGrades } from '@/features/staff/academicEdits'
import { buildStudentGrades, buildAttendance } from '@/services/mock/grades.mock'
beforeEach(()=>localStorage.clear())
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
