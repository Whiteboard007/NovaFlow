# 星流 NovaFlow

星流将对话、知识库、图像和视频创作放在同一个工作区。

## 本地启动

1. 在 backend 目录按[后端说明](backend/README.md)准备 Python 3.12、PostgreSQL 和本地 .env，安装依赖后运行 `python main.py`。接口文档位于 http://127.0.0.1:8000/docs 。
2. 另开终端进入 frontend，运行 `npm ci` 和 `npm run dev`，打开 Vite 提示的本地地址。开发服务器将 /api 请求转发至 localhost:8000。
3. 按[模型中心说明](frontend/docs/MODELS.md)设置服务商与模型。请单独保管 .env 和 .model-key，迁移已有数据库时需保留原模型加密密钥。

## 验证

在 frontend 运行 `npm run build` 和 `npm run lint`。在已配置环境的 backend 运行 `python -m unittest discover -s tests`。

[产品理念](frontend/docs/PHILOSOPHY.md) · [后端接口与配置](backend/README.md)
