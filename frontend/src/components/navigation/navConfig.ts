import {
  BarChart3,
  BookOpenCheck,
  NotebookPen,
  Camera,
  CalendarCheck2,
  CalendarDays,
  GraduationCap,
  ClipboardCheck,
  DoorOpen,
  Sparkles,
  HeartHandshake,
  LayoutDashboard,
  Layers,
  Megaphone,
  Settings,
  UserRound,
  Users,
  Users2,
  Bell,
  BedDouble,
  BookOpen,
  CalendarRange,
  FileText,
  HeartPulse,
  Landmark,
  ListChecks,
  MessageSquareText,
  Presentation,
  ShieldCheck,
  UserCheck,
  Wallet,
  Wrench,
  ArrowRightLeft,
  NotebookTabs,
  ListTodo,
  CalendarHeart,
  TicketCheck,
  type LucideIcon,
} from 'lucide-react'
import { EVENT_HOSTS } from '@/core/ops/events'
import type { User } from '@/types'
import type { Dictionary } from '@/locales/ru'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  section?: 'study' | 'teach' | 'manage' | 'campus' | 'news' | 'services' | 'work'
  badge?: string
  end?: boolean
}

export function navFor({ role, curatorOf }: Pick<User, 'role' | 'curatorOf'>, t: Dictionary): { main: NavItem[]; secondary: NavItem[] } {
  const rooms: NavItem = { to: '/app/rooms', label: t.nav.rooms, icon: Presentation }
  const tickets: NavItem = { to: '/app/tickets', label: t.nav.tickets, icon: Wrench }
  const reports: NavItem = { to: '/app/reports', label: t.nav.reports, icon: BarChart3 }
  const news: NavItem[] = [
    { section: 'news', to: '/app/announcements', label: t.nav.announcements, icon: Megaphone },
    { to: '/app/life', label: t.nav.life, icon: Camera },
  ]
  const events: NavItem = { to: '/app/events', label: t.nav.events, icon: CalendarHeart }
  const secondary: NavItem[] = [
    { to: '/app/notifications', label: t.nav.notices, icon: Bell },
    { to: '/app/profile', label: t.common.profile, icon: UserRound },
    { to: '/app/settings', label: t.common.settings, icon: Settings },
  ]
  if (role === 'student') {
    return {
      main: [
        { to: '/app/student', label: t.nav.dashboard, icon: LayoutDashboard },
        { section: 'study', to: '/app/schedule', label: t.nav.schedule, icon: CalendarDays },
        { to: '/app/journal', label: t.nav.classJournal, icon: NotebookPen },
        { to: '/app/grades', label: t.nav.grades, icon: BookOpenCheck },
        { to: '/app/attendance', label: t.nav.attendance, icon: CalendarCheck2 },
        { to: '/app/substitutions', label: t.nav.studyChanges, icon: ArrowRightLeft },
        { to: '/app/curriculum', label: t.nav.studyPlan, icon: NotebookTabs },
        { to: '/app/homework', label: t.nav.studyHomework, icon: ListTodo },
        { to: '/app/calendar', label: t.nav.studyCalendar, icon: CalendarHeart },
        { section: 'services', to: '/app/payments', label: t.nav.payments, icon: Wallet },
        { to: '/app/requests', label: t.nav.requests, icon: MessageSquareText },
        { to: '/app/certificates', label: t.nav.certificates, icon: FileText },
        rooms,
        { to: '/app/library', label: t.nav.library, icon: BookOpen },
        { section: 'campus', to: '/app/activities', label: t.nav.activities, icon: Sparkles },
        { to: '/app/spaces', label: t.nav.spaces, icon: DoorOpen },
        { section: 'news', to: '/app/announcements', label: t.nav.announcements, icon: Megaphone },
        { to: '/app/life', label: t.nav.life, icon: Camera },
        { to: '/app/registration', label: t.nav.eventRegistration, icon: TicketCheck },
        { to: '/app/boys', label: 'JIHC Boys', icon: Users },
        { to: '/app/girls', label: 'JIHC Girls', icon: Users2 },
      ],
      secondary,
    }
  }
  if (role === 'tutor') {
    return {
      main: [
        { to: '/app/tutor', label: t.nav.tutor, icon: HeartHandshake },
        { to: '/app/dorm', label: t.nav.dorm, icon: BedDouble },
        rooms, tickets, reports,
        { section: 'campus', to: '/app/activities', label: t.nav.activities, icon: Sparkles },
        { to: '/app/spaces', label: t.nav.spaces, icon: DoorOpen },
        { section: 'news', to: '/app/announcements', label: t.nav.announcements, icon: Megaphone },
        { to: '/app/life', label: t.nav.life, icon: Camera }, events,
        { to: '/app/boys', label: 'JIHC Boys', icon: Users },
        { to: '/app/girls', label: 'JIHC Girls', icon: Users2 },
      ],
      secondary,
    }
  }
  if (role === 'teacher') {
    return {
      main: [
        { to: '/app/teacher', label: t.nav.dashboard, icon: LayoutDashboard },
        { section: 'teach', to: '/app/schedule', label: t.nav.schedule, icon: CalendarDays },
        { to: '/app/teacher/journal', label: t.nav.journal, icon: BookOpenCheck },
        { to: '/app/teacher/topics', label: t.nav.lessonTopics, icon: NotebookTabs },
        { to: '/app/teacher/homework', label: t.nav.studyHomework, icon: ListTodo },
        { to: '/app/teacher/attendance', label: t.nav.attendance, icon: ClipboardCheck },
        ...(curatorOf?.length ? [
          { to: '/app/curator', label: t.nav.curator, icon: Users2 },
          { to: '/app/gov', label: t.nav.gov, icon: Landmark },
        ] : []),
        { section: 'services', ...rooms }, tickets, reports,
        { to: '/app/spaces', label: t.nav.spaces, icon: DoorOpen },
        { section: 'news', to: '/app/announcements', label: t.nav.announcements, icon: Megaphone },
        { to: '/app/life', label: t.nav.life, icon: Camera }, events,
      ],
      secondary,
    }
  }
  const desks: Partial<Record<User['role'], NavItem[]>> = {
    parent: [{ to: '/app/family', label: t.nav.family, icon: Users }, { to: '/app/payments', label: t.nav.payments, icon: Wallet }],
    applicant: [{ to: '/app/application', label: t.nav.application, icon: FileText }],
    admission: [{ to: '/app/admission', label: t.nav.admission, icon: UserCheck }, rooms, tickets],
    office: [{ to: '/app/office/certificates', label: t.nav.certificates, icon: FileText }, { to: '/app/week', label: t.nav.week, icon: CalendarRange }, { to: '/app/catalogs', label: t.nav.catalogs, icon: Layers }, rooms, tickets],
    facilities: [tickets, rooms, reports],
    accountant: [{ to: '/app/payments', label: t.nav.payments, icon: Wallet }, reports, rooms, tickets],
    psychologist: [{ to: '/app/care', label: t.nav.care, icon: HeartPulse }, rooms, tickets],
    medic: [{ to: '/app/care', label: t.nav.care, icon: HeartPulse }, rooms, tickets],
    librarian: [{ to: '/app/library', label: t.nav.library, icon: BookOpen }, reports, rooms, tickets],
    director: [{ to: '/app/director', label: t.nav.director, icon: LayoutDashboard }, { to: '/app/payments', label: t.nav.payments, icon: Wallet }, { to: '/app/workload', label: t.nav.workload, icon: ListChecks }, { to: '/app/week', label: t.nav.week, icon: CalendarRange }, reports, { to: '/app/audit', label: t.nav.rights, icon: ShieldCheck }, rooms, tickets],
    deputy: [{ to: '/app/deputy', label: t.nav.dashboard, icon: LayoutDashboard }, { to: '/app/week', label: t.nav.week, icon: CalendarRange }, { to: '/app/workload', label: t.nav.workload, icon: ListChecks }, reports, rooms, tickets],
  }
  const desk = desks[role]
  if (desk) return { main: role === 'applicant' ? desk : [...desk, ...news, ...(EVENT_HOSTS.some((r) => r === role) ? [events] : [])], secondary }
  return {
    main: [
      { to: '/app/admin', label: t.nav.overview, icon: LayoutDashboard },
      { section: 'manage', to: '/app/admin/users', label: t.nav.users, icon: Users },
      { to: '/app/audit', label: t.nav.rights, icon: ShieldCheck },
      { to: '/app/admin/groups', label: t.nav.groups, icon: Users2 },
      { to: '/app/admin/subjects', label: t.nav.subjects, icon: Layers },
      { to: '/app/admin/year', label: t.nav.year, icon: GraduationCap },
      { to: '/app/week', label: t.nav.week, icon: CalendarRange },
      { to: '/app/catalogs', label: t.nav.catalogs, icon: Layers },
      { to: '/app/admin/analytics', label: t.nav.analytics, icon: BarChart3 },
      { section: 'services', ...rooms }, tickets,
      { section: 'campus', to: '/app/activities', label: t.nav.activities, icon: Sparkles },
      { to: '/app/spaces', label: t.nav.spaces, icon: DoorOpen },
      { section: 'news', to: '/app/announcements', label: t.nav.announcements, icon: Megaphone },
      { to: '/app/life', label: t.nav.life, icon: Camera }, events,
        { to: '/app/boys', label: 'JIHC Boys', icon: Users },
        { to: '/app/girls', label: 'JIHC Girls', icon: Users2 },
    ],
    secondary,
  }
}

/** Page title lookup for the top bar */
export function titleFor(pathname: string, user: Pick<User, 'role' | 'curatorOf'>, t: Dictionary) {
  const { main, secondary } = navFor(user, t)
  const all = [...main, ...secondary].sort((a, b) => b.to.length - a.to.length)
  // a parent orders certificates from the page of the child, there is no menu item for it
  if (pathname === '/app/certificates') return t.nav.certificates
  return all.find((i) => pathname === i.to || pathname.startsWith(i.to + '/'))?.label ?? 'JIHC Portal'
}

