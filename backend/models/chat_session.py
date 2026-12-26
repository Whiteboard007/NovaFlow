from datetime import datetime
from sqlalchemy import DateTime
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import Column, Integer, String, Boolean

from core.time_utils import utc_now
from models.mixins import TimestampMixin
from models.base import Base


class ChatConversation(Base, TimestampMixin):
    """
    会话表：
    一次对话的“容器”
    """
    __tablename__ = "chat_conversation"

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(Integer, index=True, comment='用户')
    # 属于哪个用户

    title = Column(String(255), nullable=True, comment='会话标题')
    # 会话标题（可以后面AI自动生成）

    mode = Column(String(50), default="text", comment='类型：agent、工作流、图片等')
    # text / image / multimodal

    model = Column(String(50), default='text', comment='模型')

    memory_enable = Column(Boolean, default=True, comment='是否开启记忆')

    summary_version = Column(Integer, default=0, comment='总结版本号，0表示未总结')

    token_count = Column(Integer, default=0, comment='最大token长度')
    message_count = Column(Integer, default=0, comment='最大消息数')

    last_message_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=utc_now,
        comment="最后消息时间",
    )
