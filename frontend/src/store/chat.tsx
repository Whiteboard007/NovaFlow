import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react'
import { aiApi, type StreamCallbacks } from '../services/ai'
import { historyApi, type Conversation, type ChatMessage } from '../services/history'

// ---------- 类型定义 ----------
export type ChatMode = 'chat' | 'image' | 'knowledge'

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  mode: ChatMode
  timestamp: number
  /** 用户附带的文件名（展示用） */
  attachment?: string
}

interface ChatState {
  messages: Message[]
  mode: ChatMode
  isLoading: boolean
  conversationId: number | null
  conversations: Conversation[]
  historyStatus: 'loading' | 'ready' | 'error'
}

interface SendOptions {
  file?: File
  knowledgeIds?: string[]
  documentIds?: string[]
  modelId?: string
}

interface ChatContextType extends ChatState {
  draft: string
  hasDraft: (conversationId: number | null) => boolean
  setDraft: (draft: string) => void
  setMode: (mode: ChatMode) => void
  sendMessage: (content: string, options: SendOptions) => Promise<void>
  clearMessages: () => void
  loadConversations: () => Promise<void>
  loadConversation: (conversationId: number) => Promise<void>
  startNewConversation: () => void
  updateConversationTitle: (conversationId: number, title: string) => Promise<void>
  deleteConversation: (conversationId: number) => Promise<void>
}

const ChatContext = createContext<ChatContextType | null>(null)

let msgId = 0
const nextId = () => `msg-${++msgId}-${Date.now()}`

