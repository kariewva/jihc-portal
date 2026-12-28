import { lazy, Suspense, type ReactNode } from 'react'
import { EVENT_HOSTS } from '@/core/ops/events'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { Role } from '@/types'
import NewPasswordPage from '@/pages/NewPasswordPage'
import { homeFor, useAuth } from '@/features/auth/AuthProvider'
import LandingPage from '@/pages/LandingPage'

const AdminYearPage = lazy(() => import('@/pages/admin/AdminYearPage'))
const LifePage = lazy(() => import('@/pages/LifePage'))
const LoginPage = lazy(() => import('@/pages/LoginPage'))
const AppLayout = lazy(() => import('@/layouts/AppLayout'))
const StudentDashboard = lazy(() => import('@/pages/student/StudentDashboard'))
const SchedulePage = lazy(() => import('@/pages/SchedulePage'))
const GradesPage = lazy(() => import('@/pages/student/GradesPage'))
const ClassJournalPage = lazy(() => import('@/pages/student/ClassJournalPage'))
const AttendancePage = lazy(() => import('@/pages/student/AttendancePage'))
const SubstitutionsPage = lazy(() => import('@/pages/student/SubstitutionsPage'))
const CurriculumPage = lazy(() => import('@/pages/student/CurriculumPage'))
const HomeworkPage = lazy(() => import('@/pages/student/HomeworkPage'))
const AcademicCalendarPage = lazy(() => import('@/pages/student/AcademicCalendarPage'))
const RegistrationPage = lazy(() => import('@/pages/student/RegistrationPage'))
const AnnouncementsPage = lazy(() => import('@/pages/AnnouncementsPage'))
const ProfilePage = lazy(() => import('@/pages/ProfilePage'))
const EventsPage = lazy(() => import('@/pages/work/EventsPage'))
const TeacherTopicsPage = lazy(() => import('@/pages/teacher/TeacherTopicsPage'))
const TeacherHomeworkPage = lazy(() => import('@/pages/teacher/TeacherHomeworkPage'))
const TeacherDashboard = lazy(() => import('@/pages/teacher/TeacherDashboard'))
const JournalPage = lazy(() => import('@/pages/teacher/JournalPage'))
const TeacherAttendancePage = lazy(() => import('@/pages/teacher/TeacherAttendancePage'))
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard'))
const PeoplePage = lazy(() => import('@/pages/work/PeoplePage'))
const AdminGroupsPage = lazy(() => import('@/pages/admin/AdminGroupsPage'))
const AdminSubjectsPage = lazy(() => import('@/pages/admin/AdminSubjectsPage'))
const SpacesPage = lazy(() => import('@/pages/SpacesPage'))
const ActivitiesPage = lazy(() => import('@/pages/ActivitiesPage'))
const TutorPage = lazy(() => import('@/pages/TutorPage'))
const AdminAnalyticsPage = lazy(() => import('@/pages/admin/AdminAnalyticsPage'))
const SettingsPage = lazy(() => import('@/pages/SettingsPage'))
const PaymentsPage = lazy(() => import('@/pages/work/PaymentsPage'))
const MyPaymentsPage = lazy(() => import('@/pages/work/MyPaymentsPage'))
const RequestsPage = lazy(() => import('@/pages/work/RequestsPage'))
const CertificatesPage = lazy(() => import('@/pages/work/CertificatesPage'))
const FamilyPage = lazy(() => import('@/pages/work/FamilyPage'))
const CuratorPage = lazy(() => import('@/pages/work/CuratorPage'))
const GovPage = lazy(() => import('@/pages/work/GovPage'))
const DormPage = lazy(() => import('@/pages/work/DormPage'))
const AdmissionPage = lazy(() => import('@/pages/work/AdmissionPage'))
const ApplicationPage = lazy(() => import('@/pages/work/ApplicationPage'))
const TicketsPage = lazy(() => import('@/pages/work/TicketsPage'))
const LibraryPage = lazy(() => import('@/pages/work/LibraryPage'))
const CarePage = lazy(() => import('@/pages/work/CarePage'))
const DeputyPage = lazy(() => import('@/pages/work/DeputyPage'))
const WeekPage = lazy(() => import('@/pages/work/WeekPage'))
const WorkloadPage = lazy(() => import('@/pages/work/WorkloadPage'))
const DirectorPage = lazy(() => import('@/pages/work/DirectorPage'))
const ReportsPage = lazy(() => import('@/pages/work/ReportsPage'))
const RoomsPage = lazy(() => import('@/pages/work/RoomsPage'))
const AuditPage = lazy(() => import('@/pages/work/AuditPage'))
const CatalogsPage = lazy(() => import('@/pages/work/CatalogsPage'))
const NotificationsPage = lazy(() => import('@/pages/work/NotificationsPage'))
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
  const { user, session } = useAuth()
  const location = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (session?.mustChangePassword) return <NewPasswordPage />
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor[user.role]} replace />
  return <>{children}</>
}

function AppHome() {
  const { user } = useAuth()
  return <Navigate to={user ? homeFor[user.role] : '/login'} replace />
}

