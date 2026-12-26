<div align="center">

<img src="frontend/public/novaflow.png" width="84" alt="星流标志">

# 星流 NovaFlow

**让智能自由流动，让记忆持续生长。**

一个可以自己部署的中文 AI 创作空间，串起多轮对话、资料检索、图像创作与长期记忆。

[功能展示](#功能展示) · [页面截图](#页面截图) · [本地部署](#本地部署) · [接入模型](#接入模型) · [服务器部署](#服务器部署) · [常见问题](#常见问题)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/night.jpg">
  <img src="docs/screenshots/workspace.jpg" alt="星流创作空间，包含对话、生图、查资料、模型选择和最近创作">
</picture>

## 项目介绍

星流从一个很日常的问题开始。昨天聊了一半的想法，今天换了模型，还能接着写吗？

你可以从历史对话回到原稿，为这次讨论换一个模型，选几份资料核对细节，再把喜欢的段落带到生图输入框。对话、知识库和长期记忆分开管理，方便你决定这次创作需要哪些上下文。

前端使用 React 19、TypeScript、Vite 和 Tailwind CSS。后端使用 FastAPI、SQLAlchemy 和 PostgreSQL，通过 SSE 逐段返回文字。账号、会话和模型配置保存在自己的数据库中。调用云端模型或智谱知识库时，相应的请求内容会发送给服务商。

## 功能展示

| 想做什么 | 在星流里怎么做 |
| --- | --- |
| 写一篇初稿 | 在「创作空间」展开输入框，用 Shift + Enter 换行。回答生成时可以向上翻阅，再回到最新内容。 |
| 让回答参考自己的文档 | 在「知识库」新建资料库、上传文档并测试检索。回到「查资料」，为本轮问题指定资料库或文档。 |
| 把文字变成画面 | 在回答下点「用这段话生图」，修改描述后再发送。已有草稿时可追加文字，也可以上传参考图。 |
| 继续未完成的工作 | 在「历史对话」按标题搜索、重命名或重新打开会话。删除会话后，已有的记忆摘要可能仍保留相关内容。 |
| 回顾偏好 | 在「长期记忆」阅读摘要或手动请求更新。摘要由模型整理，可能遗漏或过时。 |
| 切换模型 | 在「模型中心」分用途设置账号默认模型，也可以只切换当前会话的模型。[配置说明](frontend/docs/MODELS.md) |
| 生成视频 | 网页可配置视频模型。通过 `POST /api/ai/video` 提交文字或首帧图片，再用 `GET /api/ai/video/{task_id}` 查询结果。[接口说明](backend/README.md) |

## 页面截图

以「山间小屋的绘本分镜」为例，先用对话梳理三个镜头，再挑一段改成插画描述。本文截图来自实际前端，使用模拟会话和模型目录，未调用付费生成服务。

![绘本分镜对话，展示三幕文字和回答下的生图操作](docs/screenshots/chat.jpg)

<table>
<tr><th width="72%">模型中心</th><th>手机端 · 夜间</th></tr>
<tr>
<td valign="top"><a href="docs/screenshots/models.jpg"><img src="docs/screenshots/models.jpg" alt="分别选择对话、图像、视频和长期记忆摘要模型"></a><br><br>在同一个页面管理内置模型和个人模型。选择模型前，先确认服务商支持所需的输入和输出类型。</td>
<td><a href="docs/screenshots/mobile.jpg"><img src="docs/screenshots/mobile.jpg" alt="手机端夜间创作空间及最近创作"></a></td>
</tr>
</table>

查看原图 · [日间创作空间](docs/screenshots/workspace.jpg) · [夜间创作空间](docs/screenshots/night.jpg)

## 本地部署

首次运行需要 Git、Python 3.12、Node.js 22.12 或更高的 22.x 版本、npm，以及已启动的 PostgreSQL（含 `psql`）。先用空库启动，确认能注册和登录，再按需接入模型。

### 1. 下载项目

```bash
git clone https://github.com/Whiteboard007/NovaFlow.git
cd NovaFlow
```

| 目录 | 内容 |
| --- | --- |
| [frontend](frontend) | 网页、路由、组件、接口客户端和静态资源 |
| [backend](backend) | API、模型适配、数据库模型、迁移和测试 |
| [frontend/docs](frontend/docs) | [产品理念](frontend/docs/PHILOSOPHY.md)与模型操作指南 |

### 2. 准备 PostgreSQL

Windows 可打开 SQL Shell，使用管理员账号连接 `postgres` 库，或运行 `psql -U postgres -d postgres`。Linux 本机安装通常可用 `sudo -u postgres psql`。在 **psql** 内依次执行，按提示为应用账号设置密码。

```sql
CREATE ROLE novaflow LOGIN;
\password novaflow
CREATE DATABASE xingliu OWNER novaflow;
\q
```

在终端验证应用账号能连接。已有数据库请先备份，跳过创建同名账号和数据库的命令。

```bash
psql -h 127.0.0.1 -p 5432 -U novaflow -d xingliu -c "SELECT current_user, current_database();"
```

### 3. 安装后端

从仓库根目录开始，按系统选择一组命令。Windows 示例直接调用虚拟环境里的 Python，无需更改脚本执行策略。

**Windows PowerShell**

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
```

**Linux / macOS**

```bash
cd backend
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
test -f .env || cp .env.example .env
chmod 600 .env
.venv/bin/python -c "import secrets; print(secrets.token_urlsafe(48))"
```

打开 `backend/.env`，对照下表修改 [配置模板](backend/.env.example)。请保留其他配置项。最后一条命令生成的随机值只用于本地 `SECRET_KEY`，不要提交到 Git。

| 变量 | 首次部署建议 |
| --- | --- |
| `DB_HOST` / `DB_PORT` | 本机 PostgreSQL 使用 `127.0.0.1` 和 `5432` |
| `DB_USER` / `DB_PASSWORD` | `novaflow` 和第 2 步设置的密码 |
| `DB_NAME` | `xingliu` |
| `SECRET_KEY` | 填入刚生成的随机值，重启时保持不变 |
| `ALGORITHM` / `ACCESS_TOKEN_EXPIRE_MINUTES` | 模板默认 `HS256` 和 `60` 分钟 |
| `MEMORY_AUTO_MESSAGES` | 默认 `5`。初次体验建议设为 `0`，关闭自动摘要，保留手动更新 |
| `CHAT_HISTORY_TURNS` / `CHAT_HISTORY_CHARS` | 默认最多 6 轮、12000 字符，任一为 0 时不携带历史正文 |

### 4. 启动后端与前端

**终端 A** 留在 `backend` 目录，按系统运行其中一条命令。

```powershell
# Windows
.\.venv\Scripts\python.exe main.py
```

```bash
# Linux / macOS
.venv/bin/python main.py
```

打开 [后端首页](http://127.0.0.1:8000/)，应看到 `{"msg":"backend running"}`。[交互式 API 文档](http://127.0.0.1:8000/docs)列出了请求参数。启动时会创建缺失的数据表，已有表的字段变更需要单独审查 [Alembic 迁移](backend/alembic/versions)。

**终端 B** 从仓库根目录运行以下命令。Windows PowerShell 如果限制 `npm.ps1`，可改用 `npm.cmd`。

```bash
cd frontend
npm ci
npm run dev
```

打开终端显示的网址，通常是 [http://localhost:5173](http://localhost:5173)。Vite 把 `/api` 请求转发到本机 8000 端口。注册账号、登录，打开「模型中心」。此时可以检查页面和账号功能，生成内容还需要可用模型。

## 接入模型

**只体验对话**可以登录后打开「模型中心 → 添加模型」，选择文本类型和服务商协议，填入服务根地址、API Key 和模型 ID。保存后将它设为「对话与查资料」的默认模型。发送一句简短的问题，确认回复逐段出现，再刷新页面检查历史记录。

**测试连接**只读取模型目录，不能确认生成权限、余额或模型用途。真实请求可能计费。云端密钥只在后端配置或通过模型中心填写，不要放进前端源码或 `VITE_*` 变量。

| 需要的能力 | 服务端可选配置 |
| --- | --- |
| 内置 DeepSeek 对话与摘要 | `DEEPSEEK_API_KEY` |
| 内置智谱文本模型 | `ZHIPU_AI_API_KEY` |
| 智谱知识库上传与检索 | `ZHIPU_API_KEY`，问答还需要可用的文本模型 |
| 火山方舟内置生图 | `DOUBAO_IMAGE_API_KEY` |
| 火山方舟内置视频 | 同时设置 `ARK_VIDEO_API_KEY` 和 `ARK_VIDEO_MODEL`，使用已开通的视频模型或接入点 ID |
| 本机 Ollama 文本模型 | 设置 `OLLAMA_BASE_URL=http://127.0.0.1:11434/v1`，在模型中心选择 Ollama 并填写本机已有的模型名。该服务会向登录用户开放 |

修改 `.env` 后重启后端。方舟根地址填 `https://ark.cn-beijing.volces.com/api/v3`，不要追加 `/images/generations` 或视频任务路径。Seedream 用于图片，Seedance 用于视频。

> **记忆与费用**　自动摘要开启后，符合条件的用户消息累计到阈值，可能触发额外的文本模型调用。摘要模型单独设置。手动更新默认处理超过一天未活跃且允许记忆的会话。[记忆更新规则](backend/README.md#多轮对话与长期记忆)

## 服务器部署

以下示例面向单台 Linux 服务器，使用 systemd 持续运行 FastAPI，由 Caddy 提供 HTTPS、前端静态文件和同域 API 转发。假设已安装上述运行环境、PostgreSQL 和 [Caddy](https://caddyserver.com/docs/install)，并将域名解析到服务器。只对外开放必要端口，Web 服务使用 80 和 443，数据库与 8000 端口留在内网或本机。

### 1. 安装与构建

在全新服务器上用具有 sudo 权限的部署账号执行。先按本地部署第 2 步建库。以下示例用独立账号运行后端，部署账号负责构建前端。

```bash
sudo useradd --system --user-group --create-home --home-dir /var/lib/novaflow --shell /usr/sbin/nologin novaflow
sudo install -d -o "$USER" -m 755 /opt/novaflow
git clone https://github.com/Whiteboard007/NovaFlow.git /opt/novaflow
cd /opt/novaflow/backend
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
sudo install -o root -g novaflow -m 640 .env.example .env
.venv/bin/python -c "import secrets; print(secrets.token_urlsafe(48))"
.venv/bin/python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
sudoedit /opt/novaflow/backend/.env
```

以上安装 `.env` 的命令仅用于首次部署。填写数据库连接参数，把两行输出依次填入 `SECRET_KEY` 和 `MODEL_ENCRYPTION_KEY`，去掉相应行开头的 `#`。服务账号需要能读取文件。若迁移现有数据，沿用原来的模型加密密钥。

```bash
cd /opt/novaflow/frontend
npm ci
npm run build
sudo install -d -m 755 /srv/novaflow
sudo cp -R dist/. /srv/novaflow/
```

### 2. 配置 systemd

将以下内容保存为 `/etc/systemd/system/novaflow.service`。后端会从自己的目录读取 `.env`。

```ini
[Unit]
Description=NovaFlow API
After=network.target postgresql.service

[Service]
User=novaflow
Group=novaflow
WorkingDirectory=/opt/novaflow/backend
ExecStart=/opt/novaflow/backend/.venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 8000
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now novaflow
sudo systemctl status novaflow --no-pager
curl -fsS http://127.0.0.1:8000/
```

### 3. 配置 HTTPS 和反向代理

个人部署建议先限制访问。项目提供注册接口，开放注册可能让陌生用户消耗你配置的内置模型额度。以下示例关闭公网注册。首次注册可从自己的电脑建立 SSH 隧道，连接远端后端，并在本机打开 `http://127.0.0.1:18000/docs`，使用 `POST /api/user/register` 注册。将命令中的用户名和主机替换为实际值。

```bash
ssh -N -L 18000:127.0.0.1:8000 user@your-server
```

将下方站点块加入 `/etc/caddy/Caddyfile`，替换示例域名。仅发布 `dist` 的内容，保留 API 路径前缀。`try_files` 用于直接访问或刷新前端路由，`flush_interval` 让流式回复及时显示。参考 [Caddy 单页应用配置](https://caddyserver.com/docs/caddyfile/patterns)和[反向代理文档](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)。

```caddyfile
flow.example.com {
    @register path /api/user/register /api/user/register/
    route {
        respond @register 403
        handle /api/* {
            reverse_proxy 127.0.0.1:8000 {
                flush_interval -1
            }
        }
        handle {
            root * /srv/novaflow
            try_files {path} /index.html
            file_server
        }
    }
}
```

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl enable --now caddy
sudo systemctl reload caddy
curl -I https://flow.example.com/
curl -i https://flow.example.com/api/models
```

首页应返回 200，未登录访问模型接口应返回 401。使用已注册账号登录，刷新 `/history` 检查路由，再验证对话逐段输出。对私有实例，建议额外使用 VPN 或网关访问控制。

### 4. 更新与备份

- 更新前备份 PostgreSQL、`backend/.env` 和模型加密密钥。未设置 `MODEL_ENCRYPTION_KEY` 时，后端首次加密个人密钥会生成 `backend/.model-key`。丢失它会导致已保存的密钥无法解密。备份应放在网站目录和 Git 仓库之外。
- 在 `/opt/novaflow` 执行 `git pull --ff-only`，检查迁移脚本和配置变化。更新后端依赖并完成所需迁移后，运行 `sudo systemctl restart novaflow`。前端重新执行第 1 步的构建和静态文件复制命令。
- 服务启动失败时，用 `sudo journalctl -u novaflow -n 80 --no-pager` 查看日志。分享日志前请移除凭据和私人内容。

## 常见问题

| 现象 | 先检查什么 |
| --- | --- |
| 后端启动时报数据库连接错误 | 先用第 2 步的 `psql` 命令测试，确认账号是新库的所有者，并核对 `backend/.env` 的端口和密码。 |
| 网页能打开，接口返回 502 | 在服务器访问 `http://127.0.0.1:8000/`。确认后端在运行，代理保留了 `/api` 前缀。 |
| 模型目录读取失败 | 从后端所在机器检查 DNS、服务根地址与密钥。若代理把云端域名映射到 `198.18.x.x` 等非公网地址，模型客户端可能拒绝连接。让该域名解析到真实公网地址。 |
| 测试连接通过，生成仍失败 | 核对模型用途、生成权限、额度和接入点 ID。方舟生图地址不要重复拼接接口路径。 |
| 上传参考图失败 | 生图和视频首帧支持 PNG、JPEG、WebP，单张上限 10 MB。检查反向代理是否设置了更小的请求体限制。 |
| 刚聊完，记忆没有变化 | 核对摘要模型、会话记忆开关和自动更新阈值。手动更新也受会话活跃时间限制。 |

## 开发与验证

在 `frontend` 运行 `npm run lint` 和 `npm run build`。在已配置的 `backend` 虚拟环境中运行 `python -m unittest discover -s tests -v`。后端测试使用内存 SQLite 和模拟模型，部分用例会检查内置模型是否已配置。在独立测试环境中可为 `DEEPSEEK_API_KEY`、`DOUBAO_IMAGE_API_KEY`、`ARK_VIDEO_API_KEY` 和 `ARK_VIDEO_MODEL` 设置非空测试占位值。

[产品理念](frontend/docs/PHILOSOPHY.md) · [后端接口](backend/README.md) · [模型中心](frontend/docs/MODELS.md) · [反馈问题](https://github.com/Whiteboard007/NovaFlow/issues)

## 开源许可

星流的原创代码采用 [零条款 BSD 许可证（0BSD）](LICENSE)。你可以自由使用、复制、修改和分发这些代码，包括用于商业产品或闭源项目，无需署名。软件按原样提供，不提供任何担保。

第三方依赖、图标和其他第三方素材仍适用各自的许可。使用外部模型服务时，请遵守相应服务商的条款。
