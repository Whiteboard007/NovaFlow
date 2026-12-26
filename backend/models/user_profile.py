from sqlalchemy import Column, Integer, String, JSON, Text
from sqlalchemy.orm import Mapped, mapped_column
from datetime import datetime
from sqlalchemy import DateTime

from core.time_utils import utc_now
from models.base import Base


class UserProfile(Base):
    """
    用户画像表：
    存储用户的个性化配置和画像数据
    """
    __tablename__ = "user_profile"

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(Integer, unique=True, index=True, comment='用户ID')

    profile_json = Column(JSON, nullable=False, comment='结构化用户画像')

    profile_summary = Column(Text, nullable=True, comment='自然语言总结')

    model_name = Column(String(100), nullable=True, comment='生成画像的模型')

    version = Column(Integer, default=1, comment='画像版本')

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=utc_now,
        onupdate=utc_now,
        comment="更新时间",
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=utc_now,
        comment="创建时间",
    )
