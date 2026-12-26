import api from './api'

interface ChatResponse {
  result: string
  conversation_id: number
}

interface ImageResponse {
  image_url: string
  conversation_id: number
}

interface KnowledgeChatResponse {
  result: string
  conversation_id: number
  sources?: {
    content: string
    score: number
    doc_name: string
  }[]
}

/** 流式响应回调 */
export interface StreamCallbacks {
  onChunk: (text: string) => void
  onComplete: () => void
  onSession: (id: number) => void
  onError: (error: string) => void
}

/** 获取认证头 */
function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('token')
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  return headers
}

/** 解析SSE流 */
async function processSSEStream(
  response: Response,
  callbacks: StreamCallbacks,
): Promise<void> {
  const reader = response.body?.getReader()
  if (!reader) {
    callbacks.onError('无法读取响应流')
    return
  }

  const decoder = new TextDecoder()
  let buffer = ''
  let hasContent = false
  let completed = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      buffer += decoder.decode(value, { stream: !done })
      const lines = buffer.split('\n')
      buffer = done ? '' : lines.pop() || ''
      for (const line of lines) {
        if (!line.startsWith('data:')) continue
        const data = line.slice(5).trim()
        // 后端在结束标记中返回真正创建的会话 ID，不能把它拼进回答。
        const end = data.match(/^\[DONE\](?:conversation_id=(\d+))?$/)
        if (end) {
          if (end[1]) callbacks.onSession(Number(end[1]))
          if (!hasContent && completed) callbacks.onChunk(completed)
          callbacks.onComplete()
          return
        }
        let parsed
        try {
          parsed = JSON.parse(data)
        } catch {
          if (data) {
            hasContent = true
            callbacks.onChunk(data)
          }
          continue
        }
        if (Number.isSafeInteger(parsed?.conversation_id)) callbacks.onSession(parsed.conversation_id)
        if (parsed?.event === 'RunError' || parsed?.event === 'RunCancelled') {
          callbacks.onError(parsed.content || '模型响应中断，请重试')
          return
        }
        if (parsed?.event === 'RunContent' && parsed.content) {
          hasContent = true
          callbacks.onChunk(String(parsed.content))
        } else if (parsed?.event === 'RunCompleted' && parsed.content) {
          completed = String(parsed.content)
        }
      }
      if (done) {
        callbacks.onError('响应提前结束，请检查连接。')
        return
      }
    }
  } catch {
    callbacks.onError('读取回答失败，请重试。')
  } finally {
    reader.releaseLock()
  }
}

export const aiApi = {
  /** AI 对话 — 支持可选文件附件 */
  chat(message: string, file?: File, conversation_id?: number | null) {
    const form = new FormData()
    form.append('message', message)
    if (file) form.append('file', file)
    if (conversation_id) form.append('conversation_id', String(conversation_id))
    return api.post<ChatResponse>('/ai/chat', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  /** AI 对话流式输出 */
  async chatStream(
    message: string,
    file: File | undefined,
    conversation_id: number | null,
    callbacks: StreamCallbacks,
    modelId?: string,
  ): Promise<void> {
    const form = new FormData()
    form.append('message', message)
    if (file) form.append('file', file)
    if (conversation_id) form.append('conversation_id', String(conversation_id))
    if (modelId) form.append('model_id', modelId)

    const response = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token') || ''}`,
      },
      body: form,
    })

    if (!response.ok) {
      const error = await response.json().catch(() => null)
      callbacks.onError(typeof error?.detail === 'string' ? error.detail : '请求失败，请检查模型和输入内容')
      return
    }

    await processSSEStream(response, callbacks)
  },

  /** AI 生图 — 支持可选参考图 */
  image(message: string, image?: File, conversation_id?: number | null) {
    const form = new FormData()
    form.append('message', message)
    if (image) form.append('image', image)
    if (conversation_id) form.append('conversation_id', String(conversation_id))
    return api.post<ImageResponse>('/ai/image', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  /** AI 生图流式输出 */
  async imageStream(
    message: string,
    image: File | undefined,
    conversation_id: number | null,
    callbacks: StreamCallbacks,
    modelId?: string,
  ): Promise<void> {
    const form = new FormData()
    form.append('message', message)
    if (image) form.append('image', image)
    if (conversation_id) form.append('conversation_id', String(conversation_id))
    if (modelId) form.append('model_id', modelId)

    const response = await fetch('/api/ai/image', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token') || ''}`,
      },
      body: form,
    })

    if (!response.ok) {
      const error = await response.json().catch(() => null)
      callbacks.onError(typeof error?.detail === 'string' ? error.detail : '请求失败，请检查模型和输入内容')
      return
    }

    await processSSEStream(response, callbacks)
  },

  /** AI 知识库对话 — 支持可选知识库和文档 */
  knowledgeChat(message: string, knowledgeIds?: string[], documentIds?: string[], conversation_id?: number | null) {
    return api.post<KnowledgeChatResponse>('/knowledge/chat', {
      message,
      knowledge_ids: knowledgeIds,
      document_ids: documentIds,
      conversation_id,
    })
  },

  /** AI 知识库对话流式输出 */
  async knowledgeChatStream(
    message: string,
    knowledgeIds: string[] | undefined,
    documentIds: string[] | undefined,
    conversation_id: number | null,
    callbacks: StreamCallbacks,
    modelId?: string,
  ): Promise<void> {
    const body = JSON.stringify({
      message,
      model_id: modelId,
      knowledge_ids: knowledgeIds,
      document_ids: documentIds,
      conversation_id,
    })

    const response = await fetch('/api/knowledge/chat', {
      method: 'POST',
      headers: getAuthHeaders(),
      body,
    })

    if (!response.ok) {
      const error = await response.json().catch(() => null)
      callbacks.onError(typeof error?.detail === 'string' ? error.detail : '请求失败，请检查模型和输入内容')
      return
    }

    await processSSEStream(response, callbacks)
  },
}