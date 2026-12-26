import { createBrowserRouter, Navigate } from 'react-router-dom'
import About from '../pages/About'
import Models from '../pages/Models'
import Memory from '../pages/Memory'
import History from '../pages/History'
import { KnowledgePage } from '../pages/Workspace'
import Login from '../pages/Login'
import Register from '../pages/Register'
import Workspace from '../pages/Workspace'
import Profile from '../pages/Profile'
import ProtectedRoute from './ProtectedRoute'

const router = createBrowserRouter([
  {
    path: '/',
    element: <Workspace />,
  },
  {
    path: '/workspace',
    element: (
      <ProtectedRoute>
        <Workspace />
      </ProtectedRoute>
    ),
  },
  { path: '/about', element: <About /> },
  { path: '/models', element: <ProtectedRoute><Models /></ProtectedRoute> },
  { path: '/memory', element: <ProtectedRoute><Memory /></ProtectedRoute> },
  { path: '/history', element: <ProtectedRoute><History /></ProtectedRoute> },
  { path: '/knowledge', element: <ProtectedRoute><KnowledgePage /></ProtectedRoute> },
  {
    path: '/profile',
    element: (
      <ProtectedRoute>
        <Profile />
      </ProtectedRoute>
    ),
  },
  {
    path: '/login',
    element: <Login />,
  },
  {
    path: '/register',
    element: <Register />,
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
])

export default router