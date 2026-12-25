import { lazy } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import AppLayout           from '@/components/layout/AppLayout'
import LoginPage           from '@/pages/LoginPage'

// Each page is its own file, downloaded when it is first opened.
const OverviewPage        = lazy(() => import('@/pages/OverviewPage'))
const PermissionsPage     = lazy(() => import('@/pages/PermissionsPage'))
const AnnualLeavePage     = lazy(() => import('@/pages/AnnualLeavePage'))
const BranchTechnicalPage = lazy(() => import('@/pages/BranchTechnicalPage'))
const EmployeesPage       = lazy(() => import('@/pages/EmployeesPage'))
const BranchesPage        = lazy(() => import('@/pages/BranchesPage'))
const SickLeavePage       = lazy(() => import('@/pages/SickLeavePage'))
const InsteadOfPage       = lazy(() => import('@/pages/InsteadOfPage'))
const WorkingDayOffPage   = lazy(() => import('@/pages/WorkingDayOffPage'))
const SchedulePage        = lazy(() => import('@/pages/SchedulePage'))
const EvaluationPage      = lazy(() => import('@/pages/EvaluationPage'))
const AISchedulePage      = lazy(() => import('@/pages/AISchedulePage'))

// ── Protected layout wrapper ──────────────────────────────────────────────
// Redirects to /login if user is not authenticated.
// AppLayout renders the <Outlet /> for nested routes.

function ProtectedLayout() {
  const { isAuthenticated } = useAuth()
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return <AppLayout />
}

// ── App ───────────────────────────────────────────────────────────────────

export default function App() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/login" element={<LoginPage />} />

      {/* Protected */}
      <Route element={<ProtectedLayout />}>
        <Route index element={<Navigate to="/overview" replace />} />
        <Route path="/overview"         element={<OverviewPage />} />
        <Route path="/permissions"      element={<PermissionsPage />} />
        <Route path="/annual-leave"     element={<AnnualLeavePage />} />
        <Route path="/branch-technical" element={<BranchTechnicalPage />} />
        <Route path="/employees"        element={<EmployeesPage />} />
        <Route path="/branches"         element={<BranchesPage />} />
        <Route path="/sick-leave"       element={<SickLeavePage />} />
        <Route path="/instead-of"       element={<InsteadOfPage />} />
        <Route path="/day-off"          element={<WorkingDayOffPage />} />
        <Route path="/schedule"         element={<SchedulePage />} />
        <Route path="/evaluation"       element={<EvaluationPage />} />
        <Route path="/ai-schedule"      element={<AISchedulePage />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/overview" replace />} />
    </Routes>
  )
}
