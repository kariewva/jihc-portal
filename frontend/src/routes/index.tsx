import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { Role } from '@/types'
import { homeFor, useAuth } from '@/features/auth/AuthProvider'
import LandingPage from '@/pages/LandingPage'

const AdminYearPage = lazy(() => import('@/pages/admin/AdminYearPage'))
const LifePage = lazy(() => import('@/pages/LifePage'))
const LoginPage = lazy(() => import('@/pages/LoginPage'))
const AppLayout = lazy(() => import('@/layouts/AppLayout'))
const StudentDashboard = lazy(() => import('@/pages/student/StudentDashboard'))
const SchedulePage = lazy(() => import('@/pages/SchedulePage'))
const GradesPage = lazy(() => import('@/pages/student/GradesPage'))
const AttendancePage = lazy(() => import('@/pages/student/AttendancePage'))
const AnnouncementsPage = lazy(() => import('@/pages/AnnouncementsPage'))
const ProfilePage = lazy(() => import('@/pages/ProfilePage'))
const TeacherDashboard = lazy(() => import('@/pages/teacher/TeacherDashboard'))
const JournalPage = lazy(() => import('@/pages/teacher/JournalPage'))
const TeacherAttendancePage = lazy(() => import('@/pages/teacher/TeacherAttendancePage'))
const GradeSyncPage = lazy(() => import('@/pages/teacher/GradeSyncPage'))
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard'))
const AdminUsersPage = lazy(() => import('@/pages/admin/AdminUsersPage'))
const AdminGroupsPage = lazy(() => import('@/pages/admin/AdminGroupsPage'))
const AdminSubjectsPage = lazy(() => import('@/pages/admin/AdminSubjectsPage'))
const SpacesPage = lazy(() => import('@/pages/SpacesPage'))
const ActivitiesPage = lazy(() => import('@/pages/ActivitiesPage'))
const TutorPage = lazy(() => import('@/pages/TutorPage'))
const AdminAnalyticsPage = lazy(() => import('@/pages/admin/AdminAnalyticsPage'))
const SettingsPage = lazy(() => import('@/pages/SettingsPage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))

function PageFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <span className="size-6 animate-spin rounded-full border-2 border-light border-t-primary" />
    </div>
  )
}

/** UI-level guard only. Real authorization is enforced by the backend. */
function RequireAuth({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user } = useAuth()
  const location = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor[user.role]} replace />
  return <>{children}</>
}

function AppHome() {
  const { user } = useAuth()
  return <Navigate to={user ? homeFor[user.role] : '/login'} replace />
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/app"
            element={
              <RequireAuth>
                <AppLayout />
              </RequireAuth>
            }
          >
            <Route index element={<AppHome />} />
            {/* student */}
            <Route path="student" element={<RequireAuth roles={['student']}><StudentDashboard /></RequireAuth>} />
            <Route path="grades" element={<RequireAuth roles={['student']}><GradesPage /></RequireAuth>} />
            <Route path="attendance" element={<RequireAuth roles={['student']}><AttendancePage /></RequireAuth>} />
            {/* shared */}
            <Route path="schedule" element={<RequireAuth roles={['student', 'teacher']}><SchedulePage /></RequireAuth>} />
            <Route path="announcements" element={<AnnouncementsPage />} />
            <Route path="spaces" element={<SpacesPage />} />
            <Route path="activities" element={<RequireAuth roles={['student', 'tutor', 'admin']}><ActivitiesPage /></RequireAuth>} />
            <Route path="life" element={<LifePage key="campus" />} />
            <Route path="boys" element={<RequireAuth roles={['student', 'tutor', 'admin']}><LifePage key="boys" channel="boys" /></RequireAuth>} />
            <Route path="girls" element={<RequireAuth roles={['student', 'tutor', 'admin']}><LifePage key="girls" channel="girls" /></RequireAuth>} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="settings" element={<SettingsPage />} />
            {/* teacher */}
            <Route path="teacher" element={<RequireAuth roles={['teacher']}><TeacherDashboard /></RequireAuth>} />
            <Route path="teacher/journal" element={<RequireAuth roles={['teacher']}><JournalPage /></RequireAuth>} />
            <Route path="teacher/attendance" element={<RequireAuth roles={['teacher']}><TeacherAttendancePage /></RequireAuth>} />
            <Route path="teacher/grade-sync" element={<RequireAuth roles={['teacher']}><GradeSyncPage /></RequireAuth>} />
            <Route path="tutor" element={<RequireAuth roles={['tutor']}><TutorPage /></RequireAuth>} />
            {/* admin */}
            <Route path="admin" element={<RequireAuth roles={['admin']}><AdminDashboard /></RequireAuth>} />
            <Route path="admin/users" element={<RequireAuth roles={['admin']}><AdminUsersPage /></RequireAuth>} />
            <Route path="admin/groups" element={<RequireAuth roles={['admin']}><AdminGroupsPage /></RequireAuth>} />
            <Route path="admin/subjects" element={<RequireAuth roles={['admin']}><AdminSubjectsPage /></RequireAuth>} />
            <Route path="admin/year" element={<RequireAuth roles={['admin']}><AdminYearPage /></RequireAuth>} />
            <Route path="admin/analytics" element={<RequireAuth roles={['admin']}><AdminAnalyticsPage /></RequireAuth>} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
