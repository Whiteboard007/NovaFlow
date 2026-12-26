"""只使用内存数据库和模拟模型，不访问真实业务数据。"""
import json
from datetime import timedelta

import httpx
from cryptography.fernet import Fernet
from services.provider_http import ProviderTransport
from services.model_center import cipher
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import AsyncMock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from api.router import api_router
from core.config import settings
from core.postgresql import get_db
from core.security import create_access_token
from core.time_utils import utc_now
from models import UserModel, ModelChoice, VideoTask, ChatConversation, ChatMessage, UserProfile, User


def headers(user):
    token = create_access_token({"sub": str(user)})
    return {"Authorization": f"Bearer {token}"}


class ApiCase(TestCase):
    def setUp(self):
        auto = patch.object(settings, "MEMORY_AUTO_MESSAGES", 0)
        auto.start()
        self.addCleanup(auto.stop)
        self.engine = create_engine(
            "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
        )
        self.addCleanup(self.engine.dispose)
        for model in (ChatConversation, ChatMessage, UserProfile, User, UserModel, ModelChoice, VideoTask):
            model.__table__.create(self.engine)

        def session():
            with Session(self.engine) as db:
                yield db

        app = FastAPI()
        app.include_router(api_router, prefix="/api")
        app.dependency_overrides[get_db] = session
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.client.headers.update(headers(1))
        response = self.client.post("/api/history/session?user_id=2")
        self.assertEqual(response.json()["user_id"], 1)
        self.cid = response.json()["id"]
        self.path = f"/api/history/session/{self.cid}"
        self.message = dict(conversation_id=self.cid, role="user", message_type="text", content="问题")


