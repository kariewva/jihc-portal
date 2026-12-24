/** Every operation of the core with its REST address. The backend mounts this table and the browser client calls it. */
import * as college from './ops/college'
import * as office from './ops/office'
import * as pay from './ops/payments'
import * as people from './ops/people'
import * as rooms from './ops/rooms'
import * as services from './ops/services'
import * as st from './ops/students'
import type { Ctx } from './db'

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'
// oxlint-disable-next-line typescript/no-explicit-any
type Op = (ctx: Ctx, input: any) => Promise<unknown>
const r = <F extends Op>(method: Method, path: string, run: F) => ({ method, path, run })

export const routes = {
  payOverview: r('GET', '/payments/overview', pay.overview),
  payList: r('GET', '/payments/accounts', pay.list),
  payAccount: r('GET', '/payments/accounts/:id', pay.account),
  payMine: r('GET', '/me/payments', pay.mine),
  payJournal: r('GET', '/payments', pay.journal),
  payAddCharges: r('POST', '/payments/charges', pay.addCharges),
  payCancelCharge: r('POST', '/payments/charges/:id/cancel', pay.cancelCharge),
  payRecord: r('POST', '/payments', pay.pay),
  payRefund: r('POST', '/payments/:id/refund', pay.refund),
  payImport: r('POST', '/payments/import', pay.importFile),
  payRemind: r('POST', '/payments/reminders', pay.remind),

  upload: r('POST', '/files', st.upload),
  file: r('GET', '/files/:id', st.file),
  leaves: r('GET', '/leaves', st.leaves),
  askLeave: r('POST', '/leaves', st.askLeave),
  consentLeave: r('POST', '/leaves/:id/consent', st.consentLeave),
  decideLeave: r('POST', '/leaves/:id/decision', st.decideLeave),
  returned: r('POST', '/leaves/:id/return', st.returned),
  dormDay: r('GET', '/dorm/presence', st.dormDay),
  markDorm: r('POST', '/dorm/presence', st.markDorm),
  excuses: r('GET', '/excuses', st.excuses),
  sendExcuse: r('POST', '/excuses', st.sendExcuse),
  decideExcuse: r('POST', '/excuses/:id/decision', st.decideExcuse),
  appeals: r('GET', '/appeals', st.appeals),
  sendAppeal: r('POST', '/appeals', st.sendAppeal),
  answerAppeal: r('POST', '/appeals/:id/answer', st.answerAppeal),
  forwardAppeal: r('POST', '/appeals/:id/forward', st.forwardAppeal),
  tickets: r('GET', '/tickets', st.tickets),
  sendTicket: r('POST', '/tickets', st.sendTicket),
  moveTicket: r('POST', '/tickets/:id/status', st.moveTicket),
  certificates: r('GET', '/certificates', st.certificates),
  orderCertificate: r('POST', '/certificates', st.orderCertificate),
  decideCertificate: r('POST', '/certificates/:id/status', st.decideCertificate),
  certificateFacts: r('GET', '/certificates/:id/document', st.certificateFacts),

  family: r('GET', '/family', people.family),
  childStudy: r('GET', '/family/:studentId/study', people.childStudy),
  parentCode: r('POST', '/me/parent-code', people.parentCode),
  linkChild: r('POST', '/family/link', people.linkChild),
  curatorGroup: r('GET', '/curator/students', people.curatorGroup),
  govList: r('GET', '/gov/:system', people.govList),
  govStudent: r('GET', '/gov/:system/students/:id', people.govStudent),
  govExport: r('POST', '/gov/:system/export', people.govExport),
  govMark: r('POST', '/gov/:system/students/:id/transferred', people.govMark),
  myApplication: r('GET', '/me/application', people.myApplication),
  saveApplication: r('PUT', '/me/application', people.saveApplication),
  attachDocument: r('POST', '/me/application/documents', people.attachDocument),
  submitApplication: r('POST', '/me/application/submit', people.submitApplication),
  applications: r('GET', '/admission/applications', people.applications),
  application: r('GET', '/admission/applications/:id', people.application),
  markOriginal: r('POST', '/admission/applications/:id/originals', people.markOriginal),
  decideApplication: r('POST', '/admission/applications/:id/decision', people.decideApplication),
  enrol: r('POST', '/admission/enrol', people.enrol),

  books: r('GET', '/library/books', services.books),
  addBook: r('POST', '/library/books', services.addBook),
  loans: r('GET', '/library/loans', services.loans),
  issueBook: r('POST', '/library/loans', services.issueBook),
  returnBook: r('POST', '/library/loans/:id/return', services.returnBook),
  careRecords: r('GET', '/care/records', services.careRecords),
  careRecord: r('GET', '/care/records/:id', services.careRecord),
  addCareRecord: r('POST', '/care/records', services.addCareRecord),
  dropFlag: r('POST', '/care/records/:id/unflag', services.dropFlag),
  exemptions: r('GET', '/care/exemptions', services.exemptions),
  addExemption: r('POST', '/care/exemptions', services.addExemption),

  mySchedule: r('GET', '/me/schedule', college.mySchedule),
  weeks: r('GET', '/timetable/weeks', college.weekList),
  week: r('GET', '/timetable/week', college.week),
  lessonChanges: r('GET', '/timetable/changes', college.changesFor),
  changeLesson: r('POST', '/timetable/changes', college.changeLesson),
  confirmWeek: r('POST', '/timetable/week/confirm', college.confirmWeek),
  importSlots: r('POST', '/timetable/import', college.importSlots),
  teacherAbsences: r('GET', '/teacher-absences', college.teacherAbsences),
  addTeacherAbsence: r('POST', '/teacher-absences', college.addTeacherAbsence),
  workload: r('GET', '/workload', college.workload),
  saveWorkload: r('POST', '/workload', college.saveWorkload),
  dropWorkload: r('DELETE', '/workload/:id', college.dropWorkload),
  approvals: r('GET', '/approvals', college.approvals),
  sendApproval: r('POST', '/approvals/:kind/send', college.sendApproval),
  decideApproval: r('POST', '/approvals/:kind/decision', college.decideApproval),
  summary: r('GET', '/director/summary', college.summary),

  rooms: r('GET', '/rooms', rooms.rooms),
  roomWeek: r('GET', '/rooms/:id/week', rooms.roomWeek),
  saveRoom: r('POST', '/rooms', rooms.saveRoom),
  roomBookings: r('GET', '/room-bookings', rooms.roomBookings),
  bookRoom: r('POST', '/room-bookings', rooms.bookRoom),
  decideBooking: r('POST', '/room-bookings/:id/decision', rooms.decideBooking),
  cancelRoomBooking: r('DELETE', '/room-bookings/:id', rooms.cancelRoomBooking),

  reports: r('GET', '/reports', office.reports),
  runReport: r('GET', '/reports/run', office.runReport),
  saveReport: r('POST', '/reports', office.saveReport),
  dropReport: r('DELETE', '/reports/:id', office.dropReport),
  logExport: r('POST', '/reports/exported', office.logExport),
  people: r('GET', '/admin/people', office.people),
  saveUser: r('POST', '/admin/people', office.saveUser),
  auditLog: r('GET', '/admin/audit', office.auditLog),
  catalogs: r('GET', '/catalogs', office.catalogs),
  saveCatalogs: r('PUT', '/catalogs', office.saveCatalogs),
  notices: r('GET', '/me/notices', office.notices),
  readNotices: r('POST', '/me/notices/read', office.readNotices),
  studentPicker: r('GET', '/pickers/students', office.studentPicker),
  groupPicker: r('GET', '/pickers/groups', office.groupPicker),
}
export type OpName = keyof typeof routes
export type OpInput<K extends OpName> = Parameters<(typeof routes)[K]['run']>[1]
export type OpResult<K extends OpName> = Awaited<ReturnType<(typeof routes)[K]['run']>>
