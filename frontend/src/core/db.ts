/**
 * Entities of the college core and the storage contract.
 * The rules in core/ops work with this contract only: the browser demo gives them an in-memory store,
 * the backend a PostgreSQL one, so every rule is written once.
 */
import type { ActivityKind, AnnouncementCategory, AttendanceStatus, CollegeEvent, Gender, InvitationStatus, LessonType, LifePost, Locale, Role, Space } from '@/types'

export interface UserRow {
  id: string
  role: Role
  firstName: string
  lastName: string
  middleName?: string
  email: string
  gender?: Gender
  position?: string
  status: 'active' | 'invited' | 'blocked'
  /** rights given on top of the role */
  permissions: Permission[]
}
export type Permission = 'reports' | 'books' | 'certificate_templates' | 'rooms'
export interface GroupRow {
  id: string
  name: string
  course: number
  specialty: string
  curatorId?: string
  curator?: string
  tutorMaleId?: string
  tutorFemaleId?: string
  /** 2026–2027: the group graduated in that year; it stays for the papers of its students */
  archivedYear?: string
}
export type Funding = 'paid' | 'grant'
export interface StudentRow {
  id: string
  userId?: string
  fullName: string
  gender: Gender
  groupId: string
  funding: Funding
  contractNo?: string
  dormRoom?: string
  average: number
  attendanceRate: number
  birthDate: string
  iin: string
  citizenship: string
  address: string
  phone: string
  school: string
  parentName: string
  parentPhone: string
  parentWork: string
}
export interface ParentLinkRow { id: string; parentId: string; studentId: string; relation: string }
export interface ParentCodeRow { id: string; studentId: string; code: string; expiresAt: string; usedAt?: string }

/* ---------------- accounting ---------------- */
export type ChargeKind = 'tuition' | 'dorm' | 'meals' | 'other'
export type PayMethod = 'cash' | 'transfer' | 'card' | 'kaspi' | 'import'
export interface ChargeRow {
  id: string
  studentId: string
  kind: ChargeKind
  title: string
  amount: number
  dueDate: string
  createdBy: string
  createdAt: string
  cancelledAt?: string
  cancelReason?: string
}
export interface PaymentRow {
  id: string
  receiptNo: number
  chargeId: string
  studentId: string
  amount: number
  method: PayMethod
  paidOn: string
  comment?: string
  recordedBy: string
  recordedAt: string
  refundedAt?: string
  refundReason?: string
}
export interface PaymentImportRow { id: string; fileName: string; rowsCount: number; changed: number; notFound: number; authorName: string; at: string }

/* ---------------- student services ---------------- */
export interface LeaveRow {
  id: string
  studentId: string
  from: string
  to: string
  reason: string
  consent: 'pending' | 'yes' | 'no'
  decision: 'pending' | 'yes' | 'no'
  leftAt?: string
  returnedAt?: string
  createdAt: string
}
export interface PresenceRow { id: string; studentId: string; day: string; status: 'present' | 'absent'; reason?: string; markedBy: string }
export interface ExcuseRow {
  id: string
  studentId: string
  from: string
  to: string
  reason: string
  fileId?: string
  status: 'pending' | 'accepted' | 'rejected'
  authorId: string
  createdAt: string
}
export interface AppealRow {
  id: string
  studentId: string
  topic: 'repair' | 'study' | 'other' | 'dorm'
  room?: string
  body: string
  status: 'new' | 'answered' | 'forwarded' | 'closed'
  answer?: string
  ticketId?: string
  createdAt: string
}
export type TicketStatus = 'new' | 'work' | 'done' | 'closed'
export interface TicketRow {
  id: string
  title: string
  category: 'repair' | 'tech' | 'equipment'
  room: string
  description: string
  authorId: string
  authorName: string
  fromStudent: boolean
  assignee?: string
  status: TicketStatus
  createdAt: string
  closedAt?: string
}
export type CertKind = 'study' | 'transcript' | 'military'
export interface CertificateRow {
  id: string
  number: number
  studentId: string
  kind: CertKind
  lang: Locale
  copies: number
  place?: string
  status: 'new' | 'ready' | 'issued' | 'rejected'
  note?: string
  createdAt: string
}
export interface FileRow { id: string; ownerId: string; name: string; mime: string; data: string; createdAt: string }

