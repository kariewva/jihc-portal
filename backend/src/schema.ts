/** Tables of the college. The columns follow the entities of the core; keys and limits are kept by the database too. */
import type { Table, Tables } from '@/core/db'

/** secret: encrypted before it reaches the database */
type Kind = 'text' | 'int' | 'bool' | 'json' | 'secret'
interface Column { kind: Kind; required: boolean; extra?: string }
const c = (kind: Kind, extra?: string): Column => ({ kind, required: true, extra })
const o = (kind: Kind, extra?: string): Column => ({ kind, required: false, extra })
const ref = (table: string, then = 'on delete cascade') => `references ${snake(table)}(id) ${then}`
const one = (...v: string[]) => ({ in: v })
const pick = ({ in: v }: { in: string[] }, column: string) => `check (${column} in (${v.map((x) => `'${x}'`).join(', ')}))`

type Shape = { [T in Table]: { [K in keyof Required<Omit<Tables[T], 'id'>>]: Column } }

export const schema: Shape = {
  users: {
    role: c('text'), firstName: c('text'), lastName: c('text'), middleName: o('text'), email: c('text', 'unique'), gender: o('text'), position: o('text'),
    status: c('text', pick(one('active', 'invited', 'blocked'), 'status')), permissions: c('json'),
  },
  groups: {
    name: c('text', 'unique'), course: c('int'), specialty: c('text'), curatorId: o('text', ref('users', 'on delete set null')), curator: o('text'),
    tutorMaleId: o('text', ref('users', 'on delete set null')), tutorFemaleId: o('text', ref('users', 'on delete set null')), archivedYear: o('text'),
  },
  students: {
    userId: o('text', `unique ${ref('users', 'on delete set null')}`), fullName: c('text'), gender: c('text'), groupId: c('text', ref('groups', '')), funding: c('text', pick(one('paid', 'grant'), 'funding')), contractNo: o('text', 'unique'),
    dormRoom: o('text'), average: c('int'), attendanceRate: c('int'), birthDate: c('text'), iin: c('secret'), citizenship: c('text'), address: c('secret'), phone: c('secret'), school: c('text'),
    parentName: c('text'), parentPhone: c('secret'), parentWork: c('text'),
  },
  parentLinks: { parentId: c('text', ref('users')), studentId: c('text', ref('students')), relation: c('text') },
  parentCodes: { studentId: c('text', ref('students')), code: c('text', 'unique'), expiresAt: c('text'), usedAt: o('text') },
  // money is never deleted together with a student
  charges: {
    studentId: c('text', ref('students', 'on delete restrict')), kind: c('text'), title: c('text'), amount: c('int', 'check (amount > 0)'), dueDate: c('text'), createdBy: c('text'), createdAt: c('text'), cancelledAt: o('text'), cancelReason: o('text'),
  },
  payments: {
    receiptNo: c('int', 'unique'), chargeId: c('text', ref('charges', 'on delete restrict')), studentId: c('text', ref('students', 'on delete restrict')), amount: c('int', 'check (amount > 0)'), method: c('text'), paidOn: c('text'),
    comment: o('text'), recordedBy: c('text'), recordedAt: c('text'), refundedAt: o('text'), refundReason: o('text'),
  },
  paymentImports: { fileName: c('text'), rowsCount: c('int'), changed: c('int'), notFound: c('int'), authorName: c('text'), at: c('text') },
  leaves: { studentId: c('text', ref('students')), from: c('text'), to: c('text'), reason: c('text'), consent: c('text'), decision: c('text'), leftAt: o('text'), returnedAt: o('text'), createdAt: c('text') },
  presence: { studentId: c('text', ref('students')), day: c('text'), status: c('text'), reason: o('text'), markedBy: c('text') },
  excuses: { studentId: c('text', ref('students')), from: c('text'), to: c('text'), reason: c('secret'), fileId: o('text'), status: c('text'), authorId: c('text'), createdAt: c('text') },
  appeals: { studentId: c('text', ref('students')), topic: c('text'), room: o('text'), body: c('text'), status: c('text'), answer: o('text'), ticketId: o('text'), createdAt: c('text') },
  tickets: {
    title: c('text'), category: c('text'), room: c('text'), description: c('text'), authorId: c('text'), authorName: c('text'), fromStudent: c('bool'), assignee: o('text'), status: c('text'), createdAt: c('text'), closedAt: o('text'),
  },
  certificates: { number: c('int', 'unique'), studentId: c('text', ref('students')), kind: c('text'), lang: c('text'), copies: c('int'), place: o('text'), status: c('text'), note: o('text'), createdAt: c('text') },
  files: { ownerId: c('text'), name: c('text'), mime: c('text'), data: c('secret'), createdAt: c('text') },
  applications: {
    userId: c('text', 'unique'), status: c('text'), step: c('int'), fullName: c('text'), birthDate: c('text'), gender: c('text'), iin: c('secret'), phone: c('secret'), address: c('secret'), school: c('text'), specialty: c('text'), funding: c('text'),
    parentName: c('text'), parentPhone: c('secret'), parentWork: c('text'), documents: c('json'), consent: c('bool'), comment: o('text'), submittedAt: o('text'),
  },
  govTransfers: { studentId: c('text', ref('students')), system: c('text'), hash: c('text'), byName: c('text'), at: c('text') },
  books: { title: c('text'), author: c('text'), year: c('int'), isbn: o('text'), copies: c('int') },
  loans: { bookId: c('text', ref('books', 'on delete restrict')), studentId: c('text', ref('students', 'on delete restrict')), issuedOn: c('text'), dueOn: c('text'), returnedOn: o('text') },
  careRecords: { studentId: c('text', ref('students')), kind: c('text'), type: c('text'), day: c('text'), body: c('secret'), authorId: c('text'), flagUntil: o('text') },
  exemptions: { studentId: c('text', ref('students')), scope: c('text'), from: c('text'), to: c('text'), authorId: c('text') },
  workload: { subject: c('text'), groupId: c('text', ref('groups')), teacher: c('text'), autumn: c('int'), spring: c('int'), plan: c('int') },
  teacherNorms: { teacher: c('text', 'unique'), norm: c('int') },
  approvals: { kind: c('text', 'unique'), status: c('text'), note: o('text'), byName: o('text'), at: o('text') },
  weeks: { monday: c('text', 'unique'), confirmedBy: c('text'), confirmedAt: c('text') },
  teacherAbsences: { teacher: c('text'), from: c('text'), to: c('text'), reason: c('text') },
  slots: { groupName: c('text'), weekday: c('int'), pair: c('int'), subject: c('text'), subjectId: c('text'), type: c('text'), teacher: c('text'), room: c('text') },
  lessonChanges: { date: c('text'), groupName: c('text'), pair: c('int'), kind: c('text'), teacher: o('text'), room: o('text'), byName: c('text') },
  rooms: { name: c('text', 'unique'), kind: c('text'), capacity: c('int'), responsibleId: o('text', ref('users', 'on delete set null')), deputyId: o('text', ref('users', 'on delete set null')), opens: c('text'), closes: c('text') },
  roomBookings: {
    seriesId: o('text'), roomId: c('text', ref('rooms')), date: c('text'), start: c('text'), end: c('text'), purpose: c('text'), authorId: c('text'), authorName: c('text'), status: c('text'), note: o('text'),
  },
  reports: { name: c('text'), dataset: c('text'), min: c('int'), groupId: o('text'), roles: c('json'), authorName: c('text') },
  audit: { at: c('text'), actorId: c('text'), actorName: c('text'), action: c('text'), entity: c('text'), entityId: c('text'), details: o('text') },
  notices: { userId: c('text'), category: c('text'), title: c('text'), text: c('text'), link: o('text'), createdAt: c('text'), readAt: o('text') },
  settings: { value: c('json') },
  grades: { studentId: c('text', ref('students')), groupId: c('text', ref('groups')), subjectId: c('text'), subject: c('text'), date: c('text'), value: c('int', 'check (value between 0 and 100)'), teacher: c('text') },
  gradeChanges: { studentId: c('text', ref('students')), groupId: c('text', ref('groups')), subjectId: c('text'), date: c('text'), before: o('int'), score: c('int'), reason: o('text'), byName: c('text'), at: c('text') },
  works: { groupId: c('text', ref('groups')), subjectId: c('text'), date: c('text'), kind: c('text'), weight: c('int', 'check (weight between 1 and 10)') },
  homework: {
    groupId: c('text', ref('groups')), subjectId: c('text'), subject: c('text'), teacherId: o('text', ref('users', 'on delete set null')), teacher: c('text'), title: c('text'), instructions: c('text'), assignedOn: c('text'), dueOn: c('text'),
  },
  homeworkAnswers: {
    homeworkId: c('text', ref('homework')), studentId: c('text', ref('students')), text: c('text'), fileId: o('text', ref('files', 'on delete set null')), fileName: o('text'), submittedAt: o('text'), feedback: o('text'), reviewedAt: o('text'),
  },
  attendance: { studentId: c('text', ref('students')), groupId: c('text', ref('groups')), subjectId: c('text'), subject: c('text'), date: c('text'), pair: c('int'), status: c('text', pick(one('present', 'absent', 'late', 'excused'), 'status')), note: o('text'), teacher: c('text') },
  announcements: { title: c('text'), body: c('text'), category: c('text'), pinned: c('bool'), audience: c('text'), authorId: c('text'), authorName: c('text'), authorPosition: c('text'), publishedAt: c('text') },
  events: { title: c('text'), date: c('text'), time: c('text'), place: c('text'), category: c('text'), capacity: o('int', 'check (capacity > 0)'), about: o('text'), authorId: o('text'), authorName: o('text') },
  eventSeats: { eventId: c('text', ref('events')), studentId: c('text', ref('students')), at: c('text') },
  lessonTopics: { date: c('text'), groupId: c('text', ref('groups')), pair: c('int'), subjectId: c('text'), topic: c('text'), byName: c('text') },
  visits: { userId: c('text', ref('users')), date: c('text') },
  spaces: { name: c('text'), zone: c('text'), kind: c('text'), gender: o('text'), capacity: c('int'), photoUrl: o('text'), placeholderName: o('bool') },
  spaceBookings: {
    spaceId: c('text', ref('spaces')), date: c('text'), start: c('text'), end: c('text'), groupIds: c('json'), activity: c('text'), note: o('text'), bookedById: c('text'), bookedBy: c('text'), createdAt: c('text'),
    guestGroupId: o('text', ref('groups')), guestTutorId: o('text'), guestStatus: o('text'),
  },
  plan: { groupId: c('text', ref('groups')), date: c('text'), start: c('text'), end: c('text'), activity: c('text'), place: c('text'), spaceId: o('text', ref('spaces')), bookingId: o('text', ref('spaceBookings')), note: o('text'), plannedById: c('text'), plannedBy: c('text') },
  lifePosts: { channel: o('text'), demo: o('bool'), authorId: o('text'), gallery: o('json'), cover: o('text'), title: c('text'), text: c('text'), category: c('text'), publishedAt: c('text'), author: c('text'), instagramUrl: o('text') },
}

