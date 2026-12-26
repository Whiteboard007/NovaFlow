"""
SQLAlchemy ORM 基类。

所有数据库模型（User、Movie、Task……）
都继承 Base。
"""

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """
    所有 ORM 模型的父类。

    SQLAlchemy 会根据继承 Base 的类，
    自动生成数据库表。
    """

    pass
