"""用户接口层 （只负责http）"""
from fastapi import APIRouter, Depends, HTTPException
from fastapi import status
from sqlalchemy.orm import Session
from schemas.schemas_user import UserRegister, UserLogin
from services.services_user import create_user, login_user

from core.postgresql import get_db

router = APIRouter()


# 注册接口
@router.post("/register")
def register(user: UserRegister, db: Session = Depends(get_db)):
    new_user = create_user(db=db, user_in=user)
    if new_user is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="用户名或邮箱已被使用"
        )
    return {'message': '用户注册成功', 'user_id': new_user.id}


@router.post("/login")
def login(user: UserLogin, db: Session = Depends(get_db)):
    result = login_user(db=db, user_in=user)
    if isinstance(result, dict) and 'message' in result:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=result['message'])
    return result
