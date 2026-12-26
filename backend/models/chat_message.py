from sqlalchemy import Column, Integer, String, Text, DateTime, JSON

from core.time_utils import utc_now
from models.base import Base


class ChatMessage(Base):
    """
    消息表：
    所有用户/AI/系统输出都在这里
    """
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True, comment='id')

    conversation_id = Column(Integer, index=True, comment='conversation_id')
    # 属于哪个会话

    role = Column(String(20), nullable=False, comment='用户ID')
    # user / assistant / system

    message_type = Column(String(50), nullable=False, comment='消息类型')
    # text / image_prompt / image_result / image_edit

    content = Column(Text, nullable=True, comment='正文')
    # 文本内容（prompt 或回复）

    extra = Column(JSON, nullable=True, comment='拓展字段')
    # 扩展字段：图片URL、seed、模型参数等

    status = Column(Integer, default=1, comment='消息状态')

    created_at = Column(DateTime, default=utc_now, comment='创建时间')
