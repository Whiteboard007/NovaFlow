import { useState } from 'react'
import { knowledgeApi } from '../../services/knowledge'

interface CreateKnowledgeDialogProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

export default function CreateKnowledgeDialog({ isOpen, onClose, onSuccess }: CreateKnowledgeDialogProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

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
      await knowledgeApi.create({
        name: name.trim(),
        description: description.trim() || undefined,
      })
      setName('')
      setDescription('')
      onSuccess()
    } catch {
      setError('创建失败，请重试')
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    setName('')
    setDescription('')
    setError('')
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* 遮罩层 */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={handleClose}
      />

      {/* 弹窗内容 */}
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        {/* 关闭按钮 */}
        <button
          onClick={handleClose}
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* 标题 */}
        <h2 className="text-xl font-bold text-slate-900">创建知识库</h2>
        <p className="mt-1 text-sm text-slate-500">为一组想放在一起的资料起个名字。</p>

        {/* 表单 */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {/* 名称 */}
          <div>
            <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-slate-700">
              知识库名称
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：产品资料库"
              className="w-full rounded-lg border border-slate-200 px-4 py-2.5 text-sm outline-none transition-all focus:border-purple-400 focus:ring-2 focus:ring-purple-200"
              autoFocus
            />
          </div>

          {/* 描述 */}
          <div>
            <label htmlFor="description" className="mb-1.5 block text-sm font-medium text-slate-700">
              描述 <span className="text-slate-400">(可选)</span>
            </label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="描述这个知识库的用途..."
              rows={3}
              className="w-full resize-none rounded-lg border border-slate-200 px-4 py-2.5 text-sm outline-none transition-all focus:border-purple-400 focus:ring-2 focus:ring-purple-200"
            />
          </div>

          {/* 错误提示 */}
          {error && (
            <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
              {error}
            </div>
          )}

          {/* 按钮 */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition-all hover:bg-slate-50"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-lg bg-gradient-to-r from-purple-500 to-indigo-500 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:shadow-md disabled:opacity-50"
            >
              {loading ? '创建中...' : '创建'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}