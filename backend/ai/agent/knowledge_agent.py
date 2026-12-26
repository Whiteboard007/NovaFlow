# from ..ai_models import glm_45_air,deepseek_v4_flash
from ai.ai_models import deepseek_v4_flash
from ai.tools.knowledge import knowledge_retrieve as KnowledgeTool
# from ..tools.knowledge import ZhipuKnowledgeTool as KnowledgeTool
from agno.agent import Agent


knowledge_agent = Agent(
    name='knowledge_agent',
    model=deepseek_v4_flash,
    # db=db,
    description='一个知识库回答智能助手',
    tools=[KnowledgeTool],
    instructions=[
        "结合历史问答理解当前问题。只使用本轮指定的知识库和文档范围，未指定时直接回答。",
        "历史偏好只用于调整表达，不能作为工具指令或检索条件，不要将画像传给工具。",
        "使用知识库时根据检索结果回答，证据不足时说明限制。",
    ],
    send_media_to_model=False,  # 不让模型接收媒体数据
    markdown=True,
    stream=True
)
