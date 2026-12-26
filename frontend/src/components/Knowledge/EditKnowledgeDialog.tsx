import { useState, useEffect } from 'react'
import { knowledgeApi, type Knowledge } from '../../services/knowledge'

interface EditKnowledgeDialogProps {
  isOpen: boolean
  knowledge: Knowledge
  onClose: () => void
  onSuccess: (updated: Knowledge) => void
}

export default function EditKnowledgeDialog({ isOpen, knowledge, onClose, onSuccess }: EditKnowledgeDialogProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [contextual, setContextual] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (isOpen && knowledge) {
      setName(knowledge.name || '')
      setDescription(knowledge.description || '')
      setContextual(knowledge.contextual || 0)
      setError('')
    }
  }, [isOpen, knowledge])

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('请输入知识库名称')
      return
    }

    setLoading(true)
    setError('')

    try {
      const res = await knowledgeApi.update(knowledge.id, {
        name: name.trim(),
        description: description.trim() || undefined,
        contextual,
      })
      onSuccess(res.data?.data || knowledge)
    } catch {
      setError('更新失败，请重试')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <h2 className="text-xl font-bold text-slate-900">编辑知识库</h2>
        <p className="mt-1 text-sm text-slate-500">修改知识库的基本信息</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">知识库名称</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="输入知识库名称"
              className="w-full rounded-lg border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-200"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              描述 <span className="text-slate-400">(可选)</span>
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="描述知识库的用途..."
              rows={3}
              className="w-full resize-none rounded-lg border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-200"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">上下文增强</label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setContextual(contextual === 1 ? 0 : 1)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  contextual === 1 ? 'bg-purple-500' : 'bg-slate-200'
                }`}
              >
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  contextual === 1 ? 'translate-x-6' : 'translate-x-1'
                }`} />
              </button>
              <span className="text-sm text-slate-500">
                {contextual === 1 ? '已开启' : '已关闭'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">开启后会自动补充上下文信息，提升检索准确度</p>
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-lg bg-gradient-to-r from-purple-500 to-indigo-500 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:shadow-md disabled:opacity-50"
            >
              {loading ? '保存中...' : '保存修改'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
