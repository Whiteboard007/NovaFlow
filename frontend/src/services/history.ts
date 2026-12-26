import api from './api'

export interface Conversation {
  id: number
  user_id: number
  title: string | null
  mode: string
  model: string
  memory_enable: boolean
  last_message_at: string
  created_at: string
  updated_at: string
}

export interface ChatMessage {
  id: number
  conversation_id: number
  role: 'user' | 'assistant' | 'system'
  message_type: string
  content: string | null
  extra: Record<string, any> | null
  status: number
  created_at: string
}

export const historyApi = {
  /** 获取当前用户的会话列表（需要JWT） */
  getSessions() {
    return api.get<Conversation[]>('/history/sessions')
  },

  /** 获取指定会话的历史消息 */
  getHistory(conversationId: number) {
    return api.get<ChatMessage[]>(`/history/session/${conversationId}`)
  },

  /** 更新会话标题（需要JWT） */
  updateTitle(conversationId: number, title: string) {
    return api.put(`/history/session/${conversationId}/title`, { title })
  },

  /** 删除会话（需要JWT） */
  deleteSession(conversationId: number) {
    return api.delete(`/history/session/${conversationId}`)
  },
}
