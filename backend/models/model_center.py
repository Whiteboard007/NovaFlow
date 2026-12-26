"""模型配置只归属创建者，默认选择和会话覆盖独立存储。"""
from uuid import uuid4

from sqlalchemy import Column, Integer, String, Text, JSON, UniqueConstraint

from models.base import Base
from models.mixins import TimestampMixin


class UserModel(Base, TimestampMixin):
    __tablename__ = "user_models"

    id = Column(String(40), primary_key=True, default=lambda: "usr_" + uuid4().hex)
    user_id = Column(Integer, nullable=False, index=True)
    config = Column(JSON, nullable=False)
    encrypted_key = Column(Text)


class ModelChoice(Base):
    __tablename__ = "model_choices"
    __table_args__ = (UniqueConstraint("user_id", "conversation_id", "kind"),)

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, nullable=False, index=True)
    # 0 表示账号默认项，正数表示会话级设置。
    conversation_id = Column(Integer, nullable=False, default=0)
    kind = Column(String(16), nullable=False)
    model_id = Column(String(40), nullable=False)


class VideoTask(Base, TimestampMixin):
    __tablename__ = "video_tasks"

    id = Column(String(32), primary_key=True, default=lambda: uuid4().hex)
    user_id = Column(Integer, nullable=False, index=True)
    conversation_id = Column(Integer, nullable=False, index=True)
    model_id = Column(String(40), nullable=False)
    remote_id = Column(String(200), nullable=False)
    status = Column(String(24), nullable=False, default="queued")
    url = Column(Text)
