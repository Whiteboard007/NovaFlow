import requests
import os
from core.config import settings

ZHIPU_API_KEY = settings.ZHIPU_API_KEY


def knowledge_retrieve(knowledge_id: list[str], document_id: list[str], query: str) -> dict:
    """
    知识库检索工具

    :param knowledge_id: 知识库ID
    :param document_id: 文档ID
    :param query: 用户问题（限制1000字以内）
    :return: 检索结果
    """
    url = "https://open.bigmodel.cn/api/llm-application/open/knowledge/retrieve"

    headers = {
        "Authorization": f"Bearer {ZHIPU_API_KEY}",
        "Content-Type": "application/json"
    }

    payload = {
        "query": query,
        "knowledge_ids": knowledge_id,
        "document_ids": document_id,
        "recall_method": "mixed",  # 默认混合检索
        "top_k": 8,  # 最终召回数量
        "rerank_status": 0  # 默认不开启重排
    }

    response = requests.post(url, json=payload, headers=headers)
    response.raise_for_status()

    result = response.json()
    print("完整响应:", result)  # 先加这行看实际结构
    if result.get("code") != 200:
        raise Exception(f"检索失败: {result.get('message')}")

    return result["data"]


# 示例调用
# if __name__ == "__main__":
#     results = knowledge_retrieve(
#         knowledge_id=["2077960159161995264","2078040440006901760"],
#         document_id=["2078020745488965632","2077966321144025088"],
#         query="有哪些模型？"
#     )
#
#     for item in results:
#         print(f"相似度: {item['score']:.4f}")
#         print(f"内容: {item['text']}")
#         print(f"文档名: {item['metadata']['doc_name']}")
#         print("---")
