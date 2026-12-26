import { useState } from 'react'
import { knowledgeApi, type KnowledgeRetrieveRequest } from '../../services/knowledge'

interface RetrieveResult {
  id: string
  text: string
  score: number
  metadata: {
    doc_name: string
    doc_url: string
    doc_type: string
    index: number
  }
}

interface SearchTestProps {
  knowledgeId: number
  knowledgeName: string
}

type RecallMethod = 'embedding' | 'keyword' | 'mixed'

export default function SearchTest({ knowledgeId, knowledgeName }: SearchTestProps) {
  const [query, setQuery] = useState('')
  const [topK, setTopK] = useState(8)
  const [topN, setTopN] = useState(10)
  const [recallMethod, setRecallMethod] = useState<RecallMethod>('mixed')
  const [recallRatio, setRecallRatio] = useState(80)
  const [fractionalThreshold, setFractionalThreshold] = useState<number>(0)
  const [results, setResults] = useState<RetrieveResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)

  const handleSearch = async () => {
    if (!query.trim()) {
      setError('请输入检索内容')
      return
    }

    setLoading(true)
    setError('')
    setResults([])

    try {
      const params: KnowledgeRetrieveRequest = {
        query: query.trim(),
        knowledge_ids: [String(knowledgeId)],
        top_k: topK,
        top_n: topN,
        recall_method: recallMethod,
        recall_ratio: recallRatio,
        rerank_status: 1,
        rerank_model: 'rerank-pro',
      }

      // 设置了相似度阈值时添加（转换为0~1的小数）
      if (fractionalThreshold > 0) {
        params.fractional_threshold = fractionalThreshold / 100
      }

      const res = await knowledgeApi.retrieve(params)
      // 后端返回 {code, data: [...]}
      const data = res.data?.data
      setResults(Array.isArray(data) ? data : [])
    } catch {
      setError('检索失败，请重试')
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSearch()
    }
  }

  const formatScore = (score: number) => {
    return (score * 100).toFixed(1)
  }

  return (
    <div className="p-6">
      <div className="mx-auto max-w-3xl">
        {/* 标题 */}
        <div className="mb-6 text-center">
          <h3 className="text-lg font-semibold text-slate-800">检索测试</h3>
          <p className="mt-1 text-sm text-slate-500">
            测试知识库 <span className="font-medium text-purple-600">{knowledgeName}</span> 的检索效果
          </p>
        </div>

        {/* 输入区域 */}
        <div className="rounded-xl border border-slate-200 bg-white/60 p-4">
          <textarea
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="请输入问题，例如：如何创建 Agent？"
            rows={3}
            className="w-full resize-none rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-200"
          />

          {/* 基础参数 */}
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-500">最终召回数 (top_k)：</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={topK}
                  onChange={(e) => setTopK(Number(e.target.value))}
                  className="w-16 rounded-lg border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-purple-400"
                />
                <span className="text-[10px] text-slate-400">1~20</span>
              </div>

              <button
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="flex items-center gap-1 text-xs text-purple-500 hover:text-purple-700"
              >
                <svg
                  className={`h-3.5 w-3.5 transition-transform ${showAdvanced ? 'rotate-90' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                高级参数
              </button>
            </div>

            <button
              onClick={handleSearch}
              disabled={loading || !query.trim()}
              className="rounded-lg bg-gradient-to-r from-purple-500 to-indigo-500 px-6 py-2 text-sm font-medium text-white shadow-sm transition-all hover:shadow-md disabled:opacity-50"
            >
              {loading ? '检索中...' : '开始检索'}
            </button>
          </div>

          {/* 高级参数 */}
          {showAdvanced && (
            <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50/50 p-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {/* top_n - 初始召回数量 */}
                <div className="space-y-1">
                  <label className="block text-xs text-slate-500">
                    初始召回数量 (top_n)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={topN}
                    onChange={(e) => setTopN(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-purple-400"
                  />
                  <p className="text-[10px] text-slate-400">范围 1~100，默认 10</p>
                </div>

                {/* recall_method - 召回方法 */}
                <div className="space-y-1">
                  <label className="block text-xs text-slate-500">
                    召回方法
                  </label>
                  <select
                    value={recallMethod}
                    onChange={(e) => setRecallMethod(e.target.value as RecallMethod)}
                    className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-purple-400"
                  >
                    <option value="mixed">混合检索 (mixed)</option>
                    <option value="embedding">向量检索 (embedding)</option>
                    <option value="keyword">关键词检索 (keyword)</option>
                  </select>
                  <p className="text-[10px] text-slate-400">默认混合检索</p>
                </div>

                {/* recall_ratio - 向量检索权重 */}
                <div className="space-y-1">
                  <label className="block text-xs text-slate-500">
                    向量权重 (recall_ratio)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={recallRatio}
                      onChange={(e) => setRecallRatio(Number(e.target.value))}
                      disabled={recallMethod !== 'mixed'}
                      className="flex-1 accent-purple-500 disabled:opacity-40"
                    />
                    <span className="min-w-[2.5rem] text-right text-xs font-mono text-slate-600">
                      {recallRatio}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    {recallMethod === 'mixed' ? '0=纯关键词, 100=纯向量，默认80' : '仅混合检索时可用'}
                  </p>
                </div>

                {/* fractional_threshold - 相似度阈值 */}
                <div className="space-y-1">
                  <label className="block text-xs text-slate-500">
                    相似度阈值 (%)
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={fractionalThreshold}
                      onChange={(e) => setFractionalThreshold(Math.min(100, Math.max(0, Number(e.target.value))))}
                      className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-purple-400"
                    />
                    <span className="text-xs text-slate-500">%</span>
                  </div>
                  <p className="text-[10px] text-slate-400">0表示不过滤</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 错误提示 */}
        {error && (
          <div className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* 检索结果 */}
        {results.length > 0 && (
          <div className="mt-6">
            <p className="mb-3 text-sm text-slate-500">
              找到 <span className="font-medium text-purple-600">{results.length}</span> 条相关结果
            </p>
            <div className="space-y-3">
              {results.map((result) => (
                <div
                  key={result.id}
                  className="rounded-xl border border-slate-200 bg-white/60 p-4 transition-all hover:border-purple-200 hover:shadow-sm"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-medium text-purple-600">
                        {result.metadata.doc_name}
                      </span>
                      <span className="text-xs text-slate-400">
                        片段 #{result.metadata.index}
                      </span>
                    </div>
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                      相似度: {formatScore(result.score)}%
                    </span>
                  </div>
                  <div className="mt-2 rounded-lg bg-slate-50 p-3">
                    <pre className="whitespace-pre-wrap text-sm text-slate-700 leading-relaxed font-sans">
                      {result.text}
                    </pre>
                  </div>
                  {result.metadata.doc_url && (
                    <div className="mt-2 flex items-center gap-2">
                      <a
                        href={result.metadata.doc_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-xs text-indigo-500 hover:text-indigo-700"
                      >
                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                        查看原文档
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 空状态 */}
        {!loading && results.length === 0 && !error && (
          <div className="mt-8 text-center">
            <p className="text-4xl mb-3">🔍</p>
            <p className="text-sm text-slate-500">输入问题开始检索</p>
            <p className="mt-1 text-xs text-slate-400">
              验证 RAG 是否正确生效
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
