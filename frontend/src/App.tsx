import { BrowserRouter, Navigate, Outlet, Routes, Route, useParams } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './queryClient'
import { BackendStatusProvider } from './context/BackendStatusProvider'
import { AuthProvider } from './context/AuthProvider'
import { useCanManage, useCanWrite } from './context/useAuth'
import { BASE_PATH } from './api/client'
import { SyncProvider } from './context/SyncProvider'
import { ThemeProvider } from './context/ThemeProvider'
import Layout from './components/layout/Layout'
import ChecklistPage from './pages/ChecklistPage'
import SuppliesPage from './pages/SuppliesPage'
import NeedPage from './pages/NeedPage'
import AddPage from './pages/AddPage'
import PlacesPage from './pages/PlacesPage'
import CrisisPage from './pages/CrisisPage'
import AccountPage from './pages/AccountPage'
import PeoplePage from './pages/PeoplePage'
import InvitePage from './pages/InvitePage'
import CheckPage from './pages/CheckPage'
import NotFoundPage from './pages/NotFoundPage'

function OldNeedPage() {
  return <Navigate to={`/supplies/${useParams().id}`} replace />
}

function RequireWrite() {
  return useCanWrite() ? <Outlet /> : <Navigate to="/" replace />
}

function RequireManage() {
  return useCanManage() ? <Outlet /> : <Navigate to="/" replace />
}

export default function App() {
  // For someone who has no login yet, so it cannot be a page inside the app
  if (window.location.pathname === `${BASE_PATH}invite`) {
    return <ThemeProvider><QueryClientProvider client={queryClient}><InvitePage /></QueryClientProvider></ThemeProvider>
  }

  return (
    <ThemeProvider>
    <QueryClientProvider client={queryClient}>
      <BackendStatusProvider>
        <AuthProvider>
        <SyncProvider>
          <BrowserRouter basename={BASE_PATH.replace(/\/$/, '') || '/'}>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<ChecklistPage />} />
                <Route path="supplies" element={<SuppliesPage />} />
                <Route path="supplies/:id" element={<NeedPage />} />
                <Route path="places" element={<PlacesPage />} />
                <Route path="crisis" element={<CrisisPage />} />
                <Route path="check" element={<CheckPage />} />
                <Route path="account" element={<AccountPage />} />
                <Route element={<RequireManage />}>
                  <Route path="people" element={<PeoplePage />} />
                </Route>
                <Route element={<RequireWrite />}>
                  <Route path="add" element={<AddPage />} />
                </Route>
                {/* Pages up to version 0.31, which people may have saved */}
                <Route path="food/:id/*" element={<OldNeedPage />} />
                <Route path="food" element={<Navigate to="/supplies?by=need" replace />} />
                <Route path="water/*" element={<Navigate to="/supplies?by=need" replace />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </SyncProvider>
        </AuthProvider>
      </BackendStatusProvider>
    </QueryClientProvider>
    </ThemeProvider>
  )
}
