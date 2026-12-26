import api from './api'

// ============ 通用响应类型 ============

/** 后端统一响应格式 */
export interface ApiResponse<T> {
  code: number
  data: T
}

// ============ 知识库相关接口 ============

export interface Knowledge {
  id: number
  external_id: string
  name: string
  description: string | null
  provider: string
  embedding_model: string
  embedding_id?: number
  document_count: number
  contextual?: number
  status: string
  length?: number
  word_num?: number
  created_time: string
  updated_time: string
}

export interface KnowledgeCreateRequest {
  name: string
  description?: string
  embedding_id?: number
  embedding_model?: string
  contextual?: number
}

export interface KnowledgeUpdateRequest {
  name?: string
  description?: string
  embedding_id?: number
  contextual?: number
}

// ============ 文档相关接口 ============

export interface Document {
  id: string
  name: string
  url: string
  length: number
  word_num: number
  embedding_stat: number
}

export interface DocumentUploadResponse {
  message: string
  documents: { id: string }[]
}

export interface DocumentUrlUploadResponse {
  message: string
  data: { id: string }
}

export interface DocumentDetail {
  id: string
  name: string
  url: string
  length: number
  word_num: number
  embedding_stat: number
  status: string
  error_msg: string | null
}

// ============ 检索相关接口 ============

export interface KnowledgeRetrieveRequest {
  /** 请求唯一id，用于定位日志 */
  request_id?: string
  /** 查询内容，限制在1000字以内 */
  query: string
  /** 知识库ID列表 */
  knowledge_ids: string[]
  /** 文档ID列表 */
  document_ids?: string[]
  /** 最终召回数量，取值范围为[1~20]，默认为8 */
  top_k?: number
  /** 初始召回数量，取值范围为[1~100]，默认为10 */
  top_n?: number
  /** 检索类型: embedding(向量化检索) | keyword(关键词检索) | mixed(混合检索) */
  recall_method?: 'embedding' | 'keyword' | 'mixed'
  /** 混合检索中向量检索的权重，取值范围(0~100)，默认为80 */
  recall_ratio?: number
  /** 是否开启重排，0: 不开启，1: 开启，默认不开启 */
  rerank_status?: 0 | 1
  /** 重排模型，支持rerank、rerank-pro */
  rerank_model?: 'rerank' | 'rerank-pro'
  /** 相似度阈值，低于该阈值的切片会被过滤，取值范围为(0~1) */
  fractional_threshold?: number
}

export interface RetrieveResult {
  content: string
  score: number
  document_id: string
  document_name: string
  knowledge_id: string
}

export interface KnowledgeUsage {
  document_count: number
  token_count: number
  usage_info: Record<string, unknown>
}

// ============ API 方法 ============

export const knowledgeApi = {
  /** 获取当前用户的知识库列表 */
  getList() {
    return api.get<ApiResponse<Knowledge[]>>('/knowledge/list')
  },

  /** 创建知识库 */
  create(data: KnowledgeCreateRequest) {
    return api.post<ApiResponse<Knowledge>>('/knowledge/create', data)
  },

  /** 获取知识库详情 */
  getDetail(knowledgeId: number) {
    return api.get<ApiResponse<Knowledge>>(`/knowledge/${knowledgeId}`)
  },

  /** 编辑知识库 */
  update(knowledgeId: number, data: KnowledgeUpdateRequest) {
    return api.put<ApiResponse<Knowledge>>(`/knowledge/${knowledgeId}`, data)
  },

  /** 删除知识库 */
  delete(knowledgeId: number) {
    return api.delete<ApiResponse<{ message: string; id: number }>>(`/knowledge/${knowledgeId}`)
  },

  /** 查询知识库使用量 */
  getUsage(knowledgeId: number) {
    return api.get<ApiResponse<KnowledgeUsage>>(`/knowledge/${knowledgeId}/usage`)
  },

  /** 获取知识库文档列表 */
  getDocuments(knowledgeId: number) {
    return api.get<ApiResponse<{ total: number; list: Document[] }>>(`/knowledge/${knowledgeId}/documents`)
  },

  /** 上传文件文档 */
  uploadFile(knowledgeId: number, file: File, options?: {
    knowledge_type?: number
    sentence_size?: number
    custom_separator?: string
    parse_image?: boolean
  }) {
    const formData = new FormData()
    formData.append('files', file)
    if (options?.knowledge_type !== undefined) {
      formData.append('knowledge_type', String(options.knowledge_type))
    }
    if (options?.sentence_size !== undefined) {
      formData.append('sentence_size', String(options.sentence_size))
    }
    if (options?.custom_separator) {
      formData.append('custom_separator', options.custom_separator)
    }
    if (options?.parse_image !== undefined) {
      formData.append('parse_image', String(options.parse_image))
    }
    return api.post<ApiResponse<DocumentUploadResponse>>(`/knowledge/${knowledgeId}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  /** 上传URL文档 */
  uploadUrl(knowledgeId: number, url: string) {
    return api.post<ApiResponse<DocumentUrlUploadResponse>>(`/knowledge/${knowledgeId}/upload-url`, { url })
  },

  /** 获取文档详情 */
  getDocumentDetail(documentId: string) {
    return api.get<ApiResponse<DocumentDetail>>(`/knowledge/document/${documentId}`)
  },

  /** 删除文档 */
  deleteDocument(documentId: string) {
    return api.delete<ApiResponse<{ message: string; document_id: string }>>(`/knowledge/document/${documentId}`)
  },

  /** 文档重新向量化 */
  reEmbedDocument(documentId: string, callbackUrl?: string) {
    return api.post<ApiResponse<unknown>>(`/knowledge/document/${documentId}/re-embed`, {
      callback_url: callbackUrl,
    })
  },

  /** 知识库检索 */
  retrieve(data: KnowledgeRetrieveRequest) {
    return api.post<ApiResponse<{ list: RetrieveResult[] }>>('/knowledge/retrieve', data)
  },
}
