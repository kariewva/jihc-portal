import { expect, it } from 'vitest'
import { eveningCounts } from '@/features/tutor/overview'
import { buildSeed } from '@/core/seed'
import { memoryStore } from '@/core/memoryStore'
import { appeals, answerAppeal, sendAppeal, markDorm } from '@/core/ops/students'
import { groupStudents } from '@/core/ops/study'
import type { Ctx, Actor } from '@/core/db'

it('does not count unmarked residents, including leave, as present or absent',()=>{
  expect(eveningCounts([{status:'present'},{status:'absent'},{status:null},{status:null,awayUntil:'2026-12-30'}])).toEqual({total:4,present:1,absent:1,marked:2,unmarked:2,away:1})
  expect(eveningCounts([])).toEqual({total:0,present:0,absent:0,marked:0,unmarked:0,away:0})
})

it('routes dorm appeals only to the assigned tutor and protects the roster and replies',async()=>{
  const now=new Date('2026-12-28T12:00:00+05:00')
  const seed=buildSeed(now)
  const db=memoryStore(seed)
  const group=seed.groups.find(g=>g.curatorId&&g.tutorMaleId&&g.tutorFemaleId)!
  const pupil=seed.students.find(s=>s.groupId===group.id&&s.gender==='female')!
  const actor=(id:string,role:Actor['role'],gender?:Actor['gender']):Actor=>({id,role,gender,name:'Test',permissions:[]})
  const ctx=(a:Actor):Ctx=>({db,actor:a,now,locale:'ru'})
  const student=ctx(actor(pupil.userId,'student','female'))
  const tutor=ctx(actor(group.tutorFemaleId!,'tutor','female'))
  const other=ctx(actor(group.tutorMaleId!,'tutor','male'))
  const teacher=ctx(actor(group.curatorId!,'teacher'))
  const dorm=await sendAppeal(student,{topic:'dorm',body:'Вопрос по комнате'})
  const study=await sendAppeal(student,{topic:'study',body:'Вопрос по учебному плану'})
  expect((await appeals(tutor)).some(a=>a.id===dorm.id)).toBe(true)
  expect((await appeals(tutor)).some(a=>a.id===study.id)).toBe(false)
  expect((await appeals(other)).some(a=>a.id===dorm.id)).toBe(false)
  expect((await appeals(teacher)).some(a=>a.id===dorm.id)).toBe(false)
  expect((await appeals(teacher)).some(a=>a.id===study.id)).toBe(true)
  expect((await groupStudents(tutor,{id:group.id})).every(s=>s.gender==='female')).toBe(true)
  await expect(answerAppeal(other,{id:dorm.id,answer:'Denied'})).rejects.toBeDefined()
  await expect(answerAppeal(teacher,{id:dorm.id,answer:'Denied'})).rejects.toBeDefined()
  await expect(answerAppeal(tutor,{id:study.id,answer:'Denied'})).rejects.toBeDefined()
  await expect(markDorm(other,{day:'2026-12-28',marks:[{studentId:pupil.id,status:'present'}]})).rejects.toBeDefined()
  await answerAppeal(tutor,{id:dorm.id,answer:'Можно обратиться вечером'})
  expect((await appeals(student)).find(a=>a.id===dorm.id)?.answer).toBe('Можно обратиться вечером')
})