/* ---------------- admission ---------------- */
export type DocKind = 'id' | 'school' | 'medical' | 'photo'
export interface ApplicationRow {
  id: string
  userId: string
  status: 'draft' | 'review' | 'returned' | 'accepted' | 'rejected' | 'enrolled'
  step: number
  fullName: string
  birthDate: string
  gender: Gender
  iin: string
  phone: string
  address: string
  school: string
  specialty: string
  funding: Funding
  parentName: string
  parentPhone: string
  parentWork: string
  documents: Partial<Record<DocKind, { fileId: string; original: boolean }>>
  consent: boolean
  comment?: string
  submittedAt?: string
}

/* ---------------- curator, library, care ---------------- */
export type GovSystem = 'balazhan' | 'smartnation'
export interface GovTransferRow { id: string; studentId: string; system: GovSystem; hash: string; byName: string; at: string }
export interface BookRow { id: string; title: string; author: string; year: number; isbn?: string; copies: number }
export interface LoanRow { id: string; bookId: string; studentId: string; issuedOn: string; dueOn: string; returnedOn?: string }
export type CareKind = 'psych' | 'medical'
export interface CareRecordRow { id: string; studentId: string; kind: CareKind; type: 'consult' | 'appeal' | 'visit'; day: string; body: string; authorId: string; flagUntil?: string }
export interface ExemptionRow { id: string; studentId: string; scope: 'pe' | 'all'; from: string; to: string; authorId: string }

/* ---------------- deputy director ---------------- */
export interface WorkloadRow { id: string; subject: string; groupId: string; teacher: string; autumn: number; spring: number; plan: number }
export interface TeacherNormRow { id: string; teacher: string; norm: number }
export interface ApprovalRow { id: string; kind: 'workload' | 'timetable'; status: 'draft' | 'sent' | 'approved' | 'returned'; note?: string; byName?: string; at?: string }
export interface WeekRow { id: string; monday: string; confirmedBy: string; confirmedAt: string }
export interface TeacherAbsenceRow { id: string; teacher: string; from: string; to: string; reason: string }
/** one pair of the weekly timetable; it repeats every week of the semester */
export interface SlotRow { id: string; groupName: string; weekday: number; pair: number; subject: string; subjectId: string; type: LessonType; teacher: string; room: string }
export interface LessonChangeRow {
  id: string
  date: string
  groupName: string
  pair: number
  kind: 'substitute' | 'room' | 'cancel'
  teacher?: string
  room?: string
  byName: string
}

/* ---------------- rooms, reports, administration ---------------- */
export interface RoomRow { id: string; name: string; kind: 'computer' | 'class' | 'hall' | 'sport' | 'common'; capacity: number; responsibleId?: string; deputyId?: string; opens: string; closes: string }
export interface RoomBookingRow {
  id: string
  seriesId?: string
  roomId: string
  date: string
  start: string
  end: string
  purpose: string
  authorId: string
  authorName: string
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  note?: string
}
export type Dataset = 'attendance' | 'grades' | 'payments' | 'tickets' | 'library'
export interface ReportRow { id: string; name: string; dataset: Dataset; min: number; groupId?: string; roles: Role[]; authorName: string }
export interface AuditRow { id: string; at: string; actorId: string; actorName: string; action: string; entity: string; entityId: string; details?: string }
export interface NoticeRow { id: string; userId: string; category: NoticeCategory; title: string; text: string; link?: string; createdAt: string; readAt?: string }
export type NoticeCategory = 'schedule' | 'requests' | 'payments' | 'study'
export interface SettingRow { id: string; value: unknown }

