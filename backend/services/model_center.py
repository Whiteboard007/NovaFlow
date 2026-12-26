from dataclasses import dataclass, field
from functools import lru_cache

from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException
from sqlalchemy.orm import Session

from core.config import BASE_DIR, settings
from models import ModelChoice, UserModel, VideoTask
from schemas.model_center import ModelInput


@lru_cache
def cipher():
    if settings.MODEL_ENCRYPTION_KEY:
        return Fernet(settings.MODEL_ENCRYPTION_KEY.encode())
    path = BASE_DIR / ".model-key"
    if not path.exists():
        try:
            import os
            with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb") as handle:
                handle.write(Fernet.generate_key())
        except FileExistsError:
            pass
    return Fernet(path.read_bytes().strip())


@dataclass(frozen=True)
class RuntimeModel:
    id: str
    model: str
    kind: str
    protocol: str
    base_url: str
    key: str = field(repr=False)
    temperature: float = 0.7
    max_tokens: int = 4096


ARK = "https://ark.cn-beijing.volces.com/api/v3"
DEFAULTS = {"text": "deepseek-v4-flash", "image": "seedream", "video": "seedance", "memory": "deepseek-v4-flash"}


def builtins():
    return [
        RuntimeModel("deepseek-v4-flash", "deepseek-v4-flash", "text", "openai",
                     "https://api.deepseek.com", settings.DEEPSEEK_API_KEY or "", 0, 5000),
        RuntimeModel("deepseek-v4-pro", "deepseek-v4-pro", "text", "openai",
                     "https://api.deepseek.com", settings.DEEPSEEK_API_KEY or "", 0.6, 5000),
        RuntimeModel("glm-45-air", "glm-45-air", "text", "openai", "https://open.bigmodel.cn/api/paas/v4",
                     settings.ZHIPU_AI_API_KEY or ""),
        RuntimeModel("seedream", "doubao-seedream-4-0-250828", "image", "ark", ARK,
                     settings.DOUBAO_IMAGE_API_KEY or ""),
        RuntimeModel("seedance", settings.ARK_VIDEO_MODEL or "", "video", "ark", ARK,
                     settings.ARK_VIDEO_API_KEY or ""),
    ]


def owned(db, uid, mid):
    row = db.query(UserModel).filter_by(id=mid, user_id=uid).first()
    if not row:
        raise HTTPException(404, "模型不存在")
    return row


def describe(row):
    return {"id": row.id, "builtin": False, "has_key": bool(row.encrypted_key), **row.config}


def catalog(db, uid):
    items = []
    for model in builtins():
        provider = "火山方舟" if model.protocol == "ark" else ("智谱" if model.id.startswith("glm") else "DeepSeek")
        items.append(dict(
            id=model.id, name=model.model or "Seedance（未配置）", provider=provider,
            model=model.model, kind=model.kind, protocol=model.protocol, base_url=model.base_url,
            temperature=model.temperature, max_tokens=model.max_tokens, builtin=True,
            enabled=bool(model.key and model.model), has_key=bool(model.key),
        ))
    return items + [describe(row) for row in db.query(UserModel).filter_by(user_id=uid).order_by(UserModel.created_at)]


def save(db: Session, uid: int, data: ModelInput, mid=None):
    row = owned(db, uid, mid) if mid else UserModel(user_id=uid)
    if mid:
        if data.kind != row.config["kind"]:
            raise HTTPException(409, "请新建其他类型的模型")
        if data.base_url != row.config["base_url"] and not data.api_key and data.protocol != "ollama":
            raise HTTPException(422, "更换服务地址时请重新填写密钥")
        if (data.base_url != row.config["base_url"] or not data.enabled) and active_job(db, uid, mid):
            raise HTTPException(409, "仍有视频正在生成，请先查询任务结果")
    if data.protocol == "ollama":
        row.encrypted_key = None
    elif data.api_key:
        row.encrypted_key = cipher().encrypt(data.api_key.get_secret_value().encode()).decode()
    elif not row.encrypted_key:
        raise HTTPException(422, "请填写 API Key")
    row.config = data.model_dump(exclude={"api_key"})
    db.add(row)
    db.commit()
    return describe(row)


def active_job(db, uid, mid):
    return db.query(VideoTask.id).filter_by(user_id=uid, model_id=mid).filter(
        VideoTask.status.in_(("queued", "running"))
    ).first()


def choices(db, uid, cid=0):
    result = DEFAULTS.copy()
    rows = db.query(ModelChoice).filter(
        ModelChoice.user_id == uid, ModelChoice.conversation_id.in_([0, cid])
    ).order_by(ModelChoice.conversation_id)
    for row in rows:
        result[row.kind] = row.model_id
    return result


def resolve(db, uid, kind, mid=None, cid=0):
    mid = mid or choices(db, uid, cid)[kind]
    model = next((item for item in builtins() if item.id == mid), None)
    if model is None:
        row = owned(db, uid, mid)
        data = row.config
        if not data["enabled"]:
            raise HTTPException(409, "模型已停用，请重新选择")
        try:
            key = cipher().decrypt(row.encrypted_key.encode()).decode() if row.encrypted_key else ""
        except InvalidToken:
            raise HTTPException(503, "无法解密，请检查模型加密密钥")
        model = RuntimeModel(row.id, data["model"], data["kind"], data["protocol"], data["base_url"],
                             key, data["temperature"], data["max_tokens"])
    if model.kind != ("text" if kind == "memory" else kind):
        raise HTTPException(422, "模型与当前任务类型不匹配")
    if model.protocol == "ollama":
        if model.base_url != (settings.OLLAMA_BASE_URL or "").rstrip("/"):
            raise HTTPException(409, "本地模型地址未启用")
    elif not model.key or not model.model:
        raise HTTPException(409, "内置模型未配置，请先添加或选择可用模型")
    return model


def choose(db, uid, kind, mid, cid=0):
    if cid and kind == "memory":
        raise HTTPException(422, "总结模型仅支持账号级设置")
    if mid:
        resolve(db, uid, kind, mid)
    row = db.query(ModelChoice).filter_by(user_id=uid, kind=kind, conversation_id=cid).first()
    if mid:
        if not row:
            row = ModelChoice(user_id=uid, kind=kind, conversation_id=cid)
            db.add(row)
        row.model_id = mid
    elif row:
        db.delete(row)
    db.commit()
    return choices(db, uid, cid)


def select_model(db, uid, kind, mid, cid):
    """显式指定时固定会话模型，未指定时继承已有选择或账号默认值。"""
    from core.deps import require_conversation
    if cid is not None:
        require_conversation(db, cid, uid)
    selected = resolve(db, uid, kind, mid, cid or 0)
    if mid:
        if not cid:
            from services.history_service import HistoryService
            cid = HistoryService().create_conversation(
                db, uid, mode="chat" if kind == "text" else kind, model=selected.id
            ).id
        choose(db, uid, kind, mid, cid)
    return selected, cid
