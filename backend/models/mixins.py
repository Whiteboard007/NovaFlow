"""
时间字段复用模块
"""

from core.time_utils import utc_now
from datetime import datetime
from sqlalchemy import DateTime
from sqlalchemy.orm import Mapped, mapped_column


class TimestampMixin:
    """
    给模型提供通用时间字段
    """

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=utc_now,
        comment="创建时间",
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=utc_now,
        onupdate=utc_now,
        comment="更新时间",
    )
