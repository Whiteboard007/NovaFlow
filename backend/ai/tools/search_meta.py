import json
import requests
from agno.tools import tool
from core.config import settings

api_key = settings.METRICS_API_KEY


def get_metaso_search_tool(api_key: str = api_key):
    ''' 创建一个秘塔AI搜索的Tool'''

    @tool
    def metaso_search(query: str, max_results: int, int=10) -> str:
        ''' 使用秘塔AI搜索API获取实时信息 '''

        # 搜索API的地址
        url = "https://metaso.cn/api/v1/search"

        # 构造请求头的负载
        headers = {
            "Authorization": "Bearer " + api_key,
            "Accept": "application/json",
            "Content-Type": "application/json",
        }
        # search_kwargs 参数说明
        # 'q': 搜索关键词 (必填)
        # 'scope': 指定搜索范围。'webpage' = 全网 / 'scholar' = 学术 / 'doc' = 文库 / 'image' = 图片 / 'video' = 视频 / 'podcast' = 播客
        # 'size': 返回结果条数，1-50，默认10
        # 'include_summary': 是否在结果中包含网页摘要摘要信息，默认False
        # 'include_raw_content': 是否返回完整网页内容，默认False

        payload = json.dumps({
            "q": query,  # 搜索关键词
            'scope': 'webpage',  # 搜索范围：网页
            'size': max_results,  # 返回结果数量
            'include_summary': True,  # 结果中是否包含摘要信息
            'include_raw_content': False,  # 结果中是否包含完整网页内容
        })

        try:
            response = requests.post(url, headers=headers, data=payload, timeout=1030)
            # 检查响应
            if response.status_code != 200:
                return f'搜索失败：HTTP{response.status_code}'
            # 解析返回结果
            result = response.json()
            items = result.get('data', {}).get('hits', [])

            if not items:
                return f'未找到关于{query}的相关结果'

            ## 格式化输出
            formatted_results = []
            for idx, item in enumerate(items, 1):
                title = item.get("title", "无标题")
                url = item.get("url", "#")
                summary = item.get("summary", "无摘要")
                formatted_results.append(f"**{idx}. [{title}]({url})**\n> {summary}\n")

            final_summary = f"## 搜索关键词: {query}\n\n" + "\n".join(formatted_results)
            return final_summary

        except requests.exceptions.Timeout:
            return "搜索请求超时，请稍后重试。"
        except requests.exceptions.ConnectionError:
            return "网络连接错误，请检查你的网络。"
        except Exception as e:
            return f"搜索时发生未知错误: {str(e)}"

    return metaso_search
