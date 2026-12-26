from fastapi import APIRouter, Depends, HTTPException
import httpx

from core.deps import get_current_user, require_conversation
from core.postgresql import get_db
from models import ModelChoice
from schemas.model_center import ModelInput, ChoiceInput, DiscoveryInput
from services import model_center as center
from services.provider_http import client_for

router = APIRouter()


def identity(user=Depends(get_current_user)):
    return user["user_id"]


@router.get("")
def list_models(conversation_id: int | None = None, uid=Depends(identity), db=Depends(get_db)):
    """返回内置及本人模型、账号默认项、会话实际选择。"""
    if conversation_id is not None:
        require_conversation(db, conversation_id, uid)
    return {"models": center.catalog(db, uid), "defaults": center.choices(db, uid),
            "selected": center.choices(db, uid, conversation_id or 0)}


@router.post("", status_code=201)
def create(data: ModelInput, uid=Depends(identity), db=Depends(get_db)):
    return center.save(db, uid, data)


@router.put("/default")
def set_default(data: ChoiceInput, uid=Depends(identity), db=Depends(get_db)):
    return center.choose(db, uid, data.kind, data.model_id)


@router.put("/session/{conversation_id}")
def switch(conversation_id: int, data: ChoiceInput, uid=Depends(identity), db=Depends(get_db)):
    require_conversation(db, conversation_id, uid)
    return center.choose(db, uid, data.kind, data.model_id, conversation_id)


@router.put("/{model_id}")
def edit(model_id: str, data: ModelInput, uid=Depends(identity), db=Depends(get_db)):
    return center.save(db, uid, data, model_id)


@router.delete("/{model_id}")
def remove(model_id: str, uid=Depends(identity), db=Depends(get_db)):
    row = center.owned(db, uid, model_id)
    if center.active_job(db, uid, model_id):
        raise HTTPException(409, "仍有视频任务未结束")
    db.query(ModelChoice).filter_by(user_id=uid, model_id=model_id).delete()
    db.delete(row)
    db.commit()
    return {"deleted": True}


@router.post("/{model_id}/test")
async def test_connection(model_id: str, uid=Depends(identity), db=Depends(get_db)):
    """读取服务商模型目录，不发送生成请求。"""
    row = next((m for m in center.catalog(db, uid) if m["id"] == model_id), None)
    if not row:
        raise HTTPException(404, "模型不存在")
    model = center.resolve(db, uid, row["kind"], model_id)
    db.rollback()
    return await directory(model)


@router.post("/discover")
async def discover(data: DiscoveryInput, uid=Depends(identity)):
    """添加前获取模型 ID，不保存凭据。"""
    if not data.api_key and data.protocol != "ollama":
        raise HTTPException(422, "请填写 API Key")
    model = center.RuntimeModel("lookup", "", data.kind, data.protocol, data.base_url,
                                data.api_key.get_secret_value() if data.api_key else "")
    return await directory(model)


async def directory(model):
    try:
        async with client_for(model) as client:
            response = await client.get("models", timeout=15)
            if response.status_code in (404, 405):
                return {"connected": True, "available": None, "models": [], "message": "地址可达，服务商不支持模型目录"}
            response.raise_for_status()
            rows = response.json()["data"]
            ids = [item["id"] for item in rows if isinstance(item.get("id"), str) and item["id"] != model.key]
            return {"connected": True, "available": model.model in ids if model.model else None, "models": ids}
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
        raise HTTPException(502, "无法读取模型目录，请检查地址、网络及密钥")