/** the accountant and the director see the college, a student and a parent their own account */
function PaymentsHome() {
  const { user } = useAuth()
  return user?.role === 'accountant' || user?.role === 'director' ? <PaymentsPage /> : <MyPaymentsPage />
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
            <Route path="journal" element={<RequireAuth roles={['student']}><ClassJournalPage /></RequireAuth>} />
            <Route path="attendance" element={<RequireAuth roles={['student']}><AttendancePage /></RequireAuth>} />
            <Route path="substitutions" element={<RequireAuth roles={['student']}><SubstitutionsPage /></RequireAuth>} />
            <Route path="curriculum" element={<RequireAuth roles={['student']}><CurriculumPage /></RequireAuth>} />
            <Route path="homework" element={<RequireAuth roles={['student']}><HomeworkPage /></RequireAuth>} />
            <Route path="calendar" element={<RequireAuth roles={['student']}><AcademicCalendarPage /></RequireAuth>} />
            <Route path="registration" element={<RequireAuth roles={['student']}><RegistrationPage /></RequireAuth>} />
            {/* shared */}
            <Route path="events" element={<RequireAuth roles={[...EVENT_HOSTS]}><EventsPage /></RequireAuth>} />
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
            <Route path="teacher/topics" element={<RequireAuth roles={['teacher']}><TeacherTopicsPage /></RequireAuth>} />
            <Route path="teacher/homework" element={<RequireAuth roles={['teacher']}><TeacherHomeworkPage /></RequireAuth>} />
            <Route path="teacher/attendance" element={<RequireAuth roles={['teacher']}><TeacherAttendancePage /></RequireAuth>} />
            <Route path="tutor" element={<RequireAuth roles={['tutor']}><TutorPage /></RequireAuth>} />
            {/* services of the college */}
            <Route path="payments" element={<RequireAuth roles={['accountant', 'director', 'student', 'parent']}><PaymentsHome /></RequireAuth>} />
            <Route path="requests" element={<RequireAuth roles={['student']}><RequestsPage /></RequireAuth>} />
            <Route path="certificates" element={<RequireAuth roles={['student', 'parent']}><CertificatesPage /></RequireAuth>} />
            <Route path="office/certificates" element={<RequireAuth roles={['office']}><CertificatesPage /></RequireAuth>} />
            <Route path="family" element={<RequireAuth roles={['parent']}><FamilyPage /></RequireAuth>} />
            <Route path="curator" element={<RequireAuth roles={['teacher']}><CuratorPage /></RequireAuth>} />
            <Route path="gov" element={<RequireAuth roles={['teacher']}><GovPage /></RequireAuth>} />
            <Route path="dorm" element={<RequireAuth roles={['tutor']}><DormPage /></RequireAuth>} />
            <Route path="admission" element={<RequireAuth roles={['admission']}><AdmissionPage /></RequireAuth>} />
            <Route path="application" element={<RequireAuth roles={['applicant']}><ApplicationPage /></RequireAuth>} />
            <Route path="tickets" element={<RequireAuth roles={['teacher', 'tutor', 'admin', 'deputy', 'director', 'office', 'accountant', 'admission', 'psychologist', 'medic', 'librarian', 'facilities']}><TicketsPage /></RequireAuth>} />
            <Route path="library" element={<RequireAuth roles={['librarian', 'student']}><LibraryPage /></RequireAuth>} />
            <Route path="care" element={<RequireAuth roles={['psychologist', 'medic']}><CarePage /></RequireAuth>} />
            <Route path="deputy" element={<RequireAuth roles={['deputy']}><DeputyPage /></RequireAuth>} />
            <Route path="week" element={<RequireAuth roles={['deputy', 'director', 'admin', 'office']}><WeekPage /></RequireAuth>} />
            <Route path="workload" element={<RequireAuth roles={['deputy', 'director']}><WorkloadPage /></RequireAuth>} />
            <Route path="director" element={<RequireAuth roles={['director']}><DirectorPage /></RequireAuth>} />
            <Route path="reports" element={<RequireAuth roles={['teacher', 'tutor', 'deputy', 'director', 'accountant', 'facilities', 'librarian']}><ReportsPage /></RequireAuth>} />
            <Route path="rooms" element={<RequireAuth roles={['student', 'teacher', 'tutor', 'admin', 'deputy', 'director', 'office', 'accountant', 'admission', 'psychologist', 'medic', 'librarian', 'facilities']}><RoomsPage /></RequireAuth>} />
            <Route path="audit" element={<RequireAuth roles={['admin', 'director']}><AuditPage /></RequireAuth>} />
            <Route path="catalogs" element={<RequireAuth roles={['admin', 'office']}><CatalogsPage /></RequireAuth>} />
            <Route path="notifications" element={<NotificationsPage />} />
            {/* admin */}
            <Route path="admin" element={<RequireAuth roles={['admin']}><AdminDashboard /></RequireAuth>} />
            <Route path="admin/users" element={<RequireAuth roles={['admin']}><PeoplePage /></RequireAuth>} />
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

