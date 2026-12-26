from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from sqlalchemy.orm import Session
from models.chat_session import ChatConversation
from core.config import settings as cfg

SECRET_KEY = cfg.SECRET_KEY
ALGORITHM = cfg.ALGORITHM
# 告诉 FastAPI：token从哪里来
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/user/login")


def get_current_user(token: str = Depends(oauth2_scheme)):
    """
    依赖函数：从 token 中解析当前用户
    返回: dict 包含 sub(user_id) 和 username
    """
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")

        if not user_id:
            raise HTTPException(status_code=401, detail="无效token")

        return {"user_id": int(user_id), "username": payload.get("username")}

    except (JWTError, ValueError, TypeError):
        raise HTTPException(status_code=401, detail="token验证失败")


def require_conversation(db: Session, conversation_id: int, user_id: int) -> ChatConversation:
    """在发送响应头之前检查会话，保持历史接口原有的错误码。"""
    conversation = db.get(ChatConversation, conversation_id)
    if conversation is None:
        raise HTTPException(status_code=404, detail="会话不存在")
    if conversation.user_id != user_id:
        raise HTTPException(status_code=403, detail="无权操作此会话")
    return conversation
