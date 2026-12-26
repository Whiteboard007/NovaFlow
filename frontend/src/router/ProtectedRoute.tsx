import { Navigate } from 'react-router-dom'
import { useAuth } from '../store/auth'
import type { ReactNode } from 'react'

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth()

  if (!isAuthenticated) {
    return <Navigate to={`/login?next=${window.location.pathname}`} replace />
  }

  return <>{children}</>
}