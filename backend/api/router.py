from fastapi import APIRouter
from api.api_user import router as user_router
from api.api_ai import router as ai_router
from api.api_chat import router as chat_router
from api.api_profile import router as profile_router
from api.api_knowledge import router as knowledge_router
from api.api_media import router as media_router
from api.api_models import router as models_router
# 总路由
api_router = APIRouter()

# 挂载 user 路由
api_router.include_router(
    user_router,
    prefix="/user",
    tags=["User"]
)

# 挂载 ai路由
api_router.include_router(
    ai_router,
    prefix="/ai",
    tags=["AI"]
)

# 挂在chat聊天记录路由
api_router.include_router(
    chat_router,
    prefix="/history",
    tags=["Session"]
)

# 挂载用户画像路由
api_router.include_router(
    profile_router,
    prefix="/profile",
    tags=["Profile"]
)

# 挂载知识库路由
api_router.include_router(
    knowledge_router,
    prefix="/knowledge",
    tags=["Knowledge"]
)
api_router.include_router(models_router, prefix="/models", tags=["模型管理"])
api_router.include_router(media_router, prefix="/ai", tags=["图片与视频"])
