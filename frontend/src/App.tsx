import { BrowserRouter, Navigate, Outlet, Routes, Route } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './queryClient'
import { BackendStatusProvider } from './context/BackendStatusProvider'
import { AuthProvider } from './context/AuthProvider'
import { useCanWrite } from './context/useAuth'
import { SyncProvider } from './context/SyncProvider'
import { ThemeProvider } from './context/ThemeProvider'
import Layout from './components/layout/Layout'
import ChecklistPage from './pages/ChecklistPage'
import FoodListPage from './pages/FoodListPage'
import FoodDetailPage from './pages/FoodDetailPage'
import FoodFormPage from './pages/FoodFormPage'
import WaterPage from './pages/WaterPage'
import WaterEditPage from './pages/WaterEditPage'
import AddPage from './pages/AddPage'
import PlacesPage from './pages/PlacesPage'
import NotFoundPage from './pages/NotFoundPage'

function RequireWrite() {
  return useCanWrite() ? <Outlet /> : <Navigate to="/" replace />
}

export default function App() {
  return (
    <ThemeProvider>
    <QueryClientProvider client={queryClient}>
      <BackendStatusProvider>
        <AuthProvider>
        <SyncProvider>
          <BrowserRouter basename={(document.querySelector('base')?.getAttribute('href') ?? '/').replace(/\/$/, '') || '/'}>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<ChecklistPage />} />
                <Route path="food" element={<FoodListPage />} />
                <Route path="food/:id" element={<FoodDetailPage />} />
                <Route path="water" element={<WaterPage />} />
                <Route path="places" element={<PlacesPage />} />
                <Route element={<RequireWrite />}>
                  <Route path="add" element={<AddPage />} />
                  <Route path="food/new" element={<FoodFormPage />} />
                  <Route path="food/:id/edit" element={<FoodFormPage />} />
                  <Route path="water/edit" element={<WaterEditPage />} />
                </Route>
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