export function snake(s: string) { return s.replace(/[A-Z]/g, (x) => `_${x.toLowerCase()}`) }
export const quoted = (s: string) => `"${snake(s)}"`

const unique: Partial<Record<Table, string[][]>> = {
  grades: [['studentId', 'subjectId', 'date']], works: [['groupId', 'subjectId', 'date']], attendance: [['studentId', 'date', 'pair']], visits: [['userId', 'date']], homeworkAnswers: [['homeworkId', 'studentId']], eventSeats: [['eventId', 'studentId']], lessonTopics: [['groupId', 'date', 'pair']],
  parentLinks: [['parentId', 'studentId']], presence: [['studentId', 'day']], govTransfers: [['studentId', 'system']], lessonChanges: [['date', 'groupName', 'pair']], slots: [['groupName', 'weekday', 'pair']],
}
const indexed: Partial<Record<Table, string[]>> = {
  homework: ['groupId', 'teacherId'], grades: ['groupId'], gradeChanges: ['groupId'], attendance: ['groupId'], spaceBookings: ['spaceId'], plan: ['groupId'],
  students: ['groupId'], charges: ['studentId'], payments: ['chargeId', 'studentId'], leaves: ['studentId'], excuses: ['studentId'], appeals: ['studentId'], roomBookings: ['roomId'], notices: ['userId'], audit: ['at'], loans: ['bookId'],
}

