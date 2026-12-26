"""
测试AI对话、AI生图、AI知识库的流式输出返回结构
使用SSE (Server-Sent Events) 格式
"""
import asyncio
import httpx
import json

BASE_URL = "http://127.0.0.1:8000/api"


async def test_ai_chat_streaming():
    """测试AI对话流式输出"""
    print("=" * 50)
    print("测试 AI 对话流式输出 (SSE)")
    print("=" * 50)

    async with httpx.AsyncClient() as client:
        async with client.stream(
            "POST",
            f"{BASE_URL}/ai/chat",
            data={"message": "你好，请用一句话介绍自己"},
            headers={"Accept": "text/event-stream"},
            timeout=30.0
        ) as response:
            print(f"状态码: {response.status_code}")
            print(f"Content-Type: {response.headers.get('content-type')}")
            print("\nSSE 数据流:")

            full_content = ""
            async for line in response.aiter_lines():
                if line.startswith("data: "):
                    data = line[6:]  # 去掉 "data: " 前缀
                    if data.startswith("[DONE]"):
                        print(f"\n  [完成] {data}")
                        # 提取conversation_id
                        if "conversation_id=" in data:
                            conv_id = data.split("conversation_id=")[1]
                            print(f"  会话ID: {conv_id}")
                    else:
                        full_content += data
                        print(f"  chunk: {repr(data)}")

            print(f"\n完整回复: {full_content}")


async def test_ai_image_streaming():
    """测试AI生图流式输出"""
    print("\n" + "=" * 50)
    print("测试 AI 生图流式输出 (SSE)")
    print("=" * 50)

    async with httpx.AsyncClient() as client:
        async with client.stream(
            "POST",
            f"{BASE_URL}/ai/image",
            data={"message": "生成一只可爱的卡通猫"},
            headers={"Accept": "text/event-stream"},
            timeout=60.0
        ) as response:
            print(f"状态码: {response.status_code}")
            print(f"Content-Type: {response.headers.get('content-type')}")
            print("\nSSE 数据流:")

            full_content = ""
            async for line in response.aiter_lines():
                if line.startswith("data: "):
                    data = line[6:]
                    if data.startswith("[DONE]"):
                        print(f"\n  [完成] {data}")
                        if "conversation_id=" in data:
                            conv_id = data.split("conversation_id=")[1]
                            print(f"  会话ID: {conv_id}")
                    else:
                        full_content += data
                        print(f"  chunk: {repr(data[:100])}...")

            print(f"\n完整回复长度: {len(full_content)} 字符")


async def test_knowledge_chat_streaming():
    """测试知识库AI对话流式输出"""
    print("\n" + "=" * 50)
    print("测试 知识库 AI 对话流式输出 (SSE)")
    print("=" * 50)

    async with httpx.AsyncClient() as client:
        async with client.stream(
            "POST",
            f"{BASE_URL}/knowledge/chat",
            json={
                "message": "什么是机器学习？",
                "knowledge_ids": []
            },
            headers={"Accept": "text/event-stream"},
            timeout=30.0
        ) as response:
            print(f"状态码: {response.status_code}")
            print(f"Content-Type: {response.headers.get('content-type')}")
            print("\nSSE 数据流:")

            full_content = ""
            async for line in response.aiter_lines():
                if line.startswith("data: "):
                    data = line[6:]
                    if data.startswith("[DONE]"):
                        print(f"\n  [完成] {data}")
                        if "conversation_id=" in data:
                            conv_id = data.split("conversation_id=")[1]
                            print(f"  会话ID: {conv_id}")
                    else:
                        full_content += data
                        print(f"  chunk: {repr(data)}")

            print(f"\n完整回复: {full_content}")


async def main():
    """主测试函数"""
    print("开始测试流式输出 (SSE格式)...")
    print("请确保后端服务已启动在 http://127.0.0.1:8000")
    print()

    try:
        await test_ai_chat_streaming()
        # await test_ai_image_streaming()  # 生图较慢，默认注释
        await test_knowledge_chat_streaming()
    except httpx.ConnectError:
        print("错误: 无法连接到后端服务，请确保服务已启动")
    except Exception as e:
        print(f"测试过程中出现错误: {e}")
        import traceback
        traceback.print_exc()

    print("\n" + "=" * 50)
    print("测试完成")
    print("=" * 50)


if __name__ == "__main__":
    asyncio.run(main())