class ConversationTests(ApiCase):
    def test_authentication(self):
        self.client.headers.clear()
        self.assertEqual(self.client.post("/api/history/session?user_id=1").status_code, 401)
        self.assertEqual(self.client.get(self.path).status_code, 401)
        self.assertEqual(self.client.post("/api/history/message", params=self.message).status_code, 401)
        self.assertEqual(self.client.get(self.path, headers=headers("非法")).status_code, 401)

    def test_isolation(self):
        self.client.headers.update(headers(2))
        data = {"conversation_id": self.cid, "message": "问题"}
        self.assertEqual(self.client.get("/api/history/sessions").json(), [])
        for method, path, kwargs in [
            ("GET", self.path, {}),
            ("PUT", self.path + "/title", {"json": {"title": "修改"}}),
            ("DELETE", self.path, {}),
            ("POST", "/api/history/message", {"params": self.message}),
            ("POST", "/api/ai/chat", {"data": data}),
            ("POST", "/api/ai/image", {"data": data}),
            ("POST", "/api/knowledge/chat", {"json": data}),
        ]:
            with self.subTest(path=path, method=method):
                self.assertEqual(self.client.request(method, path, **kwargs).status_code, 403)
        self.assertEqual(self.client.get("/api/history/session/999").status_code, 404)
        self.assertEqual(self.client.get(self.path, headers=headers(1)).json(), [])

    def test_validation(self):
        for title in (" ", "字" * 256):
            self.assertEqual(self.client.put(self.path + "/title", json={"title": title}).status_code, 422)
        for role in ("system", "assistant"):
            response = self.client.post("/api/history/message", params=dict(self.message, role=role))
            self.assertEqual(response.status_code, 422)

    def test_stream(self):
        async def events(*args, **kwargs):
            yield SimpleNamespace(event="ToolCallCompleted", content="工具信息")
            yield SimpleNamespace(event="RunContent", content="回")
            yield SimpleNamespace(event="RunContent", content="答")
            yield SimpleNamespace(event="RunCompleted", content="回答")

        second = self.client.post("/api/history/session").json()["id"]
        # 设定初始时间，避免系统时钟精度影响排序测试。
        with Session(self.engine) as db:
            db.get(ChatConversation, self.cid).last_message_at = utc_now() - timedelta(days=2)
            db.get(ChatConversation, second).last_message_at = utc_now() - timedelta(days=1)
            db.commit()
        self.assertEqual(self.client.get("/api/history/sessions").json()[0]["id"], second)
        with patch("services.ai_services.chat_agent") as agent:
            agent.arun.side_effect = events
            response = self.client.post("/api/ai/chat", data={"message": "问题", "conversation_id": self.cid})
        self.assertIn(f"[DONE]conversation_id={self.cid}", response.text)
        history = self.client.get(self.path).json()
        self.assertEqual([row["content"] for row in history], ["回答", "问题"])
        first = self.client.get("/api/history/sessions").json()[0]
        self.assertEqual((first["id"], first["message_count"]), (self.cid, 2))

    def test_profile_fields(self):
        self.client.put("/api/profile/", json={"profile_json": {"a": 1, "b": 2}})
        self.client.request("DELETE", "/api/profile/fields", json={"fields": ["a"]})
        self.assertEqual(self.client.get("/api/profile/").json()["profile_json"], {"a": None, "b": 2})

    def test_summary_retry(self):
        self.client.post("/api/history/message", params=self.message)
        with Session(self.engine) as db:
            db.get(ChatConversation, self.cid).last_message_at = utc_now() - timedelta(days=2)
            db.commit()
        with patch("services.profile_service.summary_agent") as agent:
            agent.arun = AsyncMock(side_effect=[
                SimpleNamespace(content="{}"),
                SimpleNamespace(content='{"profile_json": {"a": 1}, "profile_summary": "摘要"}'),
            ])
            for expected in (False, True, False):
                response = self.client.post("/api/profile/update-memory")
                self.assertEqual(response.json()["updated"], expected)
            self.assertEqual(agent.arun.await_count, 2)

    def test_stream_interruption(self):
        async def interrupted(*args, **kwargs):
            yield SimpleNamespace(event="RunContent", content="部分回复")
            raise RuntimeError("内部错误详情")

        with patch("services.ai_services.chat_agent") as agent, self.assertLogs("services.ai_services"):
            agent.arun.side_effect = interrupted
            response = self.client.post("/api/ai/chat", data={"message": "问题", "conversation_id": self.cid})
        self.assertIn("RunError", response.text)
        self.assertTrue(response.text.endswith("\n\n"))
        self.assertNotIn("内部错误详情", response.text)
        self.assertNotIn("[DONE]", response.text)
        self.assertEqual([m["role"] for m in self.client.get(self.path).json()], ["user"])

    def test_disabled_memory(self):
        self.client.post("/api/history/message", params=self.message)
        with Session(self.engine) as db:
            conv = db.get(ChatConversation, self.cid)
            conv.memory_enable = False
            conv.last_message_at = utc_now() - timedelta(days=2)
            db.commit()
        with patch("services.profile_service.summary_agent") as agent:
            response = self.client.post("/api/profile/update-memory")
            self.assertFalse(response.json()["updated"])
            agent.arun.assert_not_called()

    def test_registration_and_login(self):
        self.client.headers.clear()
        account = {"username": "测试", "password": "示例密码"}
        url = "/api/user/register"
        self.assertEqual(self.client.post(url, json=dict(account, password="字" * 25)).status_code, 422)
        self.assertEqual(self.client.post(url, json=account).status_code, 200)
        self.assertEqual(self.client.post(url, json=account).status_code, 409)
        response = self.client.post("/api/user/login", json=account)
        token = response.json()["access_token"]
        session = self.client.post("/api/history/session", headers={"Authorization": f"Bearer {token}"})
        self.assertEqual(session.json()["user_id"], 1)

    @staticmethod
    async def reply(*args, **kwargs):
        yield SimpleNamespace(event="RunContent", content="星流回答")

    def ask(self, text, cid=None):
        data = {"message": text, "conversation_id": cid or self.cid}
        result = self.client.post("/api/ai/chat", data=data)
        self.assertIn("[DONE]", result.text)

    def test_turns_and_knowledge(self):
        with patch("services.ai_services.chat_agent") as agent, patch(
            "services.ai_services.knowledge_agent"
        ) as knowledge, patch.object(settings, "CHAT_HISTORY_TURNS", 1):
            agent.arun.side_effect = knowledge.arun.side_effect = self.reply
            self.ask("第一轮")
            self.ask("第二轮")
            self.assertEqual(agent.arun.call_args.args[0], [
                {"role": "user", "content": "第一轮"},
                {"role": "assistant", "content": "星流回答"},
                {"role": "user", "content": "第二轮"},
            ])
            self.client.post("/api/knowledge/chat", json={"conversation_id": self.cid, "message": "第三轮"})
            messages = knowledge.arun.call_args.args[0]
            self.assertEqual([msg["content"] for msg in messages], ["第二轮", "星流回答", "第三轮"])
            with patch.object(settings, "CHAT_HISTORY_CHARS", 2):
                self.ask("新问题")
                self.assertEqual(agent.arun.call_args.args[0], [{"role": "user", "content": "新问题"}])

    def test_profile_isolation(self):
        self.client.put("/api/profile/", json={"profile_json": {"偏好": "简洁"}})
        self.client.put("/api/profile/", headers=headers(2), json={"profile_json": {"偏好": "其他用户"}})
        other = self.client.post("/api/history/session").json()["id"]
        with patch("services.ai_services.chat_agent") as agent:
            agent.arun.side_effect = self.reply
            self.ask("会话甲")
            self.ask("会话乙", other)
            messages = agent.arun.call_args.args[0]
            self.assertEqual(len(messages), 1)
            self.assertIn("简洁", messages[0]["content"])
            self.assertNotIn("其他用户", str(messages))
            self.assertNotIn("会话甲", str(messages))
            self.assertEqual(self.client.get(self.path).json()[1]["content"], "会话甲")

    def test_memory_switch(self):
        self.client.put("/api/profile/", json={"profile_json": {"昵称": "小星"}})
        url = self.path + "/memory"
        off = {"memory_enable": False}
        self.assertEqual(self.client.put(url, json=off, headers=headers(2)).status_code, 403)
        self.assertFalse(self.client.put(url, json=off).json()["memory_enable"])
        with patch("services.ai_services.chat_agent") as agent:
            agent.arun.side_effect = self.reply
            self.ask("临时信息")
            self.ask("上一句是什么")
            messages = agent.arun.call_args.args[0]
            self.assertNotIn("小星", str(messages))
            self.assertIn("临时信息", str(messages))
        self.client.put(url, json={"memory_enable": True})
        with patch("services.profile_service.summary_agent") as summary:
            result = self.client.post("/api/profile/update-memory?immediate=true")
            self.assertFalse(result.json()["updated"])
            summary.arun.assert_not_called()

    def test_auto_and_incremental_memory(self):
        with patch("services.ai_services.chat_agent") as agent, patch(
            "services.profile_service.summary_agent"
        ) as summary, patch.object(settings, "MEMORY_AUTO_MESSAGES", 2):
            agent.arun.side_effect = self.reply
            summary.arun = AsyncMock(return_value=SimpleNamespace(
                content='{"profile_json": {"偏好": "精简回答"}, "profile_summary": "喜欢简洁"}'
            ))
            self.ask("我喜欢短句")
            summary.arun.assert_not_awaited()
            self.ask("少用套话")
            summary.arun.assert_awaited_once()
            self.assertNotIn("星流回答", summary.arun.await_args.args[0])
            other = self.client.post("/api/history/session").json()["id"]
            self.ask("解释一下", other)
            self.assertIn("精简回答", str(agent.arun.call_args.args[0]))
            result = self.client.post("/api/profile/update-memory?immediate=true").json()
            self.assertEqual(result["processed_messages"], 1)
            self.assertNotIn("少用套话", summary.arun.await_args.args[0])
            self.assertEqual(result["profile"]["version"], 2)

    def test_manual_edit_wins(self):
        self.client.put("/api/profile/", json={"profile_json": {"偏好": "旧值"}})
        self.client.post("/api/history/message", params=self.message)

        async def edit_during_summary(*args, **kwargs):
            with Session(self.engine) as db:
                profile = db.query(UserProfile).filter_by(user_id=1).one()
                profile.profile_json = {"偏好": "手动修改"}
                profile.version += 1
                db.commit()
            return SimpleNamespace(content='{"profile_json": {}, "profile_summary": "过期"}')

        with patch("services.profile_service.summary_agent") as agent:
            agent.arun = edit_during_summary
            result = self.client.post("/api/profile/update-memory?immediate=true")
            self.assertFalse(result.json()["updated"])
            self.assertEqual(self.client.get("/api/profile/").json()["profile_json"], {"偏好": "手动修改"})

