import { useEffect } from 'react'
import ThemeButton from '../ThemeButton'
import { Link } from 'react-router-dom'
import { useAuth } from '../../store/auth'

const links = [
  ['/workspace', '创作空间'],
  ['/history', '历史对话'],
  ['/knowledge', '知识库'],
  ['/memory', '长期记忆'],
  ['/models', '模型中心'],
]

export function Brand() {
  return <Link className="brand" to="/"><img src="/novaflow.png" alt="" width="46" height="46" /><span>星流</span><small>NovaFlow</small></Link>
}

export default function Header({ active = '/workspace' }: { active?: string }) {
  const { isAuthenticated } = useAuth()
  useEffect(() => {
    const title = links.find(([path]) => path === active)?.[1] || (active === '/about' ? '关于星流' : '个人中心')
    document.title = '星流 NovaFlow · ' + title
  }, [active])
  return (
    <header className="masthead">
      <Brand />
      <nav aria-label="主导航">
        {links.map(([path, label]) => (
          <Link key={path} to={path === '/workspace' && !isAuthenticated ? '/' : path}
            aria-current={path === active ? 'page' : undefined}>{label}</Link>
        ))}
      </nav>
      <div className="header-actions">
        <ThemeButton />
        {isAuthenticated ? (
          <Link to="/profile" aria-label="个人中心"><img className="avatar" src="/night.webp" alt="" /></Link>
        ) : (
          <div className="flex items-center gap-4 text-sm">
            <Link to="/login">登录</Link><Link className="primary" to="/register">注册</Link>
          </div>
        )}
      </div>
    </header>
  )
}