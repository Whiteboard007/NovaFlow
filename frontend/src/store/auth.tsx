import { createContext, useContext, useState, useEffect, type ReactNode } from 'react'
import { authApi } from '../services/auth'

interface AuthState {
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
}

interface AuthContextType extends AuthState {
  login: (username: string, password: string) => Promise<void>
  register: (username: string, password: string, email?: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    token: localStorage.getItem('token'),
    isAuthenticated: !!localStorage.getItem('token'),
    isLoading: false,
  })

  // 初始化时检查 token
  useEffect(() => {
    const token = localStorage.getItem('token')
    if (token) {
      setState({ token, isAuthenticated: true, isLoading: false })
    }
  }, [])

  const login = async (username: string, password: string) => {
    setState((s) => ({ ...s, isLoading: true }))
    try {
      const { data } = await authApi.login({ username, password })
      localStorage.setItem('token', data.access_token)
      setState({ token: data.access_token, isAuthenticated: true, isLoading: false })
    } catch (error) {
      setState((s) => ({ ...s, isLoading: false }))
      throw error
    }
  }

  const register = async (username: string, password: string, email?: string) => {
    setState((s) => ({ ...s, isLoading: true }))
    try {
      await authApi.register({ username, password, email })
      setState((s) => ({ ...s, isLoading: false }))
    } catch (error) {
      setState((s) => ({ ...s, isLoading: false }))
      throw error
    }
  }

  const logout = () => {
    localStorage.removeItem('token')
    setState({ token: null, isAuthenticated: false, isLoading: false })
  }

  return (
    <AuthContext.Provider value={{ ...state, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
