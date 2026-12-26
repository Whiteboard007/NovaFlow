import httpx
import json
from typing import Optional, List
from sqlalchemy.orm import Session
from core.config import settings
from models.knowledge_base import KnowledgeBase
import logging

logger = logging.getLogger(__name__)

BASE_URL = "https://open.bigmodel.cn/api/llm-application/open"


class KnowledgeBaseClient:
    """智谱知识库API客户端"""

    def __init__(self):
        self.api_key = settings.ZHIPU_API_KEY
        self.headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json"
        }

    # ==================== 知识库管理 ====================

    async def get_knowledge_list(self, page: int = 1, size: int = 10) -> dict:
        """获取知识库列表"""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{BASE_URL}/knowledge",
                headers=self.headers,
                params={"page": page, "size": size}
            )
            response.raise_for_status()
            return response.json()

    async def create_knowledge(
            self,
            name: str,
            embedding_id: int = 3,
            embedding_model: str = "Embedding-2",
            contextual: int = 0,
            description: Optional[str] = None
    ) -> dict:
        """创建知识库"""
        data = {
            "name": name,
            "embedding_id": embedding_id,
            "embedding_model": embedding_model,
            "contextual": contextual
        }
        if description:
            data["description"] = description

        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{BASE_URL}/knowledge",
                headers=self.headers,
                json=data
            )
            response.raise_for_status()
            return response.json()

    async def get_knowledge_detail(self, knowledge_id: str) -> dict:
        """获取知识库详情"""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{BASE_URL}/knowledge/{knowledge_id}",
                headers=self.headers
            )
            response.raise_for_status()
            return response.json()

    async def update_knowledge(
            self,
            knowledge_id: str,
            name: Optional[str] = None,
            description: Optional[str] = None,
            embedding_id: Optional[int] = None,
            contextual: Optional[int] = None
    ) -> dict:
        """编辑知识库"""
        data = {}
        if name is not None:
            data["name"] = name
        if description is not None:
            data["description"] = description
        if embedding_id is not None:
            data["embedding_id"] = embedding_id
        if contextual is not None:
            data["contextual"] = contextual

        async with httpx.AsyncClient() as client:
            response = await client.put(
                f"{BASE_URL}/knowledge/{knowledge_id}",
                headers=self.headers,
                json=data
            )
            response.raise_for_status()
            return response.json()

    async def delete_knowledge(self, knowledge_id: str) -> dict:
        """删除知识库"""
        async with httpx.AsyncClient() as client:
            response = await client.delete(
                f"{BASE_URL}/knowledge/{knowledge_id}",
                headers=self.headers
            )
            response.raise_for_status()
            return response.json()

    async def get_knowledge_usage(self, knowledge_id: str) -> dict:
        """查询知识库使用量"""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{BASE_URL}/knowledge/{knowledge_id}/usage",
                headers=self.headers
            )
            response.raise_for_status()
            return response.json()

    # ==================== 文档管理 ====================

    async def get_document_list(self, knowledge_id: str, page: int = 1, size: int = 10) -> dict:
        """获取知识库文档列表"""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{BASE_URL}/document",
                headers=self.headers,
                params={"knowledge_id": knowledge_id, "page": page, "size": size}
            )
            response.raise_for_status()
            return response.json()

    async def upload_file_document(
            self,
            knowledge_id: str,
            file_content: bytes,
            filename: str,
            knowledge_type: int = 0,
            sentence_size: int = 500,
            custom_separator: Optional[str] = None,
            parse_image: bool = False
    ) -> dict:
        """上传文件文档"""
        import mimetypes
        content_type = mimetypes.guess_type(filename)[0] or "application/octet-stream"

        data = {
            "knowledge_type": str(knowledge_type),
            "sentence_size": str(sentence_size),
            "parse_image": str(parse_image).lower(),
        }
        if custom_separator:
            data["custom_separator"] = custom_separator

        async with httpx.AsyncClient() as client:
            files = {"files": (filename, file_content, content_type)}
            response = await client.post(
                f"{BASE_URL}/document/upload_document/{knowledge_id}",
                headers={"Authorization": f"Bearer {self.api_key}"},
                files=files,
                data=data
            )
            logger.info(f"智谱上传响应: status={response.status_code}, body={response.text}")
            response.raise_for_status()
            return response.json()

    async def upload_url_document(self, knowledge_id: str, url: str) -> dict:
        """上传URL文档"""
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{BASE_URL}/document/upload_url/{knowledge_id}",
                headers=self.headers,
                json={"url": url}
            )
            response.raise_for_status()
            return response.json()

    async def get_document_detail(self, document_id: str) -> dict:
        """获取文档详情"""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{BASE_URL}/document/{document_id}",
                headers=self.headers
            )
            response.raise_for_status()
            return response.json()

    async def delete_document(self, document_id: str) -> dict:
        """删除文档"""
        async with httpx.AsyncClient() as client:
            response = await client.delete(
                f"{BASE_URL}/document/{document_id}",
                headers=self.headers
            )
            response.raise_for_status()
            return response.json()

    async def re_embed_document(
            self,
            document_id: str,
            callback_url: Optional[str] = None,
            callback_header: Optional[dict] = None
    ) -> dict:
        """文档重新向量化"""
        data = {}
        if callback_url:
            data["callback_url"] = callback_url
        if callback_header:
            data["callback_header"] = callback_header

        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{BASE_URL}/document/embedding/{document_id}",
                headers=self.headers,
                json=data
            )
            response.raise_for_status()
            return response.json()

    # ==================== 知识检索 ====================

    async def retrieve(
            self,
            query: str,
            knowledge_ids: List[str],
            document_ids: Optional[List[str]] = None,
            top_k: int = 8,
            top_n: int = 10,
            recall_method: str = "mixed",
            recall_ratio: int = 80,
            request_id: Optional[str] = None,
            rerank_status: int = 0,
            rerank_model: Optional[str] = None,
            fractional_threshold: Optional[float] = None
    ) -> dict:
        """知识库检索"""
        data = {
            "query": query,
            "knowledge_ids": knowledge_ids,
            "top_k": top_k,
            "top_n": top_n,
            "recall_method": recall_method,
            "recall_ratio": recall_ratio,
            "rerank_status": rerank_status
        }
        if request_id:
            data["request_id"] = request_id
        if document_ids:
            data["document_ids"] = document_ids
        if rerank_model:
            data["rerank_model"] = rerank_model
        if fractional_threshold is not None:
            data["fractional_threshold"] = fractional_threshold
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{BASE_URL}/knowledge/retrieve",
                headers=self.headers,
                json=data
            )
            response.raise_for_status()
            return response.json()


