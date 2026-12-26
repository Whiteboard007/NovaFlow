from ..ai_models import deepseek_v4_flash
from agno.agent import Agent
from ..promote.promote_list import PROFILE_AGENT_INSTRUCTIONS

summary_agent = Agent(
    id='summary_agent',
    name='总结用户画像',
    model=deepseek_v4_flash,
    description="总结用户画像",
    instructions=PROFILE_AGENT_INSTRUCTIONS
)
