"""知识库数据库模型"""
from sqlalchemy import String, Integer, Text, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from models.base import Base
from models.mixins import TimestampMixin


class KnowledgeBase(Base, TimestampMixin):
    __tablename__ = 'knowledge_base'

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True, comment='知识库本地ID')
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey('users.id'), nullable=False, comment='用户ID')
    name: Mapped[str] = mapped_column(String(255), nullable=False, comment='知识库名称')
    provider: Mapped[str] = mapped_column(String(50), default='zhipu', comment='知识库服务商')
    external_id: Mapped[str] = mapped_column(String(255), nullable=False, comment='第三方知识库ID')
    description: Mapped[str] = mapped_column(Text, nullable=True, comment='知识库描述')
    embedding_model: Mapped[str] = mapped_column(String(100), nullable=True, comment='向量模型')
    document_count: Mapped[int] = mapped_column(Integer, default=0, comment='文档数量')
    status: Mapped[str] = mapped_column(String(50), default='active', comment='状态')

    # 关联用户
    user = relationship("User", backref="knowledge_bases")
