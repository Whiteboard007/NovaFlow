from agno.models.deepseek import DeepSeek
from core.config import settings
from agno.models.openai import OpenAILike

api_key = settings.DEEPSEEK_API_KEY
zhipu_api_key = settings.ZHIPU_AI_API_KEY
deepseek_v4_flash = DeepSeek(
    id="deepseek-v4-flash",
    api_key=api_key,  # 替换成你的真实 API Key
    base_url="https://api.deepseek.com",  # 正确的 API 地址（不含 /v1）
    temperature=0,
    max_tokens=5000,
    # reasoner=True,
    # reasoner_max_tokens=1024,
)
deepseek_v4_pro = DeepSeek(
    id="deepseek-v4-pro",
    api_key=api_key,  # 替换成你的真实 API Key
    base_url="https://api.deepseek.com",  # 正确的 API 地址（不含 /v1）
    temperature=0.6,
    max_tokens=5000,
    # reasoner=True,
    # reasoner_max_tokens=1024,
)
glm_45_air = OpenAILike(
    id="glm-45-air",
    api_key=zhipu_api_key,
    base_url="https://open.bigmodel.cn/api/paas/v4/",
)
