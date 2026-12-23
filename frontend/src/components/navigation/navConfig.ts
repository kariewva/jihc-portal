import {
  BarChart3,
  BookOpenCheck,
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
  RefreshCcw,
  Settings,
  UserRound,
  Users,
  Users2,
  type LucideIcon,
} from 'lucide-react'
import type { Role } from '@/types'
import type { Dictionary } from '@/locales/ru'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  section?: 'study' | 'teach' | 'manage' | 'campus' | 'news'
  badge?: string
  end?: boolean
}

export function navFor(role: Role, t: Dictionary): { main: NavItem[]; secondary: NavItem[] } {
  const secondary: NavItem[] = [
    { to: '/app/profile', label: t.common.profile, icon: UserRound },
    { to: '/app/settings', label: t.common.settings, icon: Settings },
  ]
  if (role === 'student') {
    return {
      main: [
        { to: '/app/student', label: t.nav.dashboard, icon: LayoutDashboard },
        { section: 'study', to: '/app/schedule', label: t.nav.schedule, icon: CalendarDays },
        { to: '/app/grades', label: t.nav.grades, icon: BookOpenCheck },
        { to: '/app/attendance', label: t.nav.attendance, icon: CalendarCheck2 },
        { section: 'campus', to: '/app/activities', label: t.nav.activities, icon: Sparkles },
        { to: '/app/spaces', label: t.nav.spaces, icon: DoorOpen },
        { section: 'news', to: '/app/announcements', label: t.nav.announcements, icon: Megaphone },
        { to: '/app/life', label: t.nav.life, icon: Camera },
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
        { section: 'campus', to: '/app/activities', label: t.nav.activities, icon: Sparkles },
        { to: '/app/spaces', label: t.nav.spaces, icon: DoorOpen },
        { section: 'news', to: '/app/announcements', label: t.nav.announcements, icon: Megaphone },
        { to: '/app/life', label: t.nav.life, icon: Camera },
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
        { to: '/app/teacher/attendance', label: t.nav.attendance, icon: ClipboardCheck },
        { to: '/app/teacher/grade-sync', label: t.nav.gradeSync, icon: RefreshCcw, badge: t.common.demo },
        { to: '/app/spaces', label: t.nav.spaces, icon: DoorOpen },
        { section: 'news', to: '/app/announcements', label: t.nav.announcements, icon: Megaphone },
        { to: '/app/life', label: t.nav.life, icon: Camera },
      ],
      secondary,
    }
  }
  return {
    main: [
      { to: '/app/admin', label: t.nav.overview, icon: LayoutDashboard },
      { section: 'manage', to: '/app/admin/users', label: t.nav.users, icon: Users },
      { to: '/app/admin/groups', label: t.nav.groups, icon: Users2 },
      { to: '/app/admin/subjects', label: t.nav.subjects, icon: Layers },
      { to: '/app/admin/year', label: t.nav.year, icon: GraduationCap },
      { to: '/app/admin/analytics', label: t.nav.analytics, icon: BarChart3 },
      { section: 'campus', to: '/app/activities', label: t.nav.activities, icon: Sparkles },
      { to: '/app/spaces', label: t.nav.spaces, icon: DoorOpen },
      { section: 'news', to: '/app/announcements', label: t.nav.announcements, icon: Megaphone },
      { to: '/app/life', label: t.nav.life, icon: Camera },
        { to: '/app/boys', label: 'JIHC Boys', icon: Users },
        { to: '/app/girls', label: 'JIHC Girls', icon: Users2 },
    ],
    secondary,
  }
}

/** Page title lookup for the top bar */
export function titleFor(pathname: string, role: Role, t: Dictionary) {
  const { main, secondary } = navFor(role, t)
  const all = [...main, ...secondary].sort((a, b) => b.to.length - a.to.length)
  return all.find((i) => pathname === i.to || pathname.startsWith(i.to + '/'))?.label ?? 'JIHC Portal'
}
