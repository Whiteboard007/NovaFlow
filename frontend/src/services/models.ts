import api from './api'

export const kinds = { text: '文本', image: '图像', video: '视频' }
export type ModelKind = keyof typeof kinds
export type ModelUse = ModelKind | 'memory'
export const protocols = { openai: 'OpenAI 兼容', ark: '火山方舟', ollama: 'Ollama' }
export type Protocol = keyof typeof protocols

export interface ModelInput {
  name: string
  provider: string
  kind: ModelKind
  protocol: Protocol
  base_url: string
  model: string
  api_key?: string
  enabled: boolean
  temperature: number
  max_tokens: number
}

type DiscoveryInput = Pick<ModelInput, 'protocol' | 'base_url' | 'api_key' | 'kind'>

export interface ModelItem extends Omit<ModelInput, 'api_key'> {
  id: string
  builtin: boolean
  has_key: boolean
}

export type Choices = Record<ModelUse, string>
export interface ModelCatalog {
  models: ModelItem[]
  defaults: Choices
  selected: Choices
}

export interface DirectoryResult {
  connected: boolean
  available: boolean | null
  models: string[]
  message?: string
}

const pathFor = (id: string) => '/models/' + encodeURIComponent(id)

export const modelsApi = {
  list(conversationId?: number | null) {
    return api.get<ModelCatalog>('/models', {
      params: { conversation_id: conversationId ?? undefined },
    })
  },
  create(input: ModelInput) {
    return api.post<ModelItem>('/models', input)
  },
  update(id: string, input: ModelInput) {
    return api.put<ModelItem>(pathFor(id), input)
  },
  remove(id: string) {
    return api.delete(pathFor(id))
  },
  setDefault(kind: ModelUse, model_id: string | null) {
    return api.put<Choices>('/models/default', { kind, model_id })
  },
  switchSession(conversationId: number, kind: ModelKind, model_id: string | null) {
    return api.put<Choices>('/models/session/' + conversationId, { kind, model_id })
  },
  discover(input: DiscoveryInput) {
    return api.post<DirectoryResult>('/models/discover', input)
  },
  test(id: string) {
    return api.post<DirectoryResult>(pathFor(id) + '/test')
  },
}

// 不回显请求体、校验失败的原始输入或第三方错误中的凭据。
export function modelError(error: unknown, fallback: string) {
  const response = (error as { response?: { status: number; data?: { detail?: unknown } } })?.response
  if (!response) return '暂时无法连接星流服务，请检查网络后重试。'
  const detail = response.data?.detail
  if (typeof detail === 'string' && detail.length <= 180 && !/sk-|bearer |api_key=/i.test(detail)) {
    return detail
  }
  if (response.status === 422) return '请检查服务地址、模型 ID 和参数范围。'
  return fallback
}
