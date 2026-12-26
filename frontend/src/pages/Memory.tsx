import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/workspace/Header'
import { profileApi } from '../services/profile'

interface MemoryData {
  summary: string | null
  version?: number
  updatedAt?: string
}

export default function Memory() {
  const [memory, setMemory] = useState<MemoryData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [message, setMessage] = useState('')

  async function load() {
    setLoading(true)
    setError(false)
    // 摘要和版本来自两个接口，任一成功都尽量展示可用内容。
    const [profile, summary] = await Promise.allSettled([
      profileApi.getProfile(), profileApi.getProfileSummary(),
    ])
    const data = profile.status === 'fulfilled' ? profile.value.data : null
    if (summary.status === 'fulfilled' || data) {
      setMemory({
        summary: summary.status === 'fulfilled' ? summary.value.data?.profile_summary : data?.profile_summary ?? null,
        version: data?.version,
        updatedAt: data?.updated_at,
      })
    } else if (profile.status === 'rejected' && profile.reason?.response?.status === 404
      && summary.reason?.response?.status === 404) {
      setMemory({ summary: null })
    } else {
      setMemory(null)
      setError(true)
    }
    setLoading(false)
  }

  useEffect(() => { void load() }, [])

  async function update() {
    setUpdating(true)
    setMessage('')
    try {
      const { data } = await profileApi.updateUserMemory()
      const count = data.processed_conversations
      setMessage(data.message + (count == null ? '' : `，处理了 ${count} 个会话`))
      if (data.updated) await load()
    } catch {
      setMessage('更新失败，请稍后重试。')
    } finally {
      setUpdating(false)
    }
  }

  return (
    <div className="landscape min-h-dvh">
      <Header active="/memory" />
      <main className="sheet">
        <Link className="subtle" to="/workspace">← 返回创作空间</Link>
        <h1 className="mt-6">长期记忆</h1>
        <p className="mt-3 text-sm leading-6 text-stone-600 text-balance">更新时，星流会根据历史对话整理你的偏好。摘要可能有遗漏或过时。</p>
        <section className="memory-note my-7 border-y border-stone-200 py-6" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">当前记忆摘要</h2>
            {memory?.version != null && <span className="subtle">版本 {memory.version}</span>}
          </div>
          {loading ? <p className="mt-4">正在读取记忆…</p> : error ? (
            <p className="mt-4">暂时无法读取记忆。<button className="underline" onClick={load}>重新加载</button></p>
          ) : (
            <p className="mt-4 whitespace-pre-wrap wrap-anywhere leading-8">
              {memory?.summary || '还没有摘要。等有了想留下的对话，再回来整理。'}
            </p>
          )}
        </section>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="subtle">{memory?.updatedAt && '上次更新于 ' + new Date(memory.updatedAt).toLocaleString('zh-CN')}</span>
          <button className="primary" onClick={update} disabled={updating || loading || error}>
            {updating ? '正在整理…' : '更新我的记忆'}
          </button>
        </div>
        {message && <p role="status" className="mt-4 text-sm">{message}</p>}
        <Link className="mt-6 inline-block subtle" to="/history">回看历史对话 →</Link>
      </main>
    </div>
  )
}