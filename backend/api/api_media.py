"""图片使用原有 SSE 协议，耗时的视频任务通过任务编号查询。"""
import base64
import json
import re

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse

from core.deps import get_current_user, require_conversation
from core.postgresql import get_db
from models import VideoTask
from services.history_service import HistoryService
from services.model_center import resolve, select_model
from services.provider_http import client_for

router = APIRouter()
history = HistoryService()
VIDEO_PATH = "contents/generations/tasks"


async def reference(image):
    if not image:
        return None
    raw = await image.read(10 * 1024 * 1024 + 1)
    if len(raw) > 10 * 1024 * 1024:
        raise HTTPException(413, "图片不能超过 10 MB")
    if raw.startswith(b"\x89PNG\r\n\x1a\n"):
        return ("reference.png", raw, "image/png")
    if raw.startswith(b"\xff\xd8\xff"):
        return ("reference.jpg", raw, "image/jpeg")
    if raw.startswith(b"RIFF") and raw[8:12] == b"WEBP":
        return ("reference.webp", raw, "image/webp")
    raise HTTPException(422, "只接受 PNG、JPEG、WebP 图片")


def data_url(ref):
    return "data:" + ref[2] + ";base64," + base64.b64encode(ref[1]).decode()


def media_url(value):
    if not isinstance(value, str) or not value.startswith("https://") or not httpx.URL(value).host:
        raise ValueError("无效媒体地址")
    return value


def start(db, uid, kind, mid, cid, message):
    model, cid = select_model(db, uid, kind, mid, cid)
    if cid is None:
        cid = history.create_conversation(db, uid, mode=kind, model=model.id).id
    history.add_message(db, cid, "user", kind + "_prompt", message, {"model_id": model.id}, user_id=uid)
    return model, cid


async def generate_image(model, prompt, ref):
    payload = {"model": model.model, "prompt": prompt}
    async with client_for(model) as client:
        if model.protocol == "ark":
            payload.update(response_format="url", size="2K", watermark=True)
            if ref:
                payload["image"] = data_url(ref)
            response = await client.post("images/generations", json=payload)
        elif ref:
            response = await client.post("images/edits", data=payload, files={"image": ref})
        else:
            response = await client.post("images/generations", json=payload)
        response.raise_for_status()
        item = response.json()["data"][0]
        if item.get("url"):
            return media_url(item["url"])
        content = base64.b64decode(item["b64_json"], validate=True)
        if not content or len(content) > 20 * 1024 * 1024:
            raise ValueError("图片大小异常")
        mime = "jpeg" if content.startswith(b"\xff\xd8") else "webp" if content.startswith(b"RIFF") else "png"
        return data_url(("", content, "image/" + mime))


@router.post("/image")
async def image_stream(
    message: str = Form(..., min_length=1), image: UploadFile | None = File(None),
    model_id: str | None = Form(None), conversation_id: int | None = Form(None),
    db=Depends(get_db), user=Depends(get_current_user),
):
    """文生图或参考图编辑，响应兼容原有聊天事件。"""
    uid = user["user_id"]
    ref = await reference(image)
    model, cid = start(db, uid, "image", model_id, conversation_id, message)

    async def events():
        try:
            url = await generate_image(model, message, ref)
            content = f"![生成图片]({url})"
            history.add_message(db, cid, "assistant", "image_result", content, {"model_id": model.id}, user_id=uid)
        except Exception:
            db.rollback()
            error = {"event": "RunError", "conversation_id": cid, "content": "图片生成失败，请检查服务商、密钥或模型权限"}
            yield f"data: {json.dumps(error, ensure_ascii=False)}\n\n"
            return
        data = {"event": "RunContent", "content": content, "conversation_id": cid, "model_id": model.id}
        yield f"data: {json.dumps(data, ensure_ascii=False)}\n\n"
        yield f"data: [DONE]conversation_id={cid}\n\n"

    return StreamingResponse(events(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


def task_data(task):
    return {"task_id": task.id, "status": task.status, "conversation_id": task.conversation_id,
            "model_id": task.model_id, "video_url": task.url}


@router.post("/video", status_code=202)
async def generate_video(
    message: str = Form(..., min_length=1), image: UploadFile | None = File(None),
    model_id: str | None = Form(None), conversation_id: int | None = Form(None),
    db=Depends(get_db), user=Depends(get_current_user),
):
    """提交文生视频或首帧图生视频，返回星流任务编号。"""
    uid = user["user_id"]
    ref = await reference(image)
    model, cid = start(db, uid, "video", model_id, conversation_id, message)
    content = [{"type": "text", "text": message}]
    if ref:
        content.append({"type": "image_url", "image_url": {"url": data_url(ref)}, "role": "first_frame"})
    payload = {"model": model.model, "content": content, "generate_audio": False}
    try:
        async with client_for(model) as client:
            response = await client.post(VIDEO_PATH, json=payload)
            response.raise_for_status()
            remote = response.json()["id"]
            if not re.fullmatch(r"[\w-]{1,200}", remote):
                raise ValueError
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        raise HTTPException(502, "视频任务提交失败，请检查服务商、模型及密钥")
    task = VideoTask(user_id=uid, conversation_id=cid, model_id=model.id, remote_id=remote)
    db.add(task)
    db.commit()
    return task_data(task)


@router.get("/video")
def video_list(conversation_id: int | None = None, db=Depends(get_db), user=Depends(get_current_user)):
    """返回本人最近的任务，便于页面刷新后恢复查询。"""
    tasks = db.query(VideoTask).filter_by(user_id=user["user_id"])
    if conversation_id is not None:
        tasks = tasks.filter_by(conversation_id=conversation_id)
    return [task_data(t) for t in tasks.order_by(VideoTask.created_at.desc()).limit(100)]


@router.get("/video/{task_id}")
async def video_status(task_id: str, db=Depends(get_db), user=Depends(get_current_user)):
    """向原服务商查询任务，首次完成时写入一次历史记录。"""
    uid = user["user_id"]
    query = db.query(VideoTask).filter_by(id=task_id, user_id=uid)
    task = query.first()
    if not task:
        raise HTTPException(404, "任务不存在")
    if task.status not in ("queued", "running"):
        return task_data(task)
    model = resolve(db, uid, "video", task.model_id)
    remote = task.remote_id
    db.rollback()
    try:
        async with client_for(model) as client:
            response = await client.get(f"{VIDEO_PATH}/{remote}")
            response.raise_for_status()
            data = response.json()
            state = data["status"]
            if state not in ("queued", "running", "succeeded", "failed", "cancelled", "expired"):
                raise ValueError
            url = media_url(data["content"]["video_url"]) if state == "succeeded" else None
    except (httpx.HTTPError, ValueError, KeyError, TypeError, httpx.InvalidURL):
        raise HTTPException(502, "暂时无法获取视频状态，请稍后重试")
    task = query.populate_existing().with_for_update().first()
    if not task:
        raise HTTPException(404, "任务不存在")
    if task.status in ("queued", "running"):
        task.status, task.url = state, url
        if url:
            history.add_message(db, task.conversation_id, "assistant", "video_result", url,
                                {"model_id": model.id, "task_id": task.id}, user_id=uid)
        else:
            db.commit()
    return task_data(task)
