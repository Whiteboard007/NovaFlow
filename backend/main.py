import uvicorn
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.responses import JSONResponse, FileResponse
from core.config import BASE_DIR
from fastapi.middleware.cors import CORSMiddleware
from api.router import api_router
from models.base import Base
from core.postgresql import engine
import models.user
import models.user_profile
import models.chat_session

app = FastAPI()

@app.exception_handler(RequestValidationError)
async def invalid_request(request: Request, exc: RequestValidationError):
    # 模型表单可能含有原始 API Key，不回显请求体。
    if request.url.path.startswith("/api/models"):
        return JSONResponse({"detail": [{"loc": e["loc"], "msg": e["msg"]} for e in exc.errors()]}, 422)
    return await request_validation_exception_handler(request, exc)


@app.get("/model-center", include_in_schema=False)
def model_center():
    return FileResponse(BASE_DIR / "model-center.html", headers={
        "Cache-Control": "no-store", "X-Frame-Options": "DENY",
        "Content-Security-Policy": "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "
                                   "img-src https: data:; media-src https:; frame-ancestors 'none'; base-uri 'none'",
    })


# CORS 配置 — 允许前端开发服务器跨域访问
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册所有 API
app.include_router(api_router, prefix="/api")

# 自动建表（开发用）
Base.metadata.create_all(bind=engine)


@app.get("/")
def root():
    return {"msg": "backend running"}


# 知识库迁移
#  python -m alembic revision --autogenerate -m "描述"
#  python -m alembic upgrade head

if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
