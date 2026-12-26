from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from core.postgresql import get_db
from core.deps import get_current_user
from services.profile_service import ProfileService
from schemas.schemas_ai import UpdateProfileRequest, DeleteProfileFieldsRequest, ProfileSummaryResponse

router = APIRouter()

service = ProfileService()


@router.get('/')
def get_profile(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """获取当前用户的画像（需要JWT认证）"""
    user_id = current_user.get("user_id")
    profile = service.get_profile(db, user_id)
    if not profile:
        return {"user_id": user_id, "profile_json": None}
    return profile


@router.get('/summary', response_model=ProfileSummaryResponse)
def get_profile_summary(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """获取当前用户的画像摘要（需要JWT认证）"""
    user_id = current_user.get("user_id")
    profile = service.get_profile(db, user_id)
    if not profile:
        return ProfileSummaryResponse(user_id=user_id, profile_summary=None)
    return ProfileSummaryResponse(user_id=user_id, profile_summary=profile.profile_summary)


@router.put('/')
def update_profile(
    request: UpdateProfileRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """创建或更新用户画像（需要JWT认证）"""
    user_id = current_user.get("user_id")
    return service.create_or_update_profile(db, user_id, request.profile_json)


@router.delete('/fields')
def delete_profile_fields(
    request: DeleteProfileFieldsRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """删除用户画像中的部分字段值（清空为null，需要JWT认证）"""
    user_id = current_user.get("user_id")
    result = service.delete_profile_fields(db, user_id, request.fields)
    if not result:
        raise HTTPException(status_code=404, detail="用户画像不存在")
    return result


@router.post('/update-memory')
async def update_user_memory(
    immediate: bool = False,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """更新用户记忆：处理旧聊天记录并更新用户画像（需要JWT认证）"""
    user_id = current_user.get("user_id")
    result = await service.update_user_memory(db, user_id, immediate=immediate)
    return result