export function createSql(): string {
  const out: string[] = []
  for (const table of Object.keys(schema) as Table[]) {
    const type = { text: 'text', int: 'integer', bool: 'boolean', json: 'jsonb', secret: 'text' }
    const columns = Object.entries(schema[table] as Record<string, Column>).map(([name, col]) => `  ${quoted(name)} ${type[col.kind]}${col.required ? ' not null' : ''}${col.extra ? ` ${col.extra}` : ''}`)
    const limits = (unique[table] ?? []).map((cols) => `  unique (${cols.map(quoted).join(', ')})`)
    out.push(`create table if not exists ${quoted(table)} (\n${['  id text primary key', ...columns, ...limits].join(',\n')}\n);`)
    // a database made by an earlier version gets the new optional columns
    for (const [name, col] of Object.entries(schema[table] as Record<string, Column>)) if (!col.required) out.push(`alter table ${quoted(table)} add column if not exists ${quoted(name)} ${type[col.kind]};`)
    for (const col of indexed[table] ?? []) out.push(`create index if not exists ${snake(table)}_${snake(col)} on ${quoted(table)} (${quoted(col)});`)
  }
  // the log can only grow
  out.push(`create or replace function audit_is_final() returns trigger language plpgsql as $$ begin raise exception 'the audit log cannot be changed'; end $$;
drop trigger if exists audit_final on "audit";
create trigger audit_final before update or delete on "audit" for each row execute function audit_is_final();`)
  out.push(`create table if not exists credentials (user_id text primary key references users(id) on delete cascade, password_hash text not null);
alter table credentials add column if not exists temporary boolean not null default false;
create table if not exists sessions (token_hash text primary key, user_id text not null references users(id) on delete cascade, is_demo boolean not null, expires_at timestamptz not null);`)
  return out.join('\n')
}
