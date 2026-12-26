import { useState, useEffect, useRef, useCallback } from 'react'
import { knowledgeApi, type Document } from '../../services/knowledge'

interface DocumentListProps {
  knowledgeId: number
}

export default function DocumentList({ knowledgeId }: DocumentListProps) {
  const [documents, setDocuments] = useState<Document[]>([])
  const [loading, setLoading] = useState(false)
  const [showUpload, setShowUpload] = useState(false)
  const [showUploadUrl, setShowUploadUrl] = useState(false)
  const [urlForm, setUrlForm] = useState({ url: '' })
  const [uploading, setUploading] = useState(false)
  const [previewDoc, setPreviewDoc] = useState<Document | null>(null)
  const [previewContent, setPreviewContent] = useState<string>('')
  const [previewLoading, setPreviewLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [failed, setFailed] = useState(false)
  const loadDocuments = useCallback(async () => {
    setFailed(false)
    setLoading(true)
    try {
      const res = await knowledgeApi.getDocuments(knowledgeId)
      const data = res.data?.data
      setDocuments(data?.list || [])
    } catch (err) {
      console.error('加载文档列表失败:', err)
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [knowledgeId])

  useEffect(() => { void loadDocuments() }, [loadDocuments])

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    try {
      await knowledgeApi.uploadFile(knowledgeId, file)
      setShowUpload(false)
      await loadDocuments()
    } catch {
      console.error('上传失败')
    } finally {
      setUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleUrlUpload = async () => {
    if (!urlForm.url.trim()) return

    setUploading(true)
    try {
      await knowledgeApi.uploadUrl(knowledgeId, urlForm.url)
      setShowUploadUrl(false)
      setUrlForm({ url: '' })
      await loadDocuments()
    } catch {
      console.error('URL上传失败')
    } finally {
      setUploading(false)
    }
  }

  const handleDeleteDocument = async (documentId: string) => {
    if (!confirm('确定要删除此文档吗？')) return
    try {
      await knowledgeApi.deleteDocument(documentId)
      if (previewDoc?.id === documentId) {
        setPreviewDoc(null)
      }
      await loadDocuments()
    } catch {
      console.error('删除失败')
    }
  }

  const handleReEmbed = async (documentId: string) => {
    try {
      await knowledgeApi.reEmbedDocument(documentId)
      await loadDocuments()
    } catch {
      console.error('重新向量化失败')
    }
  }

  const handlePreview = async (doc: Document) => {
    setPreviewDoc(doc)
    const ext = doc.name.split('.').pop()?.toLowerCase()

    // PDF 直接用 iframe
    if (ext === 'pdf') {
      setPreviewContent('')
      return
    }

    // 文本文件获取内容
    setPreviewLoading(true)
    try {
      const response = await fetch(doc.url)
      const text = await response.text()
      setPreviewContent(text)
    } catch {
      setPreviewContent('无法加载文档内容')
    } finally {
      setPreviewLoading(false)
    }
  }

  const handleDownload = (doc: Document) => {
    const link = document.createElement('a')
    link.href = doc.url
    link.download = doc.name
    link.target = '_blank'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const formatFileSize = (bytes: number) => {
    if (!bytes) return '0 B'
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  }

  const getFileIcon = (name: string) => {
    const ext = name.split('.').pop()?.toLowerCase()
    switch (ext) {
      case 'pdf': return '📕'
      case 'doc': case 'docx': return '📘'
      case 'txt': return '📝'
      case 'md': return '📰'
      case 'xls': case 'xlsx': case 'csv': return '📊'
      case 'ppt': case 'pptx': return '📙'
      default: return '📄'
    }
  }

  const getEmbeddingStatusBadge = (stat: number) => {
    switch (stat) {
      case 1: return <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">已向量化</span>
      case 2: return <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-700">向量化中</span>
      case 3: return <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-700">失败</span>
      default: return <span className="rounded-full bg-yellow-100 px-2.5 py-0.5 text-xs font-medium text-yellow-700">未向量化</span>
    }
  }

  return (
    <div className="p-6">
      {/* 上传按钮区域 */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-slate-800">文档列表</h3>
        <div className="flex gap-2">
          <button
            onClick={() => { setShowUpload(!showUpload); setShowUploadUrl(false) }}
            className="flex items-center gap-1.5 rounded-lg bg-indigo-500 px-4 py-2 text-sm text-white hover:bg-indigo-600"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            上传文件
          </button>
          <button
            onClick={() => { setShowUploadUrl(!showUploadUrl); setShowUpload(false) }}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
            上传URL
          </button>
        </div>
      </div>

      {/* 文件上传区域 */}
      {showUpload && (
        <div className="mb-6 rounded-xl border-2 border-dashed border-indigo-300 bg-indigo-50/50 p-6">
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileUpload}
            accept=".txt,.pdf,.md,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv"
            className="mb-3 w-full text-sm text-slate-500 file:mr-4 file:rounded-lg file:border-0 file:bg-indigo-500 file:px-4 file:py-2 file:text-sm file:text-white hover:file:bg-indigo-600"
            disabled={uploading}
          />
          <p className="text-xs text-slate-400">支持格式：PDF、DOC、DOCX、PPT、PPTX、TXT、MD、XLS、XLSX、CSV</p>
          {uploading && <p className="mt-2 text-sm text-indigo-600">上传中...</p>}
        </div>
      )}

      {/* URL上传区域 */}
      {showUploadUrl && (
        <div className="mb-6 rounded-xl border border-slate-200 bg-gradient-to-r from-purple-50 to-indigo-50 p-5">
          <h4 className="mb-3 text-sm font-medium text-slate-700">通过URL导入文档</h4>
          <div className="flex gap-2">
            <input
              type="url"
              placeholder="https://example.com/article"
              value={urlForm.url}
              onChange={(e) => setUrlForm({ url: e.target.value })}
              className="min-w-0 flex-1 rounded-lg border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-200"
              disabled={uploading}
            />
            <button
              onClick={handleUrlUpload}
              disabled={uploading || !urlForm.url.trim()}
              className="rounded-lg bg-purple-500 px-5 py-2.5 text-sm font-medium text-white hover:bg-purple-600 disabled:opacity-50"
            >
              {uploading ? '导入中...' : '开始导入'}
            </button>
            <button
              onClick={() => { setShowUploadUrl(false); setUrlForm({ url: '' }) }}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm text-slate-600 hover:bg-slate-100"
            >
              取消
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-400">输入网页URL，系统将自动抓取并解析网页内容</p>
        </div>
      )}

      {/* 文档列表 */}
      {failed ? (
        <p role="alert">暂时无法读取文档。<button className="underline" onClick={loadDocuments}>重试</button></p>
      ) : loading ? (
        <div className="flex h-48 items-center justify-center">
          <div className="text-center">
            <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-purple-500 border-t-transparent" />
            <p className="text-sm text-slate-500">加载中...</p>
          </div>
        </div>
      ) : documents.length === 0 ? (
        <div className="flex h-48 items-center justify-center rounded-xl border-2 border-dashed border-slate-200">
          <div className="text-center">
            <p className="text-4xl mb-3">📄</p>
            <p className="text-sm text-slate-500">暂无文档</p>
            <p className="mt-1 text-xs text-slate-400">可以上传文件，也可以导入网页。</p>
          </div>
        </div>
      ) : (
        <div className="document-grid overflow-x-auto rounded-xl border border-slate-200 bg-white/60">
          {/* 表头 */}
          <div className="grid min-w-[710px] grid-cols-12 gap-4 border-b border-slate-200 px-4 py-3 text-xs font-medium text-slate-500">
            <div className="col-span-4">文件名</div>
            <div className="col-span-2">字数</div>
            <div className="col-span-2">大小</div>
            <div className="col-span-2">状态</div>
            <div className="col-span-2 text-right">操作</div>
          </div>

          {/* 文档列表 */}
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="grid min-w-[710px] grid-cols-12 gap-4 border-b border-slate-100 px-4 py-3 transition-colors hover:bg-slate-50/50 last:border-0"
            >
              <div className="col-span-4 flex items-center gap-3 min-w-0">
                <span className="text-xl">{getFileIcon(doc.name)}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-700">{doc.name}</p>
                </div>
              </div>
              <div className="col-span-2 flex items-center text-sm text-slate-500">
                {doc.word_num ? `${doc.word_num.toLocaleString()} 字` : '-'}
              </div>
              <div className="col-span-2 flex items-center text-sm text-slate-500">
                {formatFileSize(doc.length)}
              </div>
              <div className="col-span-2 flex items-center">
                {getEmbeddingStatusBadge(doc.embedding_stat)}
              </div>
              <div className="col-span-2 flex items-center justify-end gap-1">
                {/* 预览按钮 */}
                <button
                  onClick={() => handlePreview(doc)}
                  className="rounded p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-500"
                  title="预览文档"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                </button>
                {/* 下载按钮 */}
                <button
                  onClick={() => handleDownload(doc)}
                  className="rounded p-1.5 text-slate-400 hover:bg-green-50 hover:text-green-500"
                  title="下载文档"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                </button>
                {/* 重新向量化 */}
                <button
                  onClick={() => handleReEmbed(doc.id)}
                  className="rounded p-1.5 text-slate-400 hover:bg-amber-50 hover:text-amber-500"
                  title="重新向量化"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </button>
                {/* 删除 */}
                <button
                  onClick={() => handleDeleteDocument(doc.id)}
                  className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500"
                  title="删除文档"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 文档预览弹窗 */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => { setPreviewDoc(null); setPreviewContent('') }} />
          <div className="relative mx-4 flex h-[85vh] w-full max-w-5xl flex-col rounded-2xl bg-white shadow-2xl">
            {/* 预览头部 */}
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{getFileIcon(previewDoc.name)}</span>
                <div>
                  <h3 className="font-semibold text-slate-800">{previewDoc.name}</h3>
                  <p className="text-xs text-slate-400">
                    {previewDoc.word_num ? `${previewDoc.word_num.toLocaleString()} 字` : ''}
                    {previewDoc.word_num && previewDoc.length ? ' · ' : ''}
                    {formatFileSize(previewDoc.length)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownload(previewDoc)}
                  className="flex items-center gap-1.5 rounded-lg bg-green-500 px-4 py-2 text-sm text-white hover:bg-green-600"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  下载
                </button>
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                  新窗口打开
                </a>
                <button
                  onClick={() => { setPreviewDoc(null); setPreviewContent('') }}
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            {/* 预览内容 */}
            <div className="flex-1 overflow-auto">
              {previewDoc.name.endsWith('.pdf') ? (
                <iframe
                  src={previewDoc.url}
                  className="h-full w-full"
                  title={previewDoc.name}
                />
              ) : previewLoading ? (
                <div className="flex h-full items-center justify-center">
                  <div className="text-center">
                    <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-purple-500 border-t-transparent" />
                    <p className="text-sm text-slate-500">加载中...</p>
                  </div>
                </div>
              ) : (
                <div className="p-6">
                  <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-slate-700">
                    {previewContent}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}