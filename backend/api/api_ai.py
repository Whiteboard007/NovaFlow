# app/api/api_ai.py

from fastapi import BackgroundTasks, APIRouter, UploadFile, File, Form, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from core.postgresql import get_db
from core.deps import get_current_user
from services.model_center import select_model
from services.ai_services import AI_services

router = APIRouter()

ai_service = AI_services()


# 💬 Chat接口 - 流式输出
@router.post("/chat")
async def chat(
    background: BackgroundTasks,
    message: str = Form(...),
    file: UploadFile = File(None),
    conversation_id: int = Form(None),
    model_id: str | None = Form(None),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """
    AI对话接口（Chat），支持上传文件（txt、pdf、md、word）
    conversation_id: 会话ID，为空则新建会话
    返回SSE流式响应
    """
    user_id = current_user.get("user_id")
    model, conversation_id = select_model(db, user_id, "text", model_id, conversation_id)
    return StreamingResponse(
        ai_service.chat_stream(db, message, file, conversation_id, user_id, background, model),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        }
    )


@router.post("/test-upload")
async def test_upload(file: UploadFile = File(None)):
    return {"filename": file.filename if file else None}
