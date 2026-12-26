from typing import Literal

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from core.postgresql import get_db
from core.deps import get_current_user, require_conversation
from services.history_service import HistoryService
from schemas.schemas_ai import UpdateTitleRequest, UpdateMemoryRequest

router = APIRouter()

service = HistoryService()


@router.post('/session')
def create_session(
    memory_enable: bool = True,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """创建一个新的对话会话"""
    return service.create_conversation(db=db, user_id=current_user["user_id"], memory_enable=memory_enable)


@router.post('/message')
def send_message(
        conversation_id: int,
        role: Literal["user"],
        message_type: Literal["text", "image_prompt", "image_edit"],
        content: str = None,
        db: Session = Depends(get_db),
        current_user: dict = Depends(get_current_user),
):
    """写入一条消息"""
    require_conversation(db, conversation_id, current_user["user_id"])
    return service.add_message(
        db,
        conversation_id,
        role,
        message_type,
        content,
        user_id=current_user["user_id"],
    )


@router.get('/session/{conversation_id}')
def get_history(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """获取历史记录"""
    require_conversation(db, conversation_id, current_user["user_id"])
    return service.get_history(conversation_id=conversation_id, db=db)


@router.get('/sessions')
def get_user_sessions(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """获取当前用户的所有会话列表（需要JWT认证）"""
    user_id = current_user.get("user_id")
    return service.get_user_conversations(db=db, user_id=user_id)


@router.put('/session/{conversation_id}/title')
def update_session_title(
    conversation_id: int,
    request: UpdateTitleRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """更新会话标题（需要JWT认证）"""
    require_conversation(db, conversation_id, current_user["user_id"])
    return service.update_conversation_title(db, conversation_id, request.title)


@router.delete('/session/{conversation_id}')
def delete_session(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """删除会话（需要JWT认证）"""
    require_conversation(db, conversation_id, current_user["user_id"])
    service.delete_conversation(db, conversation_id)
    return {"message": "会话已删除"}


@router.put("/session/{conversation_id}/memory")
def update_memory(
    conversation_id: int,
    request: UpdateMemoryRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """切换长期画像的读取和学习，保留本会话短期上下文。"""
    conversation = require_conversation(db, conversation_id, current_user["user_id"])
    conversation.memory_enable = request.memory_enable
    db.commit()
    return {"conversation_id": conversation_id, "memory_enable": request.memory_enable}
