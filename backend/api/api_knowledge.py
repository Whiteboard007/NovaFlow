from fastapi import BackgroundTasks, APIRouter, UploadFile, File, Form, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from typing import Optional, List
from schemas.schemas_knowledge import (
    KnowledgeCreateRequest,
    KnowledgeUpdateRequest,
    KnowledgeRetrieveRequest,
    KnowledgeChatRequest,
    DocumentUploadUrlRequest,
    DocumentReEmbedRequest
)
from services.knowledge_service import knowledge_service
from services.ai_services import AI_services
from core.postgresql import get_db
from core.deps import get_current_user
from services.model_center import select_model
import logging

logger = logging.getLogger(__name__)

router = APIRouter()


# ==================== 知识库管理 ====================

@router.get("/list")
async def get_knowledge_list(
        db: Session = Depends(get_db),
        current_user: dict = Depends(get_current_user)
):
    """获取当前用户的知识库列表"""
    try:
        user_id = current_user.get("user_id")
        result = await knowledge_service.get_user_knowledge_bases(db, user_id)
        return {"code": 200, "data": result}
    except Exception as e:
        logger.error(f"获取知识库列表失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/create")
async def create_knowledge(
        request: KnowledgeCreateRequest,
        db: Session = Depends(get_db),
        current_user: dict = Depends(get_current_user)
):
    """创建知识库"""
    try:
        user_id = current_user.get("user_id")
        result = await knowledge_service.create_knowledge(
            db=db,
            user_id=user_id,
            name=request.name,
            description=request.description,
            embedding_id=request.embedding_id,
            embedding_model=request.embedding_model,
            contextual=request.contextual
        )
        return {"code": 200, "data": result}
    except Exception as e:
        logger.error(f"创建知识库失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{knowledge_id}")
async def get_knowledge_detail(
        knowledge_id: int,
        db: Session = Depends(get_db),
        current_user: dict = Depends(get_current_user)
):
    """获取知识库详情"""
    try:
        user_id = current_user.get("user_id")
        result = await knowledge_service.get_knowledge_detail(db, knowledge_id, user_id)
        return {"code": 200, "data": result}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"获取知识库详情失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/{knowledge_id}")
async def update_knowledge(
        knowledge_id: int,
        request: KnowledgeUpdateRequest,
        db: Session = Depends(get_db),
        current_user: dict = Depends(get_current_user)
):
    """编辑知识库"""
    try:
        user_id = current_user.get("user_id")
        result = await knowledge_service.update_knowledge(
            db=db,
            kb_id=knowledge_id,
            user_id=user_id,
            name=request.name,
            description=request.description,
            embedding_id=request.embedding_id,
            contextual=request.contextual
        )
        return {"code": 200, "data": result}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"编辑知识库失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{knowledge_id}")
async def delete_knowledge(
        knowledge_id: int,
        db: Session = Depends(get_db),
        current_user: dict = Depends(get_current_user)
):
    """删除知识库"""
    try:
        user_id = current_user.get("user_id")
        result = await knowledge_service.delete_knowledge(db, knowledge_id, user_id)
        return {"code": 200, "data": result}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"删除知识库失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{knowledge_id}/usage")
async def get_knowledge_usage(
        knowledge_id: int,
        db: Session = Depends(get_db),
        current_user: dict = Depends(get_current_user)
):
    """查询知识库使用量"""
    try:
        user_id = current_user.get("user_id")
        result = await knowledge_service.get_knowledge_usage(db, knowledge_id, user_id)
        return {"code": 200, "data": result}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"查询使用量失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ==================== 文档管理 ====================

@router.get("/{knowledge_id}/documents")
async def get_document_list(
        knowledge_id: int,
        db: Session = Depends(get_db),
        current_user: dict = Depends(get_current_user)
):
    """获取知识库文档列表"""
    try:
        user_id = current_user.get("user_id")
        result = await knowledge_service.get_documents(db, knowledge_id, user_id)
        return {"code": 200, "data": result}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"获取文档列表失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/{knowledge_id}/upload")
