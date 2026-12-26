# 星流后端

在 backend 目录中使用 Python 3.12 和 PostgreSQL。首次配置时复制 .env.example 为 .env，已有配置请保留。先创建数据库，填写连接参数和独立的 SECRET_KEY。第一条命令可在本地生成随机密钥。

    python -c "import secrets; print(secrets.token_urlsafe(48))"
    python -m pip install -r requirements.txt
    python main.py

访问 http://127.0.0.1:8000/docs 查看接口。开发入口启动时会创建缺失的表，已有数据库升级前应单独审查 Alembic 迁移。普通聊天使用 DEEPSEEK_API_KEY，生图还需 DOUBAO_IMAGE_API_KEY，知识库检索还需 ZHIPU_API_KEY。

## 前端联调

- POST /api/user/login 接收 JSON 字段 username 和 password。后续请求带 Authorization 请求头，值为 Bearer 加空格和 access_token。重复注册返回 409。新注册密码按 UTF-8 计算最多 72 字节。
- POST /api/history/session 从登录身份获取用户，不再需要 user_id。历史接口均需登录。未认证返回 401，操作他人会话返回 403，会话不存在返回 404。
- POST /api/history/message 沿用查询参数，仅允许 role=user 和 text、image_prompt、image_edit 三种 message_type。AI 接口会自动保存双方消息，前端无需重复写入。
- GET /api/history/session/{conversation_id} 按时间倒序返回最近 20 条。标题必须含非空白字符，最多 255 字符。
- POST /api/ai/chat 和 /api/ai/image 使用表单，POST /api/knowledge/chat 使用 JSON。首次请求省略 conversation_id，后续传回会话编号。
- SSE 以空行分隔事件。仅将 RunContent 作为增量正文拼接。成功时读取 [DONE]conversation_id= 后的编号。收到 RunError 或 RunCancelled 时结束加载，保留用户输入，不等待成功标记。

## 本地回归测试

配置好 .env 后运行以下命令。测试使用内存 SQLite 和模拟模型，无需启动 PostgreSQL 或调用付费接口。

    python -m unittest discover -s tests -v

## 多轮对话与长期记忆

普通对话和知识库对话都使用当前账号、当前会话的历史文本。第一轮可以省略 conversation_id，收到结束事件后保存编号，后续每轮都传入这个编号。知识库和文档选择按本轮请求传入。历史只保留完整问答，不重复上传原始附件，生图不使用画像。

- CHAT_HISTORY_TURNS 默认为 6，CHAT_HISTORY_CHARS 默认为 12000。两者都只约束历史正文，任一设为 0 即不带历史。超过预算时从最近的完整问答向前截取。
- MEMORY_AUTO_MESSAGES 默认为 5。完成一次文本回复后，后台检查当前账号所有已开启记忆的会话。累计达到阈值时调用一次总结模型，可能产生额外费用。设为 0 可关闭后台总结，仍可使用已有画像和手动更新。配置修改后需重启服务。
- 每批最多处理 50 条用户文本、合计 20000 字符，单条仅使用前 4000 字符。模型输出无效或更新期间画像被修改时不标记成功。下次满足条件时重试。自动任务不读取升级前的旧消息。自动任务在当前进程内运行，完成前新请求可能仍读到旧画像。
- 画像以不超过 4000 个字符的完整顶层字段加入当前提问，不写入聊天正文。画像不会替代本轮要求。发送给模型的内容应避免包含密钥或隐私。

### 记忆接口

以下接口均使用登录令牌。

| 请求 | 作用 |
| --- | --- |
| POST /api/history/session?memory_enable=false | 首轮前创建不使用长期记忆的会话，随后传入返回的 id |
| PUT /api/history/session/{conversation_id}/memory | JSON 请求体 {"memory_enable": false}，改为 true 可重新开启 |
| POST /api/profile/update-memory?immediate=true | 手动立即处理一批允许记忆的用户发言，包括符合条件的旧记录。省略参数时仅处理超过一天未活跃的会话 |
| GET /api/profile/ | 查看结构化画像及版本 |
| GET /api/profile/summary | 查看最近生成的自然语言摘要 |
| PUT /api/profile/ | 例如 {"profile_json": {"偏好": "先给结论"}}，整体替换画像并清除旧摘要 |
| DELETE /api/profile/fields | 例如 {"fields": ["偏好"]}，清空指定顶层字段并清除旧摘要 |

长期记忆默认开启。关闭后仍保留当前会话的短期问答，停止使用画像，关闭期间新增的文本重新开启后也不会进入总结。关闭开关或删除会话不会移除已有画像，清空画像可用 PUT /api/profile/ 提交 {"profile_json": {}}。尚未总结的发言仍可能生成新的画像。

## 模型管理中心

