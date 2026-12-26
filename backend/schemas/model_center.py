from typing import Literal

import httpx
from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator, model_validator

from core.config import settings


Kind = Literal["text", "image", "video"]
Purpose = Literal["text", "image", "video", "memory"]


class ModelInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=80)
    provider: str = Field(min_length=1, max_length=60)
    kind: Kind
    protocol: Literal["openai", "ark", "ollama"] = "openai"
    base_url: str = Field(min_length=1, max_length=512)
    model: str = Field(min_length=1, max_length=150, pattern=r"^[\w./:@-]+$")
    api_key: SecretStr | None = None
    enabled: bool = True
    temperature: float = Field(default=0.7, ge=0, le=2)
    max_tokens: int = Field(default=4096, ge=1, le=131072)

    @field_validator("api_key")
    @classmethod
    def validate_key(cls, value):
        if value is not None:
            key = value.get_secret_value()
            if not 1 <= len(key) <= 4096 or not key.isascii() or not key.isprintable() or " " in key:
                raise ValueError("密钥格式无效")
        return value

    @model_validator(mode="after")
    def validate_endpoint(self):
        try:
            url = httpx.URL(self.base_url)
        except httpx.InvalidURL as exc:
            raise ValueError("服务地址无效") from exc
        if not url.host or url.userinfo or url.query or url.fragment or "%" in url.host:
            raise ValueError("请填写不带凭据、查询参数和片段的服务根地址")
        self.base_url = str(url).rstrip("/")
        if self.protocol == "ollama":
            if (not settings.OLLAMA_BASE_URL or self.base_url != settings.OLLAMA_BASE_URL.rstrip("/")
                    or self.kind != "text" or self.api_key is not None):
                raise ValueError("Ollama 只允许管理员配置的本地文本地址，不接受密钥")
        elif url.scheme != "https":
            raise ValueError("云端模型必须使用 HTTPS")
        if self.kind == "video" and self.protocol != "ark":
            raise ValueError("视频请使用方舟兼容协议")
        return self


class ChoiceInput(BaseModel):
    kind: Purpose
    model_id: str | None = Field(default=None, max_length=40)


class DiscoveryInput(ModelInput):
    """连接时只需填写协议、地址和密钥，模型名称尚未选择。"""
    name: str = "目录"
    provider: str = "目录"
    kind: Kind = "text"
    model: str = "lookup"