async def upload_file(
        knowledge_id: int,
        files: UploadFile = File(...),
        knowledge_type: int = Form(1), # 默认： 1
        # 文档类型，不传则动态解析。
        # 1: 按标题段落切：支持txt,doc,pdf,url,docx,ppt,pptx,md
        # 2: 按问答对切片：支持txt,doc,pdf,url,docx,ppt,pptx,md
        # 3: 按行切片：支持xls,xlsx,csv
        # 5: 自定义切片：支持txt,doc,pdf,url,docx,ppt,pptx,md
        # 6: 按页切片：支持pdf,ppt,pptx
        # 7: 按单个切片：支持xls,xlsx,csv
        sentence_size: int = Form(500),
        custom_separator: Optional[str] = Form(None),
        parse_image: bool = Form(False),
        db: Session = Depends(get_db),
        current_user: dict = Depends(get_current_user)
):
    """上传文件文档"""
    try:
        user_id = current_user.get("user_id")
        file_content = await files.read()
        result = await knowledge_service.upload_file(
            db=db,
            kb_id=knowledge_id,
            user_id=user_id,
            file_content=file_content,
            filename=files.filename,
            knowledge_type=knowledge_type,
            sentence_size=sentence_size,
            custom_separator=custom_separator,
            parse_image=parse_image
        )
        return {"code": 200, "data": result}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"上传文件失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/{knowledge_id}/upload-url")
async def upload_url(
        knowledge_id: int,
        request: DocumentUploadUrlRequest,
        db: Session = Depends(get_db),
        current_user: dict = Depends(get_current_user)
):
    """上传URL文档"""
    try:
        user_id = current_user.get("user_id")
        result = await knowledge_service.upload_url(
            db=db,
            kb_id=knowledge_id,
            user_id=user_id,
            url=request.url
        )
        return {"code": 200, "data": result}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"上传URL文档失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/document/{document_id}")
async def get_document_detail(
        document_id: str,
        db: Session = Depends(get_db),
        current_user: dict = Depends(get_current_user)
):
    """获取文档详情"""
    try:
        user_id = current_user.get("user_id")
        result = await knowledge_service.get_document_detail(db, document_id, user_id)
        return {"code": 200, "data": result}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"获取文档详情失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/document/{document_id}")
async def delete_document(
        document_id: str,
        db: Session = Depends(get_db),
        current_user: dict = Depends(get_current_user)
):
    """删除文档"""
    try:
        user_id = current_user.get("user_id")
        result = await knowledge_service.delete_document(db, document_id, user_id)
        return {"code": 200, "data": result}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"删除文档失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/document/{document_id}/re-embed")
async def re_embed_document(
        document_id: str,
        request: DocumentReEmbedRequest,
        db: Session = Depends(get_db),
        current_user: dict = Depends(get_current_user)
):
    """文档重新向量化"""
    try:
        user_id = current_user.get("user_id")
        result = await knowledge_service.re_embed_document(
            db=db,
            document_id=document_id,
            user_id=user_id,
            callback_url=request.callback_url,
            callback_header=request.callback_header
        )
        return {"code": 200, "data": result}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"文档重新向量化失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ==================== 知识检索 ====================

@router.post("/retrieve")
async def retrieve(
        request: KnowledgeRetrieveRequest,
        db: Session = Depends(get_db),
        current_user: dict = Depends(get_current_user)
):
    """知识库检索"""
    try:
        user_id = current_user.get("user_id")
        result = await knowledge_service.retrieve(
            db=db,
            user_id=user_id,
            query=request.query,
            knowledge_ids=request.knowledge_ids,
            document_ids=request.document_ids,
            top_k=request.top_k,
            top_n=request.top_n,
            recall_method=request.recall_method,
            recall_ratio=request.recall_ratio,
            request_id=request.request_id,
            rerank_status=request.rerank_status,
            rerank_model=request.rerank_model,
            fractional_threshold=request.fractional_threshold
        )
        return {"code": 200, "data": result}
    except ValueError as e:
        raise HTTPException(status_code=403, detail=str(e))
    except Exception as e:
        logger.error(f"知识库检索失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ==================== 知识库AI对话 ====================

ai_service = AI_services()

@router.post("/chat")
async def knowledge_chat(
    background: BackgroundTasks,
    request: KnowledgeChatRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """知识库AI对话 - 流式输出"""
    user_id = current_user["user_id"]
    model, conversation_id = select_model(db, user_id, "text", request.model_id, request.conversation_id)
    return StreamingResponse(
        ai_service.knowledge_chat_stream(
            background=background,
            db=db,
            user_id=user_id,
            message=request.message,
            knowledge_ids=request.knowledge_ids,
            document_ids=request.document_ids,
            model=model,
            conversation_id=conversation_id
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        }
    )
