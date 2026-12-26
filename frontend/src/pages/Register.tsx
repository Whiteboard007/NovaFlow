import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast, { Toaster } from 'react-hot-toast'
import { useAuth } from '../store/auth'
import AuroraBackground from '../components/AuroraBackground'
import GlassCard from '../components/GlassCard'
import GradientButton from '../components/GradientButton'

export default function Register() {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const { register, isLoading } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()

    if (!username.trim() || !password.trim()) {
      toast.error('请填写用户名和密码')
      return
    }

    if (password.length < 6) {
      toast.error('密码至少 6 位')
      return
    }

    if (password !== confirmPassword) {
      toast.error('两次密码输入不一致')
      return
    }

    try {
      await register(username, password, email || undefined)
      toast.success('注册成功，请登录')
      navigate('/login')
    } catch (err: any) {
      const msg = err.response?.data?.detail || '注册失败，请稍后重试'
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
            <h1 className="text-2xl font-semibold text-slate-900">创建账号</h1>
            <p className="mt-1 text-sm text-slate-500">星流 NovaFlow</p>
          </div>

          {/* 表单 */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* 用户名 */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">用户名 *</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="请输入用户名"
                className="w-full rounded-xl border border-slate-200 bg-white/60 px-4 py-3 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-transparent focus:ring-2 focus:ring-purple-500/30 focus:shadow-[0_10px_40px_rgba(168,85,247,0.12)]"
              />
            </div>

            {/* 邮箱 */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">邮箱（可选）</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full rounded-xl border border-slate-200 bg-white/60 px-4 py-3 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-transparent focus:ring-2 focus:ring-purple-500/30 focus:shadow-[0_10px_40px_rgba(168,85,247,0.12)]"
              />
            </div>

            {/* 密码 */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">密码 *</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="至少 6 位"
                className="w-full rounded-xl border border-slate-200 bg-white/60 px-4 py-3 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-transparent focus:ring-2 focus:ring-purple-500/30 focus:shadow-[0_10px_40px_rgba(168,85,247,0.12)]"
              />
            </div>

            {/* 确认密码 */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">确认密码 *</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="再次输入密码"
                className="w-full rounded-xl border border-slate-200 bg-white/60 px-4 py-3 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-transparent focus:ring-2 focus:ring-purple-500/30 focus:shadow-[0_10px_40px_rgba(168,85,247,0.12)]"
              />
            </div>

            {/* 注册按钮 */}
            <GradientButton type="submit" loading={isLoading}>
              注册
            </GradientButton>
          </form>

          {/* 跳转登录 */}
          <p className="mt-6 text-center text-sm text-slate-500">
            已有账号？{' '}
            <Link to="/login" className="font-medium text-purple-600 transition-colors hover:text-purple-700">
              立即登录
            </Link>
          </p>
        </GlassCard>
      </div>
    </AuroraBackground>
  )
}