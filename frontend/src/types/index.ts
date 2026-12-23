/* ------------------------------------------------------------------
 * Domain models shared by UI and services.
 * These mirror the contract proposed in API_REQUIREMENTS.md.
 * ------------------------------------------------------------------ */

export type Role = 'tutor' | 'student' | 'teacher' | 'admin'
export type Locale = 'kz' | 'ru' | 'en'

export interface User {
  id: string
  role: Role
  firstName: string
  lastName: string
  middleName?: string
  email: string
  avatarUrl?: string
  /** student only */
  groupId?: string
  groupName?: string
  /** teacher only */
  department?: string
  position?: string
  /** decides which dormitory rooms the user may see; the backend enforces it */
  gender?: Gender
}

export type Gender = 'female' | 'male'

export interface Session {
  accessToken: string
  refreshToken?: string
  expiresAt: string
  user: User
  /** true when the session was created through Demo Access */
  isDemo: boolean
}

export interface LoginRequest {
  email: string
  password: string
  remember: boolean
}

/* ---------------- Schedule ---------------- */

export type LessonType = 'lecture' | 'practice' | 'lab' | 'exam'

export interface Lesson {
  id: string
  date: string // YYYY-MM-DD
  pair: number // 1..6
  start: string // HH:mm
  end: string // HH:mm
  /** the two 45-minute halves of the pair */
  halves?: { start: string; end: string }[]
  /** lunch that falls between the halves (1st year, 3rd pair) */
  lunch?: { start: string; end: string }
  /** course of the group, decides the bell template and lunch time */
  course?: number
  subjectId: string
  subject: string
  type: LessonType
  teacher: string
  room: string
  groupId: string
  groupName: string
  substitution?: {
    originalTeacher?: string
    originalSubject?: string
    note: string
  }
  cancelled?: boolean
}

/* ---------------- Grades ---------------- */

export type WorkType = 'current' | 'quiz' | 'lab' | 'project' | 'midterm' | 'exam' | 'homework'

export interface GradeEntry {
  id: string
  subjectId: string
  date: string
  value: number
  maxValue: number
  workType: WorkType
  title: string
  comment?: string
  teacher: string
}

export interface SubjectGrades {
  subjectId: string
  subject: string
  teacher: string
  average: number // 0..100 scale
  entries: GradeEntry[]
}

export interface Semester {
  id: string
  title: string
  current: boolean
}

export interface GradeTrendPoint {
  label: string
  average: number
}

/* ---------------- Attendance ---------------- */

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused'

export interface AttendanceRecord {
  id: string
  date: string
  pair: number
  subject: string
  teacher: string
  status: AttendanceStatus
  note?: string
}

export interface AttendanceSummary {
  rate: number // 0..100
  total: number
  present: number
  absent: number
  late: number
  excused: number
}

/* ---------------- Announcements / events ---------------- */

export type AnnouncementCategory = 'important' | 'news' | 'group' | 'academic' | 'event'

export interface Announcement {
  id: string
  title: string
  excerpt: string
  body: string
  category: AnnouncementCategory
  pinned: boolean
  author: { name: string; position: string }
  publishedAt: string
  audience: string // "Все", "3F-1" ...
  imageUrl?: string
}

export interface CollegeEvent {
  id: string
  title: string
  date: string
  time: string
  place: string
  category: 'academic' | 'culture' | 'sport' | 'career'
}

export interface AppNotification {
  id: string
  kind: 'grade' | 'attendance' | 'schedule' | 'system' | 'invitation' | 'announcement' | 'risk'
  title: string
  text: string
  createdAt: string
  read: boolean
  /** where a click on the notification leads, inside the portal */
  link?: string
}

/* ---------------- Teacher ---------------- */

export interface Group {
  id: string
  name: string
  course: number
  specialty: string
  studentsCount: number
  curator?: string
  /** Separate dorm assignments. The default contact below handles shared outdoor invitations. */
  tutors?: Record<Gender, { id: string; name: string }>
  tutorId?: string
  tutor?: string
}

export interface Subject {
  id: string
  name: string
  hoursPerWeek: number
  groupIds: string[]
  /** full name of the teacher who leads it */
  teacher?: string
}

export interface Student {
  gender?: Gender
  id: string
  fullName: string
  groupId: string
  email: string
  average?: number
  attendanceRate?: number
}

/* ---------------- Grade Sync (demo integrations) ---------------- */

export type Platform = 'edupage' | 'smartnation'

export interface GradeSyncParams {
  groupId: string
  subjectId: string
  date: string
  workType: WorkType
  maxScore: number
  title?: string
}

export interface GradeSyncRow {
  studentId: string
  fullName: string
  score: number | null
  comment: string
}

export interface GradeSyncRequest {
  params: GradeSyncParams
  rows: GradeSyncRow[]
  platforms: Platform[]
}

export type PlatformSyncState = 'idle' | 'queued' | 'sending' | 'success' | 'error'

export interface PlatformSyncResult {
  platform: Platform
  state: Exclude<PlatformSyncState, 'idle' | 'queued' | 'sending'>
  sent: number
  failed: number
  message: string
  finishedAt: string
}

export interface GradeSyncRecord {
  id: string
  createdAt: string
  groupName: string
  subjectName: string
  workType: WorkType
  date: string
  studentsCount: number
  results: PlatformSyncResult[]
  demo: true
}

export interface IntegrationStatus {
  platform: Platform
  connected: boolean
  mode: 'demo' | 'live'
  lastSyncAt?: string
}

/* ---------------- Admin ---------------- */

export interface AdminOverview {
  students: number
  teachers: number
  groups: number
  subjects: number
  activeToday: number
  syncsThisWeek: number
}

