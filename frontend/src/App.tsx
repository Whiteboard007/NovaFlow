import { RouterProvider } from 'react-router-dom'
import { AuthProvider, useAuth } from './store/auth'
import { ChatProvider } from './store/chat'
import router from './router'

export default function App() {
  return (
    <AuthProvider>
      <Session />
    </AuthProvider>
  )
}

// 切换用户时清除上一位用户的会话和草稿。
function Session() {
  const { token } = useAuth()
  return <ChatProvider key={token}><RouterProvider router={router} /></ChatProvider>
}