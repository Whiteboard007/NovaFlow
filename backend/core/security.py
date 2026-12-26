"""安全相关工具：密码加密+token"""
from passlib.context import CryptContext
from jose import jwt
from datetime import datetime, timedelta, timezone
from .config import settings as cfg

# 密码加密工具（bcrypt）
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


# 密码加密

def hash_password(password: str) -> str:
    return pwd_context.hash(password)


# 密码校验
def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


# ========== JWT生成 ==========
def create_access_token(data: dict, expires_delta: timedelta | None = None):
    """
    生成JWT Token
    data: 一般放 {"sub": user_id, "username": username}
    """
    to_encode = data.copy()

    expire = datetime.now(timezone.utc) + (
            expires_delta or timedelta(minutes=cfg.ACCESS_TOKEN_EXPIRE_MINUTES)
    )

    to_encode.update({"exp": expire})

    encoded_jwt = jwt.encode(to_encode, cfg.SECRET_KEY, algorithm=cfg.ALGORITHM)
    return encoded_jwt
