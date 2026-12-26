"""用户数据库模型"""
from sqlalchemy import String, Integer
from sqlalchemy.orm import Mapped, mapped_column
from models.base import Base
from models.mixins import TimestampMixin


class User(Base, TimestampMixin):
    __tablename__ = 'users'  # 数据库表名
    # 主键ID
    id: Mapped[Integer] = mapped_column(Integer, primary_key=True, autoincrement=True, comment='用户ID')
    # 用户名
    username: Mapped[str] = mapped_column(String(50), autoincrement=False, unique=True, comment='用户名')
    # 邮箱
    email: Mapped[str] = mapped_column(String(120), autoincrement=False, nullable=True, unique=True, comment='邮箱')
    # 密码
    password: Mapped[str] = mapped_column(String(255), comment='密码')
