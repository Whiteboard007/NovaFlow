"""用户接口的数据结构（请求/响应）"""

from pydantic import BaseModel, Field, field_validator


# 注册请求
class UserRegister(BaseModel):
    username: str = Field(min_length=1, max_length=50, pattern=r"\S")
    password: str = Field(min_length=1)
    email: str | None = Field(default=None, max_length=120)

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("密码的 UTF-8 编码不能超过 72 字节")
        return value


class UserLogin(BaseModel):
    username: str
    password: str