启动后进入 http://127.0.0.1:8000/model-center 。管理页随 FastAPI 提供，支持登录、添加及编辑模型、目录查询、切换和试聊。刷新页面后需重新登录，账号配置和会话选择保存在 PostgreSQL。

### 接入

1. 添加模型，选择类型和协议。服务根地址应包含版本路径，不含具体操作路径、查询参数或凭据。
2. 填写服务商密钥，点击“获取列表”，或手动输入模型 ID、接入点 ID。目录接口不可用时也可以保存。测试连接只请求 GET /models，不能证明有生成权限。
3. 点击“设为默认”修改账号默认项，或在会话中选用模型。文本、图片、视频、记忆总结分别设置。请求指定的 model_id 优先，其次为会话选择、账号默认项、系统默认项。指定模型后会固定在该会话中。停用后要主动切换，删除时会清除对应选择。
4. 切换文本服务商会把后续请求包含的历史、已开启的画像及对应知识库资料发送至新服务商。仅接入可信服务。长期记忆总结模型独立设置。

| 类型 | 协议 | 路径与说明 |
| --- | --- | --- |
| 文本 | openai / ark | /chat/completions，须支持流式响应。温度和最大输出 Token 按模型配置传递 |
| 本地文本 | ollama | 管理员先在 .env 设置 OLLAMA_BASE_URL=http://127.0.0.1:11434/v1，重启后仅允许此地址。无需密钥。开启会向所有登录用户开放该本地服务 |
| 图片 | openai | /images/generations，附图时使用 /images/edits。支持 HTTPS URL 或 b64_json |
| 图片 | ark | /images/generations，使用方舟图片参数和可选参考图 |
| 视频 | ark | /contents/generations/tasks，支持文本和首帧图片。发送 generate_audio=false，需要支持该参数的模型 |

方舟根地址为 https://ark.cn-beijing.volces.com/api/v3 。选择视频时填写账户有权限的模型或接入点 ID。可通过 ARK_VIDEO_API_KEY 和 ARK_VIDEO_MODEL 为系统配置内置视频模型。未配置时仍可使用个人视频模型。只支持以上协议，不提供音频模型。云端使用公网 HTTPS 服务，客户端禁用重定向和环境代理。

### 配置与接口

首次保存自定义云端密钥时，后端默认生成 backend/.model-key。请将此文件与数据库分开保管并单独备份。多实例部署请在录入密钥之前统一设置 MODEL_ENCRYPTION_KEY，可使用 python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())" 生成。替换或丢失密钥将导致原凭据无法解密，需要恢复原密钥或重新录入。编辑时省略 api_key 保留原值，变更地址必须重新提供。开发入口通过 create_all 补建 user_models、model_choices、video_tasks 三张表。

以下接口需要登录。管理接口中的 id 是星流内部编号，model 是服务商模型名称。聊天请求传入的 model_id 使用星流内部编号。

| 接口 | 说明 |
| --- | --- |
| GET /api/models?conversation_id=1 | 查询本人可见模型、账号默认值和当前会话选择，conversation_id 可省略 |
| POST /api/models | 添加配置，示例见下方 |
| PUT /api/models/{id} | 整体更新自定义配置，enabled 控制启用状态 |
| DELETE /api/models/{id} | 删除个人模型，有未结束视频时先查询结果 |
| POST /api/models/discover | 提供 base_url、protocol、api_key，临时读取模型目录 |
| POST /api/models/{id}/test | 验证已保存配置能否获取模型目录 |
| PUT /api/models/default | 提交 {"kind":"text","model_id":"deepseek-v4-flash"}。kind 还可为 image、video、memory |
| PUT /api/models/session/{conversation_id} | 同上，仅限三类生成模型。发送 null 作为 model_id 清除覆盖 |
| POST /api/ai/chat 或 /api/ai/image | 表单增加可选 model_id。图片附图字段为 image，原 SSE 结束格式保持不变 |
| POST /api/knowledge/chat | JSON 增加可选 model_id |
| POST /api/ai/video | 表单字段 message、可选的 conversation_id、model_id、首帧 image。成功返回 202 和 task_id |
| GET /api/ai/video | 查看最近 100 条视频任务，可按 conversation_id 过滤 |
| GET /api/ai/video/{task_id} | 主动查询远端任务，完成时返回 video_url 并写入历史。管理页点击“查询视频任务”获取结果 |

    {
      "name": "我的文本模型",
      "kind": "text",
      "protocol": "openai",
      "provider": "服务商名称",
      "base_url": "https://example.com/v1",
      "model": "服务商模型ID",
      "api_key": "YOUR_API_KEY",
      "temperature": 0.7,
      "max_tokens": 4096,
      "enabled": true
    }

参考图支持 PNG、JPEG、WebP，最大 10 MB。媒体链接由服务商提供，可能过期，请及时保存。删除会话会清除本地任务记录，不会取消服务商任务或费用。实际生成可能收费。
