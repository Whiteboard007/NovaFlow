import { type Knowledge } from '../../services/knowledge'

interface KnowledgeCardProps {
  knowledge: Knowledge
  onClick: () => void
  onDelete: () => void
}

export default function KnowledgeCard({ knowledge, onClick, onDelete }: KnowledgeCardProps) {
  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('zh-CN', {
      month: 'short',
      day: 'numeric',
    })
  }

  return (
    <div
      className="group relative cursor-pointer rounded-xl border border-slate-200/80 bg-white/60 p-5 backdrop-blur-sm transition-all duration-200 hover:border-purple-200 hover:bg-white hover:shadow-lg hover:shadow-purple-500/5"
    >
      {/* 删除按钮 */}
      <button
        onClick={(e) => {
          e.stopPropagation()
          onDelete()
        }}
        className="absolute right-3 top-3 z-10 rounded-lg p-1.5 text-slate-400 sm:opacity-0 focus-visible:opacity-100 transition-all hover:bg-red-50 hover:text-red-500 group-hover:opacity-100"
        title="删除知识库"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button>

      {/* 图标 */}
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-purple-500 to-indigo-500 text-white shadow-sm">
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
      </div>

      {/* 内容 */}
      <h3 className="truncate text-base font-semibold text-slate-800 group-hover:text-purple-700">
        <button onClick={onClick} className="block max-w-full truncate text-left after:absolute after:inset-0">
          {knowledge.name}
        </button>
      </h3>
      {knowledge.description && (
        <p className="mt-1 line-clamp-2 text-sm text-slate-500">
          {knowledge.description}
        </p>
      )}

      {/* 底部信息 */}
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
        <span className="text-xs text-slate-400">
          {knowledge.document_count || 0} 个文档
        </span>
        <span className="text-xs text-slate-400">
          {knowledge.updated_time ? formatDate(knowledge.updated_time) : '暂无更新'}
        </span>
      </div>


    </div>
  )
}