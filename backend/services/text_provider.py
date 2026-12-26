"""按请求构建模型客户端，避免不同账号共享密钥和模型参数。"""
from contextlib import asynccontextmanager

from agno.agent import Agent
from agno.models.openai import OpenAILike
from openai import AsyncOpenAI

from services.provider_http import client_for


@asynccontextmanager
async def using_agent(template, model):
    if model is None or model.id == "deepseek-v4-flash":
        yield template
        return
    async with client_for(model) as http:
        key = model.key or "ollama"
        sdk = AsyncOpenAI(api_key=key, base_url=model.base_url, http_client=http, max_retries=0)
        llm = OpenAILike(
            id=model.model, api_key=key, base_url=model.base_url, async_client=sdk,
            temperature=model.temperature, max_tokens=model.max_tokens,
        )
        yield Agent(
            model=llm, description=template.description, instructions=template.instructions,
            markdown=template.markdown, telemetry=False,
        )


async def stream_text(template, model, messages, uid, cid):
    async with using_agent(template, model) as agent:
        async for chunk in agent.arun(
            messages, user_id=str(uid), session_id=str(cid), stream=True, stream_events=True
        ):
            yield chunk
