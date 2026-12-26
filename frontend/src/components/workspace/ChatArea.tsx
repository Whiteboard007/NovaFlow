import { useState, useRef, useEffect, useLayoutEffect, type FormEvent, type KeyboardEvent } from 'react'
import { useChat } from '../../store/chat'
import { knowledgeApi, type Knowledge, type Document } from '../../services/knowledge'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../store/auth'
import Icon from './Icon'
import ModelSelect from '../models/ModelSelect'
import { useSessionModel } from '../models/useSessionModel'
import DraftEditor from './DraftEditor'
import MessageThread from './MessageThread'

function welcome(hasHistory: boolean) {
  const hour = new Date().getHours()
  if (hour >= 23 || hour < 5) return '夜深了，想记下什么？'
  if (hour < 10) return '今天，从哪个念头开始？'
  if (hour >= 19) return '今晚，有什么新想法？'
  return hasHistory ? '上次的想法，要继续吗？' : '今天，有什么新想法？'
}

export default function ChatArea() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const editor = useRef<HTMLTextAreaElement>(null)
  const {
    setMode, startNewConversation, messages, mode, isLoading,
    sendMessage,
    draft: input, setDraft: setInput, conversationId, conversations,
  } = useChat()
  const current = conversations.find(item => item.id === conversationId)
  const kind = mode === 'image' ? 'image' : 'text'
  const model = useSessionModel(isAuthenticated, conversationId, kind)
  const [beforeAppend, setBeforeAppend] = useState<{ text: string, mode: typeof mode, file: File | null } | null>(null)
  const [knowledgeStatus, setKnowledgeStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  useEffect(() => {
    const draft = sessionStorage.getItem('novaflow-draft')
    if (draft) {
      setInput(draft)
      const saved = sessionStorage.getItem('novaflow-mode')
      if (saved === 'image' || saved === 'knowledge') setMode(saved)
      sessionStorage.removeItem('novaflow-draft')
      sessionStorage.removeItem('novaflow-mode')
    }
  }, [setInput, setMode])
  const [file, setFile] = useState<File | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  // 知识库相关状态
  const [knowledgeList, setKnowledgeList] = useState<Knowledge[]>([])
  const [selectedKnowledge, setSelectedKnowledge] = useState<Knowledge[]>([])
  const [selectedDocuments, setSelectedDocuments] = useState<Document[]>([])
  const [documentsMap, setDocumentsMap] = useState<Record<number, Document[]>>({})
  const [showKnowledgePanel, setShowKnowledgePanel] = useState(false)
  const [docStatus, setDocStatus] = useState<Record<number, 'loading' | 'ready' | 'error'>>({})

  useEffect(() => {
    if (showKnowledgePanel) panel.current?.focus()
  }, [showKnowledgePanel])

  // 长回答追加后，让光标和可见区域都落在能继续写的位置。
  useLayoutEffect(() => {
    const field = editor.current
    if (!beforeAppend || !field) return
    field.setSelectionRange(field.value.length, field.value.length)
    field.scrollTop = field.scrollHeight
  }, [beforeAppend])

  // 加载知识库列表
  useEffect(() => {
    if (isAuthenticated && mode === 'knowledge') {
      loadKnowledgeList()
    }
  }, [mode, isAuthenticated])

  const loadKnowledgeList = async () => {
    try {
      setKnowledgeStatus('loading')
      const res = await knowledgeApi.getList()
      if (!Array.isArray(res.data?.data)) throw new Error('无法读取知识库')
      setKnowledgeList(res.data.data)
      setKnowledgeStatus('ready')
    } catch {
      setKnowledgeStatus('error')
    }
  }

  const loadDocuments = async (knowledgeId: number) => {
    if (documentsMap[knowledgeId] || docStatus[knowledgeId] === 'loading') return
    setDocStatus(prev => ({ ...prev, [knowledgeId]: 'loading' }))
    try {
      const res = await knowledgeApi.getDocuments(knowledgeId)
      const docs = res.data?.data?.list
      if (!Array.isArray(docs)) throw new Error('无法读取文档')
      setDocumentsMap(prev => ({ ...prev, [knowledgeId]: docs }))
      setDocStatus(prev => ({ ...prev, [knowledgeId]: 'ready' }))
    } catch {
      setDocStatus(prev => ({ ...prev, [knowledgeId]: 'error' }))
    }
  }

  const toggleKnowledge = (kb: Knowledge) => {
    if (selectedKnowledge.some(k => k.id === kb.id)) {
      setSelectedDocuments(prev => prev.filter(d => !documentsMap[kb.id]?.some(doc => doc.id === d.id)))
      setSelectedKnowledge(prev => prev.filter(k => k.id !== kb.id))
    } else {
      void loadDocuments(kb.id)
      setSelectedKnowledge(prev => [...prev, kb])
    }
  }

  const toggleDocument = (doc: Document) => {
    setSelectedDocuments(prev => {
      const exists = prev.find(d => d.id === doc.id)
      if (exists) {
        return prev.filter(d => d.id !== doc.id)
      }
      return [...prev, doc]
    })
  }

  const loginForCreation = () => {
    if (input) {
      sessionStorage.setItem('novaflow-draft', input)
      sessionStorage.setItem('novaflow-mode', mode)
    }
    navigate('/login')
  }

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault()
    const text = input.trim()
    if (!text && !file) return
    if (isLoading || model.switching || model.unavailable) return

    if (!isAuthenticated) {
      loginForCreation()
      return
    }
    setBeforeAppend(null)
    setShowKnowledgePanel(false)
    setInput('')
    setFile(null)

    await sendMessage(text, {
      file: file || undefined,
      modelId: model.modelId,
      knowledgeIds: selectedKnowledge.length ? selectedKnowledge.map(k => String(k.id)) : undefined,
      documentIds: selectedDocuments.length ? selectedDocuments.map(d => d.id) : undefined,
    })
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter 发送，Shift+Enter 换行
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      handleSubmit()
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0]
    if (selected) {
      setBeforeAppend(null)
      setFile(selected)
    }
    // 清空 input 允许重复选同一文件
    if (fileRef.current) fileRef.current.value = ''
  }

  const fresh = messages.length === 0
  const isKnowledgeMode = mode === 'knowledge'
  const prompts = {
    chat: [welcome(conversations.length > 0), '写下一个念头，或一个好奇的问题…'],
    image: ['你脑海里是什么画面？', '描述画面，也可以添加一张参考图…'],
    knowledge: ['想从资料里找什么？', '选择资料后，写下你的问题…'],
  }

  function changeMode(next: typeof mode) {
    if (mode !== next) {
      setBeforeAppend(null)
      setFile(null)
    }
    setMode(next)
    setShowKnowledgePanel(next === 'knowledge' && !showKnowledgePanel)
    editor.current?.focus()
  }

  function closePanel() {
    setShowKnowledgePanel(false)
    editor.current?.focus()
  }

  function appendAnswer(text: string, image: boolean) {
    if (image) changeMode('image')
    setBeforeAppend({ text: input, mode, file })
    const block = image ? text : '> ' + text.replace(/\n/g, '\n> ') + '\n\n'
    setInput(input ? input + '\n\n' + block : block)
    closePanel()
  }

  function undoAppend() {
    if (!beforeAppend) return
    setInput(beforeAppend.text)
    setMode(beforeAppend.mode)
    setFile(beforeAppend.file)
    setBeforeAppend(null)
    closePanel()
  }

  return (
    <main className={fresh ? 'start' : 'thread'}>
      {fresh ? <h1 key={mode}>{prompts[mode][0]}</h1> : (
        <>
          <div className="flex items-center justify-between mb-2 gap-4">
            <Link to="/history" className="subtle truncate">← {current?.title || '历史对话'}</Link>
            <button className="subtle shrink-0" disabled={isLoading} onClick={() => {
              startNewConversation()
              setBeforeAppend(null)
              setFile(null)
              setSelectedKnowledge([])
              setSelectedDocuments([])
              setShowKnowledgePanel(false)
            }}>＋ 新建对话</button>
          </div>
          <MessageThread onAppend={appendAnswer} />
        </>
      )}
      <div className="composer" onKeyDown={event => {
        if (event.key === 'Escape' && !event.nativeEvent.isComposing && showKnowledgePanel
          && !(event.target as Element).closest('dialog')) closePanel()
      }}>
        {/* 知识库选择面板 */}
        {isKnowledgeMode && showKnowledgePanel && (
          <div ref={panel} tabIndex={-1} role="region" aria-label="选择知识库和文档"
            className="rounded-xl border border-stone-200 bg-white max-h-[24dvh] overflow-y-auto mb-2">
            <div className="px-6 py-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-medium text-slate-700">选择知识库和文档</h4>
                <button
                  onClick={closePanel}
                  className="text-xs text-slate-400 hover:text-slate-600"
                >
                  完成
                </button>
              </div>

              {!isAuthenticated ? (
                <button onClick={loginForCreation}>登录后选择资料 →</button>
              ) : knowledgeStatus === 'loading' ? (
                <p role="status">正在读取资料…</p>
              ) : knowledgeStatus === 'error' ? (
                <button onClick={loadKnowledgeList}>未能读取知识库，点击重试</button>
              ) : knowledgeList.length === 0 ? (
                <p className="text-sm text-slate-400">还没有资料。<Link className="underline" to="/knowledge">去知识库添加文档</Link></p>
              ) : (
                <div className="space-y-3">
                  {knowledgeList.map((kb) => {
                    const isSelected = selectedKnowledge.some(k => k.id === kb.id)
                    const docs = documentsMap[kb.id]

                    return (
                      <div key={kb.id} className="rounded-lg border border-slate-200 p-3">
                        {/* 知识库选项 */}
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleKnowledge(kb)}
                            className="h-4 w-4 rounded border-slate-300 text-purple-500 focus:ring-purple-500"
                          />
                          <span className="text-sm font-medium text-slate-700">{kb.name}</span>
                          {Number.isFinite(kb.document_count) && <span className="subtle">{kb.document_count} 个文档</span>}
                        </label>

                        {/* 文档列表 */}
                        {isSelected && (
                          <div className="mt-2 ml-6 space-y-1.5">
                            {docStatus[kb.id] === 'loading' ? (
                              <p role="status" className="subtle">正在读取文档…</p>
                            ) : docStatus[kb.id] === 'error' ? (
                              <button onClick={() => loadDocuments(kb.id)}>未能读取文档，点击重试</button>
                            ) : docs && docs.length > 0 ? (
                              docs.map((doc) => (
                                <label key={doc.id} className="flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={selectedDocuments.some(d => d.id === doc.id)}
                                    onChange={() => toggleDocument(doc)}
                                    className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-500 focus:ring-indigo-500"
                                  />
                                  <span className="text-xs text-slate-600">{doc.name}</span>
                                </label>
                              ))
                            ) : (
                              <p className="text-xs text-slate-400">暂无文档</p>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 已选知识库/文档标签 */}
        {isKnowledgeMode && (selectedKnowledge.length > 0 || selectedDocuments.length > 0) && !showKnowledgePanel && (
          <div className="max-h-24 overflow-auto py-2">
            <div className="flex flex-wrap gap-1.5">
              {selectedKnowledge.map((kb) => (
                <span
                  key={kb.id}
                  className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-0.5 text-xs text-purple-700"
                >
                  {kb.name}
                  <button aria-label={`移除知识库 ${kb.name}`}
                    onClick={() => toggleKnowledge(kb)}
                    className="ml-0.5 text-purple-400 hover:text-purple-600"
                  >
                    ×
                  </button>
                </span>
              ))}
              {selectedDocuments.map((doc) => (
                <span
                  key={doc.id}
                  className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs text-indigo-700"
                >
                  {doc.name}
                  <button aria-label={`移除文档 ${doc.name}`}
                    onClick={() => toggleDocument(doc)}
                    className="ml-0.5 text-indigo-400 hover:text-indigo-600"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}


        {file && (
          <button className="subtle max-w-full truncate" aria-label={`移除附件 ${file.name}`}
            onClick={() => { setFile(null); setBeforeAppend(null) }}>
            {file.name} ×
          </button>
        )}
        {model.error && <p role="alert" className="subtle">
          模型列表暂不可用，将按服务端配置发送。<button className="underline" onClick={model.refresh}>重试</button>
        </p>}
        {model.failure && <p className="model-error" role="alert">{model.failure}</p>}
        {model.unavailable && <p className="model-error" role="alert">
          当前模型不可用，请切换模型或前往<Link className="underline" to="/models">模型中心</Link>配置。
        </p>}
        {beforeAppend && <div className="append-note subtle" role="status">
          <span>已添加到草稿{beforeAppend.file && !file && '，原附件已移除'}</span>
          <button type="button" onClick={undoAppend}>撤回</button>
        </div>}
        <form onSubmit={handleSubmit}>
          <DraftEditor editor={editor} value={input} placeholder={prompts[mode][1]}
            onChange={text => { setBeforeAppend(null); setInput(text) }} onKeyDown={handleKeyDown} />
          <div className="tools">
            <input hidden ref={fileRef} type="file" onChange={handleFileChange}
              accept={mode === 'image' ? 'image/*' : '.txt,.pdf,.md,.doc,.docx'} />
            <button type="button" title={isKnowledgeMode ? '选择知识库' : '添加附件'}
              aria-expanded={isKnowledgeMode ? showKnowledgePanel : undefined}
              onClick={() => {
                if (isKnowledgeMode) setShowKnowledgePanel(!showKnowledgePanel)
                else if (isAuthenticated) fileRef.current?.click()
                else loginForCreation()
              }}>
              <Icon name="plus" />
            </button>
            {(['chat', 'image', 'knowledge'] as const).map(key => (
              <button type="button" key={key} aria-pressed={key === mode}
                aria-expanded={key === 'knowledge' ? showKnowledgePanel : undefined} onClick={() => changeMode(key)}>
                <Icon name={key} />{{ chat: '对话', image: '生图', knowledge: '查资料' }[key]}
              </button>
            ))}
            {model.catalog && (
              <ModelSelect className="session-model" catalog={model.catalog} purpose={kind} label="当前对话模型"
                resetLabel={model.resetLabel} value={model.value} onSelect={model.choose}
                disabled={isLoading || model.switching} />
            )}
            <button className="send" type="submit" title="Enter 发送，Shift + Enter 换行"
              disabled={isLoading || model.switching || model.unavailable || (!input.trim() && !file)} aria-label="发送">
              <Icon name="up" />
            </button>
          </div>
        </form>
      </div>
    </main>
  )
}