class ModelTests(ApiCase):
    def setUp(self):
        super().setUp()
        cipher.cache_clear()
        key = patch.object(settings, "MODEL_ENCRYPTION_KEY", Fernet.generate_key().decode())
        key.start()
        self.addCleanup(key.stop)
        self.addCleanup(cipher.cache_clear)
        self.data = dict(name="我的模型", kind="text", provider="测试", model="example-v1",
                         api_key="secret-for-tests", base_url="https://example.com/v1")
        self.mid = self.add(self.data)
        self.calls = []

        async def respond(transport, request):
            self.calls.append(request)
            path = request.url.path
            if path.endswith("/chat/completions"):
                event = {"id": "chat-1", "object": "chat.completion.chunk", "created": 1, "model": "example-v1",
                         "choices": [{"index": 0, "delta": {"role": "assistant", "content": "模型回答"}}]}
                return httpx.Response(200, headers={"content-type": "text/event-stream"},
                                      text="data: " + json.dumps(event) + "\n\ndata: [DONE]\n\n")
            if path.endswith("/models"):
                return httpx.Response(200, json={"data": [{"id": "example-v1"}]})
            if path.endswith("/images/generations") or path.endswith("/images/edits"):
                return httpx.Response(200, json={"data": [{"url": "https://example.com/image.png"}]})
            if path.endswith("/tasks"):
                return httpx.Response(200, json={"id": "job-1"})
            if path.endswith("/tasks/job-1"):
                return httpx.Response(200, json={"status": "succeeded", "content": {"video_url": "https://example.com/v.mp4"}})
            raise AssertionError(path)

        self.transport = patch.object(ProviderTransport, "handle_async_request", respond)
        self.transport.start()
        self.addCleanup(self.transport.stop)

    def add(self, data):
        response = self.client.post("/api/models", json=data)
        self.assertEqual(response.status_code, 201, response.text)
        self.assertNotIn("secret-for-tests", response.text)
        return response.json()["id"]

    def test_catalog(self):
        path = "/api/models/" + self.mid
        with Session(self.engine) as db:
            model = db.get(UserModel, self.mid)
            self.assertNotIn("secret-for-tests", str(model.config) + model.encrypted_key)
        other = headers(2)
        self.assertNotIn(self.mid, self.client.get("/api/models", headers=other).text)
        self.assertEqual(self.client.delete(path, headers=other).status_code, 404)
        self.assertEqual(self.client.post(path + "/test", headers=other).status_code, 404)
        self.assertTrue(self.client.post(path + "/test").json()["available"])
        self.assertEqual(self.calls[0].headers["authorization"], "Bearer secret-for-tests")
        changed = dict(self.data, base_url="https://other.example/v1")
        del changed["api_key"]
        self.assertEqual(self.client.put(path, json=changed).status_code, 422)
        self.assertEqual(self.client.put(path, json=dict(self.data, enabled=False)).status_code, 200)
        self.assertEqual(self.client.post("/api/ai/chat", data={"message":"问题","model_id":self.mid}).status_code, 409)
        self.assertEqual(self.client.delete(path).status_code, 200)

    def test_discovery(self):
        payload = {"base_url": self.data["base_url"], "api_key": self.data["api_key"]}
        response = self.client.post("/api/models/discover", json=payload)
        self.assertEqual(response.json()["models"], ["example-v1"])
        with Session(self.engine) as db:
            self.assertEqual(db.query(UserModel).count(), 1)

    def test_actual_chat_switch(self):
        data = {"message": "你好", "conversation_id": self.cid}
        response = self.client.post("/api/ai/chat", data=dict(data, model_id=self.mid))
        self.assertIn("模型回答", response.text)
        self.assertEqual(json.loads(self.calls[0].content)["model"], "example-v1")
        self.assertEqual(self.calls[0].url.path, "/v1/chat/completions")
        self.assertIn("模型回答", self.client.post("/api/ai/chat", data=data).text)
        self.assertEqual(len(self.calls), 2)
        self.assertEqual(self.client.post("/api/ai/chat", headers=headers(2), data={
            "message": "问题", "model_id": self.mid}).status_code, 404)
        self.assertEqual(self.client.put("/api/models/default", json={"kind":"memory","model_id":self.mid}).status_code, 200)
        self.assertEqual(self.client.put(f"/api/models/session/{self.cid}", json={
            "kind":"text", "model_id":None}).json()["text"], "deepseek-v4-flash")

    def test_media(self):
        image = self.add(dict(self.data, kind="image"))
        video = self.add(dict(self.data, kind="video", protocol="ark"))
        payload = {"conversation_id":self.cid, "message":"星空", "model_id":image}
        self.assertIn("image.png", self.client.post("/api/ai/image", data=payload).text)
        self.assertEqual(self.client.post("/api/ai/video", data=payload).status_code, 422)
        payload["model_id"] = video
        result = self.client.post("/api/ai/video", data=payload, files={"image":("a.jpg", bytes.fromhex("ffd8ff00"))})
        self.assertEqual(result.status_code, 202, result.text)
        body = json.loads(self.calls[-1].content)
        self.assertFalse(body["generate_audio"])
        self.assertEqual(body["content"][1]["role"], "first_frame")
        url = "/api/ai/video/" + result.json()["task_id"]
        self.assertEqual(self.client.get(url, headers=headers(2)).status_code, 404)
        self.assertEqual(self.client.delete("/api/models/"+video).status_code, 409)
        for _ in range(2):
            self.assertEqual(self.client.get(url).json()["status"], "succeeded")
        history = self.client.get(self.path).json()
        self.assertEqual(sum(m["message_type"] == "video_result" for m in history), 1)
        self.assertEqual(self.client.get("/api/models", params={"conversation_id":self.cid}).json()["selected"]["image"], image)

    def test_address_rules(self):
        self.assertEqual(self.client.post("/api/models", json=dict(self.data, kind="audio")).status_code, 422)
        self.assertEqual(self.client.post("/api/models", json=dict(self.data, base_url="http://localhost")).status_code, 422)
        self.transport.stop()
        mid = self.add(dict(self.data, base_url="https://127.0.0.1"))
        with patch.object(httpx.AsyncHTTPTransport, "handle_async_request") as transport:
            self.assertEqual(self.client.post("/api/models/"+mid+"/test").status_code, 502)
            transport.assert_not_called()
