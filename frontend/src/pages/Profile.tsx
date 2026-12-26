import { Link, useNavigate } from 'react-router-dom'
import Header from '../components/workspace/Header'
import { useAuth } from '../store/auth'

export default function Profile() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  return (
    <div className="landscape min-h-dvh">
      <Header active="/profile" />
      <main className="sheet">
        <h1>个人中心</h1>
        <Link className="flex justify-between profile-link mt-7" to="/memory">
          长期记忆 <span>查看和更新摘要 ›</span>
        </Link>
        <Link className="profile-link" to="/models">
          模型中心 <span>配置服务与默认模型 ›</span>
        </Link>
        <Link className="profile-link mb-7" to="/about">
          关于星流 <span>晚枫的寄语 ›</span>
        </Link>
        <div className="flex justify-between">
          <Link to="/workspace">返回创作空间</Link>
          <button className="text-red-700" onClick={() => { logout(); navigate('/login') }}>退出登录</button>
        </div>
      </main>
    </div>
  )
}