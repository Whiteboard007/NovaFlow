"""用户的业务逻辑（注册/登录）"""

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from models.user import User
from schemas.schemas_user import UserRegister, UserLogin
from core.security import hash_password, verify_password, create_access_token


# 注册用户
def create_user(db: Session, user_in: UserRegister):
    # 密码加密
    hashed_password = hash_password(user_in.password)

    # 创建User对象
    db_user = User(
        username=user_in.username,
        email=user_in.email,
        password=hashed_password
    )

    # 写入数据库
    db.add(db_user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        # PostgreSQL 的唯一约束冲突，以及本地 SQLite 测试的对应错误。
        if (getattr(exc.orig, "sqlstate", None) == "23505"
                or getattr(exc.orig, "sqlite_errorname", None) == "SQLITE_CONSTRAINT_UNIQUE"):
            return None
        raise
    db.refresh(db_user)
    return db_user


# 用户登录
def login_user(db: Session, user_in: UserLogin):
    # 查用户
    db_user = db.query(User).filter(User.username == user_in.username).first()

    if not db_user or not verify_password(user_in.password, db_user.password):
        return {"message": "用户名或密码错误"}

    # 生成token，包含user_id和username
    access_token = create_access_token(
        data={'sub': str(db_user.id), 'username': db_user.username}
    )
    return {
        'access_token': access_token,
        'token_type': 'Bearer'
    }
