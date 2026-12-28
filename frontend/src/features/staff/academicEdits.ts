import type { AttendanceRecord, AttendanceStatus, SubjectGrades } from '@/types'
import { round1 } from '@/utils'
type Mark = {studentId:string;groupId:string;subjectId:string;date:string;pair:number;status:AttendanceStatus}
type Score = {studentId:string;groupId:string;subjectId:string;date:string;score:number;reason:string}
const MARKS='jihc.staff.marks.v1', SCORES='jihc.staff.scores.v1'
function read<T>(key:string):T[]{try{const a=JSON.parse(localStorage.getItem(key)??'[]');return Array.isArray(a)?a:[]}catch{return []}}
export function saveDemoMarks(input:{groupId:string;subjectId:string;date:string;pair:number;marks:{studentId:string;status:AttendanceStatus}[]}){
  const rows=read<Mark>(MARKS).filter(r=>r.groupId!==input.groupId||r.subjectId!==input.subjectId||r.date!==input.date||r.pair!==input.pair)
  localStorage.setItem(MARKS,JSON.stringify([...rows,...input.marks.map(m=>({...m,groupId:input.groupId,subjectId:input.subjectId,date:input.date,pair:input.pair}))]))
}
export function saveDemoScore(row:Score){
  if(!Number.isFinite(row.score)||row.score<0||row.score>100)throw Error('Invalid score')
  const rows=read<Score>(SCORES).filter(r=>r.studentId!==row.studentId||r.groupId!==row.groupId||r.subjectId!==row.subjectId||r.date!==row.date)
  localStorage.setItem(SCORES,JSON.stringify([...rows,row]))
}
export function studentGrades(base:SubjectGrades[],studentId:string,groupId:string){
  const edits=read<Score>(SCORES).filter(r=>r.studentId===studentId&&r.groupId===groupId)
  return base.map(s=>{
    const scores=edits.filter(r=>r.subjectId===s.subjectId)
    if(!scores.length)return s
    const entries=[...s.entries]
    for(const r of scores){
      const idx=entries.findIndex(e=>e.date===r.date)
      if(idx>=0)entries[idx]={...entries[idx],value:r.score,comment:r.reason}
      else entries.push({id:'teacher-'+r.subjectId+'-'+r.date,subjectId:r.subjectId,date:r.date,value:r.score,maxValue:100,workType:'current',title:s.subject,comment:r.reason,teacher:s.teacher})
    }
    return {...s,entries:entries.sort((a,b)=>a.date.localeCompare(b.date)),average:round1(entries.reduce((v,e)=>v+e.value,0)/entries.length)}
  })
}
export function studentAttendance(base:AttendanceRecord[],studentId:string,groupId:string,subjects:Record<string,string>){
  const marks=read<Mark>(MARKS).filter(r=>r.studentId===studentId&&r.groupId===groupId)
  return base.map(a=>{
    const found=marks.find(m=>m.date===a.date&&m.pair===a.pair&&subjects[m.subjectId]===a.subject)
    return found?{...a,status:found.status,note:undefined}:a
  })
}

/** Current demo marks for an explicitly selected group and date. */
export function demoMarksForGroup(groupId: string, date: string) {
  return read<Mark>(MARKS).filter(m => m.groupId === groupId && m.date === date)
}

export function demoScoresForGroup(groupId: string) {
  return read<Score>(SCORES).filter(s => s.groupId === groupId)
}