// ---------- Provider ----------
export function ChatProvider({ children }: { children: ReactNode }) {
  // 只在当前账号的内存里分开保留草稿，退出登录时由 Session 一起清除。
  const [drafts, setDrafts] = useState<Record<string, { text: string, mode: ChatMode }>>({})
  const [messages, setMessages] = useState<Message[]>([])
  const [initialMode, setInitialMode] = useState<ChatMode>('chat')
  const [isLoading, setIsLoading] = useState(false)
  const [conversationId, setConversationId] = useState<number | null>(null)
  const [conversations, setConversations] = useState<Conversation[]>([])

  const [historyStatus, setHistoryStatus] = useState<ChatState['historyStatus']>('loading')
  const draftKey = conversationId ?? 'new'
  const draft = drafts[draftKey]?.text ?? ''
  const mode = drafts[draftKey]?.mode ?? initialMode
  const hasDraft = (id: number | null) => Boolean(drafts[id ?? 'new']?.text.trim())
  const setDraft = useCallback((text: string) => {
    setDrafts(previous => ({ ...previous, [draftKey]: { text, mode: previous[draftKey]?.mode ?? initialMode } }))
  }, [draftKey, initialMode])
  const setMode = useCallback((mode: ChatMode) => {
    setDrafts(previous => ({ ...previous, [draftKey]: { text: previous[draftKey]?.text ?? '', mode } }))
  }, [draftKey])

  const pushMessage = useCallback((msg: Message) => {
    setMessages((prev) => [...prev, msg])
  }, [])

  /** 加载用户的会话列表 */
  const loadConversations = useCallback(async () => {
    try {
      setHistoryStatus('loading')
      const { data } = await historyApi.getSessions()
      if (!Array.isArray(data)) throw new Error('会话列表格式异常')
      const time = (item: Conversation) => Date.parse(item.last_message_at || item.created_at) || 0
      setConversations([...data].sort((a, b) => time(b) - time(a)))
      setHistoryStatus('ready')
    } catch (err: any) {
      setHistoryStatus('error')
      console.error('加载会话列表失败:', err)
    }
  }, [])

  // 初始化时加载会话列表（仅在已登录时）
  useEffect(() => {
    const token = localStorage.getItem('token')
    if (token) {
      loadConversations()
    }
  }, [loadConversations])

  /** 加载指定会话的历史消息 */
  const loadConversation = useCallback(async (convId: number) => {
    const { data } = await historyApi.getHistory(convId)
    const loadedMessages: Message[] = data.filter(msg => msg.role !== 'system').map((msg: ChatMessage) => {
      let mode: ChatMode = 'chat'
      if (msg.message_type === 'image_prompt' || msg.message_type === 'image_result') {
        mode = 'image'
      } else if (msg.message_type === 'knowledge_prompt' || msg.message_type === 'knowledge_result') {
        mode = 'knowledge'
      }
      return {
        id: `loaded-${msg.id}`,
        role: msg.role as 'user' | 'assistant',
        content: msg.content || '',
        mode,
        timestamp: new Date(msg.created_at).getTime(),
      }
    })
    setConversationId(convId)
    setMessages(loadedMessages.reverse())
    // 没有本地草稿时，沿用最后一条历史消息的模式。
    setInitialMode(loadedMessages.at(-1)?.mode ?? 'chat')
  }, [])

  /** 开始新会话 */
  const startNewConversation = useCallback(() => {
    setInitialMode('chat')
    setConversationId(null)
    setMessages([])
  }, [])

  /** 新会话仅在用户显式选择时携带模型，已有会话交由后端按会话配置解析。 */
  const sendMessage = useCallback(async (content: string, options: SendOptions) => {
    const { file, knowledgeIds, documentIds, modelId } = options
    pushMessage({ id: nextId(), role: 'user', content, mode, timestamp: Date.now(), attachment: file?.name })
    const id = nextId()
    pushMessage({ id, role: 'assistant', content: '', mode, timestamp: Date.now() })
    setIsLoading(true)

    const callbacks: StreamCallbacks = {
      onSession: cid => {
        if (conversationId !== null || !Number.isSafeInteger(cid) || cid <= 0) return
        setConversationId(cid)
        // 流式回复期间用户可能已开始下一条草稿。
        setDrafts(previous => {
          if (!previous.new) return previous
          const { new: current, ...rest } = previous
          return { ...rest, [cid]: current }
        })
      },
      onChunk: text => setMessages(prev => prev.map(msg =>
        msg.id === id ? { ...msg, content: msg.content + text } : msg)),
      onComplete: () => { void loadConversations() },
      onError: error => {
        setMessages(prev => prev.map(msg =>
          msg.id === id ? { ...msg, content: '⚠️ ' + error } : msg))
        void loadConversations()
      },
    }
    try {
      if (mode === 'knowledge') {
        await aiApi.knowledgeChatStream(content, knowledgeIds, documentIds, conversationId, callbacks, modelId)
      } else if (mode === 'image') {
        await aiApi.imageStream(content, file, conversationId, callbacks, modelId)
      } else {
        await aiApi.chatStream(content, file, conversationId, callbacks, modelId)
      }
    } catch {
      callbacks.onError('网络连接失败，请稍后重试。')
    } finally {
      setIsLoading(false)
    }
  }, [conversationId, loadConversations, mode, pushMessage])

  const clearMessages = useCallback(() => {
    setInitialMode('chat')
    setMessages([])
    setConversationId(null)
  }, [])

  /** 更新会话标题 */
  const updateConversationTitle = useCallback(async (convId: number, title: string) => {
    try {
      await historyApi.updateTitle(convId, title)
      // 刷新会话列表
      await loadConversations()
    } catch (err: any) {
      console.error('更新标题失败:', err)
      throw err
    }
  }, [loadConversations])

  /** 删除会话 */
  const deleteConversation = useCallback(async (convId: number) => {
    try {
      await historyApi.deleteSession(convId)
      setDrafts(previous => {
        const next = { ...previous }
        delete next[convId]
        return next
      })
      // 如果删除的是当前会话，清空当前会话
      if (conversationId === convId) {
        setInitialMode('chat')
        setConversationId(null)
        setMessages([])
      }
      // 刷新会话列表
      await loadConversations()
    } catch (err: any) {
      console.error('删除会话失败:', err)
      throw err
    }
  }, [conversationId, loadConversations])

  return (
    <ChatContext.Provider
      value={{
        draft,
        hasDraft,
        setDraft,
        messages,
        mode,
        isLoading,
        conversationId,
        conversations,
        historyStatus,
        setMode,
        sendMessage,
        clearMessages,
        loadConversations,
        loadConversation,
        startNewConversation,
        updateConversationTitle,
        deleteConversation,
      }}
    >
      {children}
    </ChatContext.Provider>
  )
}

export function useChat() {
  const ctx = useContext(ChatContext)
  if (!ctx) throw new Error('useChat must be used within ChatProvider')
  return ctx
}
