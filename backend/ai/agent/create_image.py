from ..ai_models import deepseek_v4_flash
from ..tools.image import edit_image, generate_image
from agno.agent import Agent


image_agent = Agent(
    name='image_agent',
    model=deepseek_v4_flash,
    # db=db,
    description='一个能够根据文字描述生成图片,或基于参考图编辑图片的助手',
    tools=[edit_image, generate_image],
    instructions=[
        "你是一个图像生成与编辑助手。",
        "如果用户的生成图片提示词比较简单，你可以适当修饰之后调用工具生成图片",
        "判断逻辑:",
        "1. 如果用户提供了一张或多张参考图片 URL,调用 edit_image 工具,把所有图片 URL 放入 image_urls 列表。",
        "2. 如果用户只有文字描述,没有图片,调用 generate_image 工具。",
        "生成成功后,用 markdown 图片语法 ![](url) 把图片展示给用户。",
        "如果返回的字符串以'调用失败'或'请求异常'开头,向用户说明失败原因。",
    ],
    # add_history_to_context=True,
    send_media_to_model=False,  # 不让模型接收媒体数据
    markdown=True,
    stream=True
)
