import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast, { Toaster } from 'react-hot-toast'
import { useAuth } from '../store/auth'
import AuroraBackground from '../components/AuroraBackground'
import GlassCard from '../components/GlassCard'
import GradientButton from '../components/GradientButton'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const { login, isLoading } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()

    if (!username.trim() || !password.trim()) {
      toast.error('请填写用户名和密码')
      return
    }

    try {
      await login(username, password)
      toast.success('登录成功')
      const next = new URLSearchParams(window.location.search).get('next') || ''
      navigate(['/models', '/memory', '/history', '/knowledge', '/profile'].includes(next) ? next : '/workspace', { replace: true })
    } catch (err: any) {
      const msg = err.response?.data?.detail || '登录失败，请检查用户名和密码'
      toast.error(msg)
    }
  }

  return (
    <AuroraBackground>
      <Toaster position="top-center" />
      <div className="flex min-h-screen items-center justify-center px-4">
        <GlassCard className="w-full max-w-md">
          {/* Logo 区域 */}
          <div className="mb-8 text-center">
            <Link to="/" aria-label="返回创作空间"><img src="/novaflow.png" width="68" height="68" className="brand-mark mx-auto mb-3" alt="" /></Link>
            <h1 className="text-2xl font-semibold text-slate-900">登录</h1>
            <p className="mt-1 text-sm text-slate-500">星流 NovaFlow</p>
          </div>

          {/* 表单 */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* 用户名 */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">用户名</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="请输入用户名"
                className="w-full rounded-xl border border-slate-200 bg-white/60 px-4 py-3 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-transparent focus:ring-2 focus:ring-purple-500/30 focus:shadow-[0_10px_40px_rgba(168,85,247,0.12)]"
              />
            </div>

            {/* 密码 */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">密码</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入密码"
                className="w-full rounded-xl border border-slate-200 bg-white/60 px-4 py-3 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-transparent focus:ring-2 focus:ring-purple-500/30 focus:shadow-[0_10px_40px_rgba(168,85,247,0.12)]"
              />
            </div>

            {/* 登录按钮 */}
            <GradientButton type="submit" loading={isLoading}>
              登录
            </GradientButton>
          </form>

          {/* 跳转注册 */}
          <p className="mt-6 text-center text-sm text-slate-500">
            还没有账号？{' '}
            <Link to="/register" className="font-medium text-purple-600 transition-colors hover:text-purple-700">
              立即注册
            </Link>
          </p>
        </GlassCard>
      </div>
    </AuroraBackground>
  )
}