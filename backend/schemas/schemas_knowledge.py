from typing import Optional, List
from pydantic import BaseModel


# ==================== 知识库相关 ====================

class KnowledgeCreateRequest(BaseModel):
    """创建知识库请求"""
    name: str
    description: Optional[str] = None
    embedding_id: int = 3
    embedding_model: str = "Embedding-2"
    contextual: int = 0


class KnowledgeUpdateRequest(BaseModel):
    """更新知识库请求"""
    name: Optional[str] = None
    description: Optional[str] = None
    embedding_id: Optional[int] = None
    contextual: Optional[int] = None


class KnowledgeRetrieveRequest(BaseModel):
    """知识库检索请求"""
    request_id: Optional[str] = None
    query: str
    knowledge_ids: List[str]
    document_ids: Optional[List[str]] = None
    top_k: int = 8
    top_n: int = 10
    recall_method: str = "mixed"
    recall_ratio: int = 80
    rerank_status: int = 0
    rerank_model: Optional[str] = None
    fractional_threshold: Optional[float] = None


class KnowledgeChatRequest(BaseModel):
    """知识库AI对话请求"""
    message: str
    knowledge_ids: Optional[List[str]] = None
    document_ids: Optional[List[str]] = None
    conversation_id: Optional[int] = None
    model_id: Optional[str] = None


# ==================== 文档相关 ====================

class DocumentUploadUrlRequest(BaseModel):
    """URL文档上传请求"""
    url: str


class DocumentReEmbedRequest(BaseModel):
    """文档重新向量化请求"""
    callback_url: Optional[str] = None
    callback_header: Optional[dict] = None


# ==================== 响应模型 ====================

class KnowledgeItem(BaseModel):
    """知识库项"""
    id: str
    name: str
    description: Optional[str] = None
    embedding_id: Optional[int] = None
    contextual: Optional[int] = None
    document_size: Optional[int] = None
    length: Optional[int] = None
    word_num: Optional[int] = None


class KnowledgeListResponse(BaseModel):
    """知识库列表响应"""
    list: List[KnowledgeItem]
    total: int


class DocumentItem(BaseModel):
    """文档项"""
    id: str
    name: str
    word_num: Optional[int] = None
    embedding_stat: Optional[int] = None


class DocumentListResponse(BaseModel):
    """文档列表响应"""
    list: List[DocumentItem]
    total: int


class DocumentDetailResponse(BaseModel):
    """文档详情响应"""
    id: str
    name: str
    url: Optional[str] = None
    length: Optional[int] = None
    word_num: Optional[int] = None
    embedding_stat: Optional[int] = None
    status: Optional[str] = None
    error_msg: Optional[str] = None


class KnowledgeUsageResponse(BaseModel):
    """知识库使用量响应"""
    document_count: Optional[int] = None
    token_count: Optional[int] = None
    usage_info: Optional[dict] = None
