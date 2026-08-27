import { Navigate, Route, Routes } from 'react-router-dom'
import { useEffect } from 'react'

import { useAppDispatch } from './app/hooks'
import { setUser } from './features/auth/authSlice'
import { useGetMeQuery } from './features/documents/documentsApi'
import Spinner from './components/ui/Spinner'
import DashboardPage from './pages/Dashboard'
import EditorPage from './pages/EditorPage'
import LoginPage from './pages/Login'
import RegisterPage from './pages/Register'

function AuthBootstrap() {
  const dispatch = useAppDispatch()
  const { data: user } = useGetMeQuery()

  useEffect(() => {
    if (user) {
      dispatch(setUser(user))
    }
  }, [user, dispatch])

  useEffect(() => {
    const handler = () => dispatch(setUser(null))
    window.addEventListener('auth:logout', handler)
    return () => window.removeEventListener('auth:logout', handler)
  }, [dispatch])

  return null
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isLoading, isError } = useGetMeQuery()

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner size={32} />
      </div>
    )
  }
  if (isError) {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}

export default function App() {
  return (
    <>
      <AuthBootstrap />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <DashboardPage />
            </RequireAuth>
          }
        />
        <Route
          path="/editor/:id"
          element={
            <RequireAuth>
              <EditorPage />
            </RequireAuth>
          }
        />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </>
  )
}