class KnowledgeService:
    """知识库业务服务层"""

    def __init__(self):
        self.client = KnowledgeBaseClient()

    # ==================== 数据库操作 ====================

    def create_knowledge_record(
            self,
            db: Session,
            user_id: int,
            name: str,
            external_id: str,
            description: Optional[str] = None,
            embedding_model: Optional[str] = None,
            provider: str = "zhipu"
    ) -> KnowledgeBase:
        """创建知识库记录"""
        kb = KnowledgeBase(
            user_id=user_id,
            name=name,
            external_id=external_id,
            description=description,
            embedding_model=embedding_model,
            provider=provider
        )
        db.add(kb)
        db.commit()
        db.refresh(kb)
        return kb

    def get_user_knowledge_list(self, db: Session, user_id: int) -> List[KnowledgeBase]:
        """获取用户的知识库列表"""
        return db.query(KnowledgeBase).filter(
            KnowledgeBase.user_id == user_id,
            KnowledgeBase.status == "active"
        ).all()

    def get_knowledge_by_id(self, db: Session, kb_id: int, user_id: int) -> Optional[KnowledgeBase]:
        """根据ID获取知识库（验证用户权限）"""
        return db.query(KnowledgeBase).filter(
            KnowledgeBase.id == kb_id,
            KnowledgeBase.user_id == user_id,
            KnowledgeBase.status == "active"
        ).first()

    def get_knowledge_by_external_id(self, db: Session, external_id: str) -> Optional[KnowledgeBase]:
        """根据外部ID获取知识库"""
        return db.query(KnowledgeBase).filter(
            KnowledgeBase.external_id == external_id
        ).first()

    def update_knowledge_record(
            self,
            db: Session,
            kb: KnowledgeBase,
            name: Optional[str] = None,
            description: Optional[str] = None,
            document_count: Optional[int] = None
    ) -> KnowledgeBase:
        """更新知识库记录"""
        if name is not None:
            kb.name = name
        if description is not None:
            kb.description = description
        if document_count is not None:
            kb.document_count = document_count
        db.commit()
        db.refresh(kb)
        return kb

    def delete_knowledge_record(self, db: Session, kb: KnowledgeBase):
        """删除知识库记录（软删除）"""
        kb.status = "deleted"
        db.commit()

    # ==================== 业务操作（调用API + 数据库） ====================

    async def create_knowledge(
            self,
            db: Session,
            user_id: int,
            name: str,
            description: Optional[str] = None,
            embedding_id: int = 3,
            embedding_model: str = "Embedding-2",
            contextual: int = 0
    ) -> dict:
        """创建知识库（调用API并保存记录）"""
        # 调用智谱API创建知识库
        api_result = await self.client.create_knowledge(
            name=name,
            embedding_id=embedding_id,
            embedding_model=embedding_model,
            contextual=contextual,
            description=description
        )

        # 提取第三方响应中的 data
        api_data = api_result.get("data", {})
        external_id = api_data.get("id", "")

        # 保存到本地数据库
        kb = self.create_knowledge_record(
            db=db,
            user_id=user_id,
            name=name,
            external_id=external_id,
            description=description,
            embedding_model=embedding_model
        )

        return {
            "id": kb.id,
            "external_id": external_id,
            "name": kb.name,
            "embedding_model": kb.embedding_model,
            "created_time": kb.created_at.isoformat() if kb.created_at else None
        }

    async def get_user_knowledge_bases(self, db: Session, user_id: int) -> List[dict]:
        """获取用户的知识库列表"""
        kb_list = self.get_user_knowledge_list(db, user_id)
        return [
            {
                "id": kb.id,
                "external_id": kb.external_id,
                "name": kb.name,
                "description": kb.description,
                "provider": kb.provider,
                "embedding_model": kb.embedding_model,
                "document_count": kb.document_count,
                "status": kb.status,
                "created_time": kb.created_at.isoformat() if kb.created_at else None,
                "updated_time": kb.updated_at.isoformat() if kb.updated_at else None
            }
            for kb in kb_list
        ]

    async def get_knowledge_detail(self, db: Session, kb_id: int, user_id: int) -> dict:
        """获取知识库详情"""
        kb = self.get_knowledge_by_id(db, kb_id, user_id)
        if not kb:
            raise ValueError("知识库不存在")

        # 从API获取详细信息并提取 data
        api_result = await self.client.get_knowledge_detail(kb.external_id)
        api_data = api_result.get("data", {})

        return {
            "id": kb.id,
            "external_id": kb.external_id,
            "name": kb.name,
            "description": kb.description,
            "provider": kb.provider,
            "embedding_model": kb.embedding_model,
            "document_count": kb.document_count,
            "status": kb.status,
            "created_time": kb.created_at.isoformat() if kb.created_at else None,
            "updated_time": kb.updated_at.isoformat() if kb.updated_at else None,
            "embedding_id": api_data.get("embedding_id"),
            "contextual": api_data.get("contextual"),
            "length": api_data.get("length"),
            "word_num": api_data.get("word_num")
        }

    async def delete_knowledge(self, db: Session, kb_id: int, user_id: int) -> dict:
        """删除知识库"""
        kb = self.get_knowledge_by_id(db, kb_id, user_id)
        if not kb:
            raise ValueError("知识库不存在")

        # 调用API删除
        await self.client.delete_knowledge(kb.external_id)

        # 本地软删除
        self.delete_knowledge_record(db, kb)

        return {"message": "删除成功", "id": kb.id}

    async def get_documents(self, db: Session, kb_id: int, user_id: int) -> dict:
        """获取知识库文档列表"""
        kb = self.get_knowledge_by_id(db, kb_id, user_id)
        if not kb:
            raise ValueError("知识库不存在")

        logger.info(f"[get_documents] 本地kb_id={kb_id}, external_id='{kb.external_id}', name='{kb.name}'")
        result = await self.client.get_document_list(kb.external_id)

        # 提取第三方响应中的 data
        api_data = result.get("data", {})
        actual_count = api_data.get("total", 0)

        # 同步本地 document_count 与智谱实际数据
        if kb.document_count != actual_count:
            logger.info(f"[get_documents] 同步文档数量: {kb.document_count} -> {actual_count}")
            self.update_knowledge_record(db, kb, document_count=actual_count)

        return {
            "total": api_data.get("total", 0),
            "list": api_data.get("list", [])
        }

    async def upload_file(
            self,
            db: Session,
            kb_id: int,
            user_id: int,
            file_content: bytes,
            filename: str,
            knowledge_type: int = 1,  # 1 使用段落切割 支持txt,doc,pdf,url,docx,ppt,pptx,md
            sentence_size: int = 500,
            custom_separator: Optional[str] = None,
            parse_image: bool = False
    ) -> dict:
        """上传文件到知识库"""
        kb = self.get_knowledge_by_id(db, kb_id, user_id)
        if not kb:
            raise ValueError("知识库不存在")

        result = await self.client.upload_file_document(
            knowledge_id=kb.external_id,
            file_content=file_content,
            filename=filename,
            knowledge_type=knowledge_type,
            sentence_size=sentence_size,
            custom_separator=custom_separator,
            parse_image=parse_image
        )

        # 检查第三方响应状态
        if result.get("code") != 200:
            logger.warning(f"上传文件到智谱失败: {result}")
            msg = result.get("msg") or result.get("message") or "文件格式不支持"
            raise ValueError(msg)

        # 提取 data 并更新文档数量
        api_data = result.get("data", {})
        count = len(api_data) if isinstance(api_data, list) else 1
        self.update_knowledge_record(db, kb, document_count=kb.document_count + count)

        return {
            "message": "上传成功",
            "documents": api_data if isinstance(api_data, list) else [api_data]
        }

    async def upload_url(
            self,
            db: Session,
            kb_id: int,
            user_id: int,
            url: str
    ) -> dict:
        """上传URL文档"""
        kb = self.get_knowledge_by_id(db, kb_id, user_id)
        if not kb:
            raise ValueError("知识库不存在")

        result = await self.client.upload_url_document(kb.external_id, url)

        # 检查第三方响应状态
        if result.get("code") != 200:
            logger.warning(f"上传URL到智谱失败: {result}")
            msg = result.get("msg") or result.get("message") or "上传失败"
            raise ValueError(msg)

        # 更新文档数量
        self.update_knowledge_record(db, kb, document_count=kb.document_count + 1)

        return {
            "message": "上传成功",
            "data": result.get("data", {})
        }

    async def update_knowledge(
            self,
            db: Session,
            kb_id: int,
            user_id: int,
            name: Optional[str] = None,
            description: Optional[str] = None,
            embedding_id: Optional[int] = None,
            contextual: Optional[int] = None
    ) -> dict:
        """编辑知识库（调用API并更新本地记录）"""
        kb = self.get_knowledge_by_id(db, kb_id, user_id)
        if not kb:
            raise ValueError("知识库不存在")

        # 调用智谱API更新
        await self.client.update_knowledge(
            knowledge_id=kb.external_id,
            name=name,
            description=description,
            embedding_id=embedding_id,
            contextual=contextual
        )

        # 更新本地记录
        self.update_knowledge_record(db, kb, name=name, description=description)

        return {
            "id": kb.id,
            "external_id": kb.external_id,
            "name": kb.name,
            "description": kb.description,
            "message": "更新成功"
        }

    async def get_knowledge_usage(self, db: Session, kb_id: int, user_id: int) -> dict:
        """查询知识库使用量"""
        kb = self.get_knowledge_by_id(db, kb_id, user_id)
        if not kb:
            raise ValueError("知识库不存在")

        result = await self.client.get_knowledge_usage(kb.external_id)
        # 提取第三方响应中的 data
        return result.get("data", {})

    async def get_document_detail(self, db: Session, document_id: str, user_id: int) -> dict:
        """获取文档详情"""
        result = await self.client.get_document_detail(document_id)
        # 提取第三方响应中的 data
        return result.get("data", {})

    async def delete_document(self, db: Session, document_id: str, user_id: int) -> dict:
        """删除文档"""
        await self.client.delete_document(document_id)
        return {"message": "删除成功", "document_id": document_id}

    async def re_embed_document(
            self,
            db: Session,
            document_id: str,
            user_id: int,
            callback_url: Optional[str] = None,
            callback_header: Optional[dict] = None
    ) -> dict:
        """文档重新向量化"""
        result = await self.client.re_embed_document(
            document_id=document_id,
            callback_url=callback_url,
            callback_header=callback_header
        )
        # 提取第三方响应中的 data
        return result.get("data", {})

    async def retrieve(
            self,
            db: Session,
            user_id: int,
            query: str,
            knowledge_ids: List[str],
            document_ids: Optional[List[str]] = None,
            top_k: int = 8,
            top_n: int = 10,
            recall_method: str = "mixed",
            recall_ratio: int = 80,
            request_id: Optional[str] = None,
            rerank_status: int = 0,
            rerank_model: Optional[str] = None,
            fractional_threshold: Optional[float] = None
    ) -> dict:
        """知识库检索（验证用户权限）"""
        # 验证所有知识库都属于当前用户
        external_ids = []
        for kb_id in knowledge_ids:
            # 将字符串ID转换为整数
            try:
                kb_id_int = int(kb_id)
            except (ValueError, TypeError):
                raise ValueError(f"无效的知识库ID: {kb_id}")

            kb = self.get_knowledge_by_id(db, kb_id_int, user_id)
            if not kb:
                raise ValueError(f"知识库 {kb_id} 不存在或无权限访问")
            external_ids.append(kb.external_id)

        result = await self.client.retrieve(
            query=query,
            knowledge_ids=external_ids,
            document_ids=document_ids,
            top_k=top_k,
            top_n=top_n,
            recall_method=recall_method,
            recall_ratio=recall_ratio,
            request_id=request_id,
            rerank_status=rerank_status,
            rerank_model=rerank_model,
            fractional_threshold=fractional_threshold
        )

        # 提取第三方响应中的 data
        return result.get("data", {})

    async def _build_knowledge_prompt(
            self,
            db: Session,
            user_id: int,
            message: str,
            knowledge_ids: Optional[List[str]] = None,
            document_ids: Optional[List[str]] = None
    ) -> str:
        """构建带知识库和文档信息的完整提示词
        将本地知识库ID转换为智谱外部ID，拼接到用户输入末尾
        """
        # 转换知识库ID：本地ID -> 智谱外部ID
        external_knowledge_ids = []
        if knowledge_ids:
            for kb_id in knowledge_ids:
                try:
                    kb_id_int = int(kb_id)
                    kb = self.get_knowledge_by_id(db, kb_id_int, user_id)
                    if kb:
                        external_knowledge_ids.append(kb.external_id)
                except (ValueError, TypeError):
                    continue

        # 拼接知识库和文档信息到用户输入末尾
        parts = [message]
        if external_knowledge_ids or document_ids:
            parts.append(f"用户选择的知识库列表knowledge_ids=[{','.join(external_knowledge_ids)}]")
            if document_ids:
                parts.append(f"文档id列表document_ids=[{','.join(document_ids)}]")

        return ",".join(parts)

    async def chat(
            self,
            db: Session,
            user_id: int,
            message: str,
            knowledge_ids: Optional[List[str]] = None,
            document_ids: Optional[List[str]] = None,
            conversation_id: Optional[int] = None
    ) -> dict:
        """知识库AI对话"""
        from ai.agent.knowledge_agent import knowledge_agent
        from services.history_service import HistoryService
        from services.context_service import build_context

        history_service = HistoryService()

        # 如果没有conversation_id，新建会话
        if conversation_id is None:
            conversation = history_service.create_conversation(
                db=db,
                user_id=user_id,
                mode="knowledge",
                model="text"
            )
            conversation_id = conversation.id

        # 构建完整提示词（拼接知识库和文档ID）
        full_prompt = await self._build_knowledge_prompt(
            db, user_id, message, knowledge_ids, document_ids
        )

        messages = build_context(db, user_id, conversation_id, full_prompt)
        # 保存用户消息
        history_service.add_message(
            db=db,
            conversation_id=conversation_id,
            user_id=user_id,
            role="user",
            message_type="text",
            content=message
        )

        # 调用 Agent
        response = await knowledge_agent.arun(messages, stream=False)

        # 保存AI回复
        history_service.add_message(
            db=db,
            conversation_id=conversation_id,
            user_id=user_id,
            role="assistant",
            message_type="text",
            content=response.content
        )

        return {"result": response.content, "conversation_id": conversation_id}


# 创建单例
knowledge_service = KnowledgeService()
