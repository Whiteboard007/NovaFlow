import { useState, useEffect } from 'react'
import { knowledgeApi, type Knowledge } from '../../services/knowledge'
import KnowledgeCard from './KnowledgeCard'
import CreateKnowledgeDialog from './CreateKnowledgeDialog'
import KnowledgeDetail from './KnowledgeDetail'
import SearchBar from './SearchBar'

type ViewMode = 'list' | 'detail'

export default function KnowledgeContainer() {
  const [knowledgeList, setKnowledgeList] = useState<Knowledge[]>([])
  const [selectedKnowledge, setSelectedKnowledge] = useState<Knowledge | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>('list')
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    loadKnowledgeList()
  }, [])

  const loadKnowledgeList = async () => {
    setLoading(true)
    setFailed(false)
    try {
      const res = await knowledgeApi.getList()
      // axios res.data = {code, data: [...]}
      const list = res.data?.data
      if (!Array.isArray(list)) throw new Error('知识库列表格式异常')
      setKnowledgeList(list)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateSuccess = () => {
    loadKnowledgeList()
    setShowCreateDialog(false)
  }

  const handleSelectKnowledge = (kb: Knowledge) => {
    setSelectedKnowledge(kb)
    setViewMode('detail')
  }

  const handleBackToList = () => {
    setSelectedKnowledge(null)
    setViewMode('list')
    loadKnowledgeList()
  }

  const handleDeleteKnowledge = async (knowledgeId: number) => {
    if (!confirm('确定删除此知识库？所有文档将被永久删除。')) return
    try {
      await knowledgeApi.delete(knowledgeId)
      if (selectedKnowledge?.id === knowledgeId) {
        handleBackToList()
      }
      await loadKnowledgeList()
    } catch {
      console.error('删除失败')
    }
  }

  const filteredList = knowledgeList.filter(kb =>
    kb.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    kb.description?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  if (viewMode === 'detail' && selectedKnowledge) {
    return (
      <KnowledgeDetail
        knowledge={selectedKnowledge}
        onBack={handleBackToList}
        onDelete={() => handleDeleteKnowledge(selectedKnowledge.id)}
      />
    )
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* 顶部 */}
      <div className="px-5 pt-8 pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-3xl">知识库</h1>
            <p className="mt-0.5 text-sm text-slate-500">整理文档，供创作时查阅</p>
          </div>
          <button
            onClick={() => setShowCreateDialog(true)}
            className="primary"
          >
            + 新建知识库
          </button>
        </div>

        {/* 搜索框 */}
        <div className="mt-4">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="按名称或描述查找…"
          />
        </div>
      </div>

      {/* 主内容区 */}
      <div className="flex-1 overflow-y-auto p-6">
        {failed ? (
          <p role="alert">暂时无法读取知识库。<button onClick={loadKnowledgeList} className="underline">重试</button></p>
        ) : loading ? (
          <div className="flex h-72 items-center justify-center">
            <div className="text-center">
              <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-purple-500 border-t-transparent" />
              <p className="text-sm text-slate-500">加载中...</p>
            </div>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="flex h-64 items-center justify-center">
            <div className="text-center">
              <img src="/night.webp" alt="" className="mx-auto w-20 rounded-xl mb-4" />
              <h3 className="text-lg font-semibold text-slate-700">
                {searchQuery ? '暂时没有找到相关内容' : '从一份想再读的资料开始'}
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                {searchQuery ? '尝试其他关键词' : '新建知识库并上传文档，就能在创作时选择「查资料」。'}
              </p>
              {!searchQuery && (
                <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-400">
                  <span className="rounded bg-slate-100 px-2 py-1">PDF</span>
                  <span className="rounded bg-slate-100 px-2 py-1">Word</span>
                  <span className="rounded bg-slate-100 px-2 py-1">TXT</span>
                  <span className="rounded bg-slate-100 px-2 py-1">Markdown</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredList.map((kb) => (
              <KnowledgeCard
                key={kb.id}
                knowledge={kb}
                onClick={() => handleSelectKnowledge(kb)}
                onDelete={() => handleDeleteKnowledge(kb.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* 创建知识库弹窗 */}
      <CreateKnowledgeDialog
        isOpen={showCreateDialog}
        onClose={() => setShowCreateDialog(false)}
        onSuccess={handleCreateSuccess}
      />
    </div>
  )
}