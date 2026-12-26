import asyncio
import json
import logging
from datetime import timedelta
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_, update
from sqlalchemy.exc import IntegrityError

from core.config import settings

from core.time_utils import utc_now
from models.user_profile import UserProfile
from models.chat_session import ChatConversation
from models.chat_message import ChatMessage
from ai.agent.summary_agent import summary_agent
from services.model_center import resolve
from services.text_provider import using_agent
from ai.promote.promote_list import PROFILE_INPUT_TEMPLATE


class ProfileService:
    """用户画像服务"""

    def get_profile(self, db: Session, user_id: int) -> UserProfile | None:
        """获取用户画像"""
        return db.query(UserProfile).filter(UserProfile.user_id == user_id).first()

    def create_or_update_profile(self, db: Session, user_id: int, profile_json: dict) -> UserProfile:
        """创建或更新用户画像"""
        profile = self.get_profile(db, user_id)
        if profile:
            profile.profile_json = profile_json
            profile.profile_summary = None
            profile.version += 1
        else:
            profile = UserProfile(user_id=user_id, profile_json=profile_json)
            db.add(profile)
        db.commit()
        db.refresh(profile)
        return profile

    def delete_profile_fields(self, db: Session, user_id: int, fields: list[str]) -> UserProfile | None:
        """删除用户画像中的部分字段值（清空为null，不删除字段本身）"""
        profile = self.get_profile(db, user_id)
        if not profile or not profile.profile_json:
            return None
        
        profile.profile_summary = None
        profile.version += 1
        # 重新赋值使 SQLAlchemy 能跟踪 JSON 字段变化。
        profile.profile_json = {
            key: None if key in fields else value
            for key, value in profile.profile_json.items()
        }

        db.commit()
        db.refresh(profile)
        return profile

    async def update_user_memory(
        self, db: Session, user_id: int, *, immediate: bool = False, automatic: bool = False
    ) -> dict:
        """每次处理一批新增文本。自动任务只处理上线后明确允许记忆的消息。"""
        state = ChatMessage.extra["memory"].as_string()
        conditions = [state == "pending"]
        if not automatic:
            # 兼容旧版尚未总结的记录，不自动向模型发送旧聊天内容。
            conditions.append(and_(state.is_(None), ChatConversation.summary_version == 0))
        query = (
            db.query(ChatMessage.id, ChatMessage.conversation_id, ChatMessage.content)
            .join(ChatConversation, ChatMessage.conversation_id == ChatConversation.id)
            .filter(
                ChatConversation.user_id == user_id,
                ChatConversation.memory_enable.is_(True),
                ChatMessage.status == 1,
                ChatMessage.role == "user",
                ChatMessage.message_type == "text",
                ChatMessage.content.isnot(None),
                ChatMessage.content != "",
                or_(*conditions),
            )
        )
        if not immediate and not automatic:
            query = query.filter(ChatConversation.last_message_at < utc_now() - timedelta(days=1))
        rows = query.order_by(ChatMessage.id).limit(50).all()
        if not rows or (automatic and len(rows) < settings.MEMORY_AUTO_MESSAGES):
            return {"message": "没有需要处理的聊天记录", "updated": False}

        batch = []
        budget = 20000
        for row in rows:
            text = row.content[:4000]
            if len(text) > budget:
                break
            batch.append({"id": row.id, "conversation_id": row.conversation_id, "content": text})
            budget -= len(text)
        profile = self.get_profile(db, user_id)
        version = profile.version if profile else None
        prompt = PROFILE_INPUT_TEMPLATE.format(
            old_profile=json.dumps(profile.profile_json if profile else {}, ensure_ascii=False),
            conversation_history=json.dumps(batch, ensure_ascii=False),
        )
        # 等待模型期间不占用数据库连接。
        try:
            model = resolve(db, user_id, "memory")
            db.rollback()
            async with using_agent(summary_agent, model) as agent:
                result = await asyncio.wait_for(agent.arun(prompt, stream=False), timeout=60)
        except Exception as exc:
            logging.getLogger(__name__).warning("画像更新失败，异常类型 %s", type(exc).__name__)
            return {"message": "画像生成失败，请重试", "updated": False}

        try:
            raw = result.content.strip()
            if raw.startswith("```") and raw.endswith("```"):
                raw = raw[3:-3].removeprefix("json").strip()
            output = json.loads(raw)
            fields, summary = output["profile_json"], output["profile_summary"]
            if not isinstance(fields, dict) or not isinstance(summary, str):
                raise TypeError
        except (ValueError, TypeError, KeyError, AttributeError):
            return {"message": "AI输出格式错误", "updated": False}

        # 复核权限、消息状态和画像版本，避免覆盖等待期间的编辑。
        conflict = {"message": "记忆或会话已变化，请重试", "updated": False}
        ids = [item["id"] for item in batch]
        conversation_ids = {item["conversation_id"] for item in batch}
        locked = (
            query.with_entities(ChatMessage).filter(ChatMessage.id.in_(ids))
            .order_by(ChatMessage.id).with_for_update().all()
        )
        if len(locked) != len(ids):
            db.rollback()
            return conflict
        for msg in locked:
            msg.extra = {**(msg.extra or {}), "memory": "done"}
        if version is None:
            db.add(UserProfile(user_id=user_id, profile_json=fields, profile_summary=summary))
        else:
            changed = db.execute(
                update(UserProfile)
                .where(UserProfile.user_id == user_id, UserProfile.version == version)
                .values(profile_json=fields, profile_summary=summary, version=version + 1)
            )
            if changed.rowcount != 1:
                db.rollback()
                return conflict
        try:
            db.flush()
            # 还有待处理的旧消息时保留旧标志，以便下批继续。
            if not automatic:
                remaining = query.with_entities(ChatMessage.conversation_id).filter(
                    ChatMessage.conversation_id.in_(conversation_ids)
                ).distinct().all()
                finished = conversation_ids - {row.conversation_id for row in remaining}
                db.query(ChatConversation).filter(
                    ChatConversation.id.in_(finished), ChatConversation.user_id == user_id
                ).update({"summary_version": 1}, synchronize_session=False)
            db.commit()
        except IntegrityError:
            db.rollback()
            return conflict
        profile = self.get_profile(db, user_id)
        return {
            "message": "用户记忆更新成功",
            "updated": True,
            "processed_conversations": len(conversation_ids),
            "processed_messages": len(batch),
            "profile": {
                "profile_json": profile.profile_json,
                "profile_summary": profile.profile_summary,
                "version": profile.version,
            },
        }


async def refresh_memory(bind, user_id: int):
    """流式响应结束后独立提交画像，失败时保留待处理标记。"""
    try:
        with Session(bind) as db:
            await ProfileService().update_user_memory(db, user_id, automatic=True)
    except Exception as exc:
        logging.getLogger(__name__).warning("后台记忆更新失败，异常类型 %s", type(exc).__name__)