export interface AdminUserRow {
  id: string
  fullName: string
  email: string
  role: Role
  group?: string
  status: 'active' | 'invited' | 'blocked'
  lastSeen?: string
}

/* ---------------- Common ---------------- */

export interface ApiErrorBody {
  error: {
    code: string
    message: string
    details?: Record<string, string[]>
  }
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

/* ---------------- Teacher journal ---------------- */

export interface JournalData {
  groupId: string
  subjectId: string
  dates: string[]
  rows: { studentId: string; fullName: string; grades: (number | null)[]; average: number }[]
}

export interface AttendanceMarkRequest {
  groupId: string
  subjectId: string
  date: string
  pair: number
  marks: { studentId: string; status: AttendanceStatus; note?: string }[]
}

/* ---------------- Spaces & bookings ---------------- */

/** dorm rooms belong to one dormitory (girls or boys); outdoor spaces are shared */
export type SpaceZone = 'dorm' | 'outdoor'
export type SpaceKind = 'room' | 'tapchan' | 'mangal' | 'coffee' | 'field'
export type ActivityKind = 'cinema' | 'tea' | 'drawing' | 'study' | 'free' | 'crafts' | 'football' | 'bbq' | 'other'

export interface Space {
  id: string
  name: string
  zone: SpaceZone
  kind: SpaceKind
  /** dorm only: whose dormitory it is */
  gender?: Gender
  capacity: number
  photoUrl?: string
  /** demo placeholder name, the college has not given the real one yet */
  placeholderName?: boolean
}

export interface Booking {
  id: string
  spaceId: string
  date: string // YYYY-MM-DD
  start: string // HH:mm
  end: string // HH:mm
  /** one group, or two for a joint game or event */
  groupIds: string[]
  groupNames: string[]
  activity: ActivityKind
  note?: string
  bookedById: string
  bookedBy: string
  createdAt: string
  /** the second group of a joint event, when its tutor has to confirm it */
  guest?: Invitation
}

export type InvitationStatus = 'pending' | 'accepted' | 'declined'

export interface Invitation {
  groupId: string
  groupName: string
  tutorId?: string
  /** the tutor who answers */
  tutor: string
  status: InvitationStatus
}

export type BookingInput = Pick<Booking, 'spaceId' | 'date' | 'start' | 'end' | 'groupIds' | 'activity' | 'note'>

/** What keeps a group busy at a given time, for the clash check */
export type BusyKind = 'lesson' | 'extra' | 'elective' | 'etude' | 'booking' | 'activity'

export interface GroupBusy {
  groupId: string
  groupName: string
  date: string
  start: string
  end: string
  kind: BusyKind
  /** subject name, or the ActivityKind of a booking or a planned activity */
  title: string
  /** set for kind 'booking' */
  bookingId?: string
  /** a booking in a dormitory: whose dorm it is */
  gender?: Gender
}

/** Where an evening activity happens: in the etude classroom, or in a booked space */
export type ActivityPlace = 'classroom' | 'space'

/** One evening activity in a group's weekly plan */
export interface PlannedActivity {
  id: string
  groupId: string
  groupName: string
  date: string
  start: string
  end: string
  activity: ActivityKind
  place: ActivityPlace
  spaceId?: string
  /** the booking made for this activity when place is 'space' */
  bookingId?: string
  /** dormitory spaces only: whose dorm, so the girls and boys of one group can each have their evening */
  gender?: Gender
  /** other groups of a joint booking; such an activity is cancelled on the Spaces page */
  sharedWith?: string[]
  /** a joint event this group is invited to, not answered yet */
  pending?: boolean
  note?: string
  /** empty for a booking the user may not see in full (the other dormitory) */
  plannedById: string
  plannedBy: string
}

export type PlanInput = Pick<PlannedActivity, 'groupId' | 'date' | 'start' | 'end' | 'activity' | 'place' | 'spaceId' | 'note'>

/* ---------------- JIHC Life ---------------- */

export type LifeCategory = 'events' | 'sport' | 'culture' | 'study' | 'dorm' | 'achievement' | 'council'

/** A story about college life; the photos and videos live in Instagram @jihc.life */
export type LifeChannel = 'campus' | 'boys' | 'girls'

export interface LifePost {
  channel?: LifeChannel
  demo?: boolean
  authorId?: string
  gallery?: string[]
  cover?: string
  id: string
  title: string
  text: string
  category: LifeCategory
  publishedAt: string
  author: string
  /** the post in @jihc.life this story is about, if there is one */
  instagramUrl?: string
}

export type LifePostInput = Pick<LifePost, 'title' | 'text' | 'category' | 'instagramUrl' | 'cover' | 'channel'>

/* ---------------- New academic year ---------------- */

/** One group before and after the transition */
export interface YearGroup {
  groupId: string
  name: string
  specialty: string
  course: number
  studentsCount: number
  /** 1F-2 becomes 2F-2: the first digit is the course */
  nextName: string
  nextCourse: number
  /** the last course: the group graduates instead of moving up */
  graduates: boolean
}

export interface YearPreview {
  /** 2026–2027 */
  fromYear: string
  toYear: string
  /** the move is made from 1 June to 30 September, after graduation */
  open: boolean
  /** ISO date the window opens: 2027-06-01 */
  opensOn: string
  groups: YearGroup[]
  /** the transition to toYear was already made */
  done: boolean
  /** groups that graduated in earlier transitions */
  archived: { name: string; year: string }[]
}

export interface YearResult {
  toYear: string
  moved: { from: string; to: string }[]
  graduated: string[]
}
