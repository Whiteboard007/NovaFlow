import { useEffect, type ReactNode } from 'react'
import ThemeButton from './ThemeButton'

export default function AuroraBackground({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.title = '星流 NovaFlow · ' + (window.location.pathname === '/login' ? '登录' : '注册')
  }, [])
  return (
    <div className="landscape relative">
      <div className="absolute top-4 right-5 z-10"><ThemeButton /></div>
      {children}
    </div>
  )
}