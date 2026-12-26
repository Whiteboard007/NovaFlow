import os
import requests
from agno.tools import tool
from typing import List, Optional

from core.config import settings

api_key = settings.DOUBAO_IMAGE_API_KEY
ARK_API_KEY = os.getenv("ARK_API_KEY", api_key)
ARK_URL = "https://ark.cn-beijing.volces.com/api/v3/images/generations"
MODEL_ID = "doubao-seedream-4-0-250828"


def _call_seedream(payload: dict) -> str:
    """统一的请求方法。"""
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {ARK_API_KEY}",
    }
    try:
        resp = requests.post(ARK_URL, headers=headers, json=payload, timeout=120)
        print("[Seedream] status:", resp.status_code, "body:", resp.text[:500])

        if resp.status_code != 200:
            return f"调用失败: HTTP {resp.status_code}, {resp.text}"

        data = resp.json()
        items = data.get("data") or []
        if not items:
            return f"未返回图片,完整响应: {data}"
        return items[0].get("url", "无 URL 字段")
    except Exception as e:
        return f"请求异常: {type(e).__name__}: {e}"


@tool
def generate_image(prompt: str) -> str:
    """根据文字描述生成一张全新图片,返回图片 URL。

    Args:
        prompt: 图片的文字描述。
    """
    payload = {
        "model": MODEL_ID,
        "prompt": prompt,
        "sequential_image_generation": "disabled",
        "response_format": "url",
        "size": "2K",
        "stream": False,
        "watermark": True,
    }
    return _call_seedream(payload)


@tool
def edit_image(prompt: str, image_urls: List[str]) -> str:
    """根据参考图和文字描述生成/编辑图片,返回新图片 URL。

    Args:
        prompt: 编辑要求的文字描述,例如"将图1的服装换为图2的服装"。
        image_urls: 参考图片 URL 列表,可以是 1 张或多张。
    """
    payload = {
        "model": MODEL_ID,
        "prompt": prompt,
        "image": image_urls,
        "sequential_image_generation": "disabled",
        "response_format": "url",
        "size": "2K",
        "stream": False,
        "watermark": True,
    }
    return _call_seedream(payload)
