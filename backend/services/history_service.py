from sqlalchemy import func, update
from sqlalchemy.orm import Session
from core.time_utils import utc_now
from models.chat_session import ChatConversation
from models.chat_message import ChatMessage
from models.model_center import ModelChoice, VideoTask


class HistoryService:
    """创建历史对话"""

    def create_conversation(self, db: Session, user_id: int, mode: str = "text", model: str = "text", memory_enable: bool = True) -> ChatConversation:
        conversation = ChatConversation(
            user_id=user_id,
            # title=title,
            mode=mode,
            model=model,
            memory_enable=memory_enable,
        )
        db.add(conversation)
        db.commit()
        db.refresh(conversation)
        return conversation

    # 写入消息
    def add_message(self, db: Session, conversation_id: int, role: str, message_type: str, content: str = None,
                    extra: dict = None, *, user_id: int):
        # 同一事务更新会话和消息，避免并发写入时丢失计数。
        now = utc_now()
        result = db.execute(
            update(ChatConversation)
            .where(ChatConversation.id == conversation_id, ChatConversation.user_id == user_id)
            .values(
                last_message_at=now,
                message_count=func.coalesce(ChatConversation.message_count, 0) + 1,
            )
            .returning(ChatConversation.memory_enable)
        )
        row = result.first()
        if row is None:
            db.rollback()
            raise ValueError("会话不存在或无权写入")

        # 保存写入时的选择，防止重新开启记忆后回收关闭期间的消息。
        if role == "user" and message_type == "text":
            extra = {**(extra or {}), "memory": "pending" if row.memory_enable else "off"}

        msg = ChatMessage(
            conversation_id=conversation_id,
            role=role,
            message_type=message_type,
            content=content,
            created_at=now,
            extra=extra
        )
        db.add(msg)
        db.flush()
        db.expunge(msg)
        db.commit()
        return msg

    # 获取历史对话
    def get_history(self, db: Session, conversation_id: int, limit: int = 20):
        return (
            db.query(ChatMessage)
            .filter(ChatMessage.conversation_id == conversation_id)
            .order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc())
            .limit(limit)
            .all()
        )

    # 获取用户的会话列表
    def get_user_conversations(self, db: Session, user_id: int):
        return (
            db.query(ChatConversation)
            .filter(ChatConversation.user_id == user_id)
            .order_by(ChatConversation.last_message_at.desc(), ChatConversation.id.desc())
            .all()
        )

    # 根据ID获取会话
    def get_conversation_by_id(self, db: Session, conversation_id: int):
        return db.query(ChatConversation).filter(ChatConversation.id == conversation_id).first()

    # 更新会话标题
    def update_conversation_title(self, db: Session, conversation_id: int, title: str):
        conversation = self.get_conversation_by_id(db, conversation_id)
        if conversation:
            conversation.title = title
            db.commit()
            db.refresh(conversation)
        return conversation

    # 删除会话（硬删除，级联删除关联消息）
    def delete_conversation(self, db: Session, conversation_id: int):
        conversation = self.get_conversation_by_id(db, conversation_id)
        if conversation:
            db.query(ModelChoice).filter_by(conversation_id=conversation_id).delete()
            db.query(VideoTask).filter_by(conversation_id=conversation_id).delete()
            # 先删除关联的消息
            db.query(ChatMessage).filter(ChatMessage.conversation_id == conversation_id).delete()
            # 再删除会话
            db.delete(conversation)
            db.commit()
            return True
        return False
