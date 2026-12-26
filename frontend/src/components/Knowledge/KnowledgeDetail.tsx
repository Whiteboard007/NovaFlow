import { useState } from 'react'
import { type Knowledge } from '../../services/knowledge'
import DocumentList from './DocumentList'
import SearchTest from './SearchTest'
import EditKnowledgeDialog from './EditKnowledgeDialog'

interface KnowledgeDetailProps {
  knowledge: Knowledge
  onBack: () => void
  onDelete: () => void
}

type TabType = 'documents' | 'search'

export default function KnowledgeDetail({ knowledge, onBack, onDelete }: KnowledgeDetailProps) {
  const [activeTab, setActiveTab] = useState<TabType>('documents')
  const [showEditDialog, setShowEditDialog] = useState(false)
  const [currentKnowledge, setCurrentKnowledge] = useState(knowledge)

  const tabs = [
    { id: 'documents' as TabType, label: '文档管理' },
    { id: 'search' as TabType, label: '检索测试' },
  ]

  const handleEditSuccess = (updated: Knowledge) => {
    setCurrentKnowledge({ ...currentKnowledge, ...updated })
    setShowEditDialog(false)
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* 顶部导航 */}
      <div className="border-b border-slate-200/80 bg-white/60 px-6 py-4 backdrop-blur-sm">
        {/* 返回按钮 */}
        <button
          onClick={onBack}
          className="mb-3 flex items-center gap-1.5 text-sm text-slate-500 transition-colors hover:text-purple-600"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
          </svg>
          返回知识库列表
        </button>

        {/* 标题和信息 */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="wrap-anywhere text-xl font-bold text-slate-900">{currentKnowledge.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-slate-500">
              <span className="flex items-center gap-1">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                {currentKnowledge.document_count || 0} 个文档
              </span>
              {currentKnowledge.embedding_model && (
                <>
                  <span className="text-slate-300">·</span>
                  <span className="flex items-center gap-1">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                    </svg>
                    {currentKnowledge.embedding_model}
                  </span>
                </>
              )}
              {currentKnowledge.updated_time && (
                <>
                  <span className="text-slate-300">·</span>
                  <span>更新于 {new Date(currentKnowledge.updated_time).toLocaleDateString('zh-CN')}</span>
                </>
              )}
            </div>
            {currentKnowledge.description && (
              <p className="mt-1 text-sm text-slate-400">{currentKnowledge.description}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowEditDialog(true)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 transition-all hover:bg-slate-50"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              编辑
            </button>
            <button
              onClick={onDelete}
              className="flex items-center gap-1.5 rounded-lg border border-red-200 px-4 py-2 text-sm text-red-600 transition-all hover:bg-red-50"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              删除
            </button>
          </div>
        </div>

        {/* Tab 切换 */}
        <div className="mt-4 flex gap-1 border-b border-slate-200">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-all ${
                activeTab === tab.id
                  ? 'border-purple-500 text-purple-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 内容区域 */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'documents' && (
          <DocumentList knowledgeId={currentKnowledge.id} />
        )}
        {activeTab === 'search' && (
          <SearchTest knowledgeId={currentKnowledge.id} knowledgeName={currentKnowledge.name} />
        )}
      </div>

      {/* 编辑弹窗 */}
      <EditKnowledgeDialog
        isOpen={showEditDialog}
        knowledge={currentKnowledge}
        onClose={() => setShowEditDialog(false)}
        onSuccess={handleEditSuccess}
      />
    </div>
  )
}