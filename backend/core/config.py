from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field

BASE_DIR = Path(__file__).resolve().parents[1]  # 返回 backend 目录


class Settings(BaseSettings):
    """ 项目配置"""
    # PostgreSQL
    DB_HOST: str
    DB_PORT: int
    DB_USER: str
    DB_PASSWORD: str
    DB_NAME: str

    # AI
    DEEPSEEK_API_KEY: str | None = None  # deepseek
    METRICS_API_KEY: str | None = None  # 米塔搜索api
    DOUBAO_IMAGE_API_KEY: str | None = None  # 豆包生成图片
    ZHIPU_API_KEY: str | None = None    # 质谱知识库
    ZHIPU_AI_API_KEY: str | None = None

    MODEL_ENCRYPTION_KEY: str | None = None
    OLLAMA_BASE_URL: str | None = None
    ARK_VIDEO_MODEL: str | None = None
    ARK_VIDEO_API_KEY: str | None = None

    # JWT
    SECRET_KEY: str = Field(min_length=1)
    ALGORITHM: str
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # 对话上下文按字符限制，长期记忆阈值为 0 时只允许手动更新。
    CHAT_HISTORY_TURNS: int = Field(default=6, ge=0, le=50)
    CHAT_HISTORY_CHARS: int = Field(default=12000, ge=0, le=100000)
    MEMORY_AUTO_MESSAGES: int = Field(default=5, ge=0, le=50)

    # Redis
    REDIS_HOST: str | None = None
    REDIS_PORT: int | None = None

    model_config = SettingsConfigDict(
        env_file=BASE_DIR / '.env',
        env_file_encoding='utf-8',
        extra='ignore'  # 忽略多余的字段
    )


settings = Settings()
