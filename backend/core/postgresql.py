from sqlalchemy import URL, create_engine
from sqlalchemy.orm import sessionmaker

from .config import settings

POSTGRESQL_URL = URL.create(
    "postgresql+psycopg",
    username=settings.DB_USER,
    password=settings.DB_PASSWORD,
    host=settings.DB_HOST,
    port=settings.DB_PORT,
    database=settings.DB_NAME,
)

engine = create_engine(POSTGRESQL_URL, pool_pre_ping=True, hide_parameters=True)

# 创建 Session 工厂。
# Session 可以理解成一次数据库操作的"会话"。
SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
)


# Fastapi依赖：获取db session
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
