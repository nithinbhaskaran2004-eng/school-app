import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from './lib/auth'
import { Shell } from './components/Shell'
import { StudentDataGate } from './components/RoleGate'
import { Spinner } from './components/ui'
import { SignIn } from './pages/SignIn'
import { ForgotPassword } from './pages/ForgotPassword'
import { Dashboard } from './pages/Dashboard'
import { Attendance } from './pages/Attendance'
import { Homework } from './pages/Homework'
import { HomeworkDetail } from './pages/HomeworkDetail'
import { Assignments } from './pages/Assignments'
import { Marks } from './pages/Marks'
import { Notes } from './pages/Notes'
import { Notices } from './pages/Notices'
import { CalendarPage } from './pages/Calendar'
import { Chat } from './pages/Chat'
import { Profile } from './pages/Profile'
import { ParentInfo } from './pages/ParentInfo'
import { StudentIdCard } from './pages/StudentIdCard'
import { ParentCard } from './pages/ParentCard'
import { Help } from './pages/Help'
import { Meetings } from './pages/Meetings'
import { SettingsPage } from './pages/Settings'
import { More } from './pages/More'
import { TeacherTools } from './pages/TeacherTools'
import { AdminPanel } from './pages/AdminPanel'
import { NotFound } from './pages/NotFound'

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Spinner label="Signing you in…" />
  if (!user) return <Navigate to="/signin" replace state={{ from: location.pathname }} />
  return <>{children}</>
}

function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <Spinner label="Loading…" />
  if (user) return <Navigate to="/" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/signin"
        element={
          <RedirectIfSignedIn>
            <SignIn />
          </RedirectIfSignedIn>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <RedirectIfSignedIn>
            <ForgotPassword />
          </RedirectIfSignedIn>
        }
      />
      <Route
        element={
          <RequireAuth>
            <Shell />
          </RequireAuth>
        }
      >
        <Route index element={<Dashboard />} />
        {/* These pages show one student's data; staff are pointed at the staff tools. */}
        <Route path="attendance" element={<StudentDataGate><Attendance /></StudentDataGate>} />
        <Route path="homework" element={<StudentDataGate><Homework /></StudentDataGate>} />
        <Route path="homework/:id" element={<StudentDataGate><HomeworkDetail /></StudentDataGate>} />
        <Route path="assignments" element={<StudentDataGate><Assignments /></StudentDataGate>} />
        <Route path="marks" element={<StudentDataGate><Marks /></StudentDataGate>} />
        <Route path="notes" element={<StudentDataGate><Notes /></StudentDataGate>} />
        <Route path="notices" element={<Notices />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="chat" element={<Chat />} />
        <Route path="chat/:threadId" element={<Chat />} />
        <Route path="meetings" element={<Meetings />} />
        <Route path="profile" element={<Profile />} />
        <Route path="profile/parent" element={<ParentInfo />} />
        <Route path="profile/id-card" element={<StudentIdCard />} />
        <Route path="profile/parent-card" element={<ParentCard />} />
        <Route path="help" element={<Help />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="more" element={<More />} />
        <Route path="teacher" element={<TeacherTools />} />
        <Route path="admin" element={<AdminPanel />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