/* ---------------- journal and announcements ---------------- */
export type WorkKind = 'lesson' | 'quiz' | 'homework' | 'exam'
export interface GradeRow { id: string; studentId: string; groupId: string; subjectId: string; subject: string; date: string; value: number; teacher: string }
/** every grade and every correction of it, for good */
export interface GradeChangeRow { id: string; studentId: string; groupId: string; subjectId: string; date: string; before?: number; score: number; reason?: string; byName: string; at: string }
export interface WorkRow { id: string; groupId: string; subjectId: string; date: string; kind: WorkKind; weight: number }
export interface AttendanceRow { id: string; studentId: string; groupId: string; subjectId: string; subject: string; date: string; pair: number; status: AttendanceStatus; note?: string; teacher: string }
export interface AnnouncementRow { id: string; title: string; body: string; category: AnnouncementCategory; pinned: boolean; audience: string; authorId: string; authorName: string; authorPosition: string; publishedAt: string }
export interface HomeworkRow { id: string; groupId: string; subjectId: string; subject: string; teacherId?: string; teacher: string; title: string; instructions: string; assignedOn: string; dueOn: string }
/** without submittedAt it is a draft that only the student sees */
export interface HomeworkAnswerRow { id: string; homeworkId: string; studentId: string; text: string; fileId?: string; fileName?: string; submittedAt?: string; feedback?: string; reviewedAt?: string }
/** who opened the portal on which day */
export interface VisitRow { id: string; userId: string; date: string }

/* ---------------- dormitory evenings ---------------- */
export interface SpaceBookingRow {
  id: string
  spaceId: string
  date: string
  start: string
  end: string
  groupIds: string[]
  activity: ActivityKind
  note?: string
  bookedById: string
  bookedBy: string
  createdAt: string
  guestGroupId?: string
  guestTutorId?: string
  guestStatus?: InvitationStatus
}
export interface PlanRow { id: string; groupId: string; date: string; start: string; end: string; activity: ActivityKind; place: 'classroom' | 'space'; spaceId?: string; bookingId?: string; note?: string; plannedById: string; plannedBy: string }

/** what a lesson is about; the subject is kept so that a changed timetable does not lend the topic to another one */
export interface LessonTopicRow { id: string; date: string; groupId: string; pair: number; subjectId: string; topic: string; byName: string }
export interface EventSeatRow { id: string; eventId: string; studentId: string; at: string }

export interface Tables {
  grades: GradeRow
  gradeChanges: GradeChangeRow
  works: WorkRow
  homework: HomeworkRow
  homeworkAnswers: HomeworkAnswerRow
  attendance: AttendanceRow
  announcements: AnnouncementRow
  events: CollegeEvent
  eventSeats: EventSeatRow
  lessonTopics: LessonTopicRow
  visits: VisitRow
  spaces: Space
  spaceBookings: SpaceBookingRow
  plan: PlanRow
  lifePosts: LifePost
  users: UserRow
  groups: GroupRow
  students: StudentRow
  parentLinks: ParentLinkRow
  parentCodes: ParentCodeRow
  charges: ChargeRow
  payments: PaymentRow
  paymentImports: PaymentImportRow
  leaves: LeaveRow
  presence: PresenceRow
  excuses: ExcuseRow
  appeals: AppealRow
  tickets: TicketRow
  certificates: CertificateRow
  files: FileRow
  applications: ApplicationRow
  govTransfers: GovTransferRow
  books: BookRow
  loans: LoanRow
  careRecords: CareRecordRow
  exemptions: ExemptionRow
  workload: WorkloadRow
  teacherNorms: TeacherNormRow
  approvals: ApprovalRow
  weeks: WeekRow
  teacherAbsences: TeacherAbsenceRow
  slots: SlotRow
  lessonChanges: LessonChangeRow
  rooms: RoomRow
  roomBookings: RoomBookingRow
  reports: ReportRow
  audit: AuditRow
  notices: NoticeRow
  settings: SettingRow
}
export type Table = keyof Tables

export interface Store {
  /** rows whose fields equal the given values; an array means "one of" */
  list<T extends Table>(table: T, where?: { [K in keyof Tables[T]]?: Tables[T][K] | Tables[T][K][] }): Promise<Tables[T][]>
  get<T extends Table>(table: T, id: string): Promise<Tables[T] | undefined>
  insert<T extends Table>(table: T, row: Tables[T]): Promise<Tables[T]>
  update<T extends Table>(table: T, id: string, patch: Partial<Tables[T]>): Promise<Tables[T]>
  remove(table: Table, id: string): Promise<void>
}

export interface Actor { id: string; role: Role; name: string; gender?: Gender; permissions: Permission[] }
export interface Ctx {
  db: Store
  actor: Actor
  now: Date
  locale: Locale
  /** given by the backend only: passwords never pass through the store */
  setPassword?: (userId: string, password: string) => Promise<void>
}